/*
 * Content for Practical 06 · Transport & the Web (Pillar II, week 2).
 *
 * Rendered by the same engine as Practicals 01 to 05 (course-app.js). Text fields support
 * `code` and **bold**.
 *
 * The browser Linux is again the laptop on Ward 3 (192.168.1.10/24, gateway 192.168.1.1, DNS
 * resolver on 127.0.0.1, as in Practical 05). This time the hospital's servers run inside the
 * laptop itself, and the text says so. `boot` (run once as root before the snapshot) gives the
 * loopback the extra address 192.0.2.80 and starts three tiny TCP servers with socat:
 *   192.0.2.80:80    the patient portal, an HTTP/1.1 server in Lua (fixtures/p06/portal.lua)
 *   192.0.2.80:25    a mail server that only sends its greeting
 *   127.0.0.1:5432   a "database" that only programs on this laptop can reach
 * Packets to 192.0.2.80 leave with the source 192.168.1.10, so captures look like traffic between
 * the laptop and a server. All patient data is fictional.
 * `capture COMMAND` (fixtures/p06) prints the TCP and UDP packets of a command, one line per
 * packet, with the TCP flags, sequence and acknowledgement numbers. `sniff COMMAND` prints the
 * readable content of the TCP packets, as an eavesdropper on the network would see it.
 *
 * The browser Linux has no TLS (curl without HTTPS, no openssl) and cannot lose packets on
 * purpose. HTTPS is therefore checked on the student's own laptop and by hand, loss and
 * retransmission by hand. Every example output of a shell step was produced by the browser Linux
 * and is re-checked by scripts/test_course_browser.cjs; report steps recompute every answer.
 *
 * Note: curl in the browser Linux was built without its cookie engine, so `-b` does nothing.
 * The cookie step sends the Cookie header by hand with -H, which shows what a browser does.
 */
(() => {
  // ---------------------------------------------------------------- the practice network
  const BOOT = [
    'hostname ward3-laptop',
    'sysctl -q -w net.ipv6.conf.all.disable_ipv6=1',
    'ip link set lo up',
    'ip link set eth0 up',
    'ip addr add 192.168.1.10/24 dev eth0',
    'ip route add default via 192.168.1.1 dev eth0',
    'arp -s 192.168.1.1 02:00:5e:00:01:01',
    // the hospital's server address lives on this laptop; its packets carry the laptop's eth0 address
    'ip addr add 192.0.2.80/32 dev lo',
    'ip route replace local 192.0.2.80 dev lo table local src 192.168.1.10',
    "printf 'portal.example.org 192.0.2.80\\nmail.example.org 192.0.2.80\\nlab.example.org 192.0.2.81\\n' > /etc/dnsd.conf",
    'dnsd -d -i 127.0.0.1 -c /etc/dnsd.conf -t 3600',
    "echo 'nameserver 127.0.0.1' > /tmp/resolv.conf",
    "printf '127.0.0.1\\tlocalhost\\n127.0.1.1\\tward3-laptop\\n' > /etc/hosts",
    // the patient portal: socat accepts each connection and runs portal.lua for it
    'mkdir -p /srv/portal /var/portal',
    'cp /home/student/.course/portal.lua /srv/portal/portal.lua',
    'rm -rf /home/student/.course',
    'chmod 777 /var/portal',
    "setsid socat TCP-LISTEN:80,bind=192.0.2.80,fork,reuseaddr EXEC:'lua /srv/portal/portal.lua' </dev/null >/dev/null 2>&1 &",
    // the mail server and the database only greet and close
    "printf '#!/bin/sh\\nprintf \"220 mail.example.org ESMTP ready\\\\r\\\\n\"\\n' > /srv/mail.sh",
    "printf '#!/bin/sh\\necho \"portal database: only for programs on this computer\"\\n' > /srv/db.sh",
    'chmod 755 /srv/mail.sh /srv/db.sh',
    'setsid socat TCP-LISTEN:25,bind=192.0.2.80,fork,reuseaddr EXEC:/srv/mail.sh </dev/null >/dev/null 2>&1 &',
    'setsid socat TCP-LISTEN:5432,bind=127.0.0.1,fork,reuseaddr EXEC:/srv/db.sh </dev/null >/dev/null 2>&1 &',
    "sysctl -q -w net.ipv4.ping_group_range='0 2147483647'",
    'chmod u+s /usr/bin/tcpdump',
    'sleep 1',
  ].join('\n');

  const URL = 'http://portal.example.org';
  const FRESH = 'rm -f /var/portal/*';
  const ONE_APPT = FRESH + "; echo '{\"id\":88,\"date\":\"2026-12-03\"}' > /var/portal/appointments; echo 89 > /var/portal/next";
  const LOGIN = FRESH + `; curl -s -d user=aydin ${URL}/login > /dev/null`;

  // ---------------------------------------------------------------- helpers for report steps
  const nums = s => (String(s || '').match(/\d+/g) || []).map(Number);
  const plus1 = n => (n + 1) % 4294967296;

  // Chapter 1: which port does each address use?
  const URLS = [
    { id: 'https', addr: 'https://portal.example.org/patients', port: 443, why: 'https without a port number means the standard port of HTTPS, 443.' },
    { id: 'lab', addr: 'http://lab.example.org:8080/results', port: 8080, why: 'The number after the colon names the port: 8080.' },
    { id: 'http', addr: 'http://portal.example.org/', port: 80, why: 'http without a port number means the standard port of HTTP, 80.' },
  ];

  // Chapter 3: TCP or UDP?
  const SERVICES = [
    { id: 'dns', label: 'A DNS lookup of portal.example.org', want: 'udp', why: 'One small question, one small answer: a handshake would take longer than the lookup itself.' },
    { id: 'pdf', label: 'Downloading a lab report as a PDF', want: 'tcp', why: 'A PDF with one missing byte is broken. Every byte must arrive, in order.' },
    { id: 'video', label: 'The live video of a video consultation', want: 'udp', why: 'A late video frame is useless. Better skip it than wait for a resend.' },
    { id: 'mail', label: 'Sending a discharge letter by e-mail', want: 'tcp', why: 'The letter must arrive complete. E-mail (SMTP, port 25) runs over TCP.' },
  ];
  const PROTO = [{ v: 'tcp', t: 'TCP' }, { v: 'udp', t: 'UDP' }];

  // Chapter 3: a lab report of 4,000 bytes in segments of 1,000 bytes, first sequence number 1
  const SIZE = 4000, MSS = 1000, ISN = 1;
  const SEQS = Array.from({ length: SIZE / MSS }, (_, i) => ISN + i * MSS);     // 1 1001 2001 3001
  const FINAL_ACK = ISN + SIZE;                                                   // 4001
  const DUP = SEQS[1];                                                            // 1001

  // Chapter 5: what the status code tells you
  const CODES = [
    { id: 'c201', code: '201 Created', req: 'POST /appointments', want: 'ok' },
    { id: 'c301', code: '301 Moved Permanently', req: 'GET /portal-old', want: 'moved' },
    { id: 'c401', code: '401 Unauthorized', req: 'GET /patients/12/notes', want: 'login' },
    { id: 'c403', code: '403 Forbidden', req: 'DELETE /appointments/88', want: 'forbidden' },
    { id: 'c404', code: '404 Not Found', req: 'GET /patients/99', want: 'address' },
    { id: 'c500', code: '500 Internal Server Error', req: 'GET /reports/q3', want: 'server' },
  ];
  const MEANING = [
    { v: 'ok', t: 'it worked' },
    { v: 'moved', t: 'it is elsewhere now, see Location' },
    { v: 'login', t: 'who are you? log in first' },
    { v: 'forbidden', t: 'I know you, but you may not do this' },
    { v: 'address', t: 'there is nothing at this address' },
    { v: 'server', t: 'the server failed, not you' },
  ];
  const MEAN_T = Object.fromEntries(MEANING.map(m => [m.v, m.t]));

  // Chapter 6: will the browser trust this connection?
  const CERTS = [
    { id: 'good', label: 'You open `https://portal.example.org`. The server shows a certificate for **portal.example.org**, signed by a CA your browser trusts, valid until March 2027.', want: 'ok' },
    { id: 'name', label: 'You open `https://telemed.example.org`. The server shows the same certificate, for **portal.example.org**.', want: 'name' },
    { id: 'expired', label: 'You open `https://lab.example.org`. Its certificate is for lab.example.org, signed by a trusted CA, but it **expired in June 2025**.', want: 'expired' },
    { id: 'self', label: 'You open `https://pacs.example.org`. Its certificate is for pacs.example.org, but it was signed by **Ward 3 Test CA**, which no browser knows.', want: 'issuer' },
    { id: 'plain', label: 'You open `http://portal.example.org` (without s).', want: 'plain' },
  ];
  const TRUST = [
    { v: 'ok', t: 'padlock: trusted, encrypted' },
    { v: 'name', t: 'warning: wrong name' },
    { v: 'expired', t: 'warning: expired' },
    { v: 'issuer', t: 'warning: unknown issuer' },
    { v: 'plain', t: 'no TLS at all: not encrypted, nothing checked' },
  ];

  // Chapter 7: the values of the web report, read from the practice laptop itself
  const CODE = p => `$(curl -s -o /dev/null -w '%{http_code}' ${URL}${p})`;
  const REPORT_CHECK = "f=~/reports/web.txt; s=$(netstat -tln | awk '$4 ~ /:80$/ {print $4}'); d=$(netstat -tln | awk '$4 ~ /^127\\./ {print $4}'); " +
    `n=${CODE('/patients/12/notes')}; o=${CODE('/portal-old')}; ` +
    "if [ ! -f $f ]; then echo MISSING; elif ! grep -qx \"server=$s\" $f; then echo SERVER; elif ! grep -qx \"database=$d\" $f; then echo DB; elif ! grep -qx \"notes=$n\" $f; then echo NOTES; elif ! grep -qx \"old=$o\" $f; then echo OLD; elif [ $(grep -c '' $f) != 4 ]; then echo EXTRA; else echo OK; fi";

window.PRACTICAL = {
  id: 'its4dh-p06',
  course: 'IT Systems for Digital Health Experts',
  title: 'Transport & the Web',
  number: 'Practical 06',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'ward3-laptop',
  // Sourced before every command: the course programs are on the PATH.
  prelude: 'PATH="$HOME/bin:$PATH"',
  boot: BOOT,
  files: [
    { path: 'bin/capture', url: 'fixtures/p06/capture', readOnly: true, exec: true },
    { path: 'bin/sniff', url: 'fixtures/p06/sniff', readOnly: true, exec: true },
    { path: '.course/portal.lua', url: 'fixtures/p06/portal.lua' },
  ],

  intro: {
    lead: 'Back on Ward 3. Last week this laptop found the patient portal at 192.0.2.80. Today you look one layer higher: which programs wait for connections, how TCP opens one, what the browser and the portal actually say to each other, and why that conversation must be encrypted.',
    steps: [
      ['Read', 'a short explanation and one example.'],
      ['Try', 'it yourself in the Linux laptop inside this page, on your own laptop, or by hand.'],
      ['Check', 'the result. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'The Linux in this page is the ward laptop on a practice network. To keep everything inside your browser, the patient portal, the mail server and the database run on this laptop too, at the portal’s address 192.0.2.80. All patient data is invented. Your progress is saved in this browser only.',
    demo: { cmd: 'hostname', out: 'ward3-laptop' },
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'ports',
      title: 'Who is listening?',
      minutes: 13,
      goal: 'Find out which programs wait for connections on which ports, and knock on a few doors.',
      steps: [
        {
          id: 'listen',
          title: 'Programs waiting at a port',
          learn: [
            'An IP address brings data to the right computer. A **port number** brings it to the right program on that computer. A server program **listens** on a port and waits.',
            '`netstat -tln` lists the TCP ports where a program listens: **t** for TCP, **l** for listening, **n** for numbers instead of names. `-u` instead of `-t` lists UDP.',
          ],
          example: { cmd: 'netstat -uln', out: 'Active Internet connections (only servers)\nProto Recv-Q Send-Q Local Address           Foreign Address         State\nudp        0      0 127.0.0.1:53            0.0.0.0:*', note: 'One UDP port: 53, the DNS resolver from Practical 05.' },
          task: 'List the **TCP** ports where a program on this laptop is listening.',
          check: { output: 'lineset', expect: 'netstat -tln' },
          diagnose: [
            { when: { stdout: /^Active[\s\S]*udp/ }, msg: 'That is the UDP list from the example. Use `-t` for TCP.' },
            { when: { stdout: /:http\b|:smtp\b|localhost:/ }, msg: 'Close: netstat replaced the numbers with names. Add `-n` for numbers.' },
          ],
          hints: ['Use the example, with t instead of u.', '`netstat -tln`'],
          solution: 'netstat -tln',
          success: 'Three listening programs: port **80** (HTTP, the portal) and port **25** (SMTP, e-mail) on 192.0.2.80, and port **5432** (a database) on 127.0.0.1.',
        },
        {
          id: 'local',
          title: 'Only for this laptop',
          learn: [
            'The **local address** in front of the port says where a program accepts connections. `192.0.2.80:80` accepts them on the portal’s address, from the whole network.',
            '`127.0.0.1` is the loopback. A program listening there can only be reached from the same computer. That is how databases are often protected: only the web application next to them may talk to them.',
          ],
          example: { cmd: 'netstat -tln | grep :80', out: 'tcp        0      0 192.0.2.80:80           0.0.0.0:*               LISTEN', note: 'The web server of the portal, reachable on 192.0.2.80.' },
          task: 'Print only the line of the program that can be reached **from this laptop only**.',
          check: { output: 'lines', expect: 'netstat -tln | grep 127.0.0.1' },
          diagnose: [
            { when: { stdoutLines: 5 }, msg: 'That is the whole list. Keep only the line with 127.0.0.1: `| grep 127.0.0.1`.' },
            { when: { stdout: /:80 / }, msg: 'That is the web server from the example. Look for the program on the loopback address 127.0.0.1.' },
            { when: { stdout: /:25 / }, msg: 'Port 25 listens on 192.0.2.80, so the whole network can reach it. Look for the loopback address 127.0.0.1.' },
          ],
          hints: ['The loopback address is 127.0.0.1.', '`netstat -tln | grep 127.0.0.1`'],
          solution: 'netstat -tln | grep 127.0.0.1',
          success: 'Port 5432 on 127.0.0.1: the portal’s database. A PC elsewhere on the ward cannot even knock on this door. Only programs on this computer, like the portal itself, can.',
        },
        {
          id: 'knock',
          title: 'Knock on a port',
          learn: [
            '`tcping ADDRESS PORT` tries to open a TCP connection and says **open** if a program answers, or **closed** if nobody listens there.',
            'On a real network a firewall may also drop the attempt without any answer. Then tcping waits and reports a timeout instead.',
          ],
          example: { cmd: 'tcping 192.0.2.80 443', out: '192.0.2.80 port 443 closed.', note: 'Port 443 is the standard port of HTTPS. Closed: this portal offers no encrypted connection. Remember that for chapter 6.' },
          task: 'The hospital’s mail server should be on the same computer, `192.0.2.80`, at the port for e-mail, **25**. Knock and check that it is open.',
          check: { output: 'names', expect: "echo '25 open.'" },
          diagnose: [
            { when: { stdout: /port 443 closed/ }, msg: 'That is port 443 from the example. Knock on port 25.' },
            { when: { stdout: /port \d+ closed/ }, msg: 'Nobody listens on that port. E-mail servers use port 25.' },
            { when: { stdout: /port 80 open/ }, msg: 'Port 80 is the web server. The mail server uses port 25.' },
          ],
          hints: ['Use the example with another port.', '`tcping 192.0.2.80 25`'],
          solution: 'tcping 192.0.2.80 25',
          success: 'Open: a program accepts connections on port 25. In the next step you talk to it.',
        },
        {
          id: 'banner',
          title: 'Say hello to a server',
          learn: [
            '`socat - TCP:ADDRESS:PORT` opens a TCP connection and connects it to your terminal. Whatever the server sends appears on the screen.',
            'Many servers greet first. A mail server starts with the code **220** and its name. `socat` accepts a name instead of an address too: it asks DNS first.',
          ],
          example: { cmd: 'socat - TCP:127.0.0.1:5432', out: 'portal database: only for programs on this computer', note: 'From this laptop the database answers. (A real database would greet in its own binary protocol.)' },
          task: 'Connect to the **mail server** of the hospital, `mail.example.org`, on the port for e-mail, **25**, and read its greeting.',
          check: { output: 'lines', expect: 'socat - TCP:192.0.2.80:25' },
          diagnose: [
            { when: { stdout: /database/ }, msg: 'That is the database from the example. Connect to mail.example.org, port 25.' },
            { when: { stderr: /Connection refused/ }, msg: 'Nobody listens on that port. E-mail servers use port 25.' },
            { when: { stderr: /bad address|Name or service not known|unknown host/i }, msg: 'socat could not find that name. Check the spelling: mail.example.org.' },
          ],
          hints: ['Use the example with the mail server’s name and port 25.', '`socat - TCP:mail.example.org:25`'],
          solution: 'socat - TCP:mail.example.org:25',
          success: '220: the mail server is ready. The same computer, 192.0.2.80, runs two servers, and only the port decides which one you reach.',
        },
        {
          id: 'urls',
          title: 'Ports in web addresses',
          mode: 'report',
          learn: [
            'A web address names the port too. `http://` means port **80** and `https://` means port **443**, unless a number after a colon says otherwise.',
            'Your browser adds the standard port for you. That is why you rarely see one, but every connection goes to exactly one port.',
          ],
          example: { code: 'http://portal.example.org:8443/login   →  port 8443 (written in the address)\nhttps://example.org/                    →  port 443 (standard for https)', file: 'two addresses and their ports' },
          task: 'Which port does the browser connect to for each of these addresses?',
          fields: URLS.map(u => ({ id: u.id, type: 'number', label: `\`${u.addr}\`` })),
          verify: (v, ctx) => {
            const got = URLS.map(u => ctx.number(v[u.id]));
            if (got.some(n => n == null)) return { ok: false, msg: 'Enter a whole number for each address.' };
            const bad = URLS.filter((u, i) => got[i] !== u.port);
            if (!bad.length) return { ok: true, msg: '443, 8080 and 80. Only the lab server names its port; the other two use the standard ports of https and http.' };
            const u = bad[0];
            if (u.id === 'https' && got[0] === 80) return { ok: false, partial: bad.length === 1, msg: 'https is HTTP inside an encrypted connection, and it has its own standard port: 443.' };
            return { ok: false, partial: bad.length === 1, msg: `Look at \`${u.addr}\` again. ${u.why}` };
          },
          hints: ['If a number follows the name after a colon, that is the port.', 'Without a number: http means 80, https means 443.'],
          solution: URLS.map(u => `${u.addr.padEnd(38)} ${u.port}`).join('\n'),
          success: 'Ports read.',
        },
      ],
      quiz: [
        {
          q: '`netstat -tln` shows `127.0.0.1:5432 LISTEN`. Who can connect to this program?',
          options: [
            { t: 'Only programs on the same computer', correct: true, why: '127.0.0.1 is the loopback. Packets to it never leave the computer, and none from outside arrive there.' },
            { t: 'Every computer in the hospital', why: 'That would need an address of the network card, like 192.0.2.80, or 0.0.0.0 for all addresses.' },
            { t: 'Nobody, LISTEN means it is switched off', why: 'LISTEN means the program is waiting for connections.' },
          ],
        },
        {
          q: 'Why can one server run a web server and a mail server at the same time?',
          options: [
            { t: 'They listen on different ports, 80 and 25', correct: true, why: 'The address brings data to the computer, the port to the program.' },
            { t: 'They need two network cards', why: 'One address is enough: the ports keep the programs apart.' },
            { t: 'The operating system takes turns between them every second', why: 'Both run at the same time. Each incoming connection names its port.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'handshake',
      title: 'The TCP handshake',
      minutes: 12,
      goal: 'Watch TCP open a connection with three packets, check its numbers, and see what happens at a closed port.',
      steps: [
        {
          id: 'three',
          title: 'Three packets before any data',
          learn: [
            'The course program `capture COMMAND` prints the TCP and UDP packets of a command: **source > destination**, the kind of packet, and its numbers.',
            'Before any data flows, TCP opens a connection with three packets: **SYN** (I want to talk), **SYN-ACK** (I hear you, I want to talk too) and **ACK** (I hear you). This is the three-way handshake.',
          ],
          example: { cmd: 'capture tcping 127.0.0.1 5432 | head -n 3', out: 'lo   127.0.0.1:50564 > 127.0.0.1:5432  SYN      seq=202399394\nlo   127.0.0.1:5432 > 127.0.0.1:50564  SYN-ACK  seq=1812775195 ack=202399395\nlo   127.0.0.1:50564 > 127.0.0.1:5432  ACK      ack=1812775196', note: 'The handshake with the database. Ports and numbers on your screen differ.', volatile: 'numbers' },
          task: 'Capture `tcping` knocking on the **mail server**, `192.0.2.80` port **25**, and find the three packets of its handshake.',
          check: { output: 'names', expect: "echo 'SYN SYN-ACK ACK 192.0.2.80:25'" },
          diagnose: [
            { when: { stdout: /:5432 / }, msg: 'That is the database from the example. Knock on the mail server, 192.0.2.80 port 25.' },
            { when: { command: /^\s*tcping\b/ }, msg: 'tcping ran, but nothing captured it. Put capture in front: `capture tcping 192.0.2.80 25`.' },
            { when: { stdout: /^$/ }, msg: 'capture saw no packet. Put the whole tcping command after capture.' },
          ],
          hints: ['Put `capture` in front of the tcping command from chapter 1.', '`capture tcping 192.0.2.80 25`'],
          solution: 'capture tcping 192.0.2.80 25',
          success: 'SYN, SYN-ACK, ACK. Your laptop chose a random free port, above 32768, as its own end of the connection. After the handshake tcping closes at once (FIN), and the late greeting of the mail server is answered with RST: nobody is listening any more.',
        },
        {
          id: 'numbers',
          title: 'Check the numbers',
          mode: 'report',
          learn: [
            'Each side starts counting its bytes at a random **sequence number** (seq). The **ack** number says: I have received everything up to here, send me this byte next.',
            'A SYN counts as one byte. So the answer to a SYN acknowledges its seq **plus one**, in both directions.',
          ],
          example: { code: 'SYN      seq=202399394\nSYN-ACK  seq=1812775195 ack=202399395     ← 202399394 + 1\nACK                     ack=1812775196    ← 1812775195 + 1', file: 'the handshake from the example' },
          task: 'Copy four numbers from **your own** capture of the previous step (or from the example) and check that they fit together.',
          fields: [
            { id: 'syn', type: 'number', label: 'seq of the SYN' },
            { id: 'sseq', type: 'number', label: 'seq of the SYN-ACK' },
            { id: 'sack', type: 'number', label: 'ack of the SYN-ACK' },
            { id: 'ack', type: 'number', label: 'ack of the last ACK' },
          ],
          verify: (v, ctx) => {
            const syn = ctx.number(v.syn), sseq = ctx.number(v.sseq), sack = ctx.number(v.sack), ack = ctx.number(v.ack);
            if ([syn, sseq, sack, ack].some(n => n == null)) return { ok: false, msg: 'Enter all four numbers, digits only, without seq= or ack=.' };
            if (sack === syn) return { ok: false, msg: 'The ack of the SYN-ACK is not the same number as the SYN: it is one more. Did you copy the seq twice?' };
            if (sack !== plus1(syn)) return { ok: false, msg: 'These two do not belong together: the ack of the SYN-ACK must be the seq of the SYN plus one. Copy both from the same capture.' };
            if (ack === sseq) return { ok: false, partial: true, msg: 'Your first pair is right. The last ACK acknowledges the server’s seq plus one, not the same number.' };
            if (ack !== plus1(sseq)) return { ok: false, partial: true, msg: 'Your first pair is right. Now check the second direction: the ack of the last ACK must be the seq of the SYN-ACK plus one.' };
            return { ok: true, msg: `${sack} = ${syn} + 1 and ${ack} = ${sseq} + 1. Both sides have confirmed the other’s starting number. From now on every byte has a number, so a lost or duplicated byte can be noticed.` };
          },
          hints: ['The seq of the SYN is in the first line, the seq and ack of the SYN-ACK in the second, the ack of the ACK in the third.', 'ack of the SYN-ACK = seq of the SYN + 1, and ack of the ACK = seq of the SYN-ACK + 1.'],
          solution: 'From the example:\nseq of the SYN:      202399394\nseq of the SYN-ACK:  1812775195\nack of the SYN-ACK:  202399395 (= 202399394 + 1)\nack of the last ACK: 1812775196 (= 1812775195 + 1)',
          success: 'Checked.',
        },
        {
          id: 'refused',
          title: 'Knocking on a closed door',
          learn: [
            'If no program listens on a port, the computer answers the SYN at once with **RST** (reset): there is nobody here. The program on your side reports **Connection refused**.',
            'A quick RST is good news when you look for a fault: the computer is reachable, only the service is missing or on another port.',
          ],
          example: { cmd: 'capture tcping 127.0.0.1 6000', out: 'lo   127.0.0.1:50318 > 127.0.0.1:6000  SYN      seq=3742513428\nlo   127.0.0.1:6000 > 127.0.0.1:50318  RST', note: 'Port 6000: a SYN, and the answer is RST.', volatile: 'numbers' },
          task: 'A colleague’s bookmark points to the portal on port **8080**. Capture what happens when `curl` opens `http://192.0.2.80:8080/`.',
          check: { output: 'names', expect: "echo 'SYN RST 192.0.2.80:8080'" },
          diagnose: [
            { when: { stdout: /:6000 / }, msg: 'That is port 6000 from the example. Capture curl opening http://192.0.2.80:8080/.' },
            { when: { stdout: /SYN-ACK/ }, msg: 'That connection was accepted, so it went to an open port. Use port 8080.' },
            { when: { command: /^\s*curl\b/ }, msg: 'Right: curl reports that the connection was refused. Now put capture in front to see why.' },
          ],
          hints: ['Put capture in front of the curl command.', '`capture curl -s http://192.0.2.80:8080/`'],
          solution: 'capture curl -s http://192.0.2.80:8080/',
          success: 'SYN, then RST: the server is there, but nothing listens on 8080. The bookmark is wrong, not the network. Fix: use the address without :8080.',
        },
      ],
      quiz: [
        {
          q: 'In which order does TCP open a connection?',
          options: [
            { t: 'SYN, SYN-ACK, ACK', correct: true, why: 'Request, answer with own request, confirmation: the three-way handshake.' },
            { t: 'ACK, SYN, FIN', why: 'FIN closes a connection. It comes at the end.' },
            { t: 'Data first, then SYN to confirm', why: 'TCP sends no data before the handshake is complete.' },
          ],
        },
        {
          q: 'You try to connect and get an RST back at once. What do you know?',
          options: [
            { t: 'The computer is reachable, but no program listens on that port', correct: true, why: 'Only a working computer can answer with RST.' },
            { t: 'The network cable is broken', why: 'Then no answer would come back at all.' },
            { t: 'The server is busy and will answer later', why: 'RST is final. A busy server would still complete the handshake.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'Which port does `https://example.org/` use?',
          options: [
            { t: '443', correct: true, why: 'The standard port of HTTPS.' },
            { t: '80', why: 'That is the standard port of plain HTTP.' },
            { t: '25', why: 'That is e-mail (SMTP).' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'reliable',
      title: 'UDP and reliable delivery',
      minutes: 14,
      goal: 'Compare UDP and TCP on the wire, choose the right one for a job, and work out by hand how TCP notices and repairs a lost packet.',
      steps: [
        {
          id: 'udp',
          title: 'UDP: no handshake',
          learn: [
            '**UDP** sends a packet without opening a connection first. No handshake, no acknowledgement, no resend: fast, but nothing is guaranteed.',
            'DNS uses UDP on port 53. A whole lookup is just two packets: the question and the answer. If the answer does not come, the program simply asks again.',
          ],
          example: { cmd: 'capture nslookup lab.example.org', out: 'lo   127.0.0.1:38309 > 127.0.0.1:53  UDP      DNS question: A? lab.example.org\nlo   127.0.0.1:53 > 127.0.0.1:38309  UDP      DNS answer: lab.example.org A 192.0.2.81', note: 'Two packets. No SYN, no ACK.', volatile: 'numbers' },
          task: 'Capture `curl -s -o /dev/null http://portal.example.org/patients/12`. Before the first TCP packet, which UDP packets do you see?',
          check: { output: 'names', expect: "echo 'UDP DNS question: answer: portal.example.org SYN 127.0.0.1:53 192.0.2.80:80'" },
          diagnose: [
            { when: { stdout: /lab\.example\.org/ }, msg: 'That is the lookup from the example. Capture the curl command.' },
            { when: { stdout: /SYN/, command: /192\.0\.2\.80/ }, msg: 'No DNS here: you gave curl the address, so it had nothing to look up. Use the name portal.example.org.' },
            { when: { command: /^\s*curl\b/ }, msg: 'curl ran, but nothing captured it. Put capture in front.' },
          ],
          hints: ['Put capture in front of the whole curl command.', '`capture curl -s -o /dev/null http://portal.example.org/patients/12`'],
          solution: 'capture curl -s -o /dev/null http://portal.example.org/patients/12',
          success: 'First two UDP packets to and from port 53: curl asked DNS for portal.example.org. Only then the TCP handshake to 192.0.2.80:80, the request (DATA), the answer, and FIN in both directions. Every web page starts like this.',
        },
        {
          id: 'choose',
          title: 'TCP or UDP?',
          mode: 'report',
          learn: [
            '**TCP** guarantees that every byte arrives, in the right order, or that the program learns it failed. The price is a handshake and waiting for lost data to be sent again.',
            '**UDP** guarantees nothing, but never waits. It fits short questions and live data, where late data is useless anyway.',
          ],
          example: { code: 'downloading a software update  →  TCP   (every byte matters)\nlive heart-rate display        →  UDP   (a late value is already old)', file: 'two choices' },
          task: 'Which transport fits each of these jobs best?',
          fields: SERVICES.map(s => ({ id: s.id, type: 'select', label: s.label, options: PROTO })),
          verify: v => {
            const bad = SERVICES.filter(s => v[s.id] !== s.want);
            if (!bad.length) return { ok: true, msg: 'DNS and live video over UDP, the PDF and the e-mail over TCP. The question is always: is late data still worth waiting for?' };
            return { ok: false, partial: bad.length === 1, msg: `${bad[0].label}: ${bad[0].want.toUpperCase()}. ${bad[0].why}` };
          },
          hints: ['Ask: does every byte have to arrive? Then TCP.', 'Ask: is a late piece useless anyway? Then UDP.'],
          solution: SERVICES.map(s => `${s.label.padEnd(40)} ${s.want.toUpperCase()}`).join('\n'),
          success: 'Chosen.',
        },
        {
          id: 'segments',
          title: 'Numbering the bytes',
          mode: 'report',
          learn: [
            'TCP cuts data into **segments** and numbers every byte. The **seq** of a segment is the number of its first byte, so the next segment starts at seq plus the size.',
            'The receiver answers with **ack** = the number of the next byte it expects. One ACK can confirm several segments at once.',
          ],
          example: { code: '1,500 bytes in segments of 500 bytes, first seq 1:\nseq 1, seq 501, seq 1001\nACK after all three: ack 1501', file: 'a smaller file' },
          task: `The lab server sends a report of **${SIZE.toLocaleString('en-US')} bytes** in segments of **${MSS.toLocaleString('en-US')} bytes**. The first byte has seq **${ISN}**.`,
          fields: [
            { id: 'seqs', type: 'text', label: 'seq of each segment, separated by spaces', help: 'For example: 1 501 1001' },
            { id: 'ack', type: 'number', label: 'ack the receiver sends when all segments have arrived' },
          ],
          verify: (v, ctx) => {
            const s = nums(v.seqs), a = ctx.number(v.ack);
            if (!s.length) return { ok: false, msg: 'Write the seq numbers of the segments separated by spaces.' };
            if (s.length !== SEQS.length) return { ok: false, msg: `${SIZE.toLocaleString('en-US')} ÷ ${MSS.toLocaleString('en-US')} = ${SEQS.length} segments, so write ${SEQS.length} numbers.` };
            if (s.join() === '1,1000,2000,3000') return { ok: false, msg: 'The first segment holds bytes 1 to 1,000. So the second starts at 1,001.' };
            if (s.join() !== SEQS.join()) return { ok: false, msg: `Start at ${ISN} and add ${MSS.toLocaleString('en-US')} for each segment.` };
            if (a == null) return { ok: false, partial: true, msg: 'The seq numbers are right. Enter the ack as a whole number.' };
            if (a === SIZE) return { ok: false, partial: true, msg: 'The seq numbers are right. The ack names the next byte expected: one after the last byte received.' };
            if (a === SEQS[SEQS.length - 1]) return { ok: false, partial: true, msg: 'The seq numbers are right. 3001 is where the last segment starts. The ack names the byte after its end.' };
            if (a !== FINAL_ACK) return { ok: false, partial: true, msg: 'The seq numbers are right. The last byte has number 4,000. Which byte comes next?' };
            return { ok: true, msg: `${SEQS.join(', ')}, and ack ${FINAL_ACK}: “everything up to byte 4,000 is here, the next one would be 4,001”.` };
          },
          hints: ['Segment 1 holds bytes 1 to 1,000, segment 2 starts at 1,001.', `The last byte is 4,000. The ack names the next byte: ${SIZE} + 1.`],
          solution: `seq: ${SEQS.join(' ')}\nack: ${FINAL_ACK}`,
          success: 'Numbered.',
        },
        {
          id: 'loss',
          title: 'A segment gets lost',
          mode: 'report',
          learn: [
            'If a segment is lost, the receiver keeps asking for the **first missing byte**. Every later segment that arrives is answered with the same ack again: a **duplicate ACK**.',
            'Three duplicate ACKs tell the sender: that byte got lost. It sends the missing segment again, without waiting for a timer. The receiver then confirms everything at once.',
          ],
          example: { code: 'segments seq 1, 501, 1001 (500 bytes each); 501 is lost\nseq 1    arrives → ack 501\nseq 1001 arrives → ack 501   (duplicate: 501 is still missing)', file: 'the smaller file again' },
          task: `The same ${SIZE.toLocaleString('en-US')}-byte report (seq ${SEQS.join(', ')}). The segment with seq **${SEQS[1]}** is lost, all others arrive.`,
          fields: [
            { id: 'acks', type: 'text', label: `ack after each arriving segment: seq ${SEQS[0]}, ${SEQS[2]}, ${SEQS[3]}`, help: 'Three numbers, separated by spaces.' },
            { id: 'after', type: 'number', label: `ack after the resent segment ${SEQS[1]} arrives` },
          ],
          verify: (v, ctx) => {
            const a = nums(v.acks), b = ctx.number(v.after);
            if (a.length !== 3) return { ok: false, msg: 'Write three ack numbers, one for each segment that arrives.' };
            if (a[0] !== DUP) return { ok: false, msg: `Segment ${SEQS[0]} holds bytes 1 to 1,000. After it, the receiver expects byte ${DUP}.` };
            if (a[1] === 3001 && a[2] === 4001) return { ok: false, msg: `TCP never skips a gap. Byte ${DUP} is still missing, so every ack stays at ${DUP}.` };
            if (a[1] !== DUP || a[2] !== DUP) return { ok: false, msg: `The first ack is right. Byte ${DUP} is still missing after the later segments too, so the receiver repeats ack ${DUP}.` };
            if (b == null) return { ok: false, partial: true, msg: 'The duplicate ACKs are right. Enter the ack after the resent segment as a whole number.' };
            if (b === 2001) return { ok: false, partial: true, msg: `The duplicate ACKs are right. The receiver has kept segments ${SEQS[2]} and ${SEQS[3]}: once the gap is filled, it confirms everything up to the end.` };
            if (b !== FINAL_ACK) return { ok: false, partial: true, msg: 'The duplicate ACKs are right. After the gap is filled, all 4,000 bytes are there. Which byte comes next?' };
            return { ok: true, msg: `${DUP}, ${DUP}, ${DUP}, then ${FINAL_ACK}. The repeated ack ${DUP} was the alarm. A program on top of TCP never notices any of this: it just gets all 4,000 bytes in order, slightly later.` };
          },
          hints: [`As long as byte ${DUP} is missing, every ack says ${DUP}.`, `When ${DUP} arrives, the receiver already has everything else, so it confirms up to the end: ${FINAL_ACK}.`],
          solution: `acks: ${DUP} ${DUP} ${DUP}  (duplicate ACKs)\nafter the resend: ${FINAL_ACK}`,
          success: 'Repaired.',
        },
      ],
      quiz: [
        {
          q: 'Why does DNS normally use UDP?',
          options: [
            { t: 'A lookup is one small question and one small answer; a handshake would double the time', correct: true, why: 'If the answer is lost, the resolver simply asks again.' },
            { t: 'UDP is encrypted, TCP is not', why: 'Neither of them encrypts. That is the job of TLS.' },
            { t: 'UDP guarantees that the answer arrives', why: 'UDP guarantees nothing. That is exactly the difference to TCP.' },
          ],
        },
        {
          q: 'A receiver sends ack 1001 three times in a row. What does the sender conclude?',
          options: [
            { t: 'The segment starting at byte 1001 got lost: send it again', correct: true, why: 'Duplicate ACKs point at the first missing byte.' },
            { t: 'Everything up to byte 3003 has arrived', why: 'An ack is not added up. It always names the next byte expected.' },
            { t: 'The receiver is broken and the connection must be closed', why: 'Duplicate ACKs are normal TCP repair work.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'A SYN has seq 5000. Which ack does the SYN-ACK carry?',
          options: [
            { t: '5001', correct: true, why: 'The SYN counts as one byte: 5000 + 1.' },
            { t: '5000', why: 'The ack names the next byte expected, one after the SYN.' },
            { t: 'A random number', why: 'The seq of the SYN-ACK is random. Its ack is not.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'http',
      title: 'HTTP in plain text',
      minutes: 13,
      goal: 'Read a whole HTTP response, ask only for its status, and write an HTTP request by hand.',
      steps: [
        {
          id: 'response',
          title: 'The whole response',
          learn: [
            'An HTTP response has three parts: the **status line** (version, code, reason), the **headers** (one `Name: value` per line), an **empty line**, and then the **body**: the page or data itself.',
            '`curl URL` prints only the body. `curl -i` adds the status line and headers. `-s` hides curl’s progress bar.',
          ],
          example: { cmd: `curl -si ${URL}/`, out: 'HTTP/1.1 200 OK\nServer: portal-demo\nContent-Type: text/html; charset=utf-8\nContent-Length: 152\nConnection: close\n\n<!doctype html>\n<title>Example Hospital · Patient Portal</title>\n<h1>Example Hospital · Patient Portal</h1>\n<p>Fictional data, for practice only.</p>', note: 'Status 200 OK, five headers, an empty line, and a small HTML page.' },
          task: `Fetch the record of patient 12, \`${URL}/patients/12\`, **with** its status line and headers.`,
          check: { output: 'lines', expect: `curl -si ${URL}/patients/12` },
          diagnose: [
            { when: { stdout: /^\{/ }, msg: 'That is only the body. Add `-i` to see the status line and headers too.' },
            { when: { stdout: /doctype/ }, msg: 'That is the start page from the example. Fetch /patients/12.' },
            { when: { stdout: /404 Not Found/ }, msg: 'There is no such page. Check the path: /patients/12.' },
          ],
          hints: ['Use the example with the path /patients/12.', `\`curl -si ${URL}/patients/12\``],
          solution: `curl -si ${URL}/patients/12`,
          success: 'This time **Content-Type: application/json**: the body is data for a program, not a page for a person. The browser reads this header to decide how to show the body. Content-Length tells it how many bytes to expect.',
        },
        {
          id: 'status',
          title: 'Only the status',
          learn: [
            '`curl -I` sends a **HEAD** request: give me only the status line and headers, not the body. Programs use it to check a page without downloading it.',
            'The first line of the response is enough to know whether the request worked. `| head -n 1` keeps only that line.',
          ],
          example: { cmd: `curl -sI ${URL}/`, out: 'HTTP/1.1 200 OK\nServer: portal-demo\nContent-Type: text/html; charset=utf-8\nContent-Length: 152\nConnection: close', note: 'The same headers as before, but no body.' },
          task: `Print only the **status line** for patient 99, \`${URL}/patients/99\`.`,
          check: { output: 'lines', expect: `curl -sI ${URL}/patients/99 | head -n 1` },
          diagnose: [
            { when: { stdout: /^HTTP\/1\.1 200/ }, msg: 'Status 200 belongs to another page. Ask for /patients/99.' },
            { when: { stdout: /^HTTP[\s\S]*\n/ }, msg: 'Right page, but that is more than the status line. Add `| head -n 1`.' },
            { when: { stdout: /^\{/ }, msg: 'That is the body. Use `-I` (or `-i`) and keep only the first line.' },
          ],
          hints: ['Use the example with /patients/99, and keep only the first line.', `\`curl -sI ${URL}/patients/99 | head -n 1\``],
          solution: `curl -sI ${URL}/patients/99 | head -n 1`,
          success: '404 Not Found: the portal knows no patient 99. The server is fine and the connection worked; only this address leads nowhere.',
        },
        {
          id: 'raw',
          title: 'Write a request by hand',
          learn: [
            'An HTTP request is plain text: a request line like `GET /path HTTP/1.1`, then headers, then an empty line. Lines end with `\\r\\n`. In HTTP/1.1 the header **Host** is required.',
            '`printf` writes such text, and `socat` sends it over a TCP connection and prints the answer. That is all a browser does, plus showing the result.',
          ],
          example: { cmd: "printf 'GET /patients/12 HTTP/1.1\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80", out: 'HTTP/1.1 400 Bad Request\nServer: portal-demo\nContent-Type: text/html; charset=utf-8\nContent-Length: 50\nConnection: close\n\n<p>Bad request: HTTP/1.1 needs a Host header.</p>', note: 'Without Host, the server refuses: 400 Bad Request.' },
          task: 'Send the same request by hand, but with the header `Host: portal.example.org`, so that the portal answers with the record of patient 12.',
          check: { output: 'lines', expect: "printf 'GET /patients/12 HTTP/1.1\\r\\nHost: portal.example.org\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80" },
          diagnose: [
            { when: { stdout: /needs a Host header/ }, msg: 'The server still saw no Host header. Put `Host: portal.example.org\\r\\n` after the request line, before the empty line.' },
            { when: { stdout: /request line must look like/ }, msg: 'The first line is not a valid request line. It must be exactly `GET /patients/12 HTTP/1.1`.' },
            { when: { stdout: /^$/, stderr: /^$/ }, msg: 'No answer. The request must end with an empty line: `\\r\\n\\r\\n` after the last header.' },
          ],
          hints: ['Insert the header between the request line and the empty line: `...HTTP/1.1\\r\\nHost: portal.example.org\\r\\n\\r\\n`.', "`printf 'GET /patients/12 HTTP/1.1\\r\\nHost: portal.example.org\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80`"],
          solution: "printf 'GET /patients/12 HTTP/1.1\\r\\nHost: portal.example.org\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80",
          success: '200 OK and the record. Why is Host required? One server address often hosts many websites. The Host header tells the server which one you mean.',
        },
      ],
      quiz: [
        {
          q: 'What separates the headers of an HTTP response from its body?',
          options: [
            { t: 'An empty line', correct: true, why: 'Everything after the first empty line is the body.' },
            { t: 'The word BODY', why: 'HTTP has no such keyword.' },
            { t: 'A new TCP connection', why: 'Headers and body travel in the same connection.' },
          ],
        },
        {
          q: 'Which header tells the browser whether the body is an HTML page or JSON data?',
          options: [
            { t: 'Content-Type', correct: true, why: 'text/html for a page, application/json for data.' },
            { t: 'Content-Length', why: 'That gives the size of the body in bytes.' },
            { t: 'Host', why: 'Host belongs to the request: which website the client means.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'curl reports “Connection refused” for a web address. Which packet came back?',
          options: [
            { t: 'RST', correct: true, why: 'Nobody listens on that port, so the computer resets the attempt.' },
            { t: 'SYN-ACK', why: 'SYN-ACK means a program accepted the connection.' },
            { t: '404 Not Found', why: '404 is an HTTP answer. It needs a working connection first.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'methods',
      title: 'Methods and status codes',
      minutes: 15,
      goal: 'Read status codes like an expert, create something on the server with POST, and see a server refuse a DELETE.',
      steps: [
        {
          id: 'code',
          title: 'Just the number',
          learn: [
            'Scripts and monitoring tools often need only the **status code**. `-o /dev/null` throws the body away, `-w \'%{http_code}\\n\'` prints the code.',
            'The first digit tells the story: **2** worked, **3** look elsewhere, **4** the client made a mistake, **5** the server failed.',
          ],
          example: { cmd: `curl -s -o /dev/null -w '%{http_code}\\n' ${URL}/patients/12`, out: '200', note: 'Patient 12 exists: 200.' },
          task: `The quarterly report \`${URL}/reports/q3\` does not open. Print only its status code.`,
          check: { output: 'number', expect: `curl -s -o /dev/null -w '%{http_code}' ${URL}/reports/q3` },
          diagnose: [
            { when: { stdout: /^\{/ }, msg: 'That is the body. Add `-o /dev/null -w \'%{http_code}\\n\'` to print only the code.' },
            { when: { number: 200 }, msg: 'That is patient 12 from the example. Ask for /reports/q3.' },
            { when: { stdout: /^HTTP/ }, msg: 'The code is in there. The task asks for the number alone: use `-o /dev/null -w \'%{http_code}\\n\'`.' },
          ],
          hints: ['Use the example with the path /reports/q3.', `\`curl -s -o /dev/null -w '%{http_code}\\n' ${URL}/reports/q3\``],
          solution: `curl -s -o /dev/null -w '%{http_code}\\n' ${URL}/reports/q3`,
          success: '500: the server failed. Nothing the nurse can fix by retrying or typing differently. This one goes to the IT service desk.',
        },
        {
          id: 'codes',
          title: 'What the code tells you',
          mode: 'report',
          learn: [
            'Status codes are short, and each one tells you who has to act. **401** means: I do not know who you are, log in. **403** means: I know who you are, but you may not do this.',
            '**301** comes with a **Location** header that names the new address. Browsers follow it at once; `curl -L` does too.',
          ],
          example: { code: '200 OK                    GET /patients/12     → it worked\n500 Internal Server Error GET /reports/q3      → the server failed', file: 'two codes you have seen' },
          task: 'The portal gave these answers today. What does each code tell you?',
          fields: CODES.map(c => ({ id: c.id, type: 'select', label: `\`${c.code}\` for ${c.req}`, options: MEANING })),
          verify: v => {
            const bad = CODES.filter(c => v[c.id] !== c.want);
            if (!bad.length) return { ok: true, msg: 'All six. Only the 500 is the server’s fault. 401 and 403 are easy to mix up: 401 asks for a login, 403 says a login does not help.' };
            const b = bad[0];
            if (b.want === 'login' && v[b.id] === 'forbidden') return { ok: false, partial: bad.length === 1, msg: '401 Unauthorized means the server does not know who you are yet. Logging in may help.' };
            if (b.want === 'forbidden' && v[b.id] === 'login') return { ok: false, partial: bad.length === 1, msg: '403 Forbidden: the server knows who you are and still says no. Logging in again does not help.' };
            return { ok: false, partial: bad.length === 1, msg: `${b.code}: ${MEAN_T[b.want]}.` };
          },
          hints: ['2xx worked, 3xx elsewhere, 4xx the client, 5xx the server.', '401: unknown user. 403: known, but not allowed.'],
          solution: CODES.map(c => `${c.code.padEnd(26)} ${MEAN_T[c.want]}`).join('\n'),
          success: 'Decoded.',
        },
        {
          id: 'post',
          title: 'Book an appointment with POST',
          setup: FRESH,
          learn: [
            '**GET** reads. **POST** sends data to the server so that it creates something. `curl -d DATA` sends a POST with DATA as its body, and `-H` adds a header.',
            'The portal expects JSON, so tell it: `-H \'Content-Type: application/json\'`. A good server answers **201 Created** and names the new address in **Location**.',
          ],
          example: { cmd: `curl -s ${URL}/appointments`, out: '[]', note: 'A GET of the appointment list: still empty.', afterSetup: true },
          task: 'Book an appointment for **2026-12-03** by sending `{"date":"2026-12-03"}` to `/appointments` with POST. Use `-i` to see the answer’s status and Location.',
          check: { state: "f=/var/portal/appointments; if [ ! -s $f ]; then echo NONE; elif grep -q '\"date\":\"2026-12-03\"' $f; then echo OK; else echo DATE; fi" },
          reasons: {
            NONE: 'The portal has no appointment yet. Send the JSON with `-d \'{"date":"2026-12-03"}\'` and the header `-H \'Content-Type: application/json\'` to /appointments.',
            DATE: 'An appointment was created, but not for 2026-12-03. Click Reset exercise and send exactly `{"date":"2026-12-03"}`.',
          },
          diagnose: [
            { when: { stdout: /send JSON with a date/ }, msg: 'The server got no date: 400 Bad Request. The body must be `{"date":"2026-12-03"}`, in single quotes.' },
            { when: { stdout: /Method Not Allowed/ }, msg: 'That address does not accept this method. Send the POST to /appointments.' },
          ],
          hints: ['`-d \'{"date":"2026-12-03"}\'` makes curl send a POST with this body.', `\`curl -si -H 'Content-Type: application/json' -d '{"date":"2026-12-03"}' ${URL}/appointments\``],
          solution: `curl -si -H 'Content-Type: application/json' -d '{"date":"2026-12-03"}' ${URL}/appointments`,
          success: '201 Created, `Location: /appointments/88`. The server has stored something new and tells you where to find it. Run the same POST again and you get a second appointment, 89: POST is **not idempotent**.',
        },
        {
          id: 'delete',
          title: 'Try to cancel it',
          setup: ONE_APPT,
          learn: [
            '`-X METHOD` sets the method, for example **DELETE** to remove something. DELETE, like GET and PUT, is **idempotent**: sending it twice has the same effect as sending it once.',
            'Whether the server allows it is up to the server. It decides per address and per user which methods it accepts.',
          ],
          example: { cmd: `curl -s ${URL}/appointments/88`, out: '{"id":88,"date":"2026-12-03"}', note: 'Appointment 88 exists.', afterSetup: true },
          task: 'Try to **delete** appointment 88, and show the status line with `-i`.',
          check: { output: 'names', expect: `curl -s -X DELETE ${URL}/appointments/88` },
          diagnose: [
            { when: { stdout: /"id":88/ }, msg: 'That is a GET: it only reads. Use `-X DELETE`.' },
            { when: { stdout: /no appointment with this id/ }, msg: 'There is no such appointment. Delete number 88.' },
            { when: { stdout: /Method Not Allowed/ }, msg: 'The portal does not accept that method here. Use DELETE, in capitals.' },
          ],
          hints: ['Add `-X DELETE` to a curl command for /appointments/88.', `\`curl -si -X DELETE ${URL}/appointments/88\``],
          solution: `curl -si -X DELETE ${URL}/appointments/88`,
          success: '403 Forbidden, with a reason in the body: appointments can only be cancelled by phone. The request was understood and the method exists, but the hospital decided that this user may not do it.',
        },
      ],
      quiz: [
        {
          q: 'A nurse clicks “Book” twice because the page was slow. With POST, what may happen?',
          options: [
            { t: 'Two appointments are created', correct: true, why: 'POST is not idempotent: every request creates something new. Good forms prevent the double click.' },
            { t: 'Nothing: HTTP ignores the second request', why: 'HTTP has no memory of earlier requests.' },
            { t: 'The second request returns 404', why: 'The address exists. The server simply creates another entry.' },
          ],
        },
        {
          q: 'A doctor gets 403 Forbidden for a record. Will logging in again help?',
          options: [
            { t: 'No: the server knows who she is and does not allow it', correct: true, why: 'That is 403. Only a different role or permission helps.' },
            { t: 'Yes: 403 means the login has expired', why: 'An unknown or expired login is 401.' },
            { t: 'Yes, after a server restart', why: 'Nothing is broken. 403 is a deliberate decision.' },
          ],
        },
        {
          review: 'Review from chapter 4',
          q: 'What does `curl -I` ask the server for?',
          options: [
            { t: 'Only the status line and headers (HEAD)', correct: true, why: 'No body is sent back.' },
            { t: 'The same as `-i`: everything', why: '`-i` shows headers and body; `-I` asks for the headers only.' },
            { t: 'An encrypted connection', why: 'Encryption depends on https, not on -I.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'secure',
      title: 'Who are you? Logins and HTTPS',
      minutes: 16,
      goal: 'Show the portal who you are with a token and a cookie, read a login off the wire, and check a real certificate.',
      steps: [
        {
          id: 'token',
          title: 'Show your token',
          learn: [
            'Many APIs identify the caller by a **token** in the header `Authorization: Bearer TOKEN`. Without it the portal answers **401** and the header `WWW-Authenticate: Bearer` says what it expects.',
            'The portal gives each role its own token. In a real hospital a token comes from the login and expires after minutes or hours.',
          ],
          example: { cmd: `curl -si ${URL}/patients/12/notes`, out: 'HTTP/1.1 401 Unauthorized\nServer: portal-demo\nWWW-Authenticate: Bearer\nContent-Type: application/json\nContent-Length: 25\nConnection: close\n\n{"error":"log in first"}', note: 'No token: 401.' },
          task: 'Read the clinical notes of patient 12 as the ward nurse, whose token is `nurse-7f3a`. (Reception has `reception-91bc`; try it too, if you like.)',
          check: { output: 'names', expect: `curl -s -H 'Authorization: Bearer nurse-7f3a' ${URL}/patients/12/notes` },
          diagnose: [
            { when: { stdout: /may not read clinical notes/ }, msg: 'That is the reception token: the portal knows who you are, but reception may not read notes (403). Use the nurse’s token, nurse-7f3a.' },
            { when: { stdout: /log in first/ }, msg: 'The portal saw no valid token. Send the header exactly: `-H \'Authorization: Bearer nurse-7f3a\'`.' },
          ],
          hints: ['`-H \'Authorization: Bearer nurse-7f3a\'` adds the header to the request.', `\`curl -s -H 'Authorization: Bearer nurse-7f3a' ${URL}/patients/12/notes\``],
          solution: `curl -s -H 'Authorization: Bearer nurse-7f3a' ${URL}/patients/12/notes`,
          success: 'The notes. The same request with the reception token gets 403: authentication (who are you?) and authorisation (what may you do?) are two different questions.',
        },
        {
          id: 'cookie',
          title: 'A cookie gives HTTP a memory',
          setup: LOGIN,
          learn: [
            'HTTP is **stateless**: every request stands alone, and the server forgets you after each answer. After a login the server therefore sends **Set-Cookie**, and the browser sends that value back with every later request in the header **Cookie**.',
            'This curl was built without its cookie store, so you send the header yourself with `-H`.',
          ],
          example: { cmd: `curl -si -d user=aydin ${URL}/login`, out: 'HTTP/1.1 200 OK\nServer: portal-demo\nSet-Cookie: session=7f3a; HttpOnly\nContent-Type: application/json\nContent-Length: 20\nConnection: close\n\n{"welcome":"aydin"}', note: 'The login answers with a session cookie.', afterSetup: true },
          task: `Now ask \`${URL}/me\` who you are, and send the session cookie from the login with it.`,
          check: { output: 'names', expect: "echo '{\"user\":\"aydin\"}'" },
          diagnose: [
            { when: { command: /\s-b\s/ }, msg: 'Good idea, and in a normal curl `-b` would work. This curl has no cookie store: send the header yourself, `-H \'Cookie: session=7f3a\'`.' },
            { when: { stdout: /no valid session cookie/ }, msg: 'The portal did not get the cookie, so it does not know you: every request stands alone. Add `-H \'Cookie: session=7f3a\'`.' },
            { when: { stdout: /welcome/ }, msg: 'That logged in again. Now ask /me, with the cookie.' },
          ],
          hints: ['The login said `Set-Cookie: session=7f3a`. Send it back as the header `Cookie: session=7f3a`.', `\`curl -s -H 'Cookie: session=7f3a' ${URL}/me\``],
          solution: `curl -s -H 'Cookie: session=7f3a' ${URL}/me`,
          success: 'The portal knows you again, only because of the cookie. Whoever has this cookie value is “aydin” for the portal. That is why cookies must never travel unencrypted.',
        },
        {
          id: 'sniff',
          title: 'Read a login off the wire',
          setup: FRESH,
          learn: [
            'Plain HTTP is not encrypted. Anyone between laptop and server, on the Wi-Fi, a switch or a router, can read every byte: addresses, passwords, cookies, patient data.',
            'The course program `sniff COMMAND` shows the readable content of the TCP packets of a command, as an eavesdropper on the network would see it.',
          ],
          example: { cmd: `sniff curl -s ${URL}/patients/12`, out: '--- 192.168.1.10:43442 > 192.0.2.80:80  (92 bytes)\nGET /patients/12 HTTP/1.1\nHost: portal.example.org\nUser-Agent: curl/8.7.1\nAccept: */*\n--- 192.0.2.80:80 > 192.168.1.10:43442  (157 bytes)\nHTTP/1.1 200 OK\nServer: portal-demo\nContent-Type: application/json\nContent-Length: 46\nConnection: close\n\n{"id":12,"name":"M. Weber","ward":3,"bed":12}', note: 'Name, ward and bed of a patient, readable for anyone on the way.', volatile: 'numbers' },
          task: `Sniff the login \`curl -s -d user=aydin ${URL}/login\`. Can an eavesdropper read the user name and the session cookie?`,
          check: { output: 'names', expect: "echo 'POST /login user=aydin Set-Cookie: session=7f3a;'" },
          diagnose: [
            { when: { stdout: /GET \/patients\/12/ }, msg: 'That is the patient record from the example. Sniff the login.' },
            { when: { command: /^\s*curl\b/ }, msg: 'The login worked, but nothing watched it. Put sniff in front.' },
          ],
          hints: ['Put sniff in front of the whole login command.', `\`sniff curl -s -d user=aydin ${URL}/login\``],
          solution: `sniff curl -s -d user=aydin ${URL}/login`,
          success: 'Everything is readable: `user=aydin` in the request, `Set-Cookie: session=7f3a` in the answer. With that cookie an eavesdropper is aydin. HTTPS puts TLS between TCP and HTTP: the same bytes then travel encrypted, and sniff would see only noise.',
        },
        {
          id: 'laptop',
          title: 'A real certificate',
          mode: 'report',
          where: 'laptop',
          learn: [
            'Before TLS encrypts anything, the server shows a **certificate**: its name, how long it is valid, and which certificate authority (**CA**) signed it. The browser trusts it only if all three checks pass.',
            'Open https://example.org in your browser and click the icon left of the address (padlock or settings), then the certificate. Or use curl on your laptop.',
          ],
          commands: {
            Windows: ['curl.exe -v https://example.org -o NUL', 'or: the padlock icon in the browser'],
            macOS: ['curl -v https://example.org -o /dev/null'],
            Linux: ['curl -v https://example.org -o /dev/null'],
          },
          example: { code: '* SSL connection using TLSv1.3 / AEAD-AES256-GCM-SHA384\n* Server certificate:\n*  subject: CN=www.example.net\n*  expire date: Mar  1 23:59:59 2027 GMT\n*  issuer: C=US; O=Some CA Inc; CN=Some CA TLS 2025\n*  SSL certificate verify ok.', file: 'curl -v on a Mac, shortened; names and dates replaced' },
          task: 'Look at the certificate of **https://example.org** on your own laptop. Who issued it, until when is it valid, and does it cover the name example.org?',
          fields: [
            { id: 'issuer', type: 'text', label: 'Issued by (organisation of the CA)' },
            { id: 'until', type: 'text', label: 'Valid until', help: 'For example: 1 March 2027' },
            { id: 'match', type: 'select', label: 'Does the certificate cover example.org?', options: [{ v: 'yes', t: 'yes' }, { v: 'no', t: 'no' }] },
          ],
          verify: v => {
            const issuer = String(v.issuer || '').trim(), until = String(v.until || '');
            const year = Math.max(0, ...nums(until).filter(n => n >= 2000 && n <= 2100));
            if (issuer.length < 2) return { ok: false, msg: 'Enter the organisation that issued the certificate: the line issuer (O=…) in curl, or “Issued by” in the browser.' };
            if (/^(\*\.)?example\.(org|com|net)$/i.test(issuer)) return { ok: false, msg: 'That is the name the certificate is for (subject). The issuer is the certificate authority that signed it.' };
            if (!year) return { ok: false, msg: 'Enter the date with its year, for example 1 March 2027. curl calls it expire date.' };
            if (year < 2026) return { ok: false, msg: `A certificate that expired in ${year} would make the browser warn you. Look again at the date when it expires, not when it was issued.` };
            if (v.match !== 'yes') return { ok: false, partial: true, msg: 'Your browser showed the padlock without a warning, so the name was checked and matches. Certificates often cover several names, like example.org and www.example.org.' };
            return { ok: true, msg: `Issued by ${issuer}, valid until ${year}, name checked. All three passed, so the browser trusts the key in the certificate and uses it to agree on a secret key with the server. Only then does any HTTP travel, encrypted.` };
          },
          hints: ['In curl: the lines issuer and expire date. In the browser: “Issued by” and “Expires on”.', 'If there was no warning, the name matched: that is one of the three checks.'],
          solution: 'Your values depend on the current certificate, for example:\nissued by: a CA such as DigiCert or Let’s Encrypt\nvalid until: a date in the future\ncovers example.org: yes',
          success: 'Certificate checked.',
        },
        {
          id: 'trust',
          title: 'When the browser warns',
          mode: 'report',
          learn: [
            'A browser shows the padlock only if the certificate names **this** website, has **not expired**, and was signed by a CA it **trusts**. If any check fails, it warns, and it is right to.',
            'Plain `http://` has no certificate at all: nothing is checked and nothing is encrypted, so there is nothing to warn about either.',
          ],
          example: { code: 'certificate for portal.example.org, opened as https://portal.example.org,\nvalid, signed by a trusted CA → padlock', file: 'all three checks pass' },
          task: 'What does the browser show in each case?',
          fields: CERTS.map(c => ({ id: c.id, type: 'select', label: c.label, options: TRUST })),
          verify: v => {
            const bad = CERTS.filter(c => v[c.id] !== c.want);
            if (!bad.length) return { ok: true, msg: 'Name, date, issuer: one failed check is enough for a warning. Never click a warning away on a clinical system: it may be exactly the eavesdropper from the previous steps, with his own certificate.' };
            const b = bad[0];
            const why = {
              ok: 'All three checks pass: right name, valid, trusted CA.',
              name: 'The certificate is valid, but for portal.example.org, not telemed.example.org.',
              expired: 'Right name and trusted CA, but the date check fails.',
              issuer: 'The browser does not know Ward 3 Test CA, so it cannot trust its signature.',
              plain: 'http without s uses no TLS. No certificate is shown, and everything travels readable.',
            }[b.want];
            return { ok: false, partial: bad.length === 1, msg: why };
          },
          hints: ['Check each case for the three questions: right name? still valid? trusted issuer?', 'http:// never shows a certificate.'],
          solution: CERTS.map(c => `${c.id.padEnd(8)} ${TRUST.find(t => t.v === c.want).t}`).join('\n'),
          success: 'Judged.',
        },
      ],
      quiz: [
        {
          q: 'Why does a portal need a cookie or token at all?',
          options: [
            { t: 'HTTP is stateless: without one, every request is from a stranger', correct: true, why: 'The cookie or token is what links the requests to your login.' },
            { t: 'Cookies make the connection encrypted', why: 'Encryption comes from TLS. A cookie sent over plain HTTP is readable.' },
            { t: 'TCP forgets the IP address after each packet', why: 'TCP keeps the connection; HTTP forgets the user between requests.' },
          ],
        },
        {
          q: 'An eavesdropper copies the session cookie from plain HTTP traffic. What can he do?',
          options: [
            { t: 'Send it himself and act as the logged-in user', correct: true, why: 'The server only sees the cookie. This is called session hijacking, and HTTPS prevents it.' },
            { t: 'Nothing: cookies only work in the browser that got them', why: 'A cookie is just a header. Any program can send it.' },
            { t: 'Only read the user name, not act as the user', why: 'Whoever has the cookie value is the user, for the server.' },
          ],
        },
        {
          review: 'Review from chapter 5',
          q: 'Which status code says: log in first?',
          options: [
            { t: '401 Unauthorized', correct: true, why: 'The server does not know who you are yet.' },
            { t: '403 Forbidden', why: '403: known user, still not allowed.' },
            { t: '500 Internal Server Error', why: 'That is a failure of the server.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 7
    {
      id: 'challenge',
      title: 'Mini challenge: the web report',
      minutes: 7,
      goal: 'Collect four facts about the portal in one report, with less help.',
      steps: [
        {
          id: 'report',
          title: 'Write the web report',
          setup: 'rm -rf ~/reports',
          learn: [
            'The IT service desk wants four facts about the portal in a small report, one `key=value` per line, without spaces.',
            'You found every value in this practical: the address and port where the portal’s web server listens, the same for the database, and two status codes, which you can also ask the portal for again.',
          ],
          example: { cmd: "echo server=$(netstat -tln | awk '$4 ~ /:80$/ {print $4}')", out: 'server=192.0.2.80:80', note: '`$( )` puts the output of a command into the line. You may also type the values by hand.' },
          task: 'Create `~/reports/web.txt` with exactly these four keys: `server` (address:port of the web server), `database` (address:port of the database), `notes` (status code of the notes of patient 12 **without** a token) and `old` (status code of `/portal-old`).',
          check: { state: REPORT_CHECK },
          reasons: {
            MISSING: 'There is no `~/reports/web.txt` yet. Create the folder with `mkdir -p ~/reports`, then write the lines with `echo ... >` and `>>`.',
            SERVER: 'The line `server=…` is missing or wrong. Chapter 1: the local address of port 80 in `netstat -tln`, written as address:port.',
            DB: 'The line `database=…` is missing or wrong. Chapter 1: the program that only this laptop can reach.',
            NOTES: 'The line `notes=…` is missing or wrong. Chapter 6: what does the portal answer without a token? Only the number.',
            OLD: 'The line `old=…` is missing or wrong. Ask the portal: `curl -s -o /dev/null -w \'%{http_code}\\n\'` for /portal-old.',
            EXTRA: 'All four values are right, but the file has more than four lines. Keep only the four `key=value` lines.',
          },
          hints: ['Start with `mkdir -p ~/reports`, then `echo server=192.0.2.80:80 > ~/reports/web.txt`.', 'Add the other three lines with `>>`. Check with `cat ~/reports/web.txt`.'],
          solution: 'mkdir -p ~/reports\necho server=192.0.2.80:80 > ~/reports/web.txt\necho database=127.0.0.1:5432 >> ~/reports/web.txt\necho notes=401 >> ~/reports/web.txt\necho old=301 >> ~/reports/web.txt',
          success: 'Report complete. Address and port name a service; the status code tells you whether a request worked, and who must act if it did not.',
        },
      ],
      quiz: [
        {
          q: 'The portal works on the ward, but a scan shows port 443 closed and port 80 open. What should the service desk do?',
          options: [
            { t: 'Ask for HTTPS on 443: patient data and logins travel readable today', correct: true, why: 'Plain HTTP exposes everything on the way, as sniff showed.' },
            { t: 'Nothing: the portal answers, so all is well', why: 'Working is not the same as secure.' },
            { t: 'Close port 80 as well', why: 'Then the portal would not work at all. HTTPS must be added first.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'Which transport does a video consultation use for its live picture?',
          options: [
            { t: 'Usually UDP: a late frame is useless', correct: true, why: 'Waiting for a resend would freeze the picture.' },
            { t: 'Always TCP: every pixel must arrive', why: 'A lost pixel is invisible a moment later. Freezing is worse.' },
            { t: 'DNS', why: 'DNS only turns the server’s name into an address.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['netstat -tln / -uln', 'which programs listen on which TCP / UDP ports'],
    ['tcping ADDRESS PORT', 'is a TCP port open or closed?'],
    ['socat - TCP:HOST:PORT', 'open a TCP connection and talk to the server yourself'],
    ['capture COMMAND', 'show the TCP and UDP packets of a command (course program, uses tcpdump)'],
    ['sniff COMMAND', 'show the readable content of the packets (course program)'],
    ['curl -si URL', 'fetch a page with status line and headers'],
    ['curl -sI URL', 'HEAD request: status and headers only'],
    ["curl -s -o /dev/null -w '%{http_code}\\n' URL", 'only the status code'],
    ['curl -d DATA / -X METHOD / -H HEADER', 'POST data, choose the method, add a header'],
    ['curl -v https://… (own laptop)', 'show the TLS connection and the server certificate'],
  ],

  done: {
    lead: 'You found which programs listen on which ports, watched TCP open and refuse connections, numbered bytes and repaired a lost segment by hand, spoke HTTP to a patient portal by hand, booked and failed to cancel an appointment, logged in with a token and a cookie, read a login off the wire, and checked a real certificate.',
    columns: ['Command', 'What it does'],
    recap: [
      'The **IP address** brings data to the computer, the **port** to the program. A program listening on **127.0.0.1** is reachable only from the same computer.',
      '**TCP** opens connections with **SYN, SYN-ACK, ACK**, numbers every byte, and repairs losses (duplicate ACKs, resend). A closed port answers **RST**. **UDP** just sends.',
      '**HTTP** is plain text: request line with **method**, headers (Host!), empty line, body. The answer starts with a **status code**: 2 worked, 3 elsewhere, 4 client, 5 server.',
      'HTTP is **stateless**: tokens and **cookies** tell the server who you are. Whoever has them is you.',
      '**HTTPS** = HTTP over **TLS**: encrypted, and the server proves its identity with a **certificate** (name, validity, trusted CA).',
    ],
  },
};
})();
