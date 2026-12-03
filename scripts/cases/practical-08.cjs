/*
 * Test cases for every exercise of Practical 08, shared by test_learning.cjs and
 * test_course_browser.cjs.
 *
 * Shell steps (browser Linux): wrong commands with the expected feedback, alternative correct
 * commands. Every case starts from the step's setup (Reset exercise), so no undo is needed.
 * Report steps: answers as { fieldId: value }; verify() recomputes every expected value.
 */
const U = 'https://portal.example.org';
const KILL2 = "kill $(ps | grep 'app.lua app2' | grep -v grep | awk '{print $1}')";   // without the PID file
const REPORT = lines => `mkdir -p ~/reports; printf '${lines.join('\\n')}\\n' > ~/reports/security.txt`;
const GOOD = ['tampered=P002.txt', 'bad_signature=report-P003.txt', 'secret=10', 'forwarded_for=192.168.1.10'];
module.exports = {
  saved: {},

  // ---------------------------------------------------------------- shell steps
  'cipher/shift': {
    wrong: [['caesar 3 < ~/inbox/note.txt', /encrypted twice/], ['cat ~/inbox/note.txt', /ciphertext itself/]],
    alts: ['caesar 23 < ~/inbox/note.txt', 'cat ~/inbox/note.txt | caesar -3'],
  },
  'cipher/brute': {
    wrong: [['for k in $(seq 1 25); do caesar -$k < ~/inbox/intercept.txt; done', /All 25/], ['for k in $(seq 1 25); do echo "$k $(caesar -$k < ~/inbox/intercept.txt)"; done | grep patient', /key number/]],
    alts: ['for k in $(seq 1 25); do caesar -$k < ~/inbox/intercept.txt; done | grep -i patient', 'for k in $(seq 25); do caesar $k < ~/inbox/intercept.txt; done | grep potassium'],
  },
  'hash/avalanche': {
    wrong: [["echo -n 'potassium 4.1' | sha256sum", /4\.1 from the example/], ["echo 'potassium 4.2' | sha256sum", /newline/]],
    alts: ["printf 'potassium 4.2' | sha256sum", 'echo -n "potassium 4.2" | sha256sum'],
  },
  'hash/check': {
    wrong: [['sha256sum -c SHA256SUMS 2>/dev/null; true', /All three/]],
    alts: ['sha256sum -c SHA256SUMS 2>/dev/null | grep FAILED', 'cd ~/results && sha256sum -c SHA256SUMS | grep -v OK'],
  },
  'hash/hmac': {
    wrong: [['hmac ~/keys/ward-lab.key P001.txt; grep P001 HMACS', /P001 from the example/], ['hmac ~/keys/ward-lab.key P002.txt', /One line/]],
    alts: ['hmac ~/keys/ward-lab.key ~/results/P002.txt; grep P002 ~/results/HMACS', 'grep P002 HMACS; hmac ~/keys/ward-lab.key P002.txt'],
  },
  'dh/public': {
    wrong: [["echo '5^6 % 23' | bc", /Alice’s value/], ["echo '5^15' | bc", /without the remainder/]],
    alts: ["echo '(5^15) % 23' | bc", 'echo "5^15 % 23" | bc'],
  },
  'dh/shared': {
    wrong: [["echo '5^15 % 23' | bc", /public value again/]],
    alts: ['echo "8^15 % 23" | bc', "echo '(8^15)%23' | bc"],
  },
  'dh/eve': {
    wrong: [['for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done', /All 22/], ['for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | grep \' 8$\'', /Alice’s secret/]],
    alts: ['for x in $(seq 1 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | grep " 19$"', 'for x in $(seq 22); do echo "$x $(echo "5^$x % 23" | bc)"; done | awk \'$2 == 19\''],
  },
  'trust/verify': {
    wrong: [['sig verify ~/keys/lab.pub report-P001.txt', /another patient/]],
    alts: ['sig verify ~/keys/lab.pub ~/signed/report-P003.txt', 'cd ~/signed && sig verify ~/keys/lab.pub report-P003.txt'],
  },
  'trust/sign': {
    wrong: [['sig sign ~/keys/ward3.key referral.txt', /no discharge\.txt\.sig/], ['sig sign ~/keys/ward3.key referral.txt; cp referral.txt.sig discharge.txt.sig', /does not verify/]],
    alts: ['sig sign ~/keys/ward3.key discharge.txt; sig verify ~/keys/ward3.pub discharge.txt', 'sig sign ~/keys/ward3.key ~/letters/discharge.txt'],
  },
  'trust/chain': {
    wrong: [['chain portal.example.org', /portal from the example/], ['chain results.example.org', /another server/]],
    alts: ['chain lab.example.org ~/certs/lab.example.org.crt', 'cd ~/certs; chain lab.example.org'],
  },
  'tls/handshake': {
    wrong: [[`tlsget ${U}/api/patients/P003`, /Add -v/], [`tlsget -v ${U}/api/patients/P001`, /P001/]],
    alts: [`tlsget -vi ${U}/api/patients/P003`, 'tlsget -v https://portal.example.org/api/patients/P003'],
  },
  'tls/wire': {
    wrong: [['sniff curl -s http://portal.example.org/', /plain http/], [`tlsget ${U}/api/patients/P003`, /only the answer/]],
    alts: [`sniff tlsget -i ${U}/api/patients/P003`, 'sniff tlsget https://portal.example.org/api/patients/P003'],
  },
  'scale/rr': {
    wrong: [[`tlsget -i ${U}/api/health | grep X-Served-By`, /One request/], [`tlsget ${U}/api/health > /dev/null; for i in 1 2 3; do tlsget -i ${U}/api/health | grep X-Served-By; done`, /did not start at app1/]],
    alts: [`for i in $(seq 3); do tlsget -i ${U}/api/health | grep X-Served; done`, `for i in 1 2 3; do tlsget -i ${U}/api/health; done | grep X-Served-By`],
  },
  'scale/down': {
    wrong: [[`tlsget ${U}/api/health; tlsget ${U}/api/health; grep app2 /var/log/edge.log`, /still answered/]],
    alts: [`${KILL2}; tlsget ${U}/api/health; tlsget ${U}/api/health; grep app2 /var/log/edge.log`, `kill $(cat /run/portal/app2.pid); tlsget ${U}/api/health; tlsget ${U}/api/health; grep down /var/log/edge.log`, `${KILL2}; for i in 1 2; do tlsget ${U}/api/health > /dev/null; done; grep down /var/log/edge.log`],
  },
  'scale/xff': {
    wrong: [[`tlsget ${U}/api/patients/P001; tail -n 1 /var/log/edge.log`, /edge log/], [`tlsget ${U}/api/patients/P001`, /Only the answer/]],
    alts: [`tlsget ${U}/api/patients/P001 > /dev/null; tail -n 1 /var/log/portal/app1.log /var/log/portal/app2.log`, `tlsget ${U}/api/patients/P001; cat /var/log/portal/app*.log`],
  },
  'scale/sticky': {
    wrong: [[`tlsget -c ~/jar -d user=lang ${U}/api/login`, /One answer/], [`tlsget -c ~/jar -d user=lang ${U}/api/login; tlsget ${U}/api/me; tlsget ${U}/api/me`, /same cookie file/]],
    alts: [`tlsget -c ~/jar -d user=lang ${U}/api/login; for i in 1 2; do tlsget -c ~/jar ${U}/api/me; done`, `tlsget -c /tmp/c -d user=lang ${U}/api/login; tlsget -c /tmp/c ${U}/api/me; tlsget -c /tmp/c ${U}/api/me`],
  },
  'challenge/report': {
    wrong: [
      ['true', /no ~\/reports\/security\.txt/],
      [REPORT(GOOD.map(l => l.replace('P002.txt', 'P001.txt'))), /tampered=/],
      [REPORT(GOOD.map(l => l.replace('secret=10', 'secret=2'))), /19\^9 mod 23/],
      [REPORT(GOOD.concat(['extra=1'])), /more than four lines/],
    ],
    alts: [
      REPORT(GOOD),
      "mkdir -p ~/reports; echo tampered=P002.txt > ~/reports/security.txt; echo bad_signature=report-P003.txt >> ~/reports/security.txt; echo secret=$(echo '19^9 % 23' | bc) >> ~/reports/security.txt; echo forwarded_for=192.168.1.10 >> ~/reports/security.txt",
    ],
  },

  // ---------------------------------------------------------------- report steps
  'cipher/keys': {
    wrong: [[{ caesar: '26', aes: 'universe', secret: 'key' }, /no key at all/], [{ caesar: '25', aes: 'years', secret: 'key' }, /age of the universe|10\^19/], [{ caesar: '25', aes: 'universe', secret: 'both' }, /Kerckhoffs/]],
    alts: [{ caesar: ' 25 ', aes: 'universe', secret: 'key' }],
    model: { caesar: '25', aes: 'universe', secret: 'key' },
  },
  'hash/forge': {
    wrong: [[{ notice: 'failed', need: 'key' }, /replaced both/], [{ notice: 'ok', need: 'longer' }, /SHA-512/]],
    alts: [],
    model: { notice: 'ok', need: 'key' },
  },
  'dh/mallory': {
    wrong: [[{ eve: 'yes', mallory: 'no', need: 'auth' }, /p = 23/], [{ eve: 'no', mallory: 'yes', need: 'auth' }, /shares one with Mallory/], [{ eve: 'no', mallory: 'no', need: 'bigger' }, /stops Eve, not Mallory/]],
    alts: [],
    model: { eve: 'no', mallory: 'no', need: 'auth' },
  },
  'trust/roles': {
    wrong: [[{ sign: 'pub', verify: 'pub', hidden: 'yes' }, /private key/], [{ sign: 'priv', verify: 'priv', hidden: 'yes' }, /public key/], [{ sign: 'priv', verify: 'pub', hidden: 'no' }, /plain text/]],
    alts: [],
    model: { sign: 'priv', verify: 'pub', hidden: 'yes' },
  },
  'trust/warn': {
    wrong: [[{ archive: 'date', results: 'sig', wearable: 'sig', cafe: 'root' }, /another name/], [{ archive: 'ok', results: 'name', wearable: 'sig', cafe: 'root' }, /NOT trusted/], [{ archive: 'date', results: 'name', wearable: 'sig', cafe: 'name' }, /trust store/]],
    alts: [],
    model: { archive: 'date', results: 'name', wearable: 'sig', cafe: 'root' },
  },
  'tls/readable': {
    wrong: [[{ wifi: 'yes', edge: 'yes', inner: 'yes', app: 'yes' }, /dots/], [{ wifi: 'no', edge: 'yes', inner: 'no', app: 'yes' }, /plain text/]],
    alts: [],
    model: { wifi: 'no', edge: 'yes', inner: 'yes', app: 'yes' },
  },
  'tls/observer': {
    wrong: [[{ seen: ['ip', 'port', 'sni', 'size', 'path'] }, /encrypted records/], [{ seen: ['ip', 'port', 'size'] }, /ClientHello/], [{ seen: ['ip', 'port', 'sni'] }, /sizes/]],
    alts: [],
    model: { seen: ['ip', 'port', 'sni', 'size'] },
  },
  'scale/fix': {
    wrong: [[{ fix: ['sticky', 'shared', 'token', 'bigger'] }, /bigger app1/], [{ fix: ['shared', 'token'] }, /Sticky/], [{ fix: ['sticky', 'shared'] }, /signed token/]],
    alts: [],
    model: { fix: ['sticky', 'shared', 'token'] },
  },
  'laptop/real': {
    wrong: [[{ version: '1.3', count: '1', root: 'ISRG Root X1' }, /at least the CA/], [{ version: '1.3', count: '3', root: 'www.who.int' }, /bottom of the chain/], [{ version: '1.3', count: '9', root: 'Some Root' }, /Chains are short/]],
    alts: [{ version: '1.2', count: '3', root: 'DigiCert Global Root G2' }, { version: 'none', count: '2', root: 'GTS Root R1' }],
    model: { version: '1.3', count: '3', root: 'ISRG Root X1' },
  },
  'laptop/compare': {
    wrong: [[{ same: ['shares', 'cert', 'enc', 'sni', 'size'] }, /key sizes/], [{ same: ['shares', 'cert'] }, /holds for both/]],
    alts: [],
    model: { same: ['shares', 'cert', 'enc', 'sni'] },
  },
};
