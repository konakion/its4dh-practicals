/*
 * Test cases for every exercise of Practical 06, shared by test_learning.cjs and
 * test_course_browser.cjs.
 *
 * Shell steps (browser Linux): wrong commands with the expected feedback, alternative correct
 * commands. Every case starts from the step's setup (Reset exercise), so no undo is needed.
 * Report steps: answers as { fieldId: value }; verify() recomputes every expected value.
 */
const U = 'http://portal.example.org';
const REPORT = lines => `mkdir -p ~/reports; printf '${lines.join('\\n')}\\n' > ~/reports/web.txt`;
const GOOD = ['server=192.0.2.80:80', 'database=127.0.0.1:5432', 'notes=401', 'old=301'];
module.exports = {
  saved: {},

  // ---------------------------------------------------------------- shell steps
  'ports/listen': {
    wrong: [['netstat -uln', /UDP list/], ['netstat -tl', /names/]],
    alts: ['netstat -ltn', 'netstat -lnt'],
  },
  'ports/local': {
    wrong: [['netstat -tln | grep :80', /web server from the example/], ['netstat -tln | grep :25', /whole network/], ['netstat -tln', /whole list/]],
    alts: ['netstat -tln | grep 5432', "netstat -tln | grep '127\\.'"],
  },
  'ports/knock': {
    wrong: [['tcping 192.0.2.80 443', /port 443 from the example/], ['tcping 192.0.2.80 26', /Nobody listens/], ['tcping 192.0.2.80 80', /web server/]],
    alts: ['tcping 192.0.2.80 25 | cat'],
  },
  'ports/banner': {
    wrong: [['socat - TCP:127.0.0.1:5432', /database from the example/], ['socat - TCP:mail.example.org:26', /port 25/]],
    alts: ['socat - TCP:192.0.2.80:25', 'socat TCP:mail.example.org:25 -'],
  },
  'handshake/three': {
    wrong: [['capture tcping 127.0.0.1 5432', /database from the example/], ['tcping 192.0.2.80 25', /nothing captured it/]],
    alts: ['capture tcping mail.example.org 25', 'capture tcping 192.0.2.80 25 | head -n 3', 'capture socat - TCP:192.0.2.80:25'],
  },
  'handshake/refused': {
    wrong: [['capture tcping 127.0.0.1 6000', /port 6000 from the example/], ['capture curl -s http://192.0.2.80/', /open port/], ['curl -s http://192.0.2.80:8080/', /put capture in front/]],
    alts: ['capture tcping 192.0.2.80 8080', 'capture curl -s http://portal.example.org:8080/'],
  },
  'reliable/udp': {
    wrong: [['capture nslookup lab.example.org', /lookup from the example/], ['capture curl -s -o /dev/null http://192.0.2.80/patients/12', /No DNS here/], [`curl -s -o /dev/null ${U}/patients/12`, /nothing captured it/]],
    alts: [`capture curl -s ${U}/patients/12`, `capture curl -s -o /dev/null ${U}/patients/12 | head -n 3`],
  },
  'http/response': {
    wrong: [[`curl -s ${U}/patients/12`, /only the body/], [`curl -si ${U}/`, /start page/], [`curl -si ${U}/patient/12`, /Check the path/]],
    alts: [`curl -i ${U}/patients/12`, 'curl -si http://192.0.2.80/patients/12'],
  },
  'http/status': {
    wrong: [[`curl -sI ${U}/patients/12 | head -n 1`, /Ask for \/patients\/99/], [`curl -sI ${U}/patients/99`, /more than the status line/], [`curl -s ${U}/patients/99`, /That is the body/]],
    alts: [`curl -si ${U}/patients/99 | head -n 1`, `curl -sI ${U}/patients/99 | grep HTTP`],
  },
  'http/raw': {
    wrong: [["printf 'GET /patients/12 HTTP/1.1\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80", /no Host header/],
      ["printf 'GET patients 12\\r\\nHost: portal.example.org\\r\\n\\r\\n' | socat - TCP:192.0.2.80:80", /not a valid request line/]],
    alts: ["printf 'GET /patients/12 HTTP/1.1\\nHost: portal.example.org\\n\\n' | socat - TCP:192.0.2.80:80",
      "printf 'GET /patients/12 HTTP/1.1\\r\\nHost: portal.example.org\\r\\n\\r\\n' | socat - TCP:portal.example.org:80"],
  },
  'methods/code': {
    wrong: [[`curl -s ${U}/reports/q3`, /That is the body/], [`curl -s -o /dev/null -w '%{http_code}\\n' ${U}/patients/12`, /patient 12 from the example/], [`curl -sI ${U}/reports/q3 | head -n 1`, /number alone/]],
    alts: [`curl -s -o /dev/null -w '%{http_code}' ${U}/reports/q3`, `curl -o /dev/null -s -w '%{http_code}\\n' http://192.0.2.80/reports/q3`],
  },
  'methods/post': {
    wrong: [[`curl -s ${U}/appointments`, /no appointment yet/], [`curl -si -d '{}' ${U}/appointments`, /got no date/],
      [`curl -s -H 'Content-Type: application/json' -d '{"date":"2026-12-04"}' ${U}/appointments`, /not for 2026-12-03/]],
    alts: [`curl -s -H 'Content-Type: application/json' -d '{"date":"2026-12-03"}' ${U}/appointments`, `curl -si -X POST -d '{"date": "2026-12-03"}' ${U}/appointments`],
  },
  'methods/delete': {
    wrong: [[`curl -s ${U}/appointments/88`, /only reads/], [`curl -si -X DELETE ${U}/appointments/99`, /Delete number 88/], [`curl -si -X PATCH ${U}/appointments/88`, /Use DELETE/]],
    alts: [`curl -s -X DELETE ${U}/appointments/88`, `curl -i -s -X DELETE ${U}/appointments/88`],
  },
  'secure/token': {
    wrong: [[`curl -s -H 'Authorization: Bearer reception-91bc' ${U}/patients/12/notes`, /reception token/], [`curl -s -H 'Authorization: nurse-7f3a' ${U}/patients/12/notes`, /no valid token/]],
    alts: [`curl -si -H 'Authorization: Bearer nurse-7f3a' ${U}/patients/12/notes`, `curl -s ${U}/patients/12/notes -H "Authorization: Bearer nurse-7f3a"`],
  },
  'secure/cookie': {
    wrong: [[`curl -s ${U}/me`, /did not get the cookie/], [`curl -s -b session=7f3a ${U}/me`, /no cookie store/], [`curl -s -d user=aydin ${U}/login`, /logged in again/]],
    alts: [`curl -si -H 'Cookie: session=7f3a' ${U}/me`, `curl -s -d user=aydin ${U}/login > /dev/null; curl -s -H 'Cookie: session=7f3a' ${U}/me`],
  },
  'secure/sniff': {
    wrong: [[`sniff curl -s ${U}/patients/12`, /record from the example/], [`curl -s -d user=aydin ${U}/login`, /nothing watched it/]],
    alts: [`sniff curl -si -d user=aydin ${U}/login`],
  },
  'challenge/report': {
    wrong: [['ls', /no `?~\/reports\/web\.txt`? yet/],
      [REPORT(['server=192.0.2.80'].concat(GOOD.slice(1))), /address:port/],
      [REPORT(GOOD.slice(0, 1).concat(['database=192.0.2.80:25'], GOOD.slice(2))), /only this laptop/],
      [REPORT(GOOD.slice(0, 2).concat(['notes=403', GOOD[3]])), /without a token/],
      [REPORT(GOOD.slice(0, 3).concat(['old=200'])), /portal-old/],
      [REPORT(['web report'].concat(GOOD)), /more than four lines/]],
    alts: [REPORT(GOOD.slice().reverse()),
      `mkdir -p ~/reports; cd ~/reports; echo server=$(netstat -tln | awk '$4 ~ /:80$/ {print $4}') > web.txt; echo database=127.0.0.1:5432 >> web.txt; echo notes=$(curl -s -o /dev/null -w '%{http_code}' ${U}/patients/12/notes) >> web.txt; echo old=$(curl -s -o /dev/null -w '%{http_code}' ${U}/portal-old) >> web.txt`],
  },

  // ---------------------------------------------------------------- report steps
  'ports/urls': {
    wrong: [
      [{ https: '80', lab: '8080', http: '80' }, /its own standard port: 443/],
      [{ https: '443', lab: '80', http: '80' }, /8080/],
      [{ https: '443', lab: '8080', http: '443' }, /standard port of HTTP, 80/],
      [{ https: 'x', lab: '8080', http: '80' }, /whole number/],
    ],
    alts: [{ https: ' 443 ', lab: '8080', http: '80' }],
    model: { https: '443', lab: '8080', http: '80' },
  },
  'handshake/numbers': {
    wrong: [
      [{ syn: '202399394', sseq: '1812775195', sack: '202399394', ack: '1812775196' }, /copy the seq twice/],
      [{ syn: '202399394', sseq: '1812775195', sack: '3040266623', ack: '1812775196' }, /do not belong together/],
      [{ syn: '202399394', sseq: '1812775195', sack: '202399395', ack: '1812775195' }, /not the same number/],
      [{ syn: '202399394', sseq: '1812775195', sack: '202399395', ack: '202399396' }, /second direction/],
      [{ syn: 'seq=', sseq: '1', sack: '2', ack: '3' }, /all four numbers/],
    ],
    alts: [{ syn: '3456037579', sseq: '2198960399', sack: '3456037580', ack: '2198960400' }, { syn: '4294967295', sseq: '7', sack: '0', ack: '8' }],
    model: { syn: '202399394', sseq: '1812775195', sack: '202399395', ack: '1812775196' },
  },
  'reliable/choose': {
    wrong: [
      [{ dns: 'tcp', pdf: 'tcp', video: 'udp', mail: 'tcp' }, /DNS lookup.*UDP/],
      [{ dns: 'udp', pdf: 'tcp', video: 'tcp', mail: 'tcp' }, /late video frame/],
      [{ dns: 'udp', pdf: 'udp', video: 'udp', mail: 'tcp' }, /one missing byte/],
    ],
    alts: [],
    model: { dns: 'udp', pdf: 'tcp', video: 'udp', mail: 'tcp' },
  },
  'reliable/segments': {
    wrong: [
      [{ seqs: '1 1000 2000 3000', ack: '4001' }, /second starts at 1,001/],
      [{ seqs: '1 1001 2001', ack: '4001' }, /4 segments/],
      [{ seqs: '0 1000 2000 3000', ack: '4000' }, /Start at 1/],
      [{ seqs: '1 1001 2001 3001', ack: '4000' }, /one after the last byte/],
      [{ seqs: '1 1001 2001 3001', ack: '3001' }, /where the last segment starts/],
      [{ seqs: 'one two', ack: '4001' }, /separated by spaces/],
    ],
    alts: [{ seqs: '1, 1001, 2001, 3001', ack: ' 4001' }],
    model: { seqs: '1 1001 2001 3001', ack: '4001' },
  },
  'reliable/loss': {
    wrong: [
      [{ acks: '1001 3001 4001', after: '4001' }, /never skips a gap/],
      [{ acks: '1 1001 1001', after: '4001' }, /expects byte 1001/],
      [{ acks: '1001 1001 1001', after: '2001' }, /confirms everything up to the end/],
      [{ acks: '1001 1001', after: '4001' }, /three ack numbers/],
      [{ acks: '1001 2001 2001', after: '4001' }, /repeats ack 1001/],
    ],
    alts: [{ acks: '1001, 1001, 1001', after: '4001' }],
    model: { acks: '1001 1001 1001', after: '4001' },
  },
  'methods/codes': {
    wrong: [
      [{ c201: 'ok', c301: 'moved', c401: 'forbidden', c403: 'forbidden', c404: 'address', c500: 'server' }, /does not know who you are yet/],
      [{ c201: 'ok', c301: 'moved', c401: 'login', c403: 'login', c404: 'address', c500: 'server' }, /still says no/],
      [{ c201: 'ok', c301: 'moved', c401: 'login', c403: 'forbidden', c404: 'server', c500: 'server' }, /nothing at this address/],
      [{ c201: 'moved', c301: 'moved', c401: 'login', c403: 'forbidden', c404: 'address', c500: 'server' }, /201 Created: it worked/],
    ],
    alts: [],
    model: { c201: 'ok', c301: 'moved', c401: 'login', c403: 'forbidden', c404: 'address', c500: 'server' },
  },
  'secure/laptop': {
    wrong: [
      [{ issuer: 'x', until: '1 March 2027', match: 'yes' }, /organisation that issued/],
      [{ issuer: 'example.org', until: '1 March 2027', match: 'yes' }, /subject/],
      [{ issuer: 'DigiCert Inc', until: 'March', match: 'yes' }, /with its year/],
      [{ issuer: 'DigiCert Inc', until: '15 Jan 2024', match: 'yes' }, /expired in 2024/],
      [{ issuer: 'DigiCert Inc', until: '15 Jan 2027', match: 'no' }, /name was checked/],
    ],
    alts: [{ issuer: "Let's Encrypt", until: '2027-02-01', match: 'yes' }, { issuer: 'Some CA Inc', until: 'Mar  1 23:59:59 2027 GMT', match: 'yes' }],
    model: { issuer: 'DigiCert Inc', until: '15 January 2027', match: 'yes' },
  },
  'secure/trust': {
    wrong: [
      [{ good: 'ok', name: 'ok', expired: 'expired', self: 'issuer', plain: 'plain' }, /not telemed/],
      [{ good: 'ok', name: 'name', expired: 'ok', self: 'issuer', plain: 'plain' }, /date check fails/],
      [{ good: 'ok', name: 'name', expired: 'expired', self: 'ok', plain: 'plain' }, /does not know Ward 3 Test CA/],
      [{ good: 'ok', name: 'name', expired: 'expired', self: 'issuer', plain: 'ok' }, /uses no TLS/],
      [{ good: 'issuer', name: 'name', expired: 'expired', self: 'issuer', plain: 'plain' }, /All three checks pass/],
    ],
    alts: [],
    model: { good: 'ok', name: 'name', expired: 'expired', self: 'issuer', plain: 'plain' },
  },
};
