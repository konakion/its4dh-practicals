# Verification, 8 December 2026 (Practicals 10 to 12, Practical 09 updated)

Extension of the lab to all twelve lectures. Practical 09 gets a new chapter 2, *Development
process: Scrum and user stories*, matching the updated Lecture 9 (accountabilities and events, a user
story with a Given/When/Then criterion, INVEST, NFR3 in the Definition of Done; the minutes of the
other chapters were rebalanced to 90 in total, review labels renumbered). New sessions:

- **Practical 10 · Build, package, deliver** (Lecture 10): 6 chapters, 15 report steps on real files
  of the RPM teaching repository (Dockerfile, compose.yaml, .gitignore, merge-conflict and
  failing-test branches). The test output quoted (`Ran 10 tests`, `FAILED (failures=3)`, the three
  failing tests) was re-run today on the branch `exercise/failing-test`; the conflict lines were
  read from the branch `exercise/merge-conflict`. Git histories and terminal snippets marked
  illustrative are not recorded runs.
- **Practical 11 · Asking the database** (Lecture 11): 6 chapters, 18 steps (14 in the new `sql`
  mode, 4 report steps). Students write SQL that runs in the teaching SQL engine of Lecture 11
  (`docs/assets/sql-engine.js`, loaded via `engine: sql-engine` in the page's front matter) on a
  fresh copy of the synthetic database for every run.
- **Practical 12 · Scale, operate, extend** (Lecture 12): 6 chapters, 14 report steps; the manifest
  excerpt, audit lines and the `tools/call` answer are taken from the repository and the recorded
  runs of Lecture 12; capacity numbers, incident and policy are illustrative, as in the lecture.

Engine changes (additive): `sql` mode in `course-app.js` (text area, result tables, errors,
Ctrl+Enter, schema list; `window.ITS4DH.sqlResults`), optional `engine` script in `theme/main.html`,
`wide` text fields, wrapping of long lines in line-picking exercises below 640 px (found by the
390 px test of Practical 10). **Engine fix in the copy of the SQL engine:** `ROUND(…)` returned a
wrapped number that comparisons did not unwrap, so `HAVING ROUND(AVG(x), 1) > 80` returned 0 rows;
`num()` now unwraps it. The same code is in the Lecture 11 HTML and was not changed there.
Cheat sheets: `build-deploy.html`, `databases.html`, `scalable-ai.html` with one-page PDFs
(10, 11, 12); `system-design.html` and its PDF gained a Scrum section (body font 7.5 → 7.35 pt to
keep one page).

## Automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: twelve ready sessions; engine files present; Practical 11 teaching database 5 patients, 20 measurements (3 flagged, none of P005), 3 alerts (1 open), 7 care-team pairs, 10 documents |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections. Practical 09: 82 answers; Practical 10: 58; Practical 11: 84 (SQL run in the engine, the shown solution equals the tested model query), 13 SQL examples print exactly what the page shows, key facts recomputed (Karim Haddad, `= NULL` empty, keyword search empty, nearest document, foreign-key error); Practical 12: 54 |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 15 pages, 99 local links and assets; the SQL engine loads before the content of Practical 11 |
| `node scripts/test_course_browser.cjs` (all sessions) | ALL PASS, 366 checks, Practicals 01 to 12 including the full browser-Linux runs of 01 to 08 after the engine changes; SQL steps typed into the page, engine error and Ctrl+Enter checked |
| Visual check | Step pages of 09 to 12 at 1280 px and 390 px, all four cheat sheets as PNG and PDF (one A4 page each); overlapping labels in two diagrams fixed |
| Not tested | Real Git, Docker and Kubernetes inside the lab (Practicals 10 and 12 do not run them); Firefox and Safari |

# Previous verification, 8 December 2026 (Practical 09)

Extension of the lab with Practical 09 (From requirements to architecture), matching Lecture 9
(Pillar III, week 1) and its in-class exercise: 6 chapters, 18 exercises (17 report steps and one
message-queue simulation), 6 quizzes, cheat sheet (`cheatsheet/system-design.html` and
`09_System_Design_Architecture_Cheat_Sheet_ITS4DH.pdf`, one A4 page). The practical needs no Linux
and no course files. Small, additive engine changes in `course-app.js`: static SVG diagrams
(`example.figure`, `step.figure`, `intro.figure`), the deterministic `queue` mode
(`window.ITS4DH.queue`), plain concept names on the completion page (`done.plain`), and `**bold**`
in the welcome note (it was shown literally before, also in Practical 08). New styles in
`practical.css` (diagrams scroll sideways inside their frame below 620 px). `check.py` requires
course files only from sessions that declare `files`; `test_course_browser.cjs` skips the Linux
parts for a session without Linux and clicks through the queue simulation.

## Practical 09, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: datasets and browser copies unchanged; nine ready sessions; Practical 09 declares no course files |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: structure of 9 sessions (Learn texts within 25 to 85 words, test cases for every exercise); Practical 09: 74 answers through the page's `verify()` with the expected feedback; every model value is an offered option; queue simulation recomputed by hand (0 and 30 waiting after 10 s at 10 and 5 per second, 10 rejected at capacity 300, 150 lost in an in-memory restart, none in a durable one); availabilities 98.41 % and 99.40 % |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 12 pages, 77 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-09 node scripts/test_course_browser.cjs` | ALL PASS, 30 checks: no Linux started and no Linux badge; 17 report steps and the queue simulation with their wrong and correct answers through the page; 6 quizzes; progress 24 of 24 after reload, completion page, session switcher, 390/768 px layout; 10 diagrams with labels, every step without horizontal overflow at 390 px |
| `ONLY=practical-08 node scripts/test_course_browser.cjs` (regression after the engine changes) | ALL PASS, 41 checks |
| Visual check | Every step page, the welcome page, the completion page and all diagrams rendered and inspected at 1366 px (diagrams also at 1.5× zoom) and selected pages at 390 px; overlapping labels and lane lines fixed |
| Not run this time | The full browser test of Practicals 01 to 07 (their content and checks are unchanged) |

# Previous verification, 3 December 2026 (Practical 08)


Extension of the lab with Practical 08 (Secure web communication), matching Lecture 8 (Pillar II,
week 4: Secret, Proven, Delivered): 8 chapters, 28 exercises (18 in the browser Linux, 10 report
steps, 2 of them on the student's own laptop), 8 quizzes, cheat sheet (`cheatsheet/secure-web.html`
and `08_Secure_Web_Communication_Cheat_Sheet_ITS4DH.pdf`). No engine changes; Practicals 01 to 07
are unchanged. New course files (38 byte copies in `data/practical-08` and `docs/assets/fixtures/p08`):
`wardcrypto.lua` (SHA-256, HMAC, toy 31-bit group, Schnorr signatures, certificate chains, ward-TLS
records), the course programs `caesar`, `hmac`, `sig`, `chain`, `tlsget` and `sniff` (Practical 06
copy, waits 7 s instead of 3), the servers `edge.lua` and `app.lua`, the portal's key and chain, two
trusted roots, and the student's files (encrypted notes, lab results with SHA256SUMS and HMACS,
keys, signed reports, letters, six certificate chains).

## Practical 08, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: all 38 Practical 08 files byte-identical in `data/practical-08` and `docs/assets/fixtures/p08`; exactly P002.txt differs from SHA256SUMS; the three fictional patients match Practical 07; eight ready sessions |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: structure of 8 sessions; Practical 08: 8 chapters, 28 exercises, Learn texts within 25 to 85 words, 40 answers through the page's `verify()` with the expected feedback; independently of the Lua code, with Node's `crypto` and `BigInt`: Caesar plaintexts, SHA-256 and HMAC of the three results (only P002 fails), the hash and tag shown in examples, all Diffie-Hellman numbers (8, 19, 2, Eve finds 15, challenge secret 10), the three lab signatures (only P003 fails) and the certificate chains (portal and lab trusted, wearable signature broken, archive expired, café root not trusted) |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 11 pages, 70 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-08 node scripts/test_course_browser.cjs` | ALL PASS, 41 checks: 18 example outputs reproduced in the browser Linux (key shares, ports, PIDs and log times masked); 18 shell exercises with their wrong, alternative and model solutions through the page; 10 report steps with wrong and correct answers; 8 quizzes; progress 36 of 36 after reload, completion page, 390/768 px layout, keyboard, Restart Linux |
| Mutation check | Adding `*.example.org` to the portal certificate after signing fails test_learning ("portal chain") |
| Not run this time | The full browser test of Practicals 01 to 07 (only the overview pages, which list all eight sessions) |

Measured in the browser Linux while designing: BusyBox has `sha256sum`, `bc` and `xxd`, but no
`openssl`; Lua 5.4 has LuaSocket. SHA-256 in Lua runs at about 7 ms per block under emulation, so
ward-TLS uses a toy stream cipher for the records (HMAC tags stay real) and cached HMAC key states; a
request takes about 1 s warm and up to 3 s right after a reset. Commands are stopped after 10 s, so
the load-balancing steps use at most three requests per command and their checks compare with a
fixed expected output instead of running the requests a second time. `sniff` around a ward-TLS
request takes 5 to 6 s. The application servers run as `student` and write PID files to
`/run/portal`; the step setups of chapters 5 and 6 restart a stopped server, because Reset exercise
runs the setup but does not restore the snapshot. The certificates are valid until 2031 (the
expired one ended on 2026-06-30), because `chain` compares with the VM's date, which is the real
date.

# Previous verification, 29 November 2026 (Practical 07)

Extension of the lab with Practical 07 (Web applications & APIs), matching Lecture 7 (Pillar II,
week 3): 7 chapters, 26 exercises (18 in the browser Linux, 8 report steps), 7 quizzes, cheat sheet
(`cheatsheet/web-apis.html` and `07_Web_Applications_APIs_Cheat_Sheet_ITS4DH.pdf`). No engine
changes; Practicals 01 to 06 are unchanged. New course files (byte copies in `data/practical-07` and
`docs/assets/fixtures/p07`): `layers` (first packet of a command, layer by layer), `web.lua` (web
server and reverse proxy), `api.lua` (REST backend with validation, FHIR and legacy views), the
frontend (`index.html`, `style.css`, `app.js`) and the database (`measurements.db`, `patients.db`).

## Practical 07, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: all nine Practical 07 files byte-identical in `data/practical-07` and `docs/assets/fixtures/p07`; 10 measurements of 3 known patients, P001 heart rates 72 75 71 74, latest P002 heart rate 91; seven ready sessions |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: structure of 7 sessions; Practical 07: 7 chapters, 26 exercises, Learn texts within 25 to 85 words, 31 answers through the page's `verify()` with the expected feedback; header sizes, URL parts (WHATWG URL parser), CRUD status codes (from `api.lua`), the FHIR codes of M006 (from the database and the backend's code table) and the report values recomputed |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 10 pages, 63 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-07 node scripts/test_course_browser.cjs` | ALL PASS, 39 checks: 18 example outputs reproduced in the browser Linux (packet ports and log times masked); 18 shell exercises with 40 wrong, 36 alternative and all model solutions; 8 report steps with 20 wrong and 11 correct answers; 7 quizzes; progress 33 of 33 after reload, completion page, 390/768 px layout, keyboard, Restart Linux |
| Mutation check | A wrong LOINC code for body temperature (8310-6) in `practical-07.js` fails test_learning |
| Not run this time | The full browser test of all seven sessions (only Practical 07 and the overview pages); the Practical 02 timing test in `test_learning.cjs` failed once in the cloud container because of CPU timing and passed on the next run |

Measured in the browser Linux while designing: Lua 5.4 runs both servers; a request through web
server and backend takes about 0.8 s, a static file about 0.2 s. The listening `socat` needs `-t 10`:
with the default half-close timeout of 0.5 s, the forwarded request (sent from a file, so the
client closes its side at once) lost its answer. `tcpdump -e` shows real frames on eth0 for packets to
192.0.2.81 (destination MAC of the gateway, fixed with `arp -s`), and frames with zero MAC addresses
on the loopback for the portal; the laptop's MAC is set in `boot` so that examples are stable. curl
sends HEAD through the proxy unchanged; the backend answers it without a body. There is no `jq`, so
the text counts JSON objects with `grep -c '"id"'`. The portal page uses relative links (`app.js`,
`style.css`), because `check_site.py` also scans the fixture copy.

# Previous verification, 24 November 2026

Extension of the lab with Practical 06 (Transport & the Web), matching Lecture 6 (Pillar II,
week 2): 7 chapters, 25 exercises (17 in the browser Linux, 8 on paper or on the student's own
laptop), 7 quizzes, cheat sheet (`cheatsheet/transport-web.html` and
`06_Transport_Web_Cheat_Sheet_ITS4DH.pdf`). No engine changes; Practicals 01 to 05 are unchanged.
New course files (byte copies in `data/practical-06` and `docs/assets/fixtures/p06`): `capture`
(TCP and UDP packets with flags, seq and ack), `sniff` (readable TCP payload) and `portal.lua`
(the practice patient portal). Browser test change: the Restart Linux check ignores dot folders in
the home folder, which `ls` does not list (Practical 06 copies `.course/` and its boot removes it).

## Practical 06, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: `capture`, `sniff`, `portal.lua` byte-identical in `data/practical-06` and `docs/assets/fixtures/p06`; six ready sessions |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: structure of 6 sessions; Practical 06: 7 chapters, 25 exercises, Learn texts within 25 to 85 words, 52 answers through the page's `verify()` with the expected feedback; standard ports recomputed with the URL parser, handshake numbers, TCP segment numbers and the duplicate ACKs (byte-by-byte receiver simulation) and the status-code classes recomputed independently |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 8 pages, 54 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-06 node scripts/test_course_browser.cjs` | ALL PASS: 17 example outputs reproduced in the browser Linux (captures with numbers masked); 17 shell exercises with 48 wrong, 33 alternative and all model solutions; 8 report steps with 37 wrong and 15 correct answers; 7 quizzes; progress 32 of 32 after reload, completion page, 390/768 px layout, keyboard, Restart Linux |
| Full browser test, all six sessions | ALL PASS, 200 checks |
| Mutation check | A wrong final ACK (4000 instead of 4001) in `practical-06.js` fails test_learning |

Measured in the browser Linux while designing: the loopback accepts the extra address 192.0.2.80,
and with `ip route replace local 192.0.2.80 dev lo table local src 192.168.1.10` connections to it
carry the laptop's eth0 address as source. `socat` (1.8, no OpenSSL) serves TCP with `fork` and
`EXEC`; curl 8.7.1 speaks only http, ftp and file (no HTTPS) and was built without its cookie
engine (`-b` sends nothing, `-H 'Cookie: …'` works); there is no `openssl`, `iptables` or `tc`, so
TLS and packet loss cannot be shown in the VM. `tcping` exits with status 1 for a closed port, so the
port-knocking exercise asks for an open port and shows the closed HTTPS port in the example. After
`capture tcping`, the client sends FIN at once and answers the late server greeting with RST; the
order of the closing FIN packets of a curl request varies between runs, so examples show only the
handshake (`| head -n 3`) and the exercises check for the packets that must appear.

# Previous verification, 18 November 2026

Extension of the lab with Practical 05 (Networks & the Internet), matching Lecture 5 (Pillar II,
week 1): 6 chapters, 22 exercises (13 in the browser Linux, 9 on paper or on the student's own
laptop), 6 quizzes, cheat sheet (`cheatsheet/networks-internet.html` and PDF). Practicals 01 to 04
are unchanged.

Engine changes, all optional and backwards compatible:
- `boot` in `window.PRACTICAL`: a script run once as root in the browser Linux after the course
  files are copied and before the snapshot (`shell-worker.js`, `linux-session.js`, `course-app.js`).
- Report steps with `where: 'laptop'` get the tag *Your own laptop*; `commands` may be one list per
  operating system (`{ Windows: [...], macOS: [...], Linux: [...] }`), shown as one box each.

## Practical 05, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: `capture` byte-identical in `data/practical-05` and `docs/assets/fixtures/p05`; five ready sessions |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: structure of 5 sessions; Practical 05: 6 chapters, 22 exercises, Learn texts within 25 to 85 words, 55 answers through the page's `verify()` with the expected feedback; private ranges recomputed with prefix masks, direct/gateway decisions, 3,425 packets, both routing paths and the path after the R2–R5 failure recomputed independently |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 7 pages, 47 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-05 node scripts/test_course_browser.cjs` | ALL PASS, 35 checks: 14 example outputs reproduced in the browser Linux; 13 shell exercises with 34 wrong, 23 alternative and all model solutions; 9 report steps with 47 wrong and 17 correct answers; 6 quizzes; progress, completion page, 390/768 px layout, keyboard, Restart Linux |
| Full browser test, all five sessions | ALL PASS, 167 checks (Practicals 01 to 04 unchanged by the engine changes) |
| Mutation check | A wrong next hop in `practical-05.js` fails test_learning |

Measured in the browser Linux while designing (Linux 6.8, BusyBox 1.36.1): the kernel has no dummy
or veth interfaces, but the emulated card `eth0` exists and can be configured as root; with a static
ARP entry for the gateway, pings to other networks leave `eth0` as real IP packets (seen by
tcpdump), pings to absent neighbours end with *host unreachable*. `ip route get` gives *via
192.168.1.1* for 192.168.2.20 and 192.0.2.80 and a direct route for 192.168.1.20 and 192.168.1.254.
`dnsd` answers A records (AAAA with NotImp, which nslookup shows as *No answer*); `nslookup NAME
SERVER` asks any of the four servers; ping and the browser honour `/etc/hosts`, nslookup does not.
Students can ping (via `net.ipv4.ping_group_range`) and run tcpdump (setuid inside the VM only).
tcpdump in the emulator needs up to a second before it captures, so `capture` waits for its
*listening* message and for its output to stop growing. BusyBox `ip route show default` does not
filter (the test uses `ip route | head -n 1` instead); `traceroute` cannot work without a network
behind `eth0`, so traceroute is read on paper and run on the student's own laptop.

# Previous verification, 5 November 2026

Extension of the lab with Practical 04 (Memory & file systems), matching Lecture 4: 8 chapters,
21 exercises (16 in the browser Linux, 5 calculated by hand), 8 quizzes, cheat sheet
(`cheatsheet/memory-filesystems.html` and PDF). Practicals 01 to 03 are unchanged.
Engine changes: a check mode `numbers` (same numbers within `check.tol` of Linux's own
measurement, for page faults that vary by a few from run to run) and an optional `digits` for bar
charts (default 2 decimals as before). Browser test change: the "Coming soon" check only runs when
a session is still marked as coming soon (all four are ready now).

## Practical 02: example fix

On GitHub Actions the browser test failed at the Practical 02 example `bonus/status`: the parent PID
of the student's shell was 36 instead of 35. PIDs depend on how the emulated system boots, so this
example is now marked `volatile: 'numbers'` (numbers masked, text compared) and its note says that
the number may differ. After the fix: `ONLY=practical-02` ALL PASS, 44 checks.

## Practical 04, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: `cache`, `ward.log` and `handover.txt` byte-identical in `data/practical-04` and `docs/assets/fixtures/p04`; four ready sessions |
| `node scripts/test_learning.cjs` (as a normal user) | PASS, all sections: new unit tests for `numbers`; structure of 4 sessions; Practical 04: 8 chapters, 21 exercises, Learn texts within 25 to 85 words, 32 hand-calculated answers through the page's `verify()` with the expected feedback, 3 charts; FIFO 9 and 10 misses (Belady) and LRU 8 misses recomputed by an independent simulation; address 30000 → 9520 |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 6 pages, 40 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-04 node scripts/test_course_browser.cjs` | ALL PASS, 34 checks, three runs in a row: 16 example outputs reproduced in the browser Linux; 16 shell exercises with 48 wrong, 33 alternative and all model solutions; 5 report steps with 21 wrong and 11 correct answers and 3 charts; 8 quizzes; progress, completion page, 390/768 px layout, keyboard, Restart Linux |
| Full browser test, all four sessions | ALL PASS, 137 checks |
| `ONLY=practical-03` after the chart change | ALL PASS, 28 checks |
| Mutation check | A wrong physical address in `practical-04.js` fails test_learning |

Measured in the browser Linux while designing (Linux 6.8, BusyBox, 64 MB emulated, 39 MB usable):
`free -m` total 39 MB, SwapTotal 0 kB; every stack region is 0x21000 bytes = 33 pages, at a random
address in each process; `dd bs=8M count=0` causes 39 to 41 minor page faults, `count=1` 2087 to
2090 (+2048 pages = 8 MB ÷ 4 kB); `cache 8` has an RSS of about 9100 kB; `cache 25` and `cache 30`
are stopped by the OOM killer and logged in `dmesg`, the shell and the session keep running; the
home file system (rootfs, `nr_inodes=4170`) refuses new files after about 3700 empty files with
*No space left on device* while `/tmp` still has free space; a 2-byte file occupies 4 kB.
BusyBox has no `stat`, `df -i`, `getconf` or `vmstat`, so the practical uses `ls -i`, `mount`,
`/usr/bin/time -v` and `/proc` instead.

# Previous verification, 29 October 2026

Extension of the lab with Practical 03 (IPC & scheduling): 6 chapters, 15 exercises (10 in the
browser Linux, 5 calculated by hand), 6 quizzes, cheat sheet. Practicals 01 and 02 are unchanged.
Engine change: a `gantt` chart type for hand-calculated schedules. Browser test change: examples
marked `afterSetup` run after the step's setup (Practical 03 only).

## Practical 03, automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: Practical 03 programs and `vitals.log` byte-identical in `data/practical-03` and `docs/assets/fixtures/p03`; three ready sessions |
| `node scripts/test_learning.cjs` | PASS (all sections, with the Practical 02 lab checker): structure of 3 sessions; Practical 03: 6 chapters, 15 exercises, Learn texts within 25 to 85 words, 35 hand-calculated answers through the page's `verify()` with the expected feedback, Gantt charts complete and without overlaps (16 ms of work) |
| `mkdocs build --strict`, `scripts/check_site.py` | PASS: 5 pages, 33 local links and assets under `/its4dh-practicals/` |
| `ONLY=practical-03 node scripts/test_course_browser.cjs` | ALL PASS, 28 checks: 10 example outputs reproduced in the browser Linux; 10 shell exercises with 26 wrong, 18 alternative and all model solutions (pipes, named pipe incl. a blocking writer, Unix domain socket server, `netstat -lx`, a real lost update between two processes, the `flock` fix, a real deadlock and its fix by lock order, two CPU-bound jobs sharing one core, `renice`); 5 report steps with 23 wrong and 12 correct answers and their charts; 6 quizzes; progress, completion page, 390/768 px layout, keyboard, Restart Linux |
| Mutation check | A wrong FCFS schedule in `practical-03.js` fails test_learning |

Measured in the browser Linux while designing: two concurrent `admit ward-a 10` / `ward-b 10` end
at 11 to 13 instead of 20 (with `--lock`: 20, about 2 s); two concurrent `crunch` jobs get nearly
equal rounds (26/25, 164/162, 131/130). Rounds under different nice values were **not**
reproducible in the emulator (nice 19 sometimes got more rounds), so Practical 03 does not measure
them and calculates shares from the kernel weights instead.

## Practical 02: timing fix

The browser test of Practical 02 failed now and then at `bonus/state` (two PIDs from `pidof monitor`)
or `manage/2` (monitors of the previous step still listed right after Reset), also in the unchanged
repository and on GitHub Actions. Cause: a monitor that was just stopped stays visible for a few
tenths of a second until init collects it, and `pidof` still lists it. `STOP_ALL` in
`practical-02.js` now waits until no `monitor` or `analyse` is listed any more (at most 3 s).
After the fix: `ONLY=practical-02` browser test ALL PASS twice in a row (44 checks each), and the
full browser test of all three sessions passes: ALL PASS, 108 checks.

Practical 03 had the same effect at `nice/nice` on GitHub Actions (a just stopped `crunch` was
still listed). Its `STOP` now waits the same way, and the `renice` check waits up to 2 s until the
backup is gone or has nice 19. After the fix: `ONLY=practical-03` ALL PASS twice in a row.

# Previous verification, 25 October 2026

Extension of the lab with Practical 02 (Processes & threads) and a two-level navigation
(session overview, chapters per session). Practical 01 content is unchanged; it moved from the
site root to `practical-01/`, old links are redirected and saved progress is kept.

## Automated results

| Check | Result |
|---|---|
| `python3 scripts/check.py` | PASS: datasets unchanged (8 records/4 ERROR, 1,000 records/100 ERROR, 50 refused, 50 timeouts, 100 devices); all browser copies byte-identical to `data/` (including the Practical 02 programs); ready sessions practical-01 and practical-02 have page, nav entry and course files; Linux image matches `manifest.json`; Practical 02 lab present |
| `node scripts/test_learning.cjs` | PASS: engine unit tests (checker modes, result-code checksum identical in JavaScript and Python, scheduler: lost update without lock and 12 in all 252 interleavings with lock); structure of 2 sessions, 16 chapters, 55 exercises; Practical 01: 26 example outputs, 29 model solutions, 55 alternatives, 58 wrong attempts in a real shell; Practical 02: lab checker (below), 61 answers through the page's `verify()` with real result codes, 7 Python examples print exactly what the page shows |
| `python3 scripts/test_lab_02.py` (run by test_learning, also alone with Python 3.12.3 and 3.13.17) | PASS, 33 checks: untouched starter files rejected with specific feedback; typical mistakes explained (missing file, wrong letter case, syntax error, unsaved file, time measured too early, `target=f()`, `join()` inside the loop, no `join()`, `run()` instead of `start()`, result not returned, pause removed, lock per call, lock only around the write, still sequential); model solutions pass; starter `counter.py` loses updates reliably; sequential ≈ 6.0 s, threads ≈ 2.0 s, CPU work: threads not faster (GIL), processes faster on 2 cores |
| `mkdocs build --strict --clean` | PASS (MkDocs 1.6.1, custom theme) |
| `python3 scripts/check_site.py` | PASS: 4 pages, 25 local links and assets, all relative to `/its4dh-practicals/` |
| `node scripts/test_course_browser.cjs` (Chromium, static server under the Pages base path) | ALL PASS, 85 checks |
| Mutation checks | A wrong speedup formula in `practical-02.js` fails test_learning; a wrong example output fails the browser test; a too lenient threshold in `p02.py` fails test_lab_02 |

The browser test covers, against the real Linux in the page:

- overview: 4 sessions, 2 ready links, 2 "coming soon"; old `#/chapter/step` links redirected to Practical 01; completed sessions marked;
- Practical 01: everything from the previous verification (29 examples, 29 exercises with 58 wrong and 55 alternative attempts, hints, timeout recovery, offline execution, persistence, 8 quizzes);
- Practical 02: all 11 shell examples reproduced in the browser Linux; 11 shell exercises with wrong attempts, alternatives and model solutions (processes, PID/PPID, top, `&`, `jobs`, `fg`, SIGTERM, SIGKILL on a frozen monitor, mini-challenge, `/proc`); 13 report steps with pasted result codes, wrong answers and charts from the measured values; 2 scheduler steps; hints and solution on a report step; endless loop stopped with job control on; exercise setups stop the programs of other steps; `kill 1` refused and explained; measured values survive a reload; 8 quizzes;
- for both sessions: progress after reload, completion page, session switcher, layout at 390, 768 and 1366 px without horizontal overflow, Enter runs a command, Restart Linux (fresh files, all programs stopped, progress kept), Reset my progress;
- no page errors and no failed HTTP requests.

Boot time in the test container: about 12 to 15 s per session (12 MB of emulator assets from a
local server). `crossOriginIsolated` is false: GitHub Pages works as is.

## Not tested

The Codespace itself (the devcontainer image was not built here; the Python parts were run with
Python 3.12 and 3.13 on a 2-core Linux machine), nano and vim interactively, Firefox, Safari, real
phones and tablets, screen readers, the live GitHub Pages deployment and the GitHub Actions run.
