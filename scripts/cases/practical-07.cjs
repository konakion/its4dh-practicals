/*
 * Test cases for every exercise of Practical 07, shared by test_learning.cjs and
 * test_course_browser.cjs.
 *
 * Shell steps (browser Linux): wrong commands with the expected feedback, alternative correct
 * commands. Every case starts from the step's setup (Reset exercise), so no undo is needed.
 * Report steps: answers as { fieldId: value }; verify() recomputes every expected value.
 */
const U = 'http://portal.example.org';
const J = "-H 'Content-Type: application/json'";
const M78 = '{"patientId":"P001","measurement":"heart_rate","value":78,"unit":"bpm","timestamp":"2026-11-30T09:20:00Z"}';
const SPO2 = '{"patientId":"P003","measurement":"spo2","value":96,"unit":"%","timestamp":"2026-11-30T09:30:00Z"}';
const post = (body, extra = '') => `curl -s ${extra} ${J} -d '${body}' ${U}/api/measurements`;
const REPORT = lines => `mkdir -p ~/reports; printf '${lines.join('\\n')}\\n' > ~/reports/api.txt`;
const GOOD = ['backend=127.0.0.1:8000', 'created=/api/measurements/M011', 'p002_hr=91', 'loinc_spo2=59408-5'];
module.exports = {
  saved: {},

  // ---------------------------------------------------------------- shell steps
  'layers/lab': {
    wrong: [['layers tcping 192.0.2.81 443', /port 443 from the example/], ['layers curl -s http://portal.example.org/', /portal on this laptop/]],
    alts: ['layers curl -s lab.example.org/results', 'layers curl http://lab.example.org/'],
  },
  'layers/data': {
    wrong: [[`layers curl -s ${U}/`, /start page from the example/], [`layers curl -s ${U}/api/patients/P001/measurements`, /Another patient/]],
    alts: [`layers curl ${U}/api/patients/P002/measurements`, 'layers curl -s http://192.0.2.80/api/patients/P002/measurements'],
  },
  'inside/parts': {
    wrong: [['netstat -tln | grep :80', /also matches/], ['netstat -tln | grep 192.0.2.80', /web server from the example/], ['netstat -tln', /whole list/]],
    alts: ['netstat -tln | grep 8000', 'netstat -ltn | grep 127.0.0.1'],
  },
  'inside/frontend': {
    wrong: [[`curl -s ${U}/ | grep script`, /HTML page/], [`curl -s ${U}/app.js`, /whole program/]],
    alts: [`curl -s ${U}/app.js | grep 'fetch('`, 'curl -s http://192.0.2.80/app.js | grep fetch'],
  },
  'inside/via': {
    wrong: [[`curl -sI ${U}/app.js`, /static file/], [`curl -s '${U}/api/patients/P001/measurements?type=heart_rate'`, /That is the body/]],
    alts: [`curl -si '${U}/api/patients/P001/measurements?type=heart_rate'`, `curl -sI ${U}/api/patients/P001/measurements`],
  },
  'inside/db': {
    wrong: [['head -n 2 /var/lib/portal/measurements.db | wc -l', /Two/]],
    alts: ['wc -l /var/lib/portal/measurements.db', "grep -c '' /var/lib/portal/measurements.db"],
  },
  'read/one': {
    wrong: [[`curl -s ${U}/api/patients`, /whole collection/], [`curl -s ${U}/api/patients/p003`, /capital P/], [`curl -s ${U}/api/patient/P003`, /no such address/]],
    alts: [`curl ${U}/api/patients/P003`, 'curl -s http://192.0.2.80/api/patients/P003'],
  },
  'read/filter': {
    wrong: [[`curl -s ${U}/api/patients/P001/measurements | grep -c '"id"'`, /Five/], [`curl -s '${U}/api/patients/P001/measurements?type=heart_rate'`, /list itself/]],
    alts: [`curl -s '${U}/api/patients/P001/measurements?type=heart_rate' | grep -c heart_rate`, `curl -s "${U}/api/patients/P001/measurements?type=heart_rate" | grep -c bpm`],
  },
  'read/single': {
    wrong: [[`curl -s ${U}/api/measurements/M999`, /M999 from the example/], [`curl -s ${U}/api/measurements/M6`, /does not exist/]],
    alts: [`curl ${U}/api/measurements/M006`, 'curl -s http://192.0.2.80/api/measurements/M006'],
  },
  'write/post': {
    wrong: [[`curl -s -d '${M78}' ${U}/api/measurements`, /JSON header|Content-Type/], [post(M78.replace('"bpm"', '"BPM"')), /422/]],
    alts: [`curl -s -X POST -H 'content-type: application/json' --data '${M78}' ${U}/api/measurements`, post(M78, '-i').replace(U, 'http://192.0.2.80')],
  },
  'write/location': {
    wrong: [[`curl -s ${U}/api/measurements | grep -c '"id"'`, /count from the example/], [`curl -s ${U}/api/measurements/M012`, /does not exist/]],
    alts: ['curl -s http://192.0.2.80/api/measurements/M011', `curl ${U}/api/measurements/M011`],
  },
  'write/patch': {
    wrong: [[`curl -s -X PATCH ${J} -d '{"value":"eighty"}' ${U}/api/measurements/M011`, /the example/], [`curl -s -X PUT ${J} -d '{"value":80}' ${U}/api/measurements/M011`, /every field/]],
    alts: [`curl -s -X PATCH ${J} -d '{ "value": 80 }' ${U}/api/measurements/M011`, `curl -si --request PATCH ${J} --data '{"value":80}' http://192.0.2.80/api/measurements/M011`],
  },
  'write/delete': {
    wrong: [[`curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE ${U}/api/measurements/M999`, /M011/], [`curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE ${U}/api/measurements`, /single resource/]],
    alts: [`curl -s -X DELETE ${U}/api/measurements/M011`, `curl -si -X DELETE ${U}/api/measurements/M011`],
  },
  'errors/text': {
    wrong: [[`curl -si ${J} -d '{"x":1' ${U}/api/measurements | head -n 1`, /broken JSON from the example/], [post(M78), /got stored/], [`curl -s -d '${M78.replace('78', '"seventy"')}' ${U}/api/measurements`, /415/]],
    alts: [post(M78.replace('78', ' "seventy" ')), `curl -s -o /dev/null -w '%{http_code}\\n' ${J} -d '${M78.replace('78', '"seventy"')}' ${U}/api/measurements`],
  },
  'errors/range': {
    wrong: [[post(M78.replace('"bpm"', '"beats"')), /unit from the example/], [post(M78.replace('78', '120')), /got stored/]],
    alts: [post(M78.replace('78', '400'), '-i'), post(M78.replace('78', '400.0'))],
  },
  'errors/logs': {
    wrong: [[`curl -s ${U}/chart.js; cat /var/log/portal/web.log`, /web server’s log/], ['cat /var/log/portal/api.log', /empty/]],
    alts: [`curl -s ${U}/api/measurements/M999 > /dev/null; tail -n 1 /var/log/portal/api.log`, `curl -si ${U}/api/measurements/M999; grep M999 /var/log/portal/api.log`],
  },
  'interop/fhir': {
    wrong: [[`curl -s ${U}/fhir/Observation/M001 | grep -A 1 loinc`, /M001 from the example/], [`curl -s ${U}/fhir/Observation/M003`, /whole Observation/]],
    alts: [`curl -s ${U}/fhir/Observation/M003 | grep -A1 loinc`, `curl -s ${U}/fhir/Observation/M003 | grep -A 1 'loinc.org'`],
  },
  'challenge/report': {
    wrong: [
      [REPORT(GOOD), /not stored yet/],
      [`${post(SPO2)} >/dev/null; ${REPORT(GOOD.map(l => l.replace('M011', 'M012')))}`, /created=/],
      [`${post(SPO2)} >/dev/null; ${REPORT(GOOD.map(l => l.replace('91', '88')))}`, /p002_hr/],
      [`${post(SPO2)} >/dev/null; ${REPORT(GOOD.concat(['extra=1']))}`, /more than four lines/],
    ],
    alts: [
      `${post(SPO2)} >/dev/null; ${REPORT(GOOD)}`,
      `${post(SPO2)} >/dev/null; mkdir -p ~/reports; echo backend=$(netstat -tln | awk '$4 ~ /^127/ {print $4}') > ~/reports/api.txt; echo created=/api/measurements/M011 >> ~/reports/api.txt; echo p002_hr=91 >> ~/reports/api.txt; echo loinc_spo2=59408-5 >> ~/reports/api.txt`,
    ],
  },

  // ---------------------------------------------------------------- report steps
  'layers/whom': {
    wrong: [[{ dmac: 'lab', dip: 'lab', dport: 'program' }, /another network/], [{ dmac: 'gateway', dip: 'gateway', dport: 'program' }, /final computer/], [{ dmac: 'gateway', dip: 'lab', dport: 'lab' }, /program/]],
    alts: [],
    model: { dmac: 'gateway', dip: 'lab', dport: 'program' },
  },
  'layers/sizes': {
    wrong: [[{ frame: '147', data: '81', headers: '66' }, /request for P002/], [{ frame: '177', data: '111', headers: '177' }, /frame minus data/], [{ frame: '111', data: '177', headers: '66' }, /bigger than the data/]],
    alts: [{ frame: '179', data: '113', headers: '66' }],
    model: { frame: '177', data: '111', headers: '66' },
  },
  'inside/jobs': {
    wrong: [[{ appjs: 'web', chart: 'backend', check: 'backend', keep: 'db', proxy: 'web' }, /runs in the browser/], [{ appjs: 'backend', chart: 'frontend', check: 'backend', keep: 'db', proxy: 'web' }, /Static files/]],
    alts: [],
    model: { appjs: 'web', chart: 'frontend', check: 'backend', keep: 'db', proxy: 'web' },
  },
  'read/anatomy': {
    wrong: [[{ host: 'portal.example.org:80', port: '80', patient: 'P002', filter: 'spo2' }, /without :80/], [{ host: 'portal.example.org', port: '80', patient: 'P002', filter: 'type=spo2' }, /Only the value/], [{ host: 'portal.example.org', port: '80', patient: 'patients', filter: 'spo2' }, /segment after/]],
    alts: [{ host: 'Portal.Example.org', port: '80', patient: 'p002', filter: 'SpO2' }],
    model: { host: 'portal.example.org', port: '80', patient: 'P002', filter: 'spo2' },
  },
  'write/crud': {
    wrong: [[{ createm: 'POST', createc: '201', readm: 'GET', readc: '200', patchm: 'PUT', patchc: '200', deletem: 'DELETE', deletec: '204' }, /PUT replaces/], [{ createm: 'POST', createc: '201', readm: 'GET', readc: '200', patchm: 'PATCH', patchc: '200', deletem: 'DELETE', deletec: '200' }, /Not 200/]],
    alts: [],
    model: { createm: 'POST', createc: '201', readm: 'GET', readc: '200', patchm: 'PATCH', patchc: '200', deletem: 'DELETE', deletec: '204' },
  },
  'errors/who': {
    wrong: [[{ chart: 'backend', m999: 'backend', type: 'backend', putjs: 'web' }, /missing static file/], [{ chart: 'web', m999: 'backend', type: 'web', putjs: 'web' }, /Only the backend knows/]],
    alts: [],
    model: { chart: 'web', m999: 'backend', type: 'backend', putjs: 'web' },
  },
  'interop/legacy': {
    wrong: [[{ pulse: 'value', unit: 'bpm', level: 'syntactic' }, /shared meaning/], [{ pulse: 'measurement', unit: 'bpm', level: 'semantic' }, /which field holds 74/]],
    alts: [],
    model: { pulse: 'value', unit: 'bpm', level: 'semantic' },
  },
  'interop/observation': {
    wrong: [[{ loinc: '8867-4', ucum: 'Cel', subject: 'Patient/P003' }, /heart rate from the example/], [{ loinc: '8310-5', ucum: 'degrees Celsius', subject: 'Patient/P003' }, /unit for people/], [{ loinc: '8310-5', ucum: 'Cel', subject: 'P003' }, /resource type/]],
    alts: [{ loinc: '"8310-5",', ucum: '"Cel"', subject: 'Patient/P003' }],
    model: { loinc: '8310-5', ucum: 'Cel', subject: 'Patient/P003' },
  },
};
