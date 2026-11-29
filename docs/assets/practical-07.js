/*
 * Content for Practical 07 · Web applications & APIs (Pillar II, week 3).
 *
 * Rendered by the same engine as Practicals 01 to 06 (course-app.js). Text fields support
 * `code` and **bold**.
 *
 * The browser Linux is again the laptop on Ward 3 (192.168.1.10/24, gateway 192.168.1.1 with a
 * fixed MAC address, DNS resolver on 127.0.0.1, as in Practicals 05 and 06). The patient portal
 * runs inside the laptop, and the text says so. `boot` (run once as root before the snapshot)
 * gives the loopback the portal address 192.0.2.80 and starts the two parts of the portal:
 *   192.0.2.80:80    the web server (fixtures/p07/web.lua): static files from /srv/portal/www,
 *                    and a reverse proxy that forwards /api/, /fhir/ and /legacy/ to the backend
 *   127.0.0.1:8000   the application backend (fixtures/p07/api.lua): a JSON REST API with
 *                    validation, a FHIR view and a "wearable vendor" view of the same data
 * The "database" is a file per table in /var/lib/portal, one JSON object per line, readable but
 * not writable for the student: only the backend changes it. Both programs write a log to
 * /var/log/portal. POST /_reset on 127.0.0.1:8000 (course helper, not forwarded by the web
 * server) restores the original ten measurements and empties both logs; step setups use it.
 * `layers COMMAND` (fixtures/p07/layers) shows the first packet the laptop sends for a command,
 * layer by layer. lab.example.org (192.0.2.81) is not on this laptop: its packets really leave
 * through eth0 to the gateway, so the frame shows the gateway's MAC address. All data is fictional.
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
    // the portal: static files, two programs, a file database and two logs
    'C=/home/student/.course',
    'mkdir -p /srv/portal/www /var/lib/portal/seed /var/log/portal',
    'cp $C/web.lua $C/api.lua /srv/portal/',
    'cp $C/index.html $C/style.css $C/app.js /srv/portal/www/',
    'cp $C/measurements.db $C/patients.db /var/lib/portal/seed/',
    'cp /var/lib/portal/seed/*.db /var/lib/portal/',
    'rm -rf $C',
    'touch /var/log/portal/web.log /var/log/portal/api.log',
    'chmod 644 /var/lib/portal/*.db /var/log/portal/*.log',
    // -t 10: wait for the answer after the client has sent everything (the VM is slow)
    "setsid socat -t 10 TCP-LISTEN:80,bind=192.0.2.80,fork,reuseaddr EXEC:'lua /srv/portal/web.lua' </dev/null >/dev/null 2>&1 &",
    "setsid socat -t 10 TCP-LISTEN:8000,bind=127.0.0.1,fork,reuseaddr EXEC:'lua /srv/portal/api.lua' </dev/null >/dev/null 2>&1 &",
    "sysctl -q -w net.ipv4.ping_group_range='0 2147483647'",
    'chmod u+s /usr/bin/tcpdump',
    'sleep 1',
  ].join('\n');

  const U = 'http://portal.example.org';
  const RESET = 'curl -s -X POST http://127.0.0.1:8000/_reset';
  const DB = '/var/lib/portal/measurements.db';
  const JSONH = "-H 'Content-Type: application/json'";
  const M78 = '{"patientId":"P001","measurement":"heart_rate","value":78,"unit":"bpm","timestamp":"2026-11-30T09:20:00Z"}';
  const WITH_M011 = `${RESET}; curl -s ${JSONH} -d '${M78}' ${U}/api/measurements > /dev/null`;
  // last request of a kind in the backend log: "time METHOD TARGET CODE message"
  const LAST = (m, t) => `l=$(grep ' ${m} ${t} ' /var/log/portal/api.log | tail -n 1)`;

  // ---------------------------------------------------------------- data for report steps
  const OWNER = [{ v: 'gateway', t: 'the gateway router 192.168.1.1' }, { v: 'lab', t: 'the lab server 192.0.2.81' }, { v: 'program', t: 'the web server program on the lab server' }, { v: 'laptop', t: 'this laptop' }];
  const WHO = [
    { id: 'dmac', label: 'The **destination MAC address** `02:00:5e:00:01:01` belongs to …', want: 'gateway', why: 'A frame only travels to the next device on the link. `ip neigh` shows that 02:00:5e:00:01:01 is the MAC address of 192.168.1.1, the gateway.' },
    { id: 'dip', label: 'The **destination IP address** `192.0.2.81` belongs to …', want: 'lab', why: 'The IP address names the final computer, across all networks. It stays the same on every hop.' },
    { id: 'dport', label: 'The **destination port** `80` belongs to …', want: 'program', why: 'The port names the program on the destination computer: 80 is the web server.' },
  ];
  const PARTS = [{ v: 'frontend', t: 'frontend (JavaScript in the browser)' }, { v: 'web', t: 'web server' }, { v: 'backend', t: 'backend' }, { v: 'db', t: 'database' }];
  const JOBS = [
    { id: 'appjs', label: 'Delivers the file `app.js`, the same for every user', want: 'web', why: 'Static files come straight from the web server, which never asked the backend (no Via header).' },
    { id: 'chart', label: 'Draws the heart rates as a chart', want: 'frontend', why: '`app.js` does that. The server only sends the file; the code runs in the browser.' },
    { id: 'check', label: 'Refuses a heart rate of 400 bpm', want: 'backend', why: 'Checking the rules of the application is the backend’s job. Chapter 5 shows it.' },
    { id: 'keep', label: 'Keeps the measurements when the portal restarts', want: 'db', why: 'Programs forget everything when they stop. Rows in the database (here a file) persist.' },
    { id: 'proxy', label: 'Passes `/api/…` requests on to the program at 127.0.0.1:8000', want: 'web', why: 'The web server is a reverse proxy: it forwards dynamic requests and adds `Via: 1.1 portal-web`.' },
  ];
  const CRUD = [
    { id: 'create', label: 'Create a measurement', method: 'POST', code: 201 },
    { id: 'read', label: 'Read one measurement', method: 'GET', code: 200 },
    { id: 'patch', label: 'Change only its value', method: 'PATCH', code: 200 },
    { id: 'delete', label: 'Delete it', method: 'DELETE', code: 204 },
  ];
  const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => ({ v: m, t: m }));
  const ANSWERER = [{ v: 'web', t: 'the web server alone' }, { v: 'backend', t: 'the backend' }];
  const ERRS = [
    { id: 'chart', label: '`GET /chart.js` → 404', want: 'web', why: 'A missing static file: the web server looks in /srv/portal/www and answers itself. web.log has the line, api.log does not.' },
    { id: 'm999', label: '`GET /api/measurements/M999` → 404', want: 'backend', why: 'The web server forwarded it (/api/), and the backend found no such row: `no measurement M999` in api.log.' },
    { id: 'type', label: '`POST /api/measurements` without Content-Type → 415', want: 'backend', why: 'Only the backend knows that it wants JSON. The web server forwards every /api/ request unchecked.' },
    { id: 'putjs', label: '`PUT /app.js` → 405', want: 'web', why: 'Static files can only be read. The web server refuses other methods with 405 and an Allow header.' },
  ];
  const LEGACY = [
    { id: 'pulse', label: 'The wearable’s field `pulse` means the portal’s field …', want: 'value', options: ['value', 'measurement', 'unit', 'timestamp'] },
    { id: 'unit', label: 'The wearable’s `"measurementUnit":"beats/minute"` means the portal’s unit …', want: 'bpm', options: ['bpm', '%', 'Cel'] },
    { id: 'level', label: 'Both systems send valid JSON over HTTP. Which level of interoperability is missing?', want: 'semantic', options: ['technical', 'syntactic', 'semantic'] },
  ];
  const FHIR_T = { loinc: '8310-5', ucum: 'Cel', subject: 'Patient/P003' };

  // the mini challenge: a new SpO2 value for P003, then four facts in ~/reports/api.txt
  const SPO2 = '{"patientId":"P003","measurement":"spo2","value":96,"unit":"%","timestamp":"2026-11-30T09:30:00Z"}';
  const REPORT_CHECK = "f=~/reports/api.txt; row=$(grep '\"patientId\":\"P003\",\"measurement\":\"spo2\",\"value\":96,\"unit\":\"%\",\"timestamp\":\"2026-11-30T09:30:00Z\"' " + DB + " | head -n 1); id=$(echo \"$row\" | sed 's/^{\"id\":\"\\([^\"]*\\)\".*/\\1/'); " +
    "hr=$(grep '\"patientId\":\"P002\",\"measurement\":\"heart_rate\"' " + DB + " | tail -n 1 | sed 's/.*\"value\":\\([0-9.]*\\).*/\\1/'); " +
    "if [ -z \"$row\" ]; then echo NOROW; elif [ ! -f $f ]; then echo MISSING; elif ! grep -qx 'backend=127.0.0.1:8000' $f; then echo BACKEND; elif ! grep -qx \"created=/api/measurements/$id\" $f; then echo CREATED; " +
    "elif ! grep -qx \"p002_hr=$hr\" $f; then echo HR; elif ! grep -qx 'loinc_spo2=59408-5' $f; then echo LOINC; elif [ $(grep -c '' $f) != 4 ]; then echo EXTRA; else echo OK; fi";

window.PRACTICAL = {
  id: 'its4dh-p07',
  course: 'IT Systems for Digital Health Experts',
  title: 'Web applications & APIs',
  number: 'Practical 07',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'ward3-laptop',
  // Sourced before every command: the course programs are on the PATH.
  prelude: 'PATH="$HOME/bin:$PATH"',
  boot: BOOT,
  files: [
    { path: 'bin/layers', url: 'fixtures/p07/layers', readOnly: true, exec: true },
    { path: '.course/web.lua', url: 'fixtures/p07/web.lua' },
    { path: '.course/api.lua', url: 'fixtures/p07/api.lua' },
    { path: '.course/index.html', url: 'fixtures/p07/index.html' },
    { path: '.course/style.css', url: 'fixtures/p07/style.css' },
    { path: '.course/app.js', url: 'fixtures/p07/app.js' },
    { path: '.course/measurements.db', url: 'fixtures/p07/measurements.db' },
    { path: '.course/patients.db', url: 'fixtures/p07/patients.db' },
  ],

  intro: {
    lead: 'Back on Ward 3, one week later. You know how packets find the portal and how HTTP talks to it. Today you open the portal up: follow one request through every layer, take the server apart into web server, backend and database, and use its REST API like the dashboard does. Then you break it on purpose and find out who said no.',
    steps: [
      ['Read', 'a short explanation and one example.'],
      ['Try', 'it yourself in the Linux laptop inside this page, or by hand.'],
      ['Check', 'the result. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'The Linux in this page is the ward laptop on a practice network. To keep everything inside your browser, the patient portal runs on this laptop too, at the portal’s address 192.0.2.80. Ten measurements of three patients are stored; all of them are invented. Your progress is saved in this browser only.',
    demo: { cmd: 'hostname', out: 'ward3-laptop' },
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'layers',
      title: 'One request, four layers',
      minutes: 12,
      goal: 'Look at a real packet layer by layer and find out whom each header addresses.',
      steps: [
        {
          id: 'lab',
          title: 'Take a packet apart',
          learn: [
            'The course program `layers COMMAND` runs a command and shows the first packet the laptop sends for it, one line per layer, with the size of each header.',
            'The lab server `lab.example.org` is not on this laptop. Its packets really leave through the network card **eth0**. Nobody answers there, so you only see the first packet: TCP’s **SYN**.',
          ],
          example: { cmd: 'layers tcping 192.0.2.81 443', out: 'first packet with no data yet, sent through eth0: a frame of 74 bytes\n\nlayer       header from               to                 notes\nlink        14     02:1a:2b:00:00:10  02:00:5e:00:01:01  to the next device\ninternet    20     192.168.1.10       192.0.2.81         IPv4, TTL 64\ntransport   40     port 39710         port 443           TCP SYN\napplication -      0 bytes of data: TCP opens the connection first', note: 'A knock on port 443 of the lab server. The laptop’s own port differs on your screen.', volatile: 'numbers' },
          task: 'Show the first packet of the web request `curl -s http://lab.example.org/results`, layer by layer.',
          check: { output: 'names', expect: "echo '02:00:5e:00:01:01 192.0.2.81 SYN 80'" },
          diagnose: [
            { when: { stdout: /port 443 / }, msg: 'That is the knock on port 443 from the example. Run layers with the curl command.' },
            { when: { command: /^\s*curl\b/ }, msg: 'curl ran, but layers did not watch it. Put layers in front: `layers curl -s http://lab.example.org/results`.' },
            { when: { stdout: /through lo/ }, msg: 'That packet went to the portal on this laptop. Use the lab server: lab.example.org.' },
          ],
          hints: ['Put `layers` in front of the whole curl command.', '`layers curl -s http://lab.example.org/results`'],
          solution: 'layers curl -s http://lab.example.org/results',
          success: 'Four layers, three headers: 14 bytes for the frame, 20 for IP, 40 for TCP (with options). The destination port is 80 this time, because http:// means port 80. Look at the destination MAC address: it is not the lab server’s.',
        },
        {
          id: 'whom',
          title: 'Whom does each header address?',
          mode: 'report',
          learn: [
            'Every layer has its own address. The **MAC address** names the next device on the link, the **IP address** the final computer, the **port** the program on it.',
            '`ip neigh` lists the MAC addresses this laptop knows for its neighbours on the link. The gateway, 192.168.1.1, is one of them.',
          ],
          example: { cmd: 'ip neigh', out: '192.168.1.1 dev eth0 lladdr 02:00:5e:00:01:01 used 10/12/12 probes 0 PERMANENT', note: 'The gateway and its MAC address (lladdr). PERMANENT: entered by hand for this practice network, normally ARP finds it.', volatile: 'numbers' },
          task: 'In your packet to the lab server, whom does each destination address name?',
          fields: WHO.map(w => ({ id: w.id, type: 'select', label: w.label, options: OWNER })),
          verify: v => {
            const bad = WHO.filter(w => v[w.id] !== w.want);
            if (!bad.length) return { ok: true, msg: 'Three addresses, three jobs: next device, final computer, program. The router will throw this frame away and build a new one for the next link; the IP packet inside travels on.' };
            const b = bad[0];
            if (b.id === 'dmac' && v.dmac === 'lab') return { ok: false, partial: bad.length === 1, msg: 'The lab server is in another network, several links away. A frame never leaves its link: compare the MAC address with `ip neigh`.' };
            return { ok: false, partial: bad.length === 1, msg: b.why };
          },
          hints: ['Compare the destination MAC address with the output of `ip neigh`.', 'MAC: next device. IP: final computer. Port: program.'],
          solution: WHO.map(w => `${w.label.replace(/\*\*|`/g, '').replace(' …', '')}: ${OWNER.find(o => o.v === w.want).t}`).join('\n'),
          success: 'Addressed correctly.',
        },
        {
          id: 'data',
          title: 'A packet with data',
          learn: [
            'When the server answers, TCP finishes the handshake and the first packet **with data** follows: the HTTP request. `layers` then shows that packet.',
            'The portal runs on this laptop, so its packets go through **lo**, the loopback. They never reach a network card, so the MAC addresses are all zeros. The layers are the same.',
          ],
          example: { cmd: `layers curl -s ${U}/`, out: 'first packet with data, sent through lo: a frame of 147 bytes\n\nlayer       header from               to                 notes\nlink        14     00:00:00:00:00:00  00:00:00:00:00:00  never leaves laptop\ninternet    20     192.168.1.10       192.0.2.80         IPv4, TTL 64\ntransport   32     port 34390         port 80            TCP DATA\napplication -      81 bytes of data: GET / HTTP/1.1 ...', note: 'The start page of the portal. Port numbers differ on your screen.', volatile: 'numbers' },
          task: 'Show the packet that carries the request for the measurements of patient **P002**: `curl -s http://portal.example.org/api/patients/P002/measurements`.',
          check: { output: 'names', expect: "echo 'DATA /api/patients/P002/measurements'" },
          diagnose: [
            { when: { stdout: /GET \/ HTTP/ }, msg: 'That is the start page from the example. Ask for /api/patients/P002/measurements.' },
            { when: { command: /^\s*curl\b/ }, msg: 'curl ran, but layers did not watch it. Put layers in front.' },
            { when: { stdout: /P00[13]\// }, msg: 'Another patient. The task asks for P002.' },
          ],
          hints: ['Put `layers` in front of the curl command from the task.', `\`layers curl -s ${U}/api/patients/P002/measurements\``],
          solution: `layers curl -s ${U}/api/patients/P002/measurements`,
          success: 'The HTTP request is the data of a TCP segment, inside an IP packet, inside a frame. That is encapsulation, seen in one real packet. Only the web server will read the GET line; every layer below just carries it.',
        },
        {
          id: 'sizes',
          title: 'How much is wrapping?',
          mode: 'report',
          learn: [
            'Each layer adds its header in front of the data it gets from above. The frame is everything together: the headers of link, internet and transport, plus the application data.',
            'So the bytes of all headers are the frame size minus the data. For a small request, the wrapping is a large part of what travels.',
          ],
          example: { code: 'frame 147 bytes, data 81 bytes\nheaders: 147 - 81 = 66 bytes = 14 (link) + 20 (internet) + 32 (transport)', file: 'the start page request from the example' },
          task: 'Take the numbers from **your own** packet of the previous step: frame size and data size. How many bytes are headers?',
          fields: [
            { id: 'frame', type: 'number', label: 'Size of the frame (bytes)' },
            { id: 'data', type: 'number', label: 'Bytes of data' },
            { id: 'headers', type: 'number', label: 'Bytes of all headers together' },
          ],
          verify: (v, ctx) => {
            const f = ctx.number(v.frame), d = ctx.number(v.data), hd = ctx.number(v.headers);
            if ([f, d, hd].some(n => n == null)) return { ok: false, msg: 'Enter three whole numbers.' };
            if (d <= 0 || f <= d) return { ok: false, msg: 'The frame contains the data and the headers, so it must be bigger than the data. Copy both numbers from your layers output.' };
            if (d < 90 || d > 140) return { ok: false, msg: 'That does not look like the request for P002: its data is a bit more than 100 bytes. Use the packet of the previous step.' };
            if (hd !== f - d) return { ok: false, partial: true, msg: `Headers are frame minus data: ${f} - ${d} = ${f - d}.` };
            if (hd < 54 || hd > 80) return { ok: false, msg: 'Frame and data do not fit together: link 14, internet 20 and transport 20 to 40 bytes make 54 to 74 bytes of headers.' };
            return { ok: true, msg: `${hd} bytes of headers for ${d} bytes of request: about ${Math.round(100 * hd / f)}% of the frame is wrapping. Large answers are cheaper: a full frame carries about 1,450 bytes of data behind the same headers.` };
          },
          hints: ['Both numbers are in the first and the last line of your layers output.', 'headers = frame - data'],
          solution: 'frame 177, data 111 (your numbers may differ)\nheaders: 177 - 111 = 66 = 14 + 20 + 32',
          success: 'Wrapping measured.',
        },
      ],
      quiz: [
        {
          q: 'A router forwards your packet to the next network. Which header does it replace completely?',
          options: [
            { t: 'The frame (link layer): it builds a new one for the next link', correct: true, why: 'MAC addresses only name devices on one link. The router removes the frame and builds a new one.' },
            { t: 'The IP header: it writes its own IP address in', why: 'The IP addresses stay the same end to end (without NAT). The router only lowers the TTL.' },
            { t: 'The HTTP request: it adds its own path', why: 'Routers never read HTTP. With HTTPS they could not even do it.' },
          ],
        },
        {
          q: 'Which layer’s address tells the server **which program** gets the data?',
          options: [
            { t: 'Transport: the destination port', correct: true, why: 'Port 80 or 443: the web server. The IP address only names the computer.' },
            { t: 'Internet: the destination IP address', why: 'One computer runs many programs at the same IP address.' },
            { t: 'Link: the destination MAC address', why: 'The MAC address names the next device on the link, not a program.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'inside',
      title: 'Behind the address: web server, backend, database',
      minutes: 14,
      goal: 'Find the parts behind portal.example.org and see which one answers which request.',
      steps: [
        {
          id: 'parts',
          title: 'Two programs behind one address',
          setup: RESET,
          learn: [
            '"The server" is usually several programs. A **web server** takes every HTTP request from the network. An **application backend** runs the program logic, and the web server forwards requests to it.',
            '`netstat -tln` shows where programs listen. A backend often listens on **127.0.0.1** only: just the web server on the same computer may reach it.',
          ],
          example: { cmd: 'netstat -tln | grep 192.0.2.80', out: 'tcp        0      0 192.0.2.80:80           0.0.0.0:*               LISTEN', note: 'The web server, on the portal’s address, port 80.' },
          task: 'Print only the line of the program that **only this laptop** can reach: the backend.',
          check: { output: 'lines', expect: 'netstat -tln | grep 127.0.0.1' },
          diagnose: [
            { when: { stdoutLines: 2 }, msg: 'Two lines. `:80` also matches `:8000`. Search for the loopback address instead: `grep 127.0.0.1`.' },
            { when: { stdoutLines: 4 }, msg: 'That is the whole list. Keep only the line with 127.0.0.1.' },
            { when: { stdout: /192\.0\.2\.80:80/ }, msg: 'That is the web server from the example. Look for the loopback address 127.0.0.1.' },
          ],
          hints: ['The loopback address is 127.0.0.1.', '`netstat -tln | grep 127.0.0.1`'],
          solution: 'netstat -tln | grep 127.0.0.1',
          success: 'Port 8000 on 127.0.0.1: the backend. A PC elsewhere on the ward cannot reach it directly; it has to go through the web server on port 80.',
        },
        {
          id: 'frontend',
          title: 'Read the frontend',
          setup: RESET,
          learn: [
            'The portal page is **HTML**. It loads a style sheet (**CSS**) and a program (**JavaScript**). The browser downloads them and runs the JavaScript itself: that is the **frontend**.',
            'These files are the same for everybody, and anyone can read them, just like the developer tools of a browser show them.',
          ],
          example: { cmd: `curl -s ${U}/ | grep script`, out: '<script src="app.js"></script>', note: 'The page loads app.js, at /app.js on the server.' },
          task: 'Download `/app.js` and print only the line where the frontend asks the backend for data: the line with `fetch`.',
          check: { output: 'lines', expect: `curl -s ${U}/app.js | grep fetch` },
          diagnose: [
            { when: { stdout: /<script/ }, msg: 'That is the HTML page from the example. Download /app.js instead.' },
            { when: { stdoutLines: 10 }, msg: 'That is the whole program. Keep only the line with `fetch`: `| grep fetch`.' },
            { when: { stdout: /There is no file/ }, msg: 'The web server has no such file. The path is /app.js.' },
          ],
          hints: ['Use the example with the address /app.js and grep for fetch.', `\`curl -s ${U}/app.js | grep fetch\``],
          solution: `curl -s ${U}/app.js | grep fetch`,
          success: 'The frontend calls `/api/patients/P001/measurements?type=heart_rate`. That address is not a file: the backend builds the answer for each request.',
        },
        {
          id: 'via',
          title: 'Static or dynamic?',
          setup: RESET,
          learn: [
            '`curl -sI` shows only the status and the headers. A **static** file comes straight from the web server: `Server: portal-web`.',
            'A **dynamic** answer is built per request by the backend. The web server passes it on and adds `Via: 1.1 portal-web`, so you can see who built it and who forwarded it.',
          ],
          example: { cmd: `curl -sI ${U}/app.js`, out: 'HTTP/1.1 200 OK\nServer: portal-web\nContent-Type: text/javascript\nContent-Length: 437\nConnection: close' },
          task: 'Show only the headers of the address the frontend fetches: `/api/patients/P001/measurements?type=heart_rate`. Put the address in quotes because of the `?`.',
          check: { output: 'names', expect: "echo 'Via: portal-web portal-api application/json'" },
          diagnose: [
            { when: { stdout: /text\/javascript/ }, msg: 'That is app.js from the example, a static file. Ask for the API address.' },
            { when: { stdout: /^\[/ }, msg: 'That is the body. Use `-sI` to see only the headers.' },
          ],
          hints: ['Use the example with the API address, in single quotes.', `\`curl -sI '${U}/api/patients/P001/measurements?type=heart_rate'\``],
          solution: `curl -sI '${U}/api/patients/P001/measurements?type=heart_rate'`,
          success: '`Server: portal-api` built the answer, `Via: 1.1 portal-web` forwarded it, and it is `application/json`: data for a program, not a page for a person.',
        },
        {
          id: 'db',
          title: 'Where the data lives',
          setup: RESET,
          learn: [
            'Programs forget everything when they stop. The measurements live in a **database**, here a simple file with one row per line, so that they survive a restart.',
            'You may read it, but only the backend may change it. In a real hospital nobody but the backend could even read it.',
          ],
          example: { cmd: `head -n 2 ${DB}`, out: '{"id":"M001","patientId":"P001","measurement":"heart_rate","value":72,"unit":"bpm","timestamp":"2026-11-30T09:00:00Z"}\n{"id":"M002","patientId":"P002","measurement":"heart_rate","value":88,"unit":"bpm","timestamp":"2026-11-30T09:00:00Z"}', note: 'The first two rows.' },
          task: 'How many measurements are stored? Count the lines of the database file.',
          check: { output: 'number', expect: `wc -l < ${DB}` },
          diagnose: [
            { when: { number: 2 }, msg: 'Two: those are the two lines of the example. Count all lines with `wc -l`.' },
            { when: { stderr: /Permission denied/ }, msg: 'Only the backend may change the database. Read it, do not write to it.' },
          ],
          hints: ['`wc -l` counts lines.', `\`wc -l < ${DB}\``],
          solution: `wc -l < ${DB}`,
          success: 'Ten measurements of three patients. Watch this number in chapter 4: it changes only when the backend accepts a request.',
        },
        {
          id: 'jobs',
          title: 'Who does what?',
          mode: 'report',
          learn: [
            'A web application splits its work. The **frontend** runs in the browser, the **web server** delivers files and forwards, the **backend** applies the rules, the **database** keeps the data.',
            'One computer or many: these are roles. Here all four run on one laptop.',
          ],
          example: { code: 'GET /app.js                               → Server: portal-web\nGET /api/patients/P001/measurements       → Server: portal-api, Via: 1.1 portal-web', file: 'what you saw' },
          task: 'Which part does each job?',
          fields: JOBS.map(j => ({ id: j.id, type: 'select', label: j.label, options: PARTS })),
          verify: v => {
            const bad = JOBS.filter(j => v[j.id] !== j.want);
            if (!bad.length) return { ok: true, msg: 'All five. The browser shows, the web server delivers and forwards, the backend decides, the database remembers.' };
            const b = bad[0];
            if (b.id === 'chart' && v.chart === 'backend') return { ok: false, partial: bad.length === 1, msg: 'The backend only sends numbers as JSON. The `drawChart` function in app.js runs in the browser.' };
            return { ok: false, partial: bad.length === 1, msg: b.why };
          },
          hints: ['Remember the Server and Via headers of the previous steps.', 'Static files: web server. Rules: backend. Keeping data: database. Drawing: browser.'],
          solution: JOBS.map(j => `${j.label.replace(/`/g, '')}: ${PARTS.find(p => p.v === j.want).t}`).join('\n'),
          success: 'Roles sorted.',
        },
      ],
      quiz: [
        {
          q: 'Why does the backend listen on 127.0.0.1:8000 and not on 192.0.2.80?',
          options: [
            { t: 'So that only the web server on the same computer can reach it', correct: true, why: 'Everything from the network has to pass the web server first. One door to watch instead of two.' },
            { t: 'Because port 8000 is faster than port 80', why: 'Port numbers do not change speed. They only name the program.' },
            { t: 'Because JSON can only be sent on the loopback', why: 'JSON travels over any TCP connection.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'Your browser fetches `/app.js`. Which address tells the portal computer that the web server, and not another program, gets the request?',
          options: [
            { t: 'The destination port 80', correct: true, why: 'The port names the program, the IP address the computer.' },
            { t: 'The path /app.js', why: 'The path is read by the web server, after the port has already brought the request to it.' },
            { t: 'The MAC address of the portal', why: 'MAC addresses name the next device on a link, not a program.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'read',
      title: 'Read the REST API',
      minutes: 12,
      goal: 'Ask the API for collections, filtered lists and single resources, and read the JSON that comes back.',
      steps: [
        {
          id: 'one',
          title: 'A collection and one resource',
          setup: RESET,
          learn: [
            'A REST API names **resources** with paths. `/api/patients` is the collection of all patients, `/api/patients/P001` is one of them.',
            'The answer is **JSON**: objects in `{ }` with `"key": value` pairs, lists in `[ ]`. Strings stand in double quotes, numbers do not.',
          ],
          example: { cmd: `curl -s ${U}/api/patients`, out: '[\n  {"id":"P001","name":"Mara Weber","ward":3,"bed":12},\n  {"id":"P002","name":"Jonas Klein","ward":3,"bed":14},\n  {"id":"P003","name":"Lea Schmidt","ward":3,"bed":15}\n]', note: 'The collection: a list of three objects.' },
          task: 'Ask the API for patient **P003** only.',
          check: { output: 'lines', expect: `curl -s ${U}/api/patients/P003` },
          diagnose: [
            { when: { stdout: /^\[/ }, msg: 'That is the whole collection. Add the id to the path: /api/patients/P003.' },
            { when: { stdout: /no patient/ }, msg: 'There is no patient with that id. The ids are P001, P002 and P003, with a capital P.' },
            { when: { stdout: /no API endpoint/ }, msg: 'The backend has no such address. Check the path: /api/patients/P003.' },
          ],
          hints: ['Add the id to the path of the collection.', `\`curl -s ${U}/api/patients/P003\``],
          solution: `curl -s ${U}/api/patients/P003`,
          success: 'One object: Lea Schmidt, bed 15. `"bed":15` is a number, `"name"` a string. Same API, one path segment more, one resource instead of a list.',
        },
        {
          id: 'filter',
          title: 'Only the heart rates',
          setup: RESET,
          learn: [
            'Resources can contain others: `/api/patients/P001/measurements` lists the measurements of P001. A **query parameter** after `?` filters the list: `?type=heart_rate`.',
            'In the shell, put such addresses in single quotes, so that `?` and `&` reach curl unchanged.',
          ],
          example: { cmd: `curl -s '${U}/api/patients/P002/measurements?type=spo2'`, out: '[\n  {"id":"M008","patientId":"P002","measurement":"spo2","value":95,"unit":"%","timestamp":"2026-11-30T09:10:00Z"}\n]', note: 'The oxygen saturation values of P002: one.' },
          task: 'How many **heart-rate** measurements does the API return for patient **P001**? Let the shell count them.',
          check: { output: 'number', expect: `curl -s '${U}/api/patients/P001/measurements?type=heart_rate' | grep -c '"id"'` },
          diagnose: [
            { when: { number: 5 }, msg: 'Five: that counts every measurement of P001, the SpO2 value too. Filter with ?type=heart_rate.' },
            { when: { number: 1 }, msg: 'One: that looks like the SpO2 example, or the brackets counted. Count the objects with `grep -c \'"id"\'`.' },
            { when: { stdout: /^\[/ }, msg: 'That is the list itself. Count its objects: `| grep -c \'"id"\'`.' },
          ],
          hints: ['Use the example with P001 and type=heart_rate, then count the lines with "id".', `\`curl -s '${U}/api/patients/P001/measurements?type=heart_rate' | grep -c '"id"'\``],
          solution: `curl -s '${U}/api/patients/P001/measurements?type=heart_rate' | grep -c '"id"'`,
          success: 'Four heart rates: 72, 75, 71 and 74 bpm. Exactly what the dashboard’s chart draws.',
        },
        {
          id: 'single',
          title: 'One measurement by its id',
          setup: RESET,
          learn: [
            'Every measurement has its own address too: `/api/measurements/M001`. An address that names exactly one thing is what REST means by a **resource identifier**.',
            'If nothing exists at an address, a good API answers **404 Not Found** with a short JSON explanation.',
          ],
          example: { cmd: `curl -s ${U}/api/measurements/M999`, out: '{"error":"no measurement M999"}', note: 'There is no M999.' },
          task: 'Read measurement **M006**.',
          check: { output: 'lines', expect: `curl -s ${U}/api/measurements/M006` },
          diagnose: [
            { when: { stdout: /M999/ }, msg: 'That is M999 from the example. Ask for M006.' },
            { when: { stdout: /no measurement/ }, msg: 'That id does not exist. Use M006, with a capital M and two zeros.' },
          ],
          hints: ['Use the example with M006.', `\`curl -s ${U}/api/measurements/M006\``],
          solution: `curl -s ${U}/api/measurements/M006`,
          success: 'A body temperature of P003: `"value":37.2`, `"unit":"Cel"`. A number with a decimal point is still a number in JSON, without quotes.',
        },
        {
          id: 'anatomy',
          title: 'Anatomy of an address',
          mode: 'report',
          learn: [
            'An API address has parts: the **scheme** (http), the **host** (with an optional port), the **path** with path parameters such as an id, and the **query** after `?` with filters.',
            'Together with a method, such as GET, an address names an **endpoint** of the API.',
          ],
          example: { code: 'http://portal.example.org/api/measurements/M006\nscheme http · host portal.example.org · path /api/measurements/M006 · id M006', file: 'one address, taken apart' },
          task: 'Take `http://portal.example.org:80/api/patients/P002/measurements?type=spo2` apart.',
          fields: [
            { id: 'host', type: 'text', label: 'Host (without port)' },
            { id: 'port', type: 'number', label: 'Port' },
            { id: 'patient', type: 'text', label: 'Path parameter: which patient?' },
            { id: 'filter', type: 'text', label: 'Value of the query parameter `type`' },
          ],
          verify: (v, ctx) => {
            const want = { host: 'portal.example.org', port: 80, patient: 'P002', filter: 'spo2' };   // re-checked with the URL parser in test_learning.cjs
            const t = s => String(s || '').trim();
            if (t(v.host).toLowerCase() !== want.host) return { ok: false, msg: t(v.host).includes(':') ? 'Only the name, without :80.' : 'The host is the name between `//` and the next `:` or `/`.' };
            if (ctx.number(v.port) !== want.port) return { ok: false, partial: true, msg: 'The port is the number after the colon behind the host.' };
            if (t(v.patient).toUpperCase() !== want.patient) return { ok: false, partial: true, msg: 'The patient id is the path segment after /api/patients/.' };
            if (t(v.filter).toLowerCase() !== want.filter) return { ok: false, partial: true, msg: t(v.filter).startsWith('type') ? 'Only the value, after `type=`.' : 'The query starts after `?`: type=… .' };
            return { ok: true, msg: 'portal.example.org, port 80 (written out, although http uses it anyway), patient P002, filter spo2.' };
          },
          hints: ['Host and port come right after `http://`.', 'The id is the segment after /patients/, the filter the value after type=.'],
          solution: 'host portal.example.org · port 80 · patient P002 · type spo2',
          success: 'Address read.',
        },
      ],
      quiz: [
        {
          q: 'The API returns `{"value":"72"}` instead of `{"value":72}`. What changed?',
          options: [
            { t: 'The value is now a string, not a number', correct: true, why: 'Quotes make text. A program that adds or compares values now gets "72" as text.' },
            { t: 'Nothing, JSON treats both the same', why: 'JSON has separate types for strings and numbers.' },
            { t: 'The value is now 72 bpm', why: 'Quotes do not add a unit. The unit is a field of its own.' },
          ],
        },
        {
          q: 'Which address follows the REST style for "all measurements of patient P001"?',
          options: [
            { t: '`GET /api/patients/P001/measurements`', correct: true, why: 'A noun for the resource, the method says what to do.' },
            { t: '`GET /api/getMeasurementsForPatient?id=P001`', why: 'That names an action, like a remote function call. REST names resources.' },
            { t: '`POST /api/patients/P001/measurements/read`', why: 'Reading is GET. POST creates something.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'Who builds the JSON list of P001’s heart rates that you just counted?',
          options: [
            { t: 'The backend, from the rows in the database', correct: true, why: 'A dynamic answer: built per request, forwarded by the web server (Via header).' },
            { t: 'The web server, from a file in /srv/portal/www', why: 'Only static files come from there. /api/ requests are forwarded.' },
            { t: 'The frontend in the browser', why: 'The frontend asks for the list with fetch() and draws it. It does not build it.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'write',
      title: 'Write with POST, PATCH and DELETE',
      minutes: 15,
      goal: 'Create, change and delete a measurement through the API and watch the database follow.',
      steps: [
        {
          id: 'post',
          title: 'Add a measurement',
          setup: RESET,
          learn: [
            '**POST** to a collection creates a new resource. Send the JSON with `-d \'…\'` and say what it is: `-H \'Content-Type: application/json\'`.',
            'A good API answers **201 Created**, names the new address in a **Location** header and returns the stored object. `-i` shows status and headers.',
          ],
          example: { cmd: `curl -s ${U}/api/measurements | tail -n 2`, out: '  {"id":"M010","patientId":"P002","measurement":"heart_rate","value":91,"unit":"bpm","timestamp":"2026-11-30T09:15:00Z"}\n]', note: 'GET on the collection: the last measurement so far is M010.' },
          task: 'The nurse measured a heart rate of **78 bpm** for **P001** at **09:20**. Send it with POST: `' + M78 + '`.',
          check: { state: `if grep -q '"patientId":"P001","measurement":"heart_rate","value":78,"unit":"bpm","timestamp":"2026-11-30T09:20:00Z"' ${DB}; then echo OK; elif ${LAST('POST', '/api/measurements')}; [ -z "$l" ]; then echo NONE; else echo "$l" | awk '{print "C" $4}'; fi` },
          reasons: {
            NONE: 'The backend got no POST yet. Send the JSON with `-d` to /api/measurements.',
            C415: 'The backend answered 415: it did not know that the body is JSON. Add `-H \'Content-Type: application/json\'`.',
            C400: 'The backend answered 400: something in the JSON is missing or not valid. Copy the JSON from the task exactly, inside single quotes.',
            C422: 'The backend answered 422: a value does not fit, for example the unit. Copy the JSON from the task exactly.',
            C201: 'A measurement was stored, but not this one. Click Reset exercise and send exactly the JSON from the task.',
          },
          diagnose: [
            { when: { stdout: /Content-Type: application\/json"/ }, msg: '415: the backend did not know the body is JSON. Add `-H \'Content-Type: application/json\'`.' },
            { when: { stdout: /Method Not Allowed/ }, msg: 'That address does not accept POST. Send it to the collection /api/measurements.' },
          ],
          hints: ['You need `-H \'Content-Type: application/json\'`, `-d \'…\'` with the JSON, and the address /api/measurements.', `\`curl -si ${JSONH} -d '${M78}' ${U}/api/measurements\``],
          solution: `curl -si ${JSONH} -d '${M78}' ${U}/api/measurements`,
          success: '201 Created, `Location: /api/measurements/M011`. The backend gave the new row its id and stored it: `wc -l` on the database now says 11. Send the same POST again and you get M012: POST is not idempotent.',
        },
        {
          id: 'location',
          title: 'Follow the Location',
          setup: WITH_M011,
          learn: [
            'The **Location** header is an address. A program that created something reads it and can fetch the new resource from there at once.',
            'Here the new measurement already exists: the exercise has stored the 78 bpm from the last step for you.',
          ],
          example: { cmd: `curl -s ${U}/api/measurements | grep -c '"id"'`, out: '11', note: 'Eleven measurements now.', afterSetup: true },
          task: 'Read the new measurement from the address the Location header named: `/api/measurements/M011`.',
          check: { output: 'lines', expect: `curl -s ${U}/api/measurements/M011` },
          diagnose: [
            { when: { number: 11 }, msg: 'That is the count from the example. Ask for the resource /api/measurements/M011.' },
            { when: { stdout: /no measurement/ }, msg: 'That id does not exist. The new one is M011.' },
          ],
          hints: ['GET the address from the task.', `\`curl -s ${U}/api/measurements/M011\``],
          solution: `curl -s ${U}/api/measurements/M011`,
          success: 'There it is, read from the database by the backend. The dashboard would now redraw its chart with five points.',
        },
        {
          id: 'patch',
          title: 'Correct a value',
          setup: WITH_M011,
          learn: [
            '**PUT** replaces a whole resource: you send every field. **PATCH** changes only the fields you send. `-X PATCH` tells curl the method.',
            'Both need the JSON header too. The backend checks the changed object with the same rules as a new one.',
          ],
          example: { cmd: `curl -s -X PATCH ${JSONH} -d '{"value":"eighty"}' ${U}/api/measurements/M011`, out: '{"error":"value must be a number"}', note: 'A number written as text is refused, also in a PATCH.', afterSetup: true },
          task: 'The 78 was a typo: the nurse measured **80**. Change only the value of **M011** to 80 with PATCH.',
          check: { state: `if grep -q '"id":"M011","patientId":"P001","measurement":"heart_rate","value":80,"unit":"bpm","timestamp":"2026-11-30T09:20:00Z"' ${DB}; then echo OK; elif ! grep -q '"id":"M011"' ${DB}; then echo GONE; elif ${LAST('PUT', '/api/measurements/M011')}; [ -n "$l" ]; then echo PUT; else echo SAME; fi` },
          reasons: {
            SAME: 'M011 still has its old value. Send `{"value":80}` with `-X PATCH` and the JSON header to /api/measurements/M011.',
            GONE: 'M011 is gone. Click Reset exercise and change it with PATCH instead.',
            PUT: 'PUT replaces the whole measurement, so the backend wants every field. Use PATCH to send only the value.',
          },
          diagnose: [
            { when: { stdout: /value must be a number/ }, msg: 'That is the example: "eighty" is text. Send the number 80, without quotes.' },
            { when: { stdout: /missing required field/ }, msg: 'PUT needs every field. Use `-X PATCH` to change one.' },
            { when: { stdout: /Content-Type: application\/json"/ }, msg: 'Add the JSON header: `-H \'Content-Type: application/json\'`.' },
          ],
          hints: ['Use the example with the number 80, without quotes.', `\`curl -s -X PATCH ${JSONH} -d '{"value":80}' ${U}/api/measurements/M011\``],
          solution: `curl -s -X PATCH ${JSONH} -d '{"value":80}' ${U}/api/measurements/M011`,
          success: 'Value 80, everything else unchanged. Send the same PATCH twice and the result stays the same.',
        },
        {
          id: 'delete',
          title: 'Delete it',
          setup: WITH_M011,
          learn: [
            '**DELETE** on a resource removes it. A successful delete often answers **204 No Content**: it worked, there is nothing to send back.',
            '`-o /dev/null -w \'%{http_code}\\n\'` prints only the status code, as in Practical 06.',
          ],
          example: { cmd: `curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE ${U}/api/measurements/M999`, out: '404', note: 'Nothing to delete at M999.' },
          task: 'Measurement **M011** was entered for the wrong patient. Delete it and print the status code.',
          check: { state: `if grep -q '"id":"M011"' ${DB}; then echo STILL; elif [ $(grep -c '"id"' ${DB}) != 10 ]; then echo MORE; else echo OK; fi` },
          reasons: {
            STILL: 'M011 is still stored. Send `-X DELETE` to /api/measurements/M011.',
            MORE: 'M011 is gone, but another measurement was deleted too. Click Reset exercise and delete only M011.',
          },
          diagnose: [
            { when: { stdout: /^404$/ }, msg: '404: nothing at that address. The measurement is M011.' },
            { when: { stdout: /^405$/ }, msg: 'That address does not accept DELETE. Delete the single resource, /api/measurements/M011.' },
          ],
          hints: ['Use the example with M011.', `\`curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE ${U}/api/measurements/M011\``],
          solution: `curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE ${U}/api/measurements/M011`,
          success: '204, and the database has ten rows again. Delete it a second time and you get 404: the resource is gone either way, so DELETE counts as idempotent.',
        },
        {
          id: 'crud',
          title: 'CRUD and HTTP',
          mode: 'report',
          learn: [
            'Most applications do four things with data: **C**reate, **R**ead, **U**pdate, **D**elete, called CRUD. REST APIs map them to HTTP methods.',
            'The status code confirms what happened: 201 for created, 200 for a normal answer, 204 for done without a body.',
          ],
          example: { code: 'GET /api/measurements/M011      → 200 OK\nDELETE /api/measurements/M011   → 204 No Content', file: 'two requests from this chapter' },
          task: 'Which method did you use for each action, and which status code came back?',
          fields: CRUD.flatMap(c => [{ id: c.id + 'm', type: 'select', label: `${c.label}: method`, options: METHODS }, { id: c.id + 'c', type: 'number', label: `${c.label}: status code` }]),
          verify: (v, ctx) => {
            for (const c of CRUD) {
              if (v[c.id + 'm'] !== c.method) {
                if (c.id === 'patch' && v.patchm === 'PUT') return { ok: false, partial: true, msg: 'PUT replaces the whole measurement. Changing only the value was PATCH.' };
                return { ok: false, partial: true, msg: `${c.label}: look at the method you used in this chapter.` };
              }
              if (ctx.number(v[c.id + 'c']) !== c.code) return { ok: false, partial: true, msg: `${c.label} with ${c.method}: which status code came back? ${c.id === 'delete' ? 'Not 200: there was no body.' : ''}`.trim() };
            }
            return { ok: true, msg: 'POST 201, GET 200, PATCH 200, DELETE 204. The mapping is a convention, not a law, but most APIs follow it.' };
          },
          hints: ['Create: POST. Read: GET. Change a part: PATCH. Remove: DELETE.', '201 Created, 200 OK, 200 OK, 204 No Content.'],
          solution: CRUD.map(c => `${c.label.padEnd(24)} ${c.method.padEnd(7)} ${c.code}`).join('\n'),
          success: 'CRUD mapped.',
        },
      ],
      quiz: [
        {
          q: 'You send the same POST twice by accident. What happens?',
          options: [
            { t: 'Two measurements are stored, M011 and M012', correct: true, why: 'POST creates something new each time: it is not idempotent.' },
            { t: 'The second POST is ignored', why: 'The backend has no way to know it was meant once. Real systems add checks for this.' },
            { t: 'The second POST replaces the first', why: 'Replacing an existing resource is PUT, on its own address.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'Who changed the database file when you sent the POST?',
          options: [
            { t: 'The backend, after checking the data', correct: true, why: 'Only the backend may write to the database. You could only read it.' },
            { t: 'curl, on your laptop', why: 'curl only sent an HTTP request. It cannot reach the file.' },
            { t: 'The web server', why: 'The web server only forwarded the request to the backend.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'errors',
      title: 'When the portal says no',
      minutes: 13,
      goal: 'Send invalid requests on purpose, read the status codes, and find out which part refused them.',
      steps: [
        {
          id: 'text',
          title: 'A number written as text',
          setup: RESET,
          learn: [
            'The backend must not trust any request. It checks every field before it stores anything: is it there, has it the right type, does it make sense?',
            'A request the backend cannot accept as it is gets **400 Bad Request** and a message that says what is wrong.',
          ],
          example: { cmd: `curl -si ${JSONH} -d '{"x":1' ${U}/api/measurements | head -n 1`, out: 'HTTP/1.1 400 Bad Request', note: 'The closing brace is missing: no valid JSON at all.' },
          task: 'Send the heart rate of P001 at 09:20 again, but with the value as text: `"value":"seventy"`. Read the status and the message.',
          check: { state: `${LAST('POST', '/api/measurements')}; case "$l" in '') echo NONE;; *' 400 value must be a number') echo OK;; *' 201 '*) echo STORED;; *' 415 '*) echo TYPE;; *) echo OTHER;; esac` },
          reasons: {
            NONE: 'The backend got no POST yet. Send the JSON to /api/measurements with the header and `-d`.',
            STORED: 'That one was valid and got stored. Write the value as text in quotes: `"value":"seventy"`.',
            TYPE: '415: the JSON header is missing. Add `-H \'Content-Type: application/json\'`.',
            OTHER: 'The backend refused it for another reason. Copy the JSON of chapter 4 and only replace 78 by "seventy".',
          },
          diagnose: [
            { when: { stdout: /^HTTP\/1\.1 400 Bad Request$/ }, msg: 'That is the broken JSON from the example. Send complete JSON, with "seventy" as value.' },
          ],
          hints: ['Take the POST from chapter 4 and write `"value":"seventy"` instead of `"value":78`.', `\`curl -si ${JSONH} -d '${M78.replace('78', '"seventy"')}' ${U}/api/measurements\``],
          solution: `curl -si ${JSONH} -d '${M78.replace('78', '"seventy"')}' ${U}/api/measurements`,
          success: '400, `value must be a number`. The JSON was valid, but its content was not. The database still has ten rows: nothing was stored.',
        },
        {
          id: 'range',
          title: 'Valid, but not plausible',
          setup: RESET,
          learn: [
            'Correct types are not enough. A heart rate of 400 bpm is a valid number, but no human heart beats that fast. The backend knows the plausible range for each measurement.',
            'Many APIs answer such well-formed but unacceptable data with **422 Unprocessable Content**.',
          ],
          example: { cmd: `curl -s ${JSONH} -d '${M78.replace('"bpm"', '"beats"')}' ${U}/api/measurements`, out: '{"error":"unit of heart_rate must be bpm"}', note: 'The unit does not fit the measurement: 422 too.' },
          task: 'Send the heart rate of P001 at 09:20 with the value **400**.',
          check: { state: `${LAST('POST', '/api/measurements')}; case "$l" in '') echo NONE;; *' 422 heart_rate 400 is outside'*) echo OK;; *' 201 '*) echo STORED;; *' 415 '*) echo TYPE;; *) echo OTHER;; esac` },
          reasons: {
            NONE: 'The backend got no POST yet.',
            STORED: 'That value was plausible and got stored. Use 400.',
            TYPE: '415: the JSON header is missing.',
            OTHER: 'The backend refused it for another reason. Use the JSON of chapter 4 with the value 400, as a number.',
          },
          diagnose: [
            { when: { stdout: /must be bpm/ }, msg: 'That is the wrong unit from the example. Keep "bpm" and use the value 400.' },
          ],
          hints: ['Take the POST from chapter 4 and use 400 instead of 78.', `\`curl -si ${JSONH} -d '${M78.replace('78', '400')}' ${U}/api/measurements\``],
          solution: `curl -si ${JSONH} -d '${M78.replace('78', '400')}' ${U}/api/measurements`,
          success: '422, `outside the plausible range 20 to 250`. The frontend may check this too, for a quick hint, but only the backend’s check protects the data: anyone can send requests with curl.',
        },
        {
          id: 'logs',
          title: 'Who said no?',
          setup: RESET,
          learn: [
            'Both programs write a log. `/var/log/portal/web.log` has every request the web server got, `/var/log/portal/api.log` only those the backend handled, with its reason.',
            'A request that appears only in web.log was answered by the web server alone.',
          ],
          example: { cmd: `curl -s ${U}/chart.js; cat /var/log/portal/web.log`, out: '<p>There is no file at /chart.js</p>\n18:41:07 GET /chart.js 404', note: 'A missing static file. api.log stays empty.', volatile: 'numbers', afterSetup: true },
          task: 'Ask for the measurement **M999** and then show the **backend’s** log.',
          check: { output: 'names', expect: "echo 'GET /api/measurements/M999 404 no measurement M999'" },
          diagnose: [
            { when: { stdout: /chart\.js/ }, msg: 'That is the web server’s log from the example. The backend writes /var/log/portal/api.log.' },
            { when: { stdout: /^$/ }, msg: 'The log is empty. Ask for M999 first, in the same command: `curl …; cat /var/log/portal/api.log`.' },
          ],
          hints: ['Do both in one line, separated by `;`.', `\`curl -s ${U}/api/measurements/M999; cat /var/log/portal/api.log\``],
          solution: `curl -s ${U}/api/measurements/M999; cat /var/log/portal/api.log`,
          success: 'The backend handled it and logged the reason. The web server’s log has the same request too, because it forwarded it.',
        },
        {
          id: 'who',
          title: 'Web server or backend?',
          mode: 'report',
          setup: RESET,
          learn: [
            'When something fails, the first question is **where**. The Server header, the Via header and the two logs tell you whether the web server answered alone or the backend decided.',
            'Try each request below in the terminal, then look at the logs.',
          ],
          example: { code: 'GET /chart.js       → web.log: 404        api.log: (nothing)\nGET /api/…/M999     → web.log: 404        api.log: 404 no measurement M999', file: 'what the two logs showed' },
          task: 'Who answered each of these requests?',
          fields: ERRS.map(e => ({ id: e.id, type: 'select', label: e.label, options: ANSWERER })),
          verify: v => {
            const bad = ERRS.filter(e => v[e.id] !== e.want);
            if (!bad.length) return { ok: true, msg: 'Static files and wrong methods on them: the web server. Everything under /api/: the backend, even a 404. That is where you look first when the dashboard breaks.' };
            return { ok: false, partial: bad.length === 1, msg: bad[0].why };
          },
          hints: ['Only /api/, /fhir/ and /legacy/ go to the backend.', 'Try `curl -si -X PUT http://portal.example.org/app.js` and look at the Server header.'],
          solution: ERRS.map(e => `${e.label.replace(/`/g, '').padEnd(48)} ${ANSWERER.find(a => a.v === e.want).t}`).join('\n'),
          success: 'Errors located.',
        },
      ],
      quiz: [
        {
          q: 'The frontend already refuses heart rates above 250. Why does the backend check again?',
          options: [
            { t: 'Requests can come from anywhere, not only from this frontend', correct: true, why: 'curl, another app or a changed JavaScript can send anything. Only the server’s check protects the data.' },
            { t: 'Because the backend is faster', why: 'Speed is not the point. Trust is.' },
            { t: 'It does not need to, the frontend check is enough', why: 'You just sent 400 bpm without any frontend.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'What did 400 and 422 have in common in this chapter?',
          options: [
            { t: 'Both are 4xx: the request had to change, the server was fine', correct: true, why: '4xx means the client must fix something. 5xx would mean the server failed.' },
            { t: 'Both mean the backend is broken', why: 'The backend worked exactly as designed: it refused bad data.' },
            { t: 'Both stored the measurement with a warning', why: 'Nothing was stored. The database still has ten rows.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'interop',
      title: 'Same numbers, same meaning? FHIR',
      minutes: 10,
      goal: 'Compare two systems that send the same heart rate differently, and read a FHIR Observation.',
      steps: [
        {
          id: 'legacy',
          title: 'Another vendor, another JSON',
          mode: 'report',
          setup: RESET,
          learn: [
            'A wearable vendor’s system offers the same heart rates, in its own format: `/legacy/wearable/P001` on this portal plays that system.',
            'Both send valid JSON over HTTP: **technical** and **syntactic** interoperability work. Whether both mean the same thing is **semantic** interoperability.',
          ],
          example: { cmd: `curl -s ${U}/legacy/wearable/P001; curl -s ${U}/api/measurements/M009`, out: '{"user":"P001","pulse":74,"measurementUnit":"beats/minute","at":"09:15"}\n{"id":"M009","patientId":"P001","measurement":"heart_rate","value":74,"unit":"bpm","timestamp":"2026-11-30T09:15:00Z"}', note: 'The same heart rate of P001 at 09:15, in two formats.' },
          task: 'Compare the two answers. Which fields mean the same?',
          fields: LEGACY.map(l => ({ id: l.id, type: 'select', label: l.label, options: l.options.map(o => ({ v: o, t: o })) })),
          verify: v => {
            const bad = LEGACY.filter(l => v[l.id] !== l.want);
            if (!bad.length) return { ok: true, msg: '`pulse` is `value`, beats/minute is bpm, and nothing in either JSON says so. A program needs an agreement on names, codes and units: that is what standards like FHIR provide.' };
            const b = bad[0];
            if (b.id === 'level') return { ok: false, partial: bad.length === 1, msg: 'Both can connect (technical) and both send valid JSON (syntactic). What is missing is shared meaning.' };
            return { ok: false, partial: bad.length === 1, msg: 'Put the two answers next to each other: which field holds 74, and which unit belongs to it?' };
          },
          hints: ['74 appears in both answers.', 'pulse = value, beats/minute = bpm, the missing level is semantic.'],
          solution: LEGACY.map(l => `${l.label.replace(/`|\*\*/g, '').replace(' …', '')}: ${l.want}`).join('\n'),
          success: 'Meaning mapped.',
        },
        {
          id: 'fhir',
          title: 'A heart rate in FHIR',
          setup: RESET,
          learn: [
            'HL7 **FHIR** defines standard resources. A measurement is an **Observation**: what was measured as a **LOINC** code, for whom, when, and the value with a **UCUM** unit.',
            'The portal offers each measurement as an Observation too, at `/fhir/Observation/ID`. `grep -A 1 PATTERN` prints the matching line and the one after it.',
          ],
          example: { cmd: `curl -s ${U}/fhir/Observation/M001 | grep -A 1 loinc`, out: '      "system": "http://loinc.org",\n      "code": "8867-4",', note: 'LOINC 8867-4 means heart rate, in every FHIR system worldwide.' },
          task: 'Which LOINC code does the portal use for the oxygen saturation **M003**? Print the same two lines for M003.',
          check: { output: 'lines', expect: `curl -s ${U}/fhir/Observation/M003 | grep -A 1 loinc` },
          diagnose: [
            { when: { stdout: /8867-4/ }, msg: 'That is the heart rate M001 from the example. Ask for M003.' },
            { when: { stdout: /resourceType/ }, msg: 'That is the whole Observation. Keep the LOINC lines: `| grep -A 1 loinc`.' },
          ],
          hints: ['Use the example with M003.', `\`curl -s ${U}/fhir/Observation/M003 | grep -A 1 loinc\``],
          solution: `curl -s ${U}/fhir/Observation/M003 | grep -A 1 loinc`,
          success: '59408-5: oxygen saturation by pulse oximetry. Any FHIR system knows what that code means, whatever the field was called inside the portal.',
        },
        {
          id: 'observation',
          title: 'Read an Observation',
          mode: 'report',
          setup: RESET,
          learn: [
            'In an Observation, `code` says **what** was measured, `subject` **for whom**, `effectiveDateTime` **when**, and `valueQuantity` the **value** with its UCUM unit code.',
            'UCUM codes are made for programs: `/min` for per minute, `%` for percent, `Cel` for degrees Celsius.',
          ],
          example: { code: '"subject": { "reference": "Patient/P001" },\n"valueQuantity": { "value": 72, "unit": "beats/minute", "code": "/min" }', file: 'parts of Observation M001' },
          task: 'Fetch the Observation **M006** in the terminal (`curl -s http://portal.example.org/fhir/Observation/M006`) and copy three values.',
          fields: [
            { id: 'loinc', type: 'text', label: 'LOINC code (what was measured)' },
            { id: 'ucum', type: 'text', label: 'UCUM code of the unit' },
            { id: 'subject', type: 'text', label: 'Subject reference (for whom)' },
          ],
          verify: v => {
            const t = s => String(s || '').trim().replace(/^"|",?$/g, '');
            if (t(v.loinc) !== FHIR_T.loinc) return { ok: false, msg: t(v.loinc) === '8867-4' ? '8867-4 is the heart rate from the example. M006 measured something else.' : 'The LOINC code is the "code" right after "system": "http://loinc.org".' };
            if (t(v.ucum) !== FHIR_T.ucum) return { ok: false, partial: true, msg: t(v.ucum).toLowerCase().includes('celsius') ? 'That is the unit for people. The UCUM code is the "code" inside valueQuantity.' : 'The UCUM code is the "code" inside valueQuantity.' };
            if (t(v.subject).replace(/\s/g, '') !== FHIR_T.subject) return { ok: false, partial: true, msg: t(v.subject) === 'P003' ? 'Almost: FHIR writes the reference with the resource type, Patient/….' : 'The subject is the "reference" inside "subject".' };
            return { ok: true, msg: 'Body temperature (8310-5) of Patient/P003 in Cel. Three codes that every FHIR system reads the same way.' };
          },
          hints: ['`curl -s http://portal.example.org/fhir/Observation/M006`', 'LOINC: under "code". UCUM: "code" inside "valueQuantity". Subject: "reference".'],
          solution: `LOINC ${FHIR_T.loinc} · UCUM ${FHIR_T.ucum} · ${FHIR_T.subject}`,
          success: 'Observation read.',
        },
      ],
      quiz: [
        {
          q: 'The portal and the wearable system both switch to FHIR Observations. What do they gain?',
          options: [
            { t: 'The same codes and structure, so a program can combine their values without guessing', correct: true, why: 'LOINC says what, UCUM the unit, FHIR where in the JSON. That is semantic interoperability.' },
            { t: 'A faster connection', why: 'FHIR does not change the network.' },
            { t: 'Encryption of the data', why: 'Encryption comes from TLS (HTTPS), not from the data format.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'What does the path `/fhir/Observation/M006` name?',
          options: [
            { t: 'One resource: the Observation with the id M006', correct: true, why: 'Type and id in the path: one resource, in REST style.' },
            { t: 'A function that converts M006', why: 'REST paths name resources, not actions.' },
            { t: 'All Observations of patient M006', why: 'M006 is a measurement id, not a patient.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 7
    {
      id: 'challenge',
      title: 'Mini challenge: the API report',
      minutes: 8,
      goal: 'Store a new value through the API and collect four facts in one report, with less help.',
      steps: [
        {
          id: 'report',
          title: 'Write the API report',
          setup: `${RESET}; rm -rf ~/reports`,
          learn: [
            'The integration team wants a short report, one `key=value` per line, without spaces. First store a new oxygen saturation through the API.',
            'You found every other value in this practical: where the backend listens, the address of a new resource, the latest heart rate of a patient, a LOINC code.',
          ],
          example: { cmd: "echo backend=$(netstat -tln | awk '$4 ~ /^127/ {print $4}')", out: 'backend=127.0.0.1:8000', note: '`$( )` puts the output of a command into the line. You may also type the values by hand.' },
          task: 'Store an **SpO2 of 96 %** for **P003** at **09:30** with POST: `' + SPO2 + '`. Then create `~/reports/api.txt` with exactly these keys: `backend` (address:port of the backend), `created` (the Location of your new measurement), `p002_hr` (the latest heart rate of P002, a number) and `loinc_spo2` (the LOINC code of oxygen saturation).',
          check: { state: REPORT_CHECK },
          reasons: {
            NOROW: 'The SpO2 value of P003 is not stored yet. POST the JSON from the task to /api/measurements, with the JSON header.',
            MISSING: 'There is no `~/reports/api.txt` yet. Create the folder with `mkdir -p ~/reports`, then write the lines with `echo ... >` and `>>`.',
            BACKEND: 'The line `backend=…` is missing or wrong. Chapter 2: the listening address of the backend, address:port.',
            CREATED: 'The line `created=…` is missing or wrong. It is the Location header of your POST, for example /api/measurements/M011.',
            HR: 'The line `p002_hr=…` is missing or wrong. Ask the API for the heart rates of P002 and take the last one, only the number.',
            LOINC: 'The line `loinc_spo2=…` is missing or wrong. Chapter 6: the LOINC code of M003.',
            EXTRA: 'All four values are right, but the file has more than four lines. Keep only the four `key=value` lines.',
          },
          hints: ['POST first and read the Location with `-i`. Then `mkdir -p ~/reports` and `echo backend=127.0.0.1:8000 > ~/reports/api.txt`.', `The heart rates of P002: \`curl -s '${U}/api/patients/P002/measurements?type=heart_rate'\`. Add the other lines with \`>>\`.`],
          solution: `curl -si ${JSONH} -d '${SPO2}' ${U}/api/measurements\nmkdir -p ~/reports\necho backend=127.0.0.1:8000 > ~/reports/api.txt\necho created=/api/measurements/M011 >> ~/reports/api.txt\necho p002_hr=91 >> ~/reports/api.txt\necho loinc_spo2=59408-5 >> ~/reports/api.txt`,
          success: 'Report complete. One address for the program, one for the new resource, a value read through the API and a code that every FHIR system understands.',
        },
      ],
      quiz: [
        {
          q: 'The dashboard shows "No data loaded" after an update. web.log has `GET /api/patients/P001/measurements 502`, api.log is empty. Where do you look?',
          options: [
            { t: 'At the backend: the web server could not reach it', correct: true, why: '502 Bad Gateway comes from the web server when the program behind it does not answer. The empty api.log fits.' },
            { t: 'At the database rows of P001', why: 'The backend never got the request, so it never read the database.' },
            { t: 'At the frontend’s chart code', why: 'The request reached the server and failed there. The chart had no data to draw.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'The request for the measurements travels from the ward laptop through three routers. Which address stays the same the whole way?',
          options: [
            { t: 'The destination IP address of the portal', correct: true, why: 'IP addresses name the final computer end to end. MAC addresses change on every link.' },
            { t: 'The destination MAC address', why: 'Each router builds a new frame for the next link.' },
            { t: 'The TTL', why: 'Every router lowers the TTL by one.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['layers COMMAND', 'show the first packet of a command layer by layer (course program, uses tcpdump)'],
    ['ip neigh', 'MAC addresses of the neighbours on the link, for example the gateway'],
    ['netstat -tln', 'which programs listen where: web server, backend'],
    ['curl -sI URL', 'only status and headers: Server, Via, Content-Type'],
    ["curl -s 'URL?type=…'", 'GET a collection, a filtered list or one resource'],
    ["curl -si -H 'Content-Type: application/json' -d '{…}' URL", 'POST JSON: create a resource (201, Location)'],
    ['curl -X PATCH / -X PUT / -X DELETE', 'change part of a resource, replace it, delete it'],
    ["grep -c '\"id\"' / grep -A 1 PATTERN", 'count JSON objects / show a line and the next one'],
    ['tail /var/log/portal/*.log', 'who handled a request: web server or backend'],
    ['/fhir/Observation/ID', 'a measurement as FHIR Observation: LOINC, UCUM, subject'],
  ],

  done: {
    lead: 'You took a real packet apart layer by layer, found the web server, backend and database behind one address, read and wrote measurements through a REST API, made the backend refuse bad data and found out who refused it, and read the same heart rate as a FHIR Observation.',
    columns: ['Command', 'What it does'],
    recap: [
      'Every layer adds its header: the **MAC address** names the next device, the **IP address** the final computer, the **port** the program. Only the web server reads the HTTP request.',
      'A web application has roles: **frontend** in the browser, **web server** for files and forwarding, **backend** for the rules, **database** for the data.',
      'A **REST API** names resources with paths and acts on them with methods: **POST** 201, **GET** 200, **PATCH/PUT** 200, **DELETE** 204. The answer is **JSON**.',
      'The backend checks every request: **400** for malformed data, **422** for implausible data, **404** for missing resources. The logs show who said no.',
      '**FHIR** gives data shared meaning: Observation, **LOINC** for what, **UCUM** for the unit. Valid JSON alone is only syntactic interoperability.',
    ],
  },
};
})();
