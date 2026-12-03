/*
 * Content for Practical 08 · Secure web communication & web infrastructure (Pillar II, week 4).
 *
 * Rendered by the same engine as Practicals 01 to 07 (course-app.js). Text fields support
 * `code` and **bold**. Follows Lecture 8: Secret (encryption, hashing, key exchange),
 * Proven (signatures, certificates, chain of trust), Delivered (TLS, reverse proxy, load balancing).
 *
 * The browser Linux is again the laptop on Ward 3 (192.168.1.10/24, gateway 192.168.1.1, DNS on
 * 127.0.0.1). It has no TLS library, so the course programs use wardcrypto.lua (fixtures/p08):
 * real SHA-256 and HMAC-SHA256, and a TOY 31-bit group for Diffie-Hellman, Schnorr signatures,
 * certificates and "ward-TLS", a teaching model of the TLS 1.3 handshake. The text says so.
 * `boot` (run once as root before the snapshot) starts on this laptop:
 *   192.0.2.80:443   the edge server (fixtures/p08/edge.lua, root, owns the private key):
 *                    ward-TLS, then a reverse proxy with round robin and a health check to
 *   127.0.0.1:8001   app1 and 127.0.0.1:8002 app2 (fixtures/p08/app.lua, run as student so that
 *                    a task may stop one; PIDs in /run/portal), plain HTTP, logs in /var/log/portal/appN.log
 *   192.0.2.80:80    the same edge program, only a redirect to https://
 * Course programs: caesar, hmac, sig, chain, tlsget, sniff (from Practical 06).
 * The trust store is /etc/ward-trust; the certificates "sent by" other servers are in ~/certs.
 * All data, keys, certificates and patients are fictional.
 *
 * Every example output of a shell step was produced by the browser Linux and is re-checked by
 * scripts/test_course_browser.cjs; report steps recompute every answer.
 */
(() => {
  // ---------------------------------------------------------------- the practice network
  const BOOT = [
    'hostname ward3-laptop',
    'sysctl -q -w net.ipv6.conf.all.disable_ipv6=1',
    'ip link set lo up',
    'ip link set eth0 address 02:1a:2b:00:00:10',
    'ip link set eth0 up',
    'ip addr add 192.168.1.10/24 dev eth0',
    'ip route add default via 192.168.1.1 dev eth0',
    'arp -s 192.168.1.1 02:00:5e:00:01:01',
    // the portal's address lives on this laptop; its packets carry the laptop's eth0 address
    'ip addr add 192.0.2.80/32 dev lo',
    'ip route replace local 192.0.2.80 dev lo table local src 192.168.1.10',
    "printf 'portal.example.org 192.0.2.80\\nlab.example.org 192.0.2.81\\n' > /etc/dnsd.conf",
    'dnsd -d -i 127.0.0.1 -c /etc/dnsd.conf -t 3600',
    "echo 'nameserver 127.0.0.1' > /tmp/resolv.conf",
    "printf '127.0.0.1\\tlocalhost\\n127.0.1.1\\tward3-laptop\\n' > /etc/hosts",
    // the crypto module, the trust store, the edge server (root, owns the private key) and
    // two application servers (run as student, so that a task may stop one of them)
    'C=/home/student/.course',
    'cp $C/wardcrypto.lua /usr/share/lua/5.4/',
    'mkdir -p /srv/portal /srv/edge /etc/ward-trust /run/edge /var/lib/app1 /var/lib/app2 /var/log/portal',
    'cp $C/edge.lua $C/app.lua /srv/portal/',
    'cp $C/portal.key $C/portal.chain /srv/edge/',
    'chmod 700 /srv/edge; chmod 600 /srv/edge/portal.key',
    'cp $C/hospital-root.crt $C/demo-root.crt /etc/ward-trust/',
    'rm -rf $C',
    'echo 1 > /run/edge/next',
    'touch /var/log/edge.log /var/log/portal/app1.log /var/log/portal/app2.log',
    'chown student:student /run/edge/next /var/log/edge.log /var/log/portal/app1.log /var/log/portal/app2.log /var/lib/app1 /var/lib/app2',
    'chmod 600 /home/student/keys/ward3.key /home/student/keys/ward-lab.key',
    "setsid socat -t 10 TCP-LISTEN:443,bind=192.0.2.80,fork,reuseaddr EXEC:'lua /srv/portal/edge.lua' </dev/null >/dev/null 2>&1 &",
    "setsid socat -t 10 TCP-LISTEN:80,bind=192.0.2.80,fork,reuseaddr EXEC:'lua /srv/portal/edge.lua http' </dev/null >/dev/null 2>&1 &",
    'mkdir -p /run/portal; chown student:student /run/portal',
    "su student -s /bin/sh -c \"setsid socat -t 10 TCP-LISTEN:8001,bind=127.0.0.1,fork,reuseaddr EXEC:'lua /srv/portal/app.lua app1' </dev/null >/dev/null 2>&1 & echo \\$! > /run/portal/app1.pid\"",
    "su student -s /bin/sh -c \"setsid socat -t 10 TCP-LISTEN:8002,bind=127.0.0.1,fork,reuseaddr EXEC:'lua /srv/portal/app.lua app2' </dev/null >/dev/null 2>&1 & echo \\$! > /run/portal/app2.pid\"",
    "sysctl -q -w net.ipv4.ping_group_range='0 2147483647'",
    'chmod u+s /usr/bin/tcpdump',
    'sleep 1',
  ].join('\n');

  const U = 'https://portal.example.org';
  const HOME = 'cd ~';
  // step setups (they run as student): round robin back to app1, empty logs, no sessions
  // (a stopped application server is started again, so that Reset exercise also undoes a kill)
  const APPS = 'for n in 1 2; do kill -0 $(cat /run/portal/app$n.pid) 2>/dev/null || { setsid socat -t 10 TCP-LISTEN:800$n,bind=127.0.0.1,fork,reuseaddr ' +
    "EXEC:\"lua /srv/portal/app.lua app$n\" </dev/null >/dev/null 2>&1 & echo $! > /run/portal/app$n.pid; sleep 0.5; }; done";
  const LB = APPS + '; echo 1 > /run/edge/next; : > /var/log/edge.log; : > /var/log/portal/app1.log; : > /var/log/portal/app2.log; rm -f ~/jar';
  const REPORT = '~/reports/security.txt';
  const REPORT_CHECK = "f=$HOME/reports/security.txt; if [ ! -f $f ]; then echo MISSING; " +
    "elif ! grep -qx 'tampered=P002.txt' $f; then echo TAMPERED; elif ! grep -qx 'bad_signature=report-P003.txt' $f; then echo SIGNATURE; " +
    "elif ! grep -qx 'secret=10' $f; then echo SECRET; elif ! grep -qx 'forwarded_for=192.168.1.10' $f; then echo XFF; " +
    "elif [ $(grep -c '' $f) != 4 ]; then echo EXTRA; else echo OK; fi";
  const SIGN_CHECK = "cd ~/letters; if [ ! -f discharge.txt.sig ]; then echo NOSIG; elif ! sig verify ~/keys/ward3.pub discharge.txt | grep -q '^Good'; then echo BAD; else echo OK; fi";

  // ---------------------------------------------------------------- data for report steps
  const WARN = [
    { id: 'archive', label: '`chain archive.example.org`', want: 'date', why: 'The certificate ended on 2026-06-30. Every signature is fine, but an expired certificate is no longer vouched for.' },
    { id: 'results', label: '`chain results.example.org`', want: 'name', why: 'The server sent the certificate of lab.example.org: valid and trusted, but for another name. Anyone could show a real certificate of somebody else.' },
    { id: 'wearable', label: '`chain wearable.example.org`', want: 'sig', why: 'Someone added `*.example.org` to the names after the CA signed. The signature no longer matches the content.' },
    { id: 'cafe', label: '`chain portal.example.org ~/certs/cafe/portal.example.org.crt` (the café Wi-Fi)', want: 'root', why: 'The name is right, but FreeWiFi Gateway CA signed its own certificate and is not in the trust store. That is how an interception box in a Wi-Fi looks.' },
  ];
  const REASONS = [{ v: 'ok', t: 'trusted, all checks pass' }, { v: 'date', t: 'expired' }, { v: 'name', t: 'wrong name' }, { v: 'sig', t: 'signature does not match' }, { v: 'root', t: 'issuer not in the trust store' }];
  const PLACES = [
    { id: 'wifi', label: 'In the Wi-Fi and the ward network, between laptop and 192.0.2.80:443', want: 'no', why: 'sniff showed only dots on port 443: the request and the answer travel as encrypted records.' },
    { id: 'edge', label: 'Inside the edge server', want: 'yes', why: 'The edge server ends TLS: it must decrypt the request to read the path and choose an application server.' },
    { id: 'inner', label: 'On the inner hop, edge → 127.0.0.1:8001', want: 'yes', why: 'sniff showed the GET line and the JSON with the name in plain text. Here that hop stays inside one machine; between machines it should be encrypted again.' },
    { id: 'app', label: 'Inside the application server', want: 'yes', why: 'The application has to read the data to work with it. TLS protects data in transit, not on the servers.' },
  ];
  const SEEN = [
    { v: 'ip', t: 'the IP address of the server, 192.0.2.80', seen: true },
    { v: 'port', t: 'the port, 443', seen: true },
    { v: 'sni', t: 'the server name portal.example.org in the ClientHello (SNI)', seen: true },
    { v: 'path', t: 'the path /api/patients/P003', seen: false },
    { v: 'name', t: 'the patient’s name in the answer', seen: false },
    { v: 'size', t: 'how many bytes went each way, and when', seen: true },
  ];
  const FIXES = [
    { v: 'sticky', t: 'Sticky sessions: the load balancer sends every request of one session to the same app server', ok: true },
    { v: 'shared', t: 'A shared session store that both app servers read', ok: true },
    { v: 'token', t: 'A signed token that the client sends with every request, so the server keeps no state', ok: true },
    { v: 'bigger', t: 'A bigger computer for app1', ok: false },
    { v: 'tls', t: 'A stronger TLS key', ok: false },
  ];
  const COMPARE = [
    { v: 'shares', t: 'Client and server send key shares and compute the same secret (Diffie-Hellman)', ok: true },
    { v: 'cert', t: 'The server proves its identity with a certificate chain and a CertificateVerify signature', ok: true },
    { v: 'enc', t: 'Everything after the ServerHello is encrypted, the certificate too', ok: true },
    { v: 'sni', t: 'The server name in the ClientHello is readable, unless Encrypted Client Hello (ECH) is used', ok: true },
    { v: 'size', t: 'The keys are just as large as in real TLS', ok: false },
  ];
  const nums = s => (String(s).match(/\d+/g) || []).map(Number);
  const picked = v => [].concat(v || []);

window.PRACTICAL = {
  id: 'its4dh-p08',
  course: 'IT Systems for Digital Health Experts',
  title: 'Secure web communication',
  number: 'Practical 08',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'ward3-laptop',
  // Sourced before every command: the course programs are on the PATH.
  prelude: 'PATH="$HOME/bin:$PATH"',
  boot: BOOT,
  files: [
    { path: 'bin/caesar', url: 'fixtures/p08/caesar', readOnly: true, exec: true },
    { path: 'bin/chain', url: 'fixtures/p08/chain', readOnly: true, exec: true },
    { path: 'bin/hmac', url: 'fixtures/p08/hmac', readOnly: true, exec: true },
    { path: 'bin/sig', url: 'fixtures/p08/sig', readOnly: true, exec: true },
    { path: 'bin/sniff', url: 'fixtures/p08/sniff', readOnly: true, exec: true },
    { path: 'bin/tlsget', url: 'fixtures/p08/tlsget', readOnly: true, exec: true },
    { path: 'certs/archive.example.org.crt', url: 'fixtures/p08/certs-archive.example.org.crt', readOnly: true },
    { path: 'certs/cafe/portal.example.org.crt', url: 'fixtures/p08/certs-cafe-portal.example.org.crt', readOnly: true },
    { path: 'certs/lab.example.org.crt', url: 'fixtures/p08/certs-lab.example.org.crt', readOnly: true },
    { path: 'certs/portal.example.org.crt', url: 'fixtures/p08/certs-portal.example.org.crt', readOnly: true },
    { path: 'certs/results.example.org.crt', url: 'fixtures/p08/certs-results.example.org.crt', readOnly: true },
    { path: 'certs/wearable.example.org.crt', url: 'fixtures/p08/certs-wearable.example.org.crt', readOnly: true },
    { path: 'inbox/intercept.txt', url: 'fixtures/p08/inbox-intercept.txt', readOnly: true },
    { path: 'inbox/note.txt', url: 'fixtures/p08/inbox-note.txt', readOnly: true },
    { path: 'keys/lab.pub', url: 'fixtures/p08/keys-lab.pub', readOnly: true },
    { path: 'keys/ward-lab.key', url: 'fixtures/p08/keys-ward-lab.key' },
    { path: 'keys/ward3.key', url: 'fixtures/p08/keys-ward3.key' },
    { path: 'keys/ward3.pub', url: 'fixtures/p08/keys-ward3.pub' },
    { path: 'letters/discharge.txt', url: 'fixtures/p08/letters-discharge.txt' },
    { path: 'letters/referral.txt', url: 'fixtures/p08/letters-referral.txt' },
    { path: 'results/HMACS', url: 'fixtures/p08/results-HMACS', readOnly: true },
    { path: 'results/P001.txt', url: 'fixtures/p08/results-P001.txt', readOnly: true },
    { path: 'results/P002.txt', url: 'fixtures/p08/results-P002.txt', readOnly: true },
    { path: 'results/P003.txt', url: 'fixtures/p08/results-P003.txt', readOnly: true },
    { path: 'results/SHA256SUMS', url: 'fixtures/p08/results-SHA256SUMS', readOnly: true },
    { path: 'signed/report-P001.txt', url: 'fixtures/p08/signed-report-P001.txt', readOnly: true },
    { path: 'signed/report-P001.txt.sig', url: 'fixtures/p08/signed-report-P001.txt.sig', readOnly: true },
    { path: 'signed/report-P002.txt', url: 'fixtures/p08/signed-report-P002.txt', readOnly: true },
    { path: 'signed/report-P002.txt.sig', url: 'fixtures/p08/signed-report-P002.txt.sig', readOnly: true },
    { path: 'signed/report-P003.txt', url: 'fixtures/p08/signed-report-P003.txt', readOnly: true },
    { path: 'signed/report-P003.txt.sig', url: 'fixtures/p08/signed-report-P003.txt.sig', readOnly: true },
    { path: '.course/wardcrypto.lua', url: 'fixtures/p08/wardcrypto.lua' },
    { path: '.course/app.lua', url: 'fixtures/p08/app.lua' },
    { path: '.course/edge.lua', url: 'fixtures/p08/edge.lua' },
    { path: '.course/portal.chain', url: 'fixtures/p08/portal.chain' },
    { path: '.course/portal.key', url: 'fixtures/p08/portal.key' },
    { path: '.course/demo-root.crt', url: 'fixtures/p08/demo-root.crt' },
    { path: '.course/hospital-root.crt', url: 'fixtures/p08/hospital-root.crt' },
  ],

  intro: {
    lead: 'Back on Ward 3, one more week later. Lab results, letters and the patient portal now travel through networks that other people control. Today you make data secret, check that it was not changed, agree on a key in public, prove who sent something, and watch all of it come together in a TLS handshake. Then you look behind the portal’s address and find out where patient data is readable after all.',
    steps: [
      ['Read', 'a short explanation and one example.'],
      ['Try', 'it yourself in the Linux laptop inside this page, or on your own laptop.'],
      ['Check', 'the result. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'The Linux in this page has no TLS library. The course programs therefore use real SHA-256 and HMAC, but **toy-sized keys** for everything else: the steps are the real ones, the numbers are far too small for real security. The portal runs on this laptop at 192.0.2.80, with two application servers behind it. All data, keys and certificates are invented. Your progress is saved in this browser only.',
    demo: { cmd: 'hostname', out: 'ward3-laptop' },
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'cipher',
      title: 'Secret: a key turns text into nonsense',
      minutes: 10,
      goal: 'Encrypt and decrypt with a key, break a cipher whose keys are too few, and see why the key must be secret, not the method.',
      steps: [
        {
          id: 'shift',
          title: 'Decrypt with the key',
          learn: [
            'Encryption turns **plaintext** into **ciphertext** with an algorithm and a **key**. The oldest example is the Caesar cipher: shift every letter by the key, 3 places for example.',
            'The course program `caesar N` shifts the text it reads by N places. With the same key backwards, `caesar -N`, you get the plaintext again. One key for both directions: that is **symmetric** encryption.',
          ],
          example: { cmd: "echo 'heart rate 72' | caesar 3", out: 'khduw udwh 72', note: 'Letters move three places, digits stay.' },
          task: 'The night nurse left an encrypted note in `~/inbox/note.txt`. The agreed key is **3**. Print the plaintext.',
          check: { output: 'lines', expect: 'caesar -3 < ~/inbox/note.txt' },
          diagnose: [
            { when: { stdout: /^Xuus/ }, msg: 'You shifted forward again and encrypted twice. To decrypt, shift back: `caesar -3`.' },
            { when: { stdout: /^Urrp/ }, msg: 'That is the ciphertext itself. Let caesar read the file: `caesar -3 < ~/inbox/note.txt`.' },
            { when: { command: /caesar\s+-?3\s+~\/inbox/ }, msg: 'caesar reads its text from the input, not from a file name. Use `<` before the file name.' },
          ],
          hints: ['Decrypting means shifting back by the same key.', '`caesar -3 < ~/inbox/note.txt`'],
          solution: 'caesar -3 < ~/inbox/note.txt',
          success: 'Room 14, P002, allergic to penicillin: important, and private. With the key it took one command. Without it, how hard would it be?',
        },
        {
          id: 'brute',
          title: 'Try every key',
          learn: [
            'An attacker does not know the key, but often knows the algorithm. With Caesar there are only **25 useful keys**. Trying them all is called **brute force**.',
            'A `for` loop runs a command once for each value. `seq 1 25` gives the numbers 1 to 25.',
          ],
          example: { cmd: 'for k in 1 2 3; do caesar -$k < ~/inbox/note.txt; done', out: 'Tqqo 14: rcvkgpv R002 ku cnngtike vq rgpkeknnkp.\nSppn 14: qbujfou Q002 jt bmmfshjd up qfojdjmmjo.\nRoom 14: patient P002 is allergic to penicillin.', note: 'Three keys tried. The third one gives readable text.' },
          task: 'An intercepted message is in `~/inbox/intercept.txt`; its key is unknown. Try all 25 keys and print **only** the readable line. It mentions a **patient**.',
          check: { output: 'lines', expect: 'for k in $(seq 1 25); do caesar -$k < ~/inbox/intercept.txt; done | grep patient' },
          diagnose: [
            { when: { stdoutLines: 25 }, msg: 'All 25 attempts. Keep only the readable one: add `| grep patient` after `done`.' },
            { when: { stdout: /^\d+/ }, msg: 'Right line, but with the key number in front. Print only the text.' },
            { when: { stdout: /penicillin/ }, msg: 'That is the note from the example. Use ~/inbox/intercept.txt.' },
          ],
          hints: ['Put the loop from the example together with `seq 1 25` and the other file.', '`for k in $(seq 1 25); do caesar -$k < ~/inbox/intercept.txt; done | grep patient`'],
          solution: 'for k in $(seq 1 25); do caesar -$k < ~/inbox/intercept.txt; done | grep patient',
          success: 'A potassium of 5.9 for P003, read without the key, in under a second. The algorithm was no secret, and the keys were far too few.',
        },
        {
          id: 'keys',
          title: 'Why modern keys win',
          mode: 'report',
          learn: [
            'Modern ciphers like **AES** are public: anyone may study them. Security rests on the **key** alone, which is why it must be long. AES-128 has 2^128 keys, about 3.4 × 10^38.',
            'Symmetric ciphers are fast, but both sides need the **same** key first. How to get it there safely is chapter 3.',
          ],
          example: { code: 'Caesar:   25 keys          a loop tries them all in under a second\nAES-128:  2^128 keys       ≈ 340,000,000,000,000,000,000,000,000,000,000,000,000', file: 'two key spaces' },
          task: 'Compare the two ciphers.',
          fields: [
            { id: 'caesar', type: 'number', label: 'How many keys did you have to try at most for Caesar?' },
            { id: 'aes', type: 'select', label: 'A computer tries 10^12 AES-128 keys per second. Trying all of them takes …', options: [{ v: 'min', t: 'a few minutes' }, { v: 'years', t: 'a few years' }, { v: 'universe', t: 'far longer than the age of the universe' }] },
            { id: 'secret', type: 'select', label: 'What must stay secret for AES to protect the note?', options: [{ v: 'key', t: 'only the key' }, { v: 'alg', t: 'the algorithm' }, { v: 'both', t: 'the algorithm and the key' }] },
          ],
          verify: (v, ctx) => {
            const n = ctx.number(v.caesar);
            if (n == null) return { ok: false, msg: 'Enter a whole number for the Caesar keys.' };
            if (n === 26) return { ok: false, partial: true, msg: 'Shift 26 (or 0) gives the plaintext back unchanged, so it is no key at all: 25 are left.' };
            if (n !== 25) return { ok: false, msg: 'The alphabet has 26 letters, so there are 25 shifts that change the text. Your loop tried exactly those.' };
            if (v.aes !== 'universe') return { ok: false, partial: true, msg: '2^128 / 10^12 per second ≈ 3.4 × 10^26 seconds, about 10^19 years. The universe is about 1.4 × 10^10 years old.' };
            if (v.secret !== 'key') return { ok: false, partial: true, msg: 'AES is published and studied by everybody. If security needed a secret algorithm, one leaked program would break it for everyone. Only the key is secret (Kerckhoffs’s principle).' };
            return { ok: true, msg: 'Same idea, different scale: 25 keys fall in a second, 2^128 never will by brute force. And because the algorithm is public, experts can check it; only your key must stay secret.' };
          },
          hints: ['Your loop went from 1 to 25.', '2^128 is about 3.4 × 10^38. Divide by 10^12 per second.'],
          solution: 'Caesar: 25 keys\nAES-128: far longer than the age of the universe (about 10^19 years)\nsecret: only the key',
          success: 'Key spaces compared.',
        },
      ],
      quiz: [
        {
          q: 'The ward and the lab use AES with a shared key. What is the hardest part in practice?',
          options: [
            { t: 'Getting the same secret key to both sides without anyone else reading it', correct: true, why: 'That is the key exchange problem. Chapter 3 solves it with Diffie-Hellman.' },
            { t: 'Making AES fast enough', why: 'AES is very fast; processors even have instructions for it.' },
            { t: 'Keeping the AES algorithm secret', why: 'AES is public on purpose. Only the key must be secret.' },
          ],
        },
        {
          q: 'Which statement about **public-key** cryptography is right?',
          options: [
            { t: 'Each side has a key pair: the public key may be known to everybody, the private key never leaves its owner', correct: true, why: 'That is the idea. It is what makes signatures and certificates possible (chapter 4).' },
            { t: 'Both sides share one secret key, like Caesar', why: 'That is symmetric cryptography.' },
            { t: 'The public key must be kept as secret as the private key', why: 'Then it would not be public. Anyone may know it; that does not help to forge or decrypt.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'hash',
      title: 'Fingerprints: hashes and HMAC',
      minutes: 14,
      goal: 'Use SHA-256 to notice any change, find a manipulated lab result, and see why a hash needs a key against an attacker.',
      steps: [
        {
          id: 'avalanche',
          title: 'One character, a different fingerprint',
          learn: [
            'A **hash function** like **SHA-256** turns any data into a fixed fingerprint of 64 hex digits. It is not encryption: there is no key, and you cannot get the data back.',
            'Change one character and the whole fingerprint changes. `echo -n` prints text **without** a newline at the end: a newline is a character too.',
          ],
          example: { cmd: "echo -n 'potassium 4.1' | sha256sum", out: '6655ffbd5a58a8e08035c15f2eff15e0be325f1f5d46f2117ce6921ec1f7ba3d  -', note: 'The dash means: the data came from the input, not from a file.' },
          task: 'Compute the SHA-256 of `potassium 4.2`, again without a newline, and compare it with the example.',
          check: { output: 'lines', expect: "echo -n 'potassium 4.2' | sha256sum" },
          diagnose: [
            { when: { stdout: /^6655ffbd/ }, msg: 'That is 4.1 from the example. Change the value to 4.2.' },
            { when: { command: /echo\s+(?!-n)/ }, msg: 'Without `-n`, echo adds a newline, which changes the fingerprint completely. Use `echo -n`.' },
          ],
          hints: ['Copy the example and change one digit.', "`echo -n 'potassium 4.2' | sha256sum`"],
          solution: "echo -n 'potassium 4.2' | sha256sum",
          success: 'One digit changed, and not one block of the fingerprint looks alike. That is the **avalanche effect**: you cannot make a small change that keeps the hash.',
        },
        {
          id: 'check',
          title: 'Find the changed result',
          start: '~/results',
          learn: [
            'The lab sends three results and a file `SHA256SUMS` with their fingerprints. `sha256sum -c FILE` recomputes every fingerprint and prints **OK** or **FAILED** for each file.',
            'You are in the folder `~/results`. FAILED means the file is no longer what the lab hashed.',
          ],
          example: { cmd: 'sha256sum P001.txt', out: 'dc9b2c4e7553743a1d801e691fc2b88b8bbb70a0297508f200a176ef1f1d37fe  P001.txt', note: 'The same line as in SHA256SUMS: P001.txt is intact.' },
          task: 'Check all three results against `SHA256SUMS` and print **only** the line of the file that does not match.',
          check: { output: 'lines', expect: 'cd ~/results; sha256sum -c SHA256SUMS 2>/dev/null | grep FAILED' },
          diagnose: [
            { when: { stdoutLines: 3 }, msg: 'All three lines. Keep only the FAILED one: `| grep FAILED`.' },
            { when: { stdout: /No such file|can't open/ }, msg: 'sha256sum looks for the file names of SHA256SUMS in the current folder. Run it in ~/results.' },
          ],
          hints: ['`sha256sum -c SHA256SUMS` checks all files.', '`sha256sum -c SHA256SUMS | grep FAILED`'],
          solution: 'sha256sum -c SHA256SUMS | grep FAILED',
          success: 'P002.txt was changed on the way. `cat P002.txt` shows a potassium of 4.2 without a warning. What did the lab really send?',
        },
        {
          id: 'forge',
          title: 'A clever attacker',
          mode: 'report',
          learn: [
            'SHA-256 has **no key**. Anyone can compute it, including an attacker on the network.',
            'So someone who can change the result can also compute the new fingerprint and replace the line in SHA256SUMS. A hash alone detects accidents, but not an attacker who controls both the data and its fingerprint.',
          ],
          example: { code: 'attacker on the path:\n  changes P002.txt          potassium 6.2 CRITICAL  →  4.2\n  sha256sum P002.txt        computes the new fingerprint\n  edits SHA256SUMS          writes the new line for P002.txt', file: 'what the attacker could do' },
          task: 'Think it through.',
          fields: [
            { id: 'notice', type: 'select', label: 'After the attack above, what does `sha256sum -c SHA256SUMS` print for P002.txt?', options: [{ v: 'ok', t: 'OK' }, { v: 'failed', t: 'FAILED' }] },
            { id: 'need', type: 'select', label: 'What does the ward need so that the attacker cannot produce a matching check value?', options: [{ v: 'key', t: 'a secret key that only the lab and the ward know' }, { v: 'longer', t: 'a longer hash, SHA-512' }, { v: 'encrypt', t: 'to encrypt SHA256SUMS with Caesar' }] },
          ],
          verify: v => {
            if (v.notice !== 'ok') return { ok: false, msg: 'sha256sum only compares the file with the line in SHA256SUMS, and the attacker replaced both. They match again: OK.' };
            if (v.need === 'longer') return { ok: false, partial: true, msg: 'SHA-512 has no key either. The attacker just computes the new SHA-512.' };
            if (v.need === 'encrypt') return { ok: false, partial: true, msg: 'Caesar falls in a second, as you saw. And encryption is about secrecy, not proof of origin.' };
            return { ok: true, msg: 'Exactly. A check value that only key holders can compute is a **MAC**, a message authentication code. The next step computes one.' };
          },
          hints: ['Both the file and its line in SHA256SUMS were changed together.', 'What could the attacker not have?'],
          solution: 'sha256sum -c prints: OK (both were replaced)\nneeded: a secret key that only lab and ward know (a MAC, for example HMAC)',
          success: 'Limit of plain hashes found.',
        },
        {
          id: 'hmac',
          title: 'A fingerprint with a key: HMAC',
          start: '~/results',
          learn: [
            '**HMAC** mixes a secret key into SHA-256. Only who has the key can compute the right value, the **tag**. The lab sent its tags in the file `HMACS`.',
            'The course program `hmac KEYFILE FILE` computes the tag with the key that the ward and the lab share, in `~/keys/ward-lab.key`.',
          ],
          example: { cmd: 'hmac ~/keys/ward-lab.key P001.txt; grep P001 HMACS', out: 'b35306074c64f53030e7d25a23b547a4f42ca37fb60374ce5676c71ec8b33d9e  P001.txt\nb35306074c64f53030e7d25a23b547a4f42ca37fb60374ce5676c71ec8b33d9e  P001.txt', note: 'Your tag and the lab’s tag are the same: P001.txt is authentic.' },
          task: 'Compute the tag of **P002.txt** and print it together with the lab’s line for P002 from HMACS.',
          check: { output: 'names', expect: 'cd ~/results; hmac ~/keys/ward-lab.key P002.txt | cut -c1-64; grep P002 HMACS | cut -c1-64' },
          diagnose: [
            { when: { stdout: /^b3530607/ }, msg: 'That is P001 from the example. Use P002.txt and grep P002.' },
            { when: { stdoutLines: 1 }, msg: 'One line. Print both: your tag with hmac, then the lab’s with `grep P002 HMACS`.' },
          ],
          hints: ['Change P001 to P002 in both commands of the example.', '`hmac ~/keys/ward-lab.key P002.txt; grep P002 HMACS`'],
          solution: 'hmac ~/keys/ward-lab.key P002.txt; grep P002 HMACS',
          success: 'The tags differ: P002.txt is not what the lab sent. This time the attacker cannot fix it, because computing a new tag needs the key. HMAC proves **integrity and origin**, as long as the key stays between the two sides.',
        },
      ],
      quiz: [
        {
          q: 'Which property does SHA-256 alone give a lab result?',
          options: [
            { t: 'Accidental changes are detected when the fingerprint arrives safely by another way', correct: true, why: 'A hash compares content. It needs a trusted fingerprint and has no key against attackers.' },
            { t: 'Secrecy: nobody can read the result', why: 'A hash does not hide the file. The file travels as it is.' },
            { t: 'Proof that the lab sent it', why: 'Anyone can compute SHA-256. Proof of origin needs a key: HMAC or a signature.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'HMAC and AES both use a shared secret key. What follows?',
          options: [
            { t: 'Both sides must first get that key safely, which is the problem of the next chapter', correct: true, why: 'Symmetric methods all share it. Diffie-Hellman solves it.' },
            { t: 'The key may travel in plain text because HMAC is not encryption', why: 'Whoever reads the key can compute valid tags and forge results.' },
            { t: 'A longer message makes the key unnecessary', why: 'Without the key, HMAC is just a hash again.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'dh',
      title: 'A shared secret in public: Diffie-Hellman',
      minutes: 12,
      goal: 'Compute public values and a shared secret with small numbers, play the eavesdropper, and see what Diffie-Hellman does not protect against.',
      steps: [
        {
          id: 'public',
          title: 'Each side sends a public value',
          learn: [
            'Alice and Bob agree in public on a prime **p** and a base **g**, here p = 23 and g = 5. Each picks a **secret** number and sends only g^secret mod p.',
            '`mod` is the remainder after division, written `%`. The calculator `bc` reads a formula and prints the result.',
          ],
          example: { cmd: "echo '5^6 % 23' | bc", out: '8', note: 'Alice’s secret is 6. She sends 8.' },
          task: 'Bob’s secret is **15**. Compute the public value he sends.',
          check: { output: 'number', expect: "echo '5^15 % 23' | bc" },
          diagnose: [
            { when: { number: 8 }, msg: 'That is Alice’s value from the example. Use Bob’s secret 15 as the exponent.' },
            { when: { number: 30517578125 }, msg: 'That is 5^15 without the remainder. Add `% 23`.' },
          ],
          hints: ['Replace the exponent 6 of the example by 15.', "`echo '5^15 % 23' | bc`"],
          solution: "echo '5^15 % 23' | bc",
          success: 'Bob sends 19. Anybody on the network sees 8 and 19. Neither secret, 6 or 15, ever travels.',
        },
        {
          id: 'shared',
          title: 'Same secret, never sent',
          learn: [
            'Now each side raises the **other** side’s public value to its **own** secret, mod p. Both get the same number, because (g^a)^b = (g^b)^a.',
            'That number is the shared secret. TLS turns it into the keys for AES and HMAC.',
          ],
          example: { cmd: "echo '19^6 % 23' | bc", out: '2', note: 'Alice: Bob’s 19, her secret 6.' },
          task: 'Compute Bob’s side: Alice’s public value **8**, Bob’s secret **15**.',
          check: { output: 'number', expect: "echo '8^15 % 23' | bc" },
          diagnose: [
            { when: { number: 19 }, msg: 'That is Bob’s public value again (base 5). Bob uses Alice’s value 8 as the base now.' },
            { when: { number: 8 }, msg: 'Use Alice’s value 8 as the base and Bob’s secret 15 as the exponent.' },
          ],
          hints: ['Base: the value Bob received. Exponent: his own secret.', "`echo '8^15 % 23' | bc`"],
          solution: "echo '8^15 % 23' | bc",
          success: 'Both get 2. A shared secret, agreed over a network that everybody can read.',
        },
        {
          id: 'eve',
          title: 'Eve tries every secret',
          learn: [
            'Eve listens and sees p, g, 8 and 19. To get a secret she must find the x with 5^x mod 23 = 19, the **discrete logarithm**.',
            'With p = 23 there are only 22 candidates, so she simply tries them all. Real TLS uses groups with about 2^255 elements (X25519), where no known method finds x.',
          ],
          example: { cmd: 'for x in 1 2 3 4; do echo "$x $(echo "5^$x % 23" | bc)"; done', out: '1 5\n2 2\n3 10\n4 4', note: 'Each line: a candidate secret and the public value it gives.' },
          task: 'Play Eve. Try x from 1 to 22 and print only the line where the public value is **19**: Bob’s secret.',
          check: { output: 'lines', expect: 'for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | grep \' 19$\'' },
          diagnose: [
            { when: { stdoutLines: 22 }, msg: 'All 22 candidates. Keep only the line that ends in 19: `| grep \' 19$\'`.' },
            { when: { stdout: /^6 8$/ }, msg: 'That is Alice’s secret (value 8). Look for Bob’s public value 19.' },
            { when: { stdoutLines: 2 }, msg: 'Two lines: `grep 19` also finds 19 as the candidate. Match only the end of the line: `grep \' 19$\'`.' },
          ],
          hints: ['Use `seq 1 22` in the loop of the example.', 'for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | grep \' 19$\''],
          solution: 'for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | grep \' 19$\'',
          success: 'Bob’s secret is 15, found in a second because the numbers are tiny. Diffie-Hellman is safe against eavesdroppers only because real groups are so large that this loop could never finish.',
        },
        {
          id: 'mallory',
          title: 'Listening or sitting in the middle?',
          mode: 'report',
          learn: [
            '**Eve** only listens. Against her, Diffie-Hellman with large numbers holds. **Mallory** sits in the middle: she does one exchange with Alice and another with Bob, and passes everything on.',
            'Alice cannot tell whether 19 came from Bob or from Mallory. Nothing in the numbers says **who** sent them.',
          ],
          example: { code: 'Alice  ── 8 ──▶  Mallory  ── 13 ──▶  Bob\nAlice  ◀── 7 ──  Mallory  ◀── 19 ──  Bob\nAlice shares a key with Mallory, Bob shares another key with Mallory', file: 'a man-in-the-middle' },
          task: 'What does Diffie-Hellman alone achieve?',
          fields: [
            { id: 'eve', type: 'select', label: 'Can Eve, who only listens, compute the shared secret of a real exchange?', options: [{ v: 'no', t: 'no, not with real group sizes' }, { v: 'yes', t: 'yes, like in the loop' }] },
            { id: 'mallory', type: 'select', label: 'Does Diffie-Hellman alone stop Mallory?', options: [{ v: 'no', t: 'no, Alice cannot tell who sent the value' }, { v: 'yes', t: 'yes, the secret never travels' }] },
            { id: 'need', type: 'select', label: 'What is missing?', options: [{ v: 'auth', t: 'proof of who sent the public value: a signature with a certificate' }, { v: 'bigger', t: 'an even bigger prime' }, { v: 'hash', t: 'a SHA-256 of the public value' }] },
          ],
          verify: v => {
            if (v.eve !== 'no') return { ok: false, msg: 'The loop only worked because p = 23. With a group of about 2^255 elements, no known method can compute the discrete logarithm.' };
            if (v.mallory !== 'no') return { ok: false, partial: true, msg: 'The secret never travels, true, but Alice does not share it with Bob. She shares one with Mallory, who reads and re-encrypts everything.' };
            if (v.need === 'bigger') return { ok: false, partial: true, msg: 'A bigger prime stops Eve, not Mallory: Mallory does not break anything, she simply takes part in both exchanges.' };
            if (v.need === 'hash') return { ok: false, partial: true, msg: 'Mallory can compute a SHA-256 of her own value just as well. Proof of origin needs a private key.' };
            return { ok: true, msg: 'Diffie-Hellman gives a secret, but not a partner you know. In TLS the server signs the exchange with the key from its certificate. That is the next chapter.' };
          },
          hints: ['Mallory does not compute any discrete logarithm.', 'Which property was HMAC about? Origin needs a key that only the sender has.'],
          solution: 'Eve: no (with real sizes)\nMallory: not stopped\nmissing: proof of who sent the value, a signature backed by a certificate',
          success: 'Limits of the key exchange found.',
        },
      ],
      quiz: [
        {
          q: 'In TLS 1.3, what travels over the network during the key exchange?',
          options: [
            { t: 'Only the public key shares, never the secret numbers or the shared secret', correct: true, why: 'Each side computes the shared secret itself, as you did with bc.' },
            { t: 'The shared secret, encrypted with Caesar', why: 'The shared secret never travels at all.' },
            { t: 'Both private secrets, protected by a hash', why: 'A private secret that travels is no longer private.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'TLS uses the shared secret for HMAC-like tags on every record. What does that protect?',
          options: [
            { t: 'Every record is checked: a change on the way is detected', correct: true, why: 'Only the two ends have the key, so only they can compute valid tags.' },
            { t: 'It hides the IP addresses', why: 'IP addresses stay readable; routers need them.' },
            { t: 'It proves that the server is the real portal', why: 'That is the job of the certificate and the signature, not of the record tags.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'trust',
      title: 'Proven: signatures and certificates',
      minutes: 16,
      goal: 'Verify and create digital signatures, check a certificate chain up to a trusted root, and recognise why a browser warns.',
      steps: [
        {
          id: 'verify',
          title: 'Verify a signed report',
          start: '~/signed',
          learn: [
            'A **digital signature** is computed from the **hash** of a document and the signer’s **private key**. Anyone can check it with the matching **public key**, but nobody can create it without the private key.',
            '`sig verify PUBFILE FILE` checks the signature in FILE.sig. The lab’s public key is in `~/keys/lab.pub`. You are in `~/signed`.',
          ],
          example: { cmd: 'sig verify ~/keys/lab.pub report-P001.txt', out: 'Good signature: report-P001.txt was signed by Example Lab and has not changed since.' },
          task: 'Verify the lab report of **P003**.',
          check: { output: 'lines', expect: 'cd ~/signed; sig verify ~/keys/lab.pub report-P003.txt' },
          diagnose: [
            { when: { stdout: /report-P00[12]/ }, msg: 'That is another patient. The task asks for report-P003.txt.' },
            { when: { command: /ward3\.pub/ }, msg: 'The lab signed the reports, so you need the lab’s public key: ~/keys/lab.pub.' },
          ],
          hints: ['Change P001 to P003 in the example.', '`sig verify ~/keys/lab.pub report-P003.txt`'],
          solution: 'sig verify ~/keys/lab.pub report-P003.txt',
          success: 'BAD signature: the INR in this report is not what the lab signed. Unlike SHA256SUMS, an attacker cannot repair this: a new signature needs the lab’s private key.',
        },
        {
          id: 'sign',
          title: 'Sign a letter yourself',
          start: '~/letters',
          learn: [
            'Dr. Lang has her own key pair: the private key `~/keys/ward3.key`, readable only by her, and the public key `~/keys/ward3.pub`, which she can give to everybody.',
            '`sig sign KEYFILE FILE` writes the signature to FILE.sig. The letter itself stays readable: a signature proves origin and integrity, it does not hide anything.',
          ],
          example: { cmd: 'sig sign ~/keys/ward3.key referral.txt', out: 'signed referral.txt as Dr. Lang, Ward 3: referral.txt.sig written' },
          task: 'Sign the discharge letter `discharge.txt` with Dr. Lang’s private key, then verify it with her **public** key.',
          check: { state: SIGN_CHECK },
          reasons: {
            NOSIG: 'There is no discharge.txt.sig yet. Sign with `sig sign ~/keys/ward3.key discharge.txt`.',
            BAD: 'discharge.txt.sig does not verify with Dr. Lang’s public key. Sign again with ~/keys/ward3.key.',
          },
          hints: ['First `sig sign` with the private key, then `sig verify` with the public key.', '`sig sign ~/keys/ward3.key discharge.txt; sig verify ~/keys/ward3.pub discharge.txt`'],
          solution: 'sig sign ~/keys/ward3.key discharge.txt\nsig verify ~/keys/ward3.pub discharge.txt',
          success: 'Signed with the private key, verified with the public one. Try `sig sign ~/keys/ward3.pub discharge.txt`: signing with a public key is impossible.',
        },
        {
          id: 'roles',
          title: 'Which key does what?',
          mode: 'report',
          learn: [
            'A common myth says a signature is "encryption with the private key". It is not: signing and verifying are their own operations, and the document is not encrypted at all.',
            'Two jobs, two different key uses: to **sign**, you need something only you have. To **verify**, everybody needs something they can get.',
          ],
          example: { code: 'discharge.txt       readable by anyone who gets it\ndischarge.txt.sig   signer: Dr. Lang, Ward 3\n                    signature: 0b3f…', file: 'what the receiver gets' },
          task: 'Sort out the roles.',
          fields: [
            { id: 'sign', type: 'select', label: 'Dr. Lang creates the signature with …', options: [{ v: 'priv', t: 'her private key' }, { v: 'pub', t: 'her public key' }, { v: 'recv', t: 'the receiver’s public key' }] },
            { id: 'verify', type: 'select', label: 'The receiving hospital checks it with …', options: [{ v: 'pub', t: 'Dr. Lang’s public key' }, { v: 'priv', t: 'Dr. Lang’s private key' }, { v: 'own', t: 'its own private key' }] },
            { id: 'hidden', type: 'select', label: 'Can someone who intercepts the letter read it?', options: [{ v: 'yes', t: 'yes, the signature does not hide the content' }, { v: 'no', t: 'no, the signature encrypts it' }] },
          ],
          verify: v => {
            if (v.sign !== 'priv') return { ok: false, msg: 'Only something that nobody else has can prove that it was Dr. Lang: her private key.' };
            if (v.verify !== 'pub') return { ok: false, partial: true, msg: 'The receiver never has Dr. Lang’s private key, and its own key has nothing to do with her signature. It uses her public key.' };
            if (v.hidden !== 'yes') return { ok: false, partial: true, msg: 'You signed discharge.txt and it is still plain text: `cat discharge.txt`. For secrecy, the letter must be encrypted as well, for example by TLS on the way.' };
            return { ok: true, msg: 'Private key signs, public key verifies, the content stays readable. Signatures give integrity and origin; encryption gives secrecy. TLS uses both.' };
          },
          hints: ['What did you use in the previous step for sig sign, and for sig verify?', 'Run `cat ~/letters/discharge.txt`.'],
          solution: 'sign: her private key\nverify: her public key\nreadable: yes, a signature does not encrypt',
          success: 'Roles sorted.',
        },
        {
          id: 'chain',
          title: 'Follow a chain of trust',
          learn: [
            'How do you know that a public key really belongs to portal.example.org? A **certificate** says so, signed by a certificate authority (**CA**). That CA’s certificate is signed by a **root CA** whose certificate is already in the **trust store**.',
            '`chain HOST` checks the certificates a server sent: each signature, the dates, the name.',
          ],
          example: { cmd: 'chain portal.example.org', out: 'certificates for portal.example.org from ~/certs/portal.example.org.crt\n1  portal.example.org           signed by Example Hospital Issuing CA  signature ok\n   for portal.example.org, www.portal.example.org, valid 2026-09-01 to 2031-08-31\n2  Example Hospital Issuing CA  signed by Example Hospital Root CA     signature ok\n   valid 2025-01-01 to 2032-12-31\n   Example Hospital Root CA     in the trust store\nresult: trusted for portal.example.org', note: 'Three links: server certificate, intermediate CA, root.' },
          task: 'Check the certificates of the external lab, **lab.example.org**.',
          check: { output: 'lines', expect: 'chain lab.example.org' },
          diagnose: [
            { when: { stdout: /for portal\.example\.org/ }, msg: 'That is the portal from the example. Check lab.example.org.' },
            { when: { stdout: /results\.example\.org/ }, msg: 'That is another server. The task asks for lab.example.org.' },
          ],
          hints: ['Replace the host name of the example.', '`chain lab.example.org`'],
          solution: 'chain lab.example.org',
          success: 'Trusted, through a different CA: Demo Trust TLS CA and Demo Trust Root. A browser trusts many roots, and each can vouch for any name. Real server certificates last at most 200 days since March 2026; these practice ones last longer so that the practical keeps working.',
        },
        {
          id: 'warn',
          title: 'Four broken chains',
          mode: 'report',
          learn: [
            'A browser shows the padlock only if **every** check passes: each signature matches, every certificate is within its dates, the name matches the address, and the chain ends at a root in the trust store.',
            'Run `chain` for each case below and read the line **result**.',
          ],
          example: { code: 'result: trusted for portal.example.org\nresult: NOT trusted: <the first check that failed>', file: 'the last line of chain' },
          task: 'Why is each of these not trusted?',
          fields: WARN.map(w => ({ id: w.id, type: 'select', label: w.label, options: REASONS })),
          verify: v => {
            const bad = WARN.filter(w => v[w.id] !== w.want);
            if (!bad.length) return { ok: true, msg: 'Expired, wrong name, changed after signing, unknown issuer: four different failures, one rule. The browser stops at the first one, and so should you: never click through such a warning on a patient portal.' };
            const b = bad[0];
            if (v[b.id] === 'ok') return { ok: false, partial: bad.length === 1, msg: `Look at the last line of ${b.label.replace(/`/g, '')}: it says NOT trusted.` };
            return { ok: false, partial: bad.length === 1, msg: b.why };
          },
          hints: ['Run each command. The text after "NOT trusted:" names the reason.', 'A signature that does not match the key means the content changed after signing.'],
          solution: WARN.map(w => `${w.label.replace(/`/g, '')}: ${REASONS.find(r => r.v === w.want).t}`).join('\n'),
          success: 'Warnings understood.',
        },
      ],
      quiz: [
        {
          q: 'Mallory runs the café Wi-Fi and answers for portal.example.org with her own certificate. What stops her?',
          options: [
            { t: 'Her certificate is not signed by a CA in the trust store, so the browser warns', correct: true, why: 'She cannot get a trusted CA to sign portal.example.org for her, and without the portal’s private key she cannot pass CertificateVerify.' },
            { t: 'Nothing, the Diffie-Hellman exchange still works', why: 'It works, but with Mallory. The certificate check is exactly what detects her.' },
            { t: 'The SHA-256 of the page', why: 'Mallory can compute hashes too.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'What does a signature give that HMAC does not?',
          options: [
            { t: 'Anyone with the public key can verify it, but only the owner of the private key can create it', correct: true, why: 'With HMAC, both sides hold the same key and could each have produced the tag. With signatures, no shared secret is needed.' },
            { t: 'Secrecy of the document', why: 'Neither HMAC nor a signature hides the content.' },
            { t: 'A shorter check value', why: 'Length is not the point; who can create it is.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'tls',
      title: 'Delivered: the TLS handshake',
      minutes: 14,
      goal: 'Watch a handshake that combines key exchange, certificate and signature, then find out what an eavesdropper sees and where patient data is readable.',
      steps: [
        {
          id: 'handshake',
          title: 'Watch the handshake',
          learn: [
            '`tlsget URL` fetches an https:// address like curl, using ward-TLS: the real steps of **TLS 1.3** with toy key sizes. With `-v` it shows the handshake.',
            'Look for what you know: **key shares** (Diffie-Hellman), the **Certificate** and its chain, **CertificateVerify** (the server signs the handshake with its private key), and **Finished**.',
          ],
          example: { cmd: `tlsget ${U}/api/patients/P001`, out: '{"id":"P001","name":"Mara Weber","ward":3,"room":12}', note: 'Without -v you only see the answer.' },
          task: 'Fetch `/api/patients/P003` and show the handshake.',
          check: { output: 'names', expect: `tlsget ${U}/api/patients/P003; echo ClientHello ServerHello CertificateVerify Finished` },
          diagnose: [
            { when: { stdout: /^\{"id"/ }, msg: 'Only the answer. Add `-v` to see the handshake.' },
            { when: { stdout: /P001/ }, msg: 'That is P001 from the example. Ask for P003.' },
            { when: { command: /http:\/\// }, msg: 'tlsget only speaks https://.' },
          ],
          hints: ['Put `-v` after tlsget and change the patient.', `\`tlsget -v ${U}/api/patients/P003\``],
          solution: `tlsget -v ${U}/api/patients/P003`,
          success: 'Key shares first, then everything encrypted: certificate, signature over the handshake, Finished. Only then the GET. Run it again: the key shares change every time, so every connection gets fresh keys.',
        },
        {
          id: 'wire',
          title: 'What travels on the wire?',
          learn: [
            '`sniff COMMAND` from Practical 06 shows the content of every packet as text; unreadable bytes become dots.',
            'Behind 192.0.2.80, the **edge server** ends TLS and forwards the request as plain HTTP to an application server on 127.0.0.1:8001 or 8002. That inner hop shows up too.',
          ],
          example: { cmd: 'sniff curl -s http://portal.example.org/', out: '--- 192.168.1.10:47734 > 192.0.2.80:80  (82 bytes)\nGET / HTTP/1.1\nHost: portal.example.org\nUser-Agent: curl/8.10.1\nAccept: */*\n--- 192.0.2.80:80 > 192.168.1.10:47734  (204 bytes)\nHTTP/1.1 301 Moved Permanently\nServer: portal-edge\nLocation: https://portal.example.org/\nContent-Type: text/plain\nContent-Length: 39\nConnection: close\n\nMoved to https://portal.example.org/', note: 'Plain http:// only gets a redirect to https://, and both are readable.', volatile: 'numbers' },
          task: 'Sniff `tlsget https://portal.example.org/api/patients/P003`. Find P003’s name: on which hop is it readable?',
          setup: LB,
          check: { output: 'names', expect: "echo 'ClientHello sni=portal.example.org X-Forwarded-For: 192.168.1.10' '{\"id\":\"P003\",\"name\":\"Jonas'" },
          diagnose: [
            { when: { stdout: /301 Moved/ }, msg: 'That is the plain http:// request from the example. Sniff tlsget with https://.' },
            { when: { stdout: /^\{"id"/ }, msg: 'That is only the answer. Put `sniff` in front of the tlsget command.' },
            { when: { stdout: /P00[12]/ }, msg: 'Another patient. The task asks for P003.' },
          ],
          hints: ['Put `sniff` in front of the tlsget command.', `\`sniff tlsget ${U}/api/patients/P003\``],
          solution: `sniff tlsget ${U}/api/patients/P003`,
          success: 'Port 443: dots, except the ClientHello with the server name. Port 8001: the GET line, an X-Forwarded-For header and Jonas Berg in plain text. TLS protects the way to the edge, not what happens behind it.',
        },
        {
          id: 'readable',
          title: 'Where is patient data readable?',
          mode: 'report',
          learn: [
            'TLS protects data **in transit** between its two endpoints. With a reverse proxy, the endpoint is the edge server, not the application.',
            'Behind it, the operator decides: plain HTTP on a trusted internal hop, or a new TLS connection to every application server. Hospitals with patient data should prefer encryption on every hop.',
          ],
          example: { code: 'laptop ══TLS══▶ edge 192.0.2.80:443 ── HTTP ──▶ app1 127.0.0.1:8001\n         encrypted          decrypts here          plain on this hop', file: 'the path of one request' },
          task: 'Is P003’s name readable at each place? Use what sniff showed you.',
          fields: PLACES.map(p => ({ id: p.id, type: 'select', label: p.label, options: [{ v: 'yes', t: 'readable' }, { v: 'no', t: 'not readable' }] })),
          verify: v => {
            const bad = PLACES.filter(p => v[p.id] !== p.want);
            if (!bad.length) return { ok: true, msg: 'Encrypted only between laptop and edge. Readable in the edge, on the inner hop and in the application. That is why those machines and hops need protection of their own: access rights, internal TLS, logging.' };
            return { ok: false, partial: bad.length === 1, msg: bad[0].why };
          },
          hints: ['On which port did sniff show dots, and on which plain text?', 'Who has to read the path to choose app1 or app2?'],
          solution: PLACES.map(p => `${p.label}: ${p.want === 'yes' ? 'readable' : 'not readable'}`).join('\n'),
          success: 'Readable places found.',
        },
        {
          id: 'observer',
          title: 'What the café Wi-Fi still sees',
          mode: 'report',
          learn: [
            'Even with HTTPS, a network observer sees **metadata**: IP addresses and ports (the packets need them), sizes and timing, usually the DNS query, and the server name in the ClientHello (**SNI**).',
            '**Encrypted Client Hello** (ECH) can hide the SNI, and encrypted DNS can hide the query, where both sides support them. The path, headers and content are always encrypted.',
          ],
          example: { code: '--- 192.168.1.10:44980 > 192.0.2.80:443  (71 bytes)\nClientHello ward-tls/1 sni=portal.example.org share=1532907751\n--- 192.0.2.80:443 > 192.168.1.10:44980  (695 bytes)\nServerHello ward-tls/1 share=884019455\n....c....M....?.,3...A.!..+...OHs.wc', file: 'the start of your sniff, port 443' },
          task: 'You open `https://portal.example.org/api/patients/P003` in a café without ECH. What can the Wi-Fi owner see? Tick all that apply.',
          fields: [{ id: 'seen', type: 'choice', multi: true, label: 'Visible to the Wi-Fi owner', options: SEEN.map(s => ({ v: s.v, t: s.t })) }],
          verify: v => {
            const got = picked(v.seen);
            const wrongIn = SEEN.filter(s => !s.seen && got.includes(s.v));
            const missing = SEEN.filter(s => s.seen && !got.includes(s.v));
            if (wrongIn.length) return { ok: false, partial: true, msg: `${wrongIn[0].t.replace(/^the /, 'The ')} travels inside the encrypted records: only dots on port 443.` };
            if (missing.length) {
              const m = missing[0].v;
              return { ok: false, partial: true, msg: m === 'sni' ? 'Look at the first packet: the ClientHello names portal.example.org in plain text. Only ECH hides it.' : m === 'size' ? 'Packet sizes and times are always visible: sniff printed the byte count of every packet.' : 'Routers need IP addresses and ports to deliver the packets, so they are never encrypted.' };
            }
            return { ok: true, msg: 'The observer knows that this laptop talked to portal.example.org, when, and how much. Not which patient, and not what. For a hospital portal, even that can be sensitive, which is why ECH and encrypted DNS exist.' };
          },
          hints: ['What did sniff show in plain text on port 443?', 'IP header and TCP header are outside the TLS records.'],
          solution: 'visible: IP address, port 443, server name (SNI, without ECH), sizes and timing\nencrypted: path, headers, cookies, patient data',
          success: 'Metadata understood.',
        },
      ],
      quiz: [
        {
          q: 'Why does the server sign the handshake (CertificateVerify) and not only send its certificate?',
          options: [
            { t: 'Anyone can copy a certificate; only the owner of the private key can sign this particular handshake', correct: true, why: 'Certificates are public. The signature over the key shares proves possession of the key and stops Mallory from swapping them.' },
            { t: 'To encrypt the certificate', why: 'Encryption comes from the handshake keys, not from the signature.' },
            { t: 'To make the handshake faster', why: 'A signature costs time; it is there for authentication.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'Where does the key that encrypts the GET request come from?',
          options: [
            { t: 'From the Diffie-Hellman key shares in ClientHello and ServerHello', correct: true, why: 'Both sides derive it from the shared secret. It never travelled.' },
            { t: 'From the certificate’s public key', why: 'In TLS 1.3 that key only signs; the session keys come from the key exchange.' },
            { t: 'From a password typed by the user', why: 'TLS needs no password from the user.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'scale',
      title: 'Behind the endpoint: load balancing',
      minutes: 14,
      goal: 'See a load balancer share requests, survive a crashed server, pass on the client address, and break a login that lives on one server only.',
      steps: [
        {
          id: 'rr',
          title: 'Round robin',
          setup: LB,
          learn: [
            'One address, several machines: the edge server is also a **load balancer**. It hands requests to app1 and app2 in turn, **round robin**.',
            '`tlsget -i` shows the response headers too. Each application server names itself in `X-Served-By`.',
          ],
          example: { cmd: `tlsget -i ${U}/api/health`, out: 'HTTP/1.1 200 OK\nServer: portal-app\nX-Served-By: app1\nContent-Type: application/json\nContent-Length: 32\nConnection: close\n\n{"status":"up","server":"app1"}', note: 'This request went to app1.' },
          task: 'Send **three** requests to `/api/health` in a loop and print only the `X-Served-By` lines.',
          check: { output: 'lines', expect: "printf 'X-Served-By: app1\\nX-Served-By: app2\\nX-Served-By: app1\\n'" },
          diagnose: [
            { when: { stdoutLines: 1 }, msg: 'One request. Put it in a loop: `for i in 1 2 3; do … ; done`.' },
            { when: { stdout: /HTTP\/1\.1/ }, msg: 'All headers. Keep only X-Served-By: `| grep X-Served-By` inside the loop.' },
            { when: { stdout: /^X-Served-By: app2/ }, msg: 'The turn did not start at app1: an earlier request moved it on. Click Reset exercise and run the loop alone.' },
          ],
          hints: ['for i in 1 2 3; do … ; done', `\`for i in 1 2 3; do tlsget -i ${U}/api/health | grep X-Served-By; done\``],
          solution: `for i in 1 2 3; do tlsget -i ${U}/api/health | grep X-Served-By; done`,
          success: 'app1, app2, app1. Twice the capacity, and the client never noticed: it always talked to 192.0.2.80.',
        },
        {
          id: 'down',
          title: 'A server crashes',
          setup: LB,
          learn: [
            'Before forwarding, the edge server makes a **health check**: can it connect at all? If not, it skips that server and logs it in `/var/log/edge.log`.',
            'The application servers run as your user here, so you can stop one with `kill PID`. Like many servers, each wrote its process number to a file: `/run/portal/app2.pid`.',
          ],
          example: { cmd: 'ps | grep app.lua', out: '  313 student  socat -t 10 TCP-LISTEN:8001,bind=127.0.0.1,fork,reuseaddr EXEC:lua /srv/portal/app.lua app1\n  317 student  socat -t 10 TCP-LISTEN:8002,bind=127.0.0.1,fork,reuseaddr EXEC:lua /srv/portal/app.lua app2\n  350 student  grep app.lua', note: 'The first column is the PID. Your numbers may differ.', volatile: 'numbers' },
          task: 'Stop **app2**, send two requests to `/api/health`, then print the lines of the edge log that mention app2.',
          check: { output: 'names', expect: "echo app2 127.0.0.1:8002 is down, skipped" },
          diagnose: [
            { when: { stdout: /-> app2 200/ }, msg: 'app2 still answered. Stop it first: `kill $(cat /run/portal/app2.pid)`.' },
            { when: { stdout: /^$/ }, msg: 'No line with app2. After the kill, send two requests so that app2 gets its turn, then `grep app2 /var/log/edge.log`.' },
          ],
          hints: ['`kill $(cat /run/portal/app2.pid)` stops app2. Then two tlsget, then grep.', `\`kill $(cat /run/portal/app2.pid); tlsget ${U}/api/health; tlsget ${U}/api/health; grep app2 /var/log/edge.log\``],
          solution: `kill $(cat /run/portal/app2.pid)\ntlsget ${U}/api/health; tlsget ${U}/api/health\ngrep app2 /var/log/edge.log`,
          success: 'The health check skipped app2 and app1 answered both requests. Users saw no error, only a little less capacity. Reset exercise brings app2 back.',
        },
        {
          id: 'xff',
          title: 'Who is the client?',
          setup: LB,
          learn: [
            'The application servers never see the laptop: every connection comes from the edge server, **127.0.0.1**. To keep the real address, the edge adds the header **X-Forwarded-For**.',
            'Each application server logs both: `from` the connection, `for` the client in the header.',
          ],
          example: { cmd: `tlsget ${U}/api/health; tail -n 1 /var/log/edge.log`, out: '{"status":"up","server":"app1"}\n17:15:04 192.168.1.10 GET /api/health -> app1 200', note: 'The edge log: time, client, request, which server answered.', volatile: 'numbers' },
          task: 'Request `/api/patients/P001`, then print the last line of **both** application logs, `/var/log/portal/app1.log` and `app2.log`.',
          check: { output: 'names', expect: "echo from 127.0.0.1 for 192.168.1.10 GET /api/patients/P001 200" },
          diagnose: [
            { when: { stdout: /-> app\d/ }, msg: 'That is the edge log. The task asks for the application logs in /var/log/portal.' },
            { when: { stdout: /^\{"id"/ }, msg: 'Only the answer. Add `; tail -n 1 /var/log/portal/app1.log /var/log/portal/app2.log`.' },
          ],
          hints: ['tail accepts several files: `tail -n 1 FILE1 FILE2`.', `\`tlsget ${U}/api/patients/P001; tail -n 1 /var/log/portal/app1.log /var/log/portal/app2.log\``],
          solution: `tlsget ${U}/api/patients/P001; tail -n 1 /var/log/portal/app1.log /var/log/portal/app2.log`,
          success: 'from 127.0.0.1 for 192.168.1.10: the application only knows the client from a header. Trust it only when it was set by your own proxy, because any client can send such a header too.',
        },
        {
          id: 'sticky',
          title: 'A login that gets lost',
          setup: LB,
          learn: [
            'After a login, the server sets a **session cookie** and remembers the session. `tlsget -c ~/jar` keeps cookies in a file, like a browser.',
            'Here each application server keeps its sessions in its **own** memory. What happens when the next request goes to the other one?',
          ],
          example: { cmd: `tlsget -c ~/jar -d user=lang ${U}/api/login`, out: '{"user":"lang","loggedIn":true}', note: '-d sends data with POST. The cookie is now in ~/jar.' },
          task: 'Log in as `lang` with a cookie file, then ask `/api/me` **twice** with the same cookie file.',
          check: { output: 'lines', expect: `printf '%s\\n' '{"user":"lang","loggedIn":true}' '{"error":"not logged in"}' '{"user":"lang"}'` },
          diagnose: [
            { when: { stdoutLines: 1 }, msg: 'One answer. Log in, then ask /api/me twice: three tlsget commands.' },
            { when: { stdout: /not logged in"\}\n\{"error":"not logged in/ }, msg: 'Both /api/me requests failed. Did you use the same cookie file (-c ~/jar) for login and /api/me?' },
          ],
          hints: ['Three commands with `-c ~/jar`: login with `-d user=lang`, then twice /api/me.', `\`tlsget -c ~/jar -d user=lang ${U}/api/login; tlsget -c ~/jar ${U}/api/me; tlsget -c ~/jar ${U}/api/me\``],
          solution: `tlsget -c ~/jar -d user=lang ${U}/api/login\ntlsget -c ~/jar ${U}/api/me\ntlsget -c ~/jar ${U}/api/me`,
          success: 'Logged in, then "not logged in", then logged in again: login on app1, first /api/me on app2, which knows nothing about the session, the second on app1 again.',
        },
        {
          id: 'fix',
          title: 'Fix the lost login',
          mode: 'report',
          learn: [
            'A server that keeps sessions in its own memory is **stateful**. Behind a load balancer that is a problem, but there are several fixes.',
            'Stateless application servers are the cleanest and scale best, but they are not the only option: **sticky sessions** at the load balancer work too, at the price of losing logins when that server fails.',
          ],
          example: { code: 'login     → app1   session stored on app1\n/api/me   → app2   401 not logged in\n/api/me   → app1   200', file: 'what you just saw' },
          task: 'Which changes would fix the lost login? Tick all that work.',
          fields: [{ id: 'fix', type: 'choice', multi: true, label: 'Working fixes', options: FIXES.map(f => ({ v: f.v, t: f.t })) }],
          verify: v => {
            const got = picked(v.fix);
            const wrong = FIXES.filter(f => !f.ok && got.includes(f.v));
            if (wrong.length) return { ok: false, partial: true, msg: wrong[0].v === 'bigger' ? 'A bigger app1 does not help: app2 still does not know the session.' : 'TLS was fine all along. The problem is where the session is stored.' };
            const miss = FIXES.filter(f => f.ok && !got.includes(f.v));
            if (miss.length) return { ok: false, partial: true, msg: miss[0].v === 'sticky' ? 'Sticky sessions work too: if every request of a session goes to app1, app2 never needs to know it.' : miss[0].v === 'shared' ? 'A shared store works: both servers look up the same sessions (often a database or a cache like Redis).' : 'A signed token works: the server checks the signature instead of looking anything up, so any server can answer.' };
            return { ok: true, msg: 'Three fixes, three trade-offs: sticky is simple but ties users to one server; a shared store adds a component; signed tokens make the servers stateless, as Lecture 8 recommends.' };
          },
          hints: ['Where does the problem come from: computing power, encryption, or where the session lives?', 'Every fix that lets the right server know the session works.'],
          solution: 'works: sticky sessions, a shared session store, a signed token (stateless)\ndoes not help: a bigger app1, a stronger TLS key',
          success: 'Sessions and scaling connected.',
        },
      ],
      quiz: [
        {
          q: 'app2 crashes. Why did nobody notice in your test?',
          options: [
            { t: 'The load balancer’s health check skipped app2 and sent everything to app1', correct: true, why: 'Redundancy plus health checks: one server may fail without an outage.' },
            { t: 'TLS restarted app2', why: 'TLS ends at the edge and knows nothing about the application servers.' },
            { t: 'The browser cached the answers', why: 'Every tlsget sent a new request; app1 answered them.' },
          ],
        },
        {
          review: 'Review from chapter 5',
          q: 'The edge server forwards to app1 over plain HTTP. What does that mean for patient data?',
          options: [
            { t: 'It is readable on that hop, so the hop must be protected or encrypted again', correct: true, why: 'TLS ended at the edge. sniff showed the JSON in plain text on port 8001.' },
            { t: 'Nothing, TLS protects the data all the way to the database', why: 'TLS protects one connection, between its two endpoints.' },
            { t: 'The data is still encrypted with the client’s key', why: 'The edge decrypted it to read the path.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 7
    {
      id: 'laptop',
      title: 'Your own laptop: a real TLS 1.3 handshake',
      minutes: 8,
      goal: 'Look at a real handshake and a real certificate chain, and compare them with the teaching model.',
      steps: [
        {
          id: 'real',
          title: 'A real handshake with curl -v',
          mode: 'report',
          where: 'laptop',
          learn: [
            'Your laptop speaks real TLS. `curl -v` shows the handshake: the TLS version, the cipher, and on many systems the key exchange group, often **X25519**.',
            'In the browser, the icon left of the address opens the certificate viewer, which shows the whole chain up to the root.',
          ],
          commands: {
            Windows: ['curl.exe -v https://www.who.int -o NUL', 'then the padlock or settings icon in the browser: Certificate'],
            macOS: ['curl -v https://www.who.int -o /dev/null', 'then the padlock or settings icon in the browser: Certificate'],
            Linux: ['curl -v https://www.who.int -o /dev/null', 'then the padlock or settings icon in the browser: Certificate'],
          },
          example: { code: '* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519 / RSASSA-PSS\n* Server certificate:\n*  subject: CN=www.example.net\n*  issuer: C=US; O=Some CA Inc; CN=Some CA TLS 2026\n\nbrowser certificate viewer:\n  Some Root CA  >  Some CA TLS 2026  >  www.example.net', file: 'curl -v on Linux and a browser’s chain view, names replaced' },
          task: 'Open **https://www.who.int** (or another site you use) with curl and in the browser. Which TLS version was used, how many certificates does the browser show in the chain, and what is the root called?',
          fields: [
            { id: 'version', type: 'select', label: 'TLS version', options: [{ v: '1.3', t: 'TLSv1.3' }, { v: '1.2', t: 'TLSv1.2' }, { v: 'none', t: 'curl did not show it (Windows)' }] },
            { id: 'count', type: 'number', label: 'Certificates in the chain, root included' },
            { id: 'root', type: 'text', label: 'Name of the root certificate' },
          ],
          verify: (v, ctx) => {
            const n = ctx.number(v.count), root = String(v.root || '').trim();
            if (!v.version) return { ok: false, msg: 'Choose the TLS version from the line SSL connection using.' };
            if (n == null) return { ok: false, msg: 'Count the certificates in the browser’s chain view, root included, and enter a whole number.' };
            if (n < 2) return { ok: false, msg: 'A server certificate alone is not a chain: there is always at least the CA that signed it. Look at the hierarchy in the certificate viewer.' };
            if (n > 5) return { ok: false, msg: 'Chains are short, usually three certificates. Count only one path from the server up to the root.' };
            if (root.length < 3) return { ok: false, partial: true, msg: 'Enter the name of the top certificate in the chain view, the root CA.' };
            if (/who\.int|example\.(org|net|com)/i.test(root)) return { ok: false, partial: true, msg: 'That is the website’s own name, the bottom of the chain. The root is at the top.' };
            const ver = v.version === '1.3' ? 'TLS 1.3, the same version the teaching model imitates' : v.version === '1.2' ? 'TLS 1.2, still allowed but older: the certificate travels unencrypted there' : 'Windows curl often hides the version; the browser’s security panel shows it';
            return { ok: true, msg: `${ver}. ${n} certificates up to ${root}, which your operating system or browser ships in its trust store, just like /etc/ward-trust in the practice laptop.` };
          },
          hints: ['curl: the line starting with "SSL connection using". Browser: icon left of the address, then the certificate details.', 'The root is the top entry of the hierarchy.'],
          solution: 'for example: TLSv1.3, 3 certificates, a root such as "ISRG Root X1" or "DigiCert Global Root G2"\n(your values depend on the site and the system)',
          success: 'Real handshake inspected.',
        },
        {
          id: 'compare',
          title: 'Teaching model and real TLS',
          mode: 'report',
          learn: [
            'ward-TLS copied the **structure** of TLS 1.3: key shares, encrypted certificate, CertificateVerify, Finished, encrypted records with tags.',
            'It is not secure: its numbers have 31 bits, where real TLS uses curves like X25519 with about 2^255 elements and keys of 128 or 256 bits for AES. Real TLS also has many details the model leaves out.',
          ],
          example: { code: 'ward-TLS:   key share 1532907751                 (31 bits)\nreal TLS:   X25519 key share, 32 bytes           (255 bits)', file: 'the same step, two sizes' },
          task: 'Which statements are true for **both** ward-TLS and real TLS 1.3? Tick all.',
          fields: [{ id: 'same', type: 'choice', multi: true, label: 'True for both', options: COMPARE.map(c => ({ v: c.v, t: c.t })) }],
          verify: v => {
            const got = picked(v.same);
            if (got.includes('size')) return { ok: false, partial: true, msg: 'The key sizes are exactly what the model gets wrong on purpose: 31 bits fall to a loop, 255 bits do not.' };
            const miss = COMPARE.filter(c => c.ok && !got.includes(c.v));
            if (miss.length) return { ok: false, partial: true, msg: `This one holds for both: ${miss[0].t.charAt(0).toLowerCase() + miss[0].t.slice(1)}.` };
            return { ok: true, msg: 'Same steps, different strength. If you can read curl -v now, you can explain what your browser does in the first milliseconds of every HTTPS connection.' };
          },
          hints: ['Look again at your tlsget -v output and the curl -v output.', 'Only one statement is about sizes.'],
          solution: 'true for both: key shares, certificate and CertificateVerify, encryption after ServerHello, readable SNI without ECH\nnot true: the key sizes',
          success: 'Model and reality compared.',
        },
      ],
      quiz: [
        {
          q: 'Where does your browser’s list of trusted root CAs come from?',
          options: [
            { t: 'It ships with the operating system or the browser and is updated with them', correct: true, why: 'Like /etc/ward-trust in the practice laptop. Adding a root there means trusting everything it signs.' },
            { t: 'Every website sends its root along', why: 'A root a website sends would prove nothing: anyone can create one, like FreeWiFi Gateway CA.' },
            { t: 'From DNS', why: 'DNS gives addresses, not trust.' },
          ],
        },
        {
          review: 'Review from chapter 4',
          q: 'The chain ends at a root certificate that signed itself. Why is that acceptable?',
          options: [
            { t: 'Because that root is already in the trust store; its self-signature is not what makes it trusted', correct: true, why: 'Trust in roots is decided beforehand, by the browser or system vendor. The café’s self-signed root failed exactly because it was not there.' },
            { t: 'Because self-signed certificates are always trusted', why: 'The café Wi-Fi’s root signed itself too and was rejected.' },
            { t: 'Because the root certificate is encrypted', why: 'Certificates are public documents; nothing in them is encrypted.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 8
    {
      id: 'challenge',
      title: 'Mini challenge: the security report',
      minutes: 8,
      goal: 'Collect four findings in one report, with less help.',
      steps: [
        {
          id: 'report',
          title: 'Write the security report',
          setup: 'rm -rf ~/reports',
          learn: [
            'The hospital’s security officer wants a short report, one `key=value` per line, without spaces.',
            'You found most values today: the manipulated result, the report with the broken signature, and the client address that the application servers see in a header. One value is new: a Diffie-Hellman secret with p = 23 and g = 5.',
          ],
          example: { cmd: "echo secret=$(echo '19^6 % 23' | bc)", out: 'secret=2', note: '`$( )` puts the output of a command into the line.' },
          task: 'Create `~/reports/security.txt` with exactly these keys: `tampered` (the lab result whose SHA-256 did not match), `bad_signature` (the signed report that failed), `secret` (the shared secret when Alice’s secret is **9** and Bob sends **19**) and `forwarded_for` (the client address in X-Forwarded-For).',
          check: { state: REPORT_CHECK },
          reasons: {
            MISSING: 'There is no `~/reports/security.txt` yet. Create the folder with `mkdir -p ~/reports`, then write the lines with `echo ... >` and `>>`.',
            TAMPERED: 'The line `tampered=…` is missing or wrong. Chapter 2: the file name that sha256sum -c marked FAILED, for example P00X.txt.',
            SIGNATURE: 'The line `bad_signature=…` is missing or wrong. Chapter 4: the file name of the report with the BAD signature.',
            SECRET: 'The line `secret=…` is missing or wrong. Alice raises Bob’s value to her own secret: 19^9 mod 23.',
            XFF: 'The line `forwarded_for=…` is missing or wrong. Chapter 6: the address after "for" in the application log.',
            EXTRA: 'All four values are right, but the file has more than four lines. Keep only the four `key=value` lines.',
          },
          hints: ['`mkdir -p ~/reports`, then `echo tampered=… > ~/reports/security.txt` and `>>` for the other lines.', "The secret: `echo '19^9 % 23' | bc`."],
          solution: "mkdir -p ~/reports\necho tampered=P002.txt > ~/reports/security.txt\necho bad_signature=report-P003.txt >> ~/reports/security.txt\necho secret=$(echo '19^9 % 23' | bc) >> ~/reports/security.txt\necho forwarded_for=192.168.1.10 >> ~/reports/security.txt",
          success: 'Report complete: one change caught by a hash, one by a signature, one secret agreed in public, and the client address that only a header carries past the proxy.',
        },
      ],
      quiz: [
        {
          q: 'A lab result must stay secret on the way **and** provably come from the lab. What do you need?',
          options: [
            { t: 'Encryption for secrecy and a signature (or a MAC) for integrity and origin', correct: true, why: 'Two different goals, two tools. TLS combines them for the connection; a signature also protects the document after it arrived.' },
            { t: 'A SHA-256 is enough for both', why: 'A hash neither hides anything nor proves who made it.' },
            { t: 'A signature alone', why: 'A signature leaves the content readable.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'Why are 25 Caesar keys hopeless and 2^128 AES keys fine, although both algorithms are known?',
          options: [
            { t: 'Security comes from the number of possible keys; 2^128 cannot be tried out', correct: true, why: 'Kerckhoffs’s principle: the algorithm is public, the key space must be too large for brute force.' },
            { t: 'AES is kept secret', why: 'AES is a public standard.' },
            { t: 'Caesar does not use a key', why: 'It does: the shift is the key. There are just too few.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['caesar N < FILE', 'shift every letter by N: encrypt, or decrypt with -N (course program)'],
    ['for k in $(seq 1 25); do …; done', 'run a command for every value: brute force'],
    ["echo -n 'text' | sha256sum", 'the SHA-256 fingerprint of a text, without newline'],
    ['sha256sum -c SHA256SUMS', 'check files against a list of fingerprints: OK or FAILED'],
    ['hmac KEYFILE FILE', 'HMAC-SHA256 tag: a fingerprint only key holders can compute'],
    ["echo '5^15 % 23' | bc", 'compute with large powers and remainders: Diffie-Hellman by hand'],
    ['sig sign KEY FILE / sig verify PUB FILE', 'sign with the private key, verify with the public key'],
    ['chain HOST', 'check a certificate chain: signatures, dates, name, trust store'],
    ['tlsget -v -i -c JAR -d DATA URL', 'HTTPS with ward-TLS: show handshake and headers, keep cookies, POST'],
    ['sniff COMMAND', 'what an eavesdropper reads while COMMAND runs'],
    ['curl -v https://… -o /dev/null', 'on your own laptop: version, cipher and certificate of a real handshake'],
  ],

  done: {
    lead: 'You encrypted and broke a cipher, caught a manipulated lab result with a hash and an HMAC, agreed on a secret in public and played the eavesdropper, verified and created signatures, followed chains of trust, watched a TLS handshake, and found where patient data is readable behind a load balancer.',
    columns: ['Command', 'What it does'],
    recap: [
      '**Encryption** keeps data secret with a key; the algorithm is public, the key space must be huge. Symmetric ciphers need a shared key first.',
      '**Hashes** detect changes but have no key. **HMAC** adds a shared key; **signatures** use a private key to sign and a public key to verify, and do not encrypt.',
      '**Diffie-Hellman** gives both sides the same secret without sending it, but does not say who the partner is.',
      '**Certificates** bind a public key to a name; the chain must end at a root in the trust store, within its dates, for the right name.',
      '**TLS 1.3** combines all of it: key shares, certificate, CertificateVerify, Finished, encrypted records. Observers still see IP addresses, ports, sizes and usually the server name.',
      'Behind the address, a **reverse proxy** ends TLS and a **load balancer** shares the work. Data is readable there and on plain inner hops; sessions need sticky routing, a shared store or stateless tokens.',
    ],
  },
};
})();
