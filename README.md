# ITS4DH Practical Lab

Interactive 90-minute practicals for the course *IT Systems for Digital Health Experts*
(HPI, University of Potsdam). Students read a short explanation, see one example, try it
themselves and get immediate feedback on the real result. Every chapter ends with a quiz.

Public site: https://konakion.github.io/its4dh-practicals/

| Session | Topic | Status |
|---|---|---|
| Practical 01 | OS fundamentals: the Linux terminal | ready |
| Practical 02 | Processes & threads | ready |
| Practical 03 | IPC & scheduling | ready |
| Practical 04 | Memory & file systems | ready |
| Practical 05 | Networks & the Internet | ready |
| Practical 06 | Transport & the Web | ready |
| Practical 07 | Web applications & APIs | ready |
| Practical 08 | Secure web communication | ready |
| Practical 09 | From requirements to architecture | ready |
| Practical 10 | Build, package, deliver: Git, Docker, Compose, CI/CD | ready |
| Practical 11 | Asking the database: SQL, transactions, vector search | ready |
| Practical 12 | Scale, operate, extend: cloud, Kubernetes, observability, IAM, AI and MCP | ready |

## How it works

| Part | File |
|---|---|
| List of all sessions (level 1 navigation) | `docs/assets/practicals.js` |
| Content of one session (chapters, exercises, checks, quizzes) | `docs/assets/practical-NN.js` |
| One page per session | `docs/practical-NN.md` (front matter `practical: practical-NN`) |
| Engine for all sessions (navigation, checking, quizzes, progress, charts) | `docs/assets/course-app.js` |
| Teaching SQL engine of Lecture 11 with its synthetic database (Practical 11) | `docs/assets/sql-engine.js` |
| Linux session API (main thread) | `docs/assets/linux-session.js` |
| Linux in a Web Worker (v86 + Linux 6.8 + BusyBox) | `docs/assets/shell-worker.js`, `docs/assets/linux/` |
| Files copied into the student's home folder | `docs/assets/fixtures/` (byte copies of `data/`) |
| Page template and styles | `theme/main.html`, `docs/assets/practical.css` |
| Codespaces lab of Practical 02 (checker, starter files) | `labs/practical-02/` |
| One-page cheat sheets per session (HTML source and PDF) | `cheatsheet/` |

The home page lists the sessions; each session is its own page with its own Linux system and its
own progress (`localStorage` key `<id>-progress-v2`). Old Practical 01 links (`#/chapter/step` on
the home page) are redirected to `practical-01/`.

**Step modes.** Every step has Learn, Example and Your turn, hints, a solution after two failed
attempts, and feedback that explains the result.

- *shell* (default): the command runs in the browser Linux. A second command (`check.expect` or
  `check.state`) runs in the same Linux and the page compares results, never the typed text.
  A practical can define a `prelude` that is sourced before every command (Practical 02: course
  programs on the `PATH`, job control on).
- *report*: work outside the page, for example in the Codespaces terminal (`where: 'codespace'`)
  or on the student's own laptop (`where: 'laptop'`, `commands` as one list per operating system). The student pastes the
  output of a checker or enters their own numbers; `verify(values, ctx)` judges it. Values saved by
  one step (`save`) are available to later steps (`ctx.saved('chapter/step')`) and to `chart()`.
- *interleave*: a deterministic "you are the scheduler" exercise with two threads, a shared counter
  and an optional lock.
- *sql*: the student writes SQL in a text area; it runs in the teaching SQL engine of Lecture 11
  (`sql-engine.js`) on a fresh copy of the synthetic database for every run, the page shows the
  result tables or a PostgreSQL-like error, and `verify(results, ctx)` judges the results (the SQL
  text is in `results.sql`). The page loads the engine because its front matter says
  `engine: sql-engine`. The engine is a small interpreter of a SQL subset, not PostgreSQL.

**Charts.** `chart(saved, ctx)` returns `bars`, `timeline` or `gantt` (one row per job, several
time slices per row, used for the schedules of Practical 03).

**Practical 03** runs completely in the browser Linux: pipes and a named pipe, a local socket server
(`station`, `echoserver`, built on socat), a real race condition between two `admit` processes and its
fix with `flock`, a real deadlock between two `syncjob`s, and the Linux scheduler (`crunch`, `nice`,
`renice`). Scheduling algorithms and the semaphore trace are calculated by hand (report steps). In the
emulated Linux, CPU shares measured under different nice values are not reproducible, so the practical
measures only equal shares and calculates the effect of nice from the kernel's weights.

**Practical 04** runs completely in the browser Linux, which has 39 MB of RAM and no swap. Students
read `free` and `/proc/meminfo`, look at the memory map of their own process (`/proc/self/maps`) and
measure its stack in pages, split an address into page and offset with shell arithmetic, count real
minor page faults with `/usr/bin/time -v` (dd with an 8 MB buffer: about 40 faults when it is only
reserved, about 2090 when it is filled), read the resident size of the course program `cache`, cause
a real out-of-memory kill and find it in `dmesg`, create hard and symbolic links, and solve a home
file system that reports *No space left on device* because all 4170 inodes are used. Address
translation and page replacement (FIFO with 3 and 4 frames, Belady's anomaly, LRU) are calculated
by hand. Measured page faults vary by a few from run to run, so that step uses the check mode
`numbers` (same numbers within `check.tol` of Linux's own measurement).

**Practical 05** runs in the browser Linux and on the student's own laptop. The practical's `boot`
script (run once as root before the snapshot) turns the browser Linux into a laptop on Ward 3: the
emulated network card `eth0` gets 192.168.1.10/24 with the default gateway 192.168.1.1, and four
BusyBox `dnsd` servers on the loopback play the ward's resolver (127.0.0.1) and a small DNS
hierarchy (root 127.0.0.2 → .org 127.0.0.3 → example.org 127.0.0.4; each answers with the address
of the next server to ask, which the text says). The card has no relay behind it: packets really
leave `eth0`, and nothing comes back. Students read `ip addr`, `ip route` and `ip route get`, ping,
watch packets with the course program `capture` (tcpdump in the background, one line per packet,
the command stopped after 3 s), look up names with `nslookup`, walk the hierarchy server by server,
and find and remove a wrong line in `/etc/hosts`. Their own laptop (`ipconfig` and friends), private
or public addresses, direct delivery or gateway, the number of packets for a file, forwarding with
six routing tables (also after a line failure) and a NAT table are report steps.

**Practical 06** continues on the Ward 3 laptop. Its `boot` script adds the portal's address
192.0.2.80 to the loopback (packets to it carry the laptop's source 192.168.1.10) and starts three
small TCP servers with `socat`: the patient portal on port 80 (`portal.lua`, an HTTP/1.1 server in
Lua with fictional data, state in `/var/portal`), a mail server on port 25 that only greets, and a
"database" on 127.0.0.1:5432. Students list listening ports with `netstat`, knock with `tcping`,
talk to servers with `socat`, watch the handshake, RST and the DNS lookup before a request with
`capture` (now with TCP flags, seq and ack), read HTTP responses with `curl -i/-I/-w`, write a
request by hand, POST an appointment (201 + Location), get a 403 for DELETE, use a bearer token and a
cookie, and read a login off the wire with the course program `sniff`. The browser Linux has no TLS
and cannot lose packets on purpose: certificates are checked on the student's own laptop and by
hand, TCP numbering, duplicate ACKs and the choice of TCP or UDP are report steps. The VM's curl was
built without its cookie engine, so the cookie is sent with `-H 'Cookie: …'`, which the text says.

**Practical 07** continues on the Ward 3 laptop and follows Lecture 7. Its `boot` script gives the
laptop a fixed MAC address (02:1a:2b:00:00:10) and starts the two parts of a small patient portal with
`socat`: a web server on 192.0.2.80:80 (`web.lua`: static frontend files from `/srv/portal/www`, and
a reverse proxy that forwards `/api/`, `/fhir/` and `/legacy/` to the backend, adding
`Via: 1.1 portal-web`) and an application backend on 127.0.0.1:8000 (`api.lua`: a JSON REST API with
validation, a FHIR Observation view and a "wearable vendor" view of the same data). The database is
a file per table in `/var/lib/portal` (ten fictional measurements of three patients), readable but
not writable for the student; both programs log to `/var/log/portal`. `POST /_reset` on
127.0.0.1:8000 restores the data and empties the logs (used by step setups, not forwarded by the web
server). The course program `layers COMMAND` shows the first packet of a command layer by layer
(MAC, IP, port, data, header sizes). Students take a packet to lab.example.org apart (it leaves
through eth0 to the gateway's MAC), find web server and backend with `netstat`, read the frontend's
`fetch` call, tell static from dynamic answers by the Server and Via headers, read, create, patch and
delete measurements (201 + Location, 204), provoke 400, 415 and 422, find out from the two logs who
refused a request, and read LOINC and UCUM codes from FHIR Observations. Report steps: whom each
address names, header bytes, roles, URL parts, CRUD, who answered, semantic mapping of a vendor's
JSON, an Observation.

**Practical 08** follows Lecture 8 (Secret, Proven, Delivered) on the same Ward 3 laptop. The VM has
no TLS library, so the course programs use `wardcrypto.lua` (installed as a Lua module in `boot`):
real SHA-256 and HMAC-SHA256, and a toy 31-bit group for Diffie-Hellman, Schnorr signatures,
certificates and "ward-TLS", a teaching model of the TLS 1.3 handshake (key shares, encrypted
Certificate, CertificateVerify, Finished, records with HMAC tags; a toy stream cipher stands in for
AES-GCM). The text says so wherever it matters. `boot` starts an edge server on 192.0.2.80:443
(`edge.lua`, run by root, owns the private key in `/srv/edge`): ward-TLS, then a reverse proxy with
round robin, a health check and `X-Forwarded-For` to two application servers on 127.0.0.1:8001 and
8002 (`app.lua`, run as student so that a task can stop one; PID files in `/run/portal`), and on
port 80 a redirect to https. Course programs: `caesar`, `hmac`, `sig` (sign/verify), `chain`
(certificate chain against the trust store `/etc/ward-trust`), `tlsget` (HTTPS client with `-v`,
`-i`, cookie file and POST) and `sniff` (copy from Practical 06 that waits 7 s instead of 3).
Students decrypt and brute-force Caesar, find a manipulated lab result with `sha256sum -c`, see why an
attacker can recompute a plain hash and use HMAC instead, do Diffie-Hellman with `bc` (p = 23) and
play Eve, verify and create signatures, check chains that fail for four different reasons, watch the
handshake, sniff ciphertext on port 443 and plain patient data on the inner hop, and watch round
robin, a crashed server, X-Forwarded-For and a login lost between two servers. Report steps: key
spaces, the limit of plain hashes, Eve and Mallory, key roles of signatures, broken chains, where
data is readable, what an observer still sees (IP, port, sizes, SNI unless ECH), fixes for sessions,
a real handshake with `curl -v` on the student's laptop, and model versus real TLS. The practice
certificates are valid until 2031 so that the practical keeps working; the text mentions that real
server certificates last at most 200 days since March 2026.

**Practical 09** follows Lecture 9 (Pillar III, week 1: requirements, BPMN, UML sequence diagrams,
architecture, synchronous and asynchronous communication) and continues the lecture's in-class
exercise: telemonitoring of 300 patients after discharge with heart failure (weight, blood
pressure and a questionnaire on a home tablet). It needs **no Linux**: every step is a report step
or the new `queue` mode, so the page does not start the VM and shows no Linux badge. Diagrams are
static SVG drawn by small helpers in `practical-09.js` (`example.figure`, `step.figure`,
`intro.figure`). Students classify requirements, make vague ones testable and trace design
decisions to IDs; name BPMN symbols, complete the lecture's starter model at five places, predict
where four tokens end and find four modelling mistakes; read sync, async and reply arrows, order the
messages of a submission so that 201 follows the database's ok, and complete an `alt` fragment
(400, 503); assign responsibilities to components, choose an architecture for a team of three with
requirement IDs, and see what a timeout hides; choose sync or async for six connections, compute
chain availability (98.41 % versus 99.40 %, with the assumptions), run a message queue through a
morning (peak, durable restart, empty queue), name what a durable queue still does not guarantee,
and review NFR2 through all views. Rule R1 and all numbers are invented teaching values.
Since the update of Lecture 9 it also has a chapter on the development process: Scrum's
accountabilities and events (who orders the backlog, who decides how, which event shows the
increment to the nurses), a user story with a testable Given/When/Then criterion, INVEST, and NFR3
in the Definition of Done.

**Practical 10** follows Lecture 10 (Git, execution environments, Docker, Compose, testing and
CI/CD). It needs no Linux; every step is a report step on real files of the RPM teaching repository
(Dockerfile, compose.yaml, .gitignore, the failing-test branch with its recorded output). Students
follow a change through the three Git areas and the remote, read a branch graph, resolve the
repository's merge conflict line by line, react to a committed password, trace US-2 from backlog
item to release, name the environment layer behind five failures, choose VM or container, predict
the Dockerfile's layer cache, pick tags and digests, explain a container as a process, write a port
mapping on 127.0.0.1, use service names instead of localhost or IPs, predict which data survive,
read the 7-of-10 test run and order a CI/CD pipeline. Running the real repository is the lecture's
own practical on the students' laptops.

**Practical 11** follows Lecture 11 and runs real SQL in the browser (`sql` mode) on the lecture's
synthetic teaching database (patients, clinicians, care_team, measurements, alerts, documents with
8-dimensional embeddings). Students name anomalies and keys, then write SELECT/WHERE/ORDER BY/LIMIT,
IS NULL (and see `= NULL` return nothing), JOIN, LEFT JOIN (who sent nothing), a two-join n:m query
(K. Okafor's patients), GROUP BY/HAVING and a grouped join; INSERT that the foreign key refuses,
BEGIN/DELETE/ROLLBACK, an idempotent conditional UPDATE run twice (UPDATE 1, UPDATE 0), a lost
update, keyword search that finds nothing and vector search that finds the right text, and the
limits of nearest neighbours. Each SQL answer is compared with a model query on the same data; the
feedback names missing conditions, wrong columns, wrong order or the engine's error.

**Practical 12** follows Lecture 12 (cloud, scalability, Kubernetes, observability, identity and
access, RAG, tool calling, MCP). It needs no Linux; every step is a report step. Students split PaaS
duties, calculate instances (150 requests/s at 60 per instance: 3, and 4 with one spare) and 99.9 %
as hours, tell restart from replacement, read the API manifest of the repository (replicas,
maxSurge, probes), predict a stalled rollout, match metrics, logs and traces, solve the slow-worklist
incident (92 % in the database span, missing index), fill six cells of the permission matrix, read
real audit lines and a real `tools/call` answer of the MCP teaching server, and choose safeguards
against prompt injection. The scaling numbers and the incident are illustrative, as in the lecture.

**Practical 02 in Codespaces.** `python3 p02.py check TASK` (in `labs/practical-02`) runs the
student's program, measures it, inspects the code with `ast` and prints specific feedback. On
success it prints a result code such as `P02-THREADS-2.01-QK7M`: the numbers are the measured
values, the last four characters a checksum (`signature()` in `p02.py` and `course-app.js`).
Students work in `labs/practical-02/work` (created by `python3 p02.py start`, ignored by git);
`starter/` keeps the originals, `python3 p02.py reset FILE` restores one.

## Preview locally

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m mkdocs serve
```

Open http://127.0.0.1:8000/its4dh-practicals/ (MkDocs serves the GitHub Pages base path).

## Checks

```bash
.venv/bin/python scripts/check.py          # datasets, browser copies, registry, Linux image checksums
node scripts/test_learning.cjs             # engine, structure of all sessions, P01 in a real shell,
                                           # P02 lab checker (runs scripts/test_lab_02.py), answers, Python examples
.venv/bin/python -m mkdocs build --strict
.venv/bin/python scripts/check_site.py     # links and base path in site/
```

The browser test runs every example, exercise (wrong, alternative and model solutions), report
and scheduler step, quiz, and the navigation of all ready sessions against the real browser Linux.
It needs Playwright with Chromium and a static server that serves `site/` under `/its4dh-practicals/`:

```bash
npm install --no-save playwright@1.56.0 && npx playwright install chromium
mkdir -p /tmp/serve && ln -sfn "$PWD/site" /tmp/serve/its4dh-practicals
(cd /tmp/serve && python3 -m http.server 8000 --bind 127.0.0.1 &)
PREVIEW_URL=http://127.0.0.1:8000/its4dh-practicals/ node scripts/test_course_browser.cjs
# ONLY=practical-02 limits the run to one session
```

`.github/workflows/check.yml` runs all of this on every push. `deploy.yml` publishes `site/` to
GitHub Pages and only runs when started manually.

## Adding a practical (example: Practical 03)

1. **Content.** Copy `docs/assets/practical-02.js` to `docs/assets/practical-03.js`. Set
   `id: 'its4dh-p03'`, `number`, `title`, `files`, `intro`, `chapters`, `summary` and `done`.
   Keep 2 to 4 short sentences per Learn text, an example that differs from the task, hints, a
   solution, and 2 to 3 quiz questions per chapter (one review question from chapter 2 on).
   Example outputs of shell steps must come from the browser Linux. An example that needs the
   step's `setup` (for example a running server) gets `afterSetup: true`.
2. **Files for the browser Linux** (if any): put the originals into `data/practical-03/`, byte
   copies into `docs/assets/fixtures/p03/`, list them in `files` (`readOnly`, `exec` as needed) and
   add the pairs to `scripts/check.py`.
3. **Root setup** (optional): a `boot` string in `window.PRACTICAL` runs once as root after the
   course files are copied and before the snapshot, for example to configure the network card or
   start a small server. Daemons it starts survive Reset, because they are part of the snapshot.
4. **Page and registry.** Create `docs/practical-03.md` (copy `practical-02.md`, change the front
   matter to `practical: practical-03`), add it to `nav` in `mkdocs.yml`, and set the entry in
   `docs/assets/practicals.js` to `status: 'ready'`.
5. **Codespaces work** (optional): add `labs/practical-03/` with its own checker, modelled on
   `labs/practical-02/p02.py` (same `signature()`), starter files and a `scripts/test_lab_03.py`.
6. **Tests.** Add `scripts/cases/practical-03.cjs` with wrong and correct attempts for every step.
   `test_learning.cjs` and `test_course_browser.cjs` pick up every ready session from the registry
   automatically. Run all checks above and look at the screenshots.

No engine or template changes are needed for a new session. A session whose steps all have a `mode`
(`report`, `interleave`, `queue`, `sql`) starts no Linux and needs no `files` (Practicals 09 to 12).
A page can load an extra script before its content with `engine: <name>` in its front matter
(`docs/assets/<name>.js`; Practical 11 uses `engine: sql-engine`). A text field with `wide: true`
is shown wider (for values such as a port mapping). Diagrams:
`example.figure`, `step.figure` (shown under the task) and `intro.figure` (instead of the terminal
on the welcome page) take a static SVG string written by the author. The `queue` mode simulates a
producer, a broker and a consumer in whole seconds (`step.queue: { rate, speed, cap, speeds }`);
`window.ITS4DH.queue.run(cfg, actions)` replays a run in the tests. Check modes for shell steps: `lines`,
`number`, `names`, `lineset`, `numbers` (measured values with a tolerance `tol`) or a `state` probe.

## Limitations

- BusyBox tools: options used in the practicals behave like GNU, rarely used options may be missing.
  Interactive programs (`less`, `nano`, `vi`, live `top`) cannot be used in the page; Practical 02
  uses a Codespace for them. Each Run in the page is a new shell, so `jobs` and `fg` only see jobs
  started in the same Run.
- The browser Linux has no connection to any network. Practicals 05 to 08 simulate a ward network
  and its servers inside it; real Internet paths (traceroute, public DNS) and real HTTPS (no TLS in
  the VM) are explained, measured on the student's own laptop, or worked out by hand. Practical 08
  uses a teaching model of TLS with toy key sizes; it is labelled as such and is not secure.
- A ward-TLS request takes about 1 to 3 seconds in the browser Linux (SHA-256 in Lua is slow under
  emulation), so the load-balancing tasks use at most three requests per command.
- Codespaces need a GitHub account; the free monthly quota of personal accounts is enough for a
  practical, but students should stop their Codespace afterwards.
- Measured times in Practical 02 depend on the machine. The checker accepts ranges, not fixed values;
  multiprocessing speedups depend on the number of cores of the Codespace.
- Boot downloads about 12 MB once and takes a few seconds; tested in Chromium. Firefox, Safari and
  older phones should be checked before the session.
- The SQL engine of Practical 11 is a teaching interpreter of a SQL subset (the one used in
  Lecture 11), not PostgreSQL: no indexes, no EXPLAIN, no concurrency between sessions. Its error
  messages imitate PostgreSQL. Practicals 10 and 12 do not run Git, Docker or Kubernetes; they
  work with recorded files and outputs, and the lecture practicals run the real tools.
- Checks are formative self-assessment in the student's own browser, not tamper-proof grading.
  Progress is stored in `localStorage` only.
- The Linux image (`buildroot-bzimage68.bin`) is the unchanged image from the v86 project; see
  `docs/assets/linux/NOTICE.txt` for licences and the GPL source obligations before redistribution.
