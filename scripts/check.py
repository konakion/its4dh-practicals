"""Static checks for the practical: data integrity and the files the browser Linux receives.

Runs without third-party packages:  python3 scripts/check.py
"""
from pathlib import Path
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
ASSETS = DOCS / 'assets'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


# 1. The browser copies must be byte-identical to the course datasets in data/.
pairs = {
    'data/logs/upload_small.log': 'docs/assets/fixtures/upload_small.log',
    'data/logs/upload.log': 'docs/assets/fixtures/upload.log',
    'data/config/platform.conf': 'docs/assets/fixtures/platform.conf',
    'data/practical-02/bin/monitor': 'docs/assets/fixtures/p02/monitor',
    'data/practical-02/bin/analyse': 'docs/assets/fixtures/p02/analyse',
    'data/practical-02/notes/handover.txt': 'docs/assets/fixtures/p02/handover.txt',
    'data/practical-03/logs/vitals.log': 'docs/assets/fixtures/p03/vitals.log',
    'data/practical-03/bin/admit': 'docs/assets/fixtures/p03/admit',
    'data/practical-03/bin/syncjob': 'docs/assets/fixtures/p03/syncjob',
    'data/practical-03/bin/crunch': 'docs/assets/fixtures/p03/crunch',
    'data/practical-03/bin/station': 'docs/assets/fixtures/p03/station',
    'data/practical-03/bin/echoserver': 'docs/assets/fixtures/p03/echoserver',
    'data/practical-04/bin/cache': 'docs/assets/fixtures/p04/cache',
    'data/practical-04/logs/ward.log': 'docs/assets/fixtures/p04/ward.log',
    'data/practical-04/notes/handover.txt': 'docs/assets/fixtures/p04/handover.txt',
    'data/practical-05/bin/capture': 'docs/assets/fixtures/p05/capture',
    'data/practical-06/bin/capture': 'docs/assets/fixtures/p06/capture',
    'data/practical-06/bin/sniff': 'docs/assets/fixtures/p06/sniff',
    'data/practical-06/srv/portal.lua': 'docs/assets/fixtures/p06/portal.lua',
    'data/practical-07/bin/layers': 'docs/assets/fixtures/p07/layers',
    'data/practical-07/srv/web.lua': 'docs/assets/fixtures/p07/web.lua',
    'data/practical-07/srv/api.lua': 'docs/assets/fixtures/p07/api.lua',
    'data/practical-07/srv/www/index.html': 'docs/assets/fixtures/p07/index.html',
    'data/practical-07/srv/www/style.css': 'docs/assets/fixtures/p07/style.css',
    'data/practical-07/srv/www/app.js': 'docs/assets/fixtures/p07/app.js',
    'data/practical-07/db/measurements.db': 'docs/assets/fixtures/p07/measurements.db',
    'data/practical-07/db/patients.db': 'docs/assets/fixtures/p07/patients.db',
    'data/practical-08/bin/caesar': 'docs/assets/fixtures/p08/caesar',
    'data/practical-08/bin/chain': 'docs/assets/fixtures/p08/chain',
    'data/practical-08/bin/hmac': 'docs/assets/fixtures/p08/hmac',
    'data/practical-08/bin/sig': 'docs/assets/fixtures/p08/sig',
    'data/practical-08/bin/sniff': 'docs/assets/fixtures/p08/sniff',
    'data/practical-08/bin/tlsget': 'docs/assets/fixtures/p08/tlsget',
    'data/practical-08/home/certs/archive.example.org.crt': 'docs/assets/fixtures/p08/certs-archive.example.org.crt',
    'data/practical-08/home/certs/cafe/portal.example.org.crt': 'docs/assets/fixtures/p08/certs-cafe-portal.example.org.crt',
    'data/practical-08/home/certs/lab.example.org.crt': 'docs/assets/fixtures/p08/certs-lab.example.org.crt',
    'data/practical-08/home/certs/portal.example.org.crt': 'docs/assets/fixtures/p08/certs-portal.example.org.crt',
    'data/practical-08/home/certs/results.example.org.crt': 'docs/assets/fixtures/p08/certs-results.example.org.crt',
    'data/practical-08/home/certs/wearable.example.org.crt': 'docs/assets/fixtures/p08/certs-wearable.example.org.crt',
    'data/practical-08/home/inbox/intercept.txt': 'docs/assets/fixtures/p08/inbox-intercept.txt',
    'data/practical-08/home/inbox/note.txt': 'docs/assets/fixtures/p08/inbox-note.txt',
    'data/practical-08/home/keys/lab.pub': 'docs/assets/fixtures/p08/keys-lab.pub',
    'data/practical-08/home/keys/ward-lab.key': 'docs/assets/fixtures/p08/keys-ward-lab.key',
    'data/practical-08/home/keys/ward3.key': 'docs/assets/fixtures/p08/keys-ward3.key',
    'data/practical-08/home/keys/ward3.pub': 'docs/assets/fixtures/p08/keys-ward3.pub',
    'data/practical-08/home/letters/discharge.txt': 'docs/assets/fixtures/p08/letters-discharge.txt',
    'data/practical-08/home/letters/referral.txt': 'docs/assets/fixtures/p08/letters-referral.txt',
    'data/practical-08/home/results/HMACS': 'docs/assets/fixtures/p08/results-HMACS',
    'data/practical-08/home/results/P001.txt': 'docs/assets/fixtures/p08/results-P001.txt',
    'data/practical-08/home/results/P002.txt': 'docs/assets/fixtures/p08/results-P002.txt',
    'data/practical-08/home/results/P003.txt': 'docs/assets/fixtures/p08/results-P003.txt',
    'data/practical-08/home/results/SHA256SUMS': 'docs/assets/fixtures/p08/results-SHA256SUMS',
    'data/practical-08/home/signed/report-P001.txt': 'docs/assets/fixtures/p08/signed-report-P001.txt',
    'data/practical-08/home/signed/report-P001.txt.sig': 'docs/assets/fixtures/p08/signed-report-P001.txt.sig',
    'data/practical-08/home/signed/report-P002.txt': 'docs/assets/fixtures/p08/signed-report-P002.txt',
    'data/practical-08/home/signed/report-P002.txt.sig': 'docs/assets/fixtures/p08/signed-report-P002.txt.sig',
    'data/practical-08/home/signed/report-P003.txt': 'docs/assets/fixtures/p08/signed-report-P003.txt',
    'data/practical-08/home/signed/report-P003.txt.sig': 'docs/assets/fixtures/p08/signed-report-P003.txt.sig',
    'data/practical-08/lib/wardcrypto.lua': 'docs/assets/fixtures/p08/wardcrypto.lua',
    'data/practical-08/srv/app.lua': 'docs/assets/fixtures/p08/app.lua',
    'data/practical-08/srv/edge.lua': 'docs/assets/fixtures/p08/edge.lua',
    'data/practical-08/srv/portal.chain': 'docs/assets/fixtures/p08/portal.chain',
    'data/practical-08/srv/portal.key': 'docs/assets/fixtures/p08/portal.key',
    'data/practical-08/trust/demo-root.crt': 'docs/assets/fixtures/p08/demo-root.crt',
    'data/practical-08/trust/hospital-root.crt': 'docs/assets/fixtures/p08/hospital-root.crt',
}
for source, copy in pairs.items():
    assert sha(ROOT / source) == sha(ROOT / copy), f'{copy} differs from {source}'

# 2. The datasets still have the documented shape.
def records(name):
    return (ROOT / 'data/logs' / name).read_text().splitlines()

small, full = records('upload_small.log'), records('upload.log')
assert len(small) == 8 and sum(' ERROR ' in l for l in small) == 4
assert len(full) == 1000 and sum(' ERROR ' in l for l in full) == 100
assert sum('connection refused' in l for l in full) == 50
assert sum('upload timeout' in l for l in full) == 50
assert len({l.split()[2] for l in full}) == 100
assert all(len(l.split()) >= 4 for l in small + full)

# Practical 07: ten fictional measurements of three patients; P001 has four heart rates (72 75 71 74),
# the latest heart rate of P002 is 91, and every row refers to a known patient.
meas = [json.loads(l) for l in (ROOT / 'data/practical-07/db/measurements.db').read_text().splitlines()]
pats = {json.loads(l)['id'] for l in (ROOT / 'data/practical-07/db/patients.db').read_text().splitlines()}
assert len(meas) == 10 and pats == {'P001', 'P002', 'P003'} and all(m['patientId'] in pats for m in meas)
assert [m['value'] for m in meas if m['patientId'] == 'P001' and m['measurement'] == 'heart_rate'] == [72, 75, 71, 74]
assert [m['value'] for m in meas if m['patientId'] == 'P002' and m['measurement'] == 'heart_rate'][-1] == 91

# Practical 08: SHA256SUMS lists the lab's originals, so exactly P002.txt (changed on the way) fails;
# the three fictional patients of the portal match Practicals 07 and 08.
P8 = ROOT / 'data/practical-08/home'
listed = dict(reversed(l.split('  ')) for l in (P8 / 'results/SHA256SUMS').read_text().splitlines())
assert [f for f, h in listed.items() if sha(P8 / 'results' / f) != h] == ['P002.txt']
assert 'CRITICAL' not in (P8 / 'results/P002.txt').read_text()
app = (ROOT / 'data/practical-08/srv/app.lua').read_text()
assert all(f'"name":"{n}"' in app for n in ['Mara Weber', 'Aylin Demir', 'Jonas Berg'])

# Practical 11: the teaching database of Lecture 11 inside the SQL engine: 5 patients (P005 without
# measurements), 20 measurements of which 3 are flagged, 3 alerts (one open), 7 care-team pairs, 10 documents.
sqe = (ASSETS / 'sql-engine.js').read_text()
tdata = json.loads(re.search(r'const TDATA=(\{.*?\});\s*\n', sqe, re.S).group(1))['tables']
rows = {t: v['rows'] for t, v in tdata.items()}
assert [r[0] for r in rows['patients']] == ['P001', 'P002', 'P003', 'P004', 'P005']
assert len(rows['measurements']) == 20 and sum(r[4] for r in rows['measurements']) == 3
assert 'P005' not in {r[1] for r in rows['measurements']}
assert [r[2] for r in rows['alerts']] == ['acknowledged', 'acknowledged', 'open'] and rows['alerts'][2][3] is None
assert len(rows['care_team']) == 7 and len(rows['documents']) == 10
assert all(r[1] in {p[0] for p in rows['patients']} for r in rows['measurements'])

# 3. Every ready practical in the registry has its page, its content file and its course files,
#    and the Linux image matches its manifest.
registry = (ASSETS / 'practicals.js').read_text()
ready = re.findall(r"slug: '(practical-\d\d)'[^\n]*\n[^\n]*status: 'ready'", registry)
assert ready, 'no ready practical in practicals.js'
nav = (ROOT / 'mkdocs.yml').read_text()
for slug in ready:
    content = (ASSETS / f'{slug}.js').read_text()
    assert (DOCS / f'{slug}.md').is_file() and f'practical: {slug}' in (DOCS / f'{slug}.md').read_text(), f'{slug}.md'
    assert f'{slug}.md' in nav, f'{slug} missing in the mkdocs nav'
    urls = re.findall(r"url: '([^']+)'", content)
    # a session that uses the browser Linux declares its course files; Practicals 09 to 12 need no Linux
    assert urls or 'files:' not in content, f'no course files declared in {slug}.js'
    for url in urls:
        assert (ASSETS / url).is_file(), f'missing course file {url}'
    # a page may load an extra engine before its content (front matter `engine:`), e.g. Practical 11
    engine = re.search(r'^engine:\s*(\S+)', (DOCS / f'{slug}.md').read_text(), re.M)
    if engine:
        assert (ASSETS / f'{engine.group(1)}.js').is_file(), f'{slug}: missing engine {engine.group(1)}.js'
manifest = json.loads((ASSETS / 'linux/manifest.json').read_text())
for name, entry in manifest.items():
    path = ASSETS / 'linux' / name
    assert path.stat().st_size == entry['bytes'] and sha(path) == entry['sha256'], f'{name} does not match manifest'

# 4. Pages and scripts referenced by the theme exist.
theme = (ROOT / 'theme/main.html').read_text()
for ref in re.findall(r"'(assets/[^']+)' \| url", theme):
    assert (DOCS / ref).is_file(), f'theme references missing {ref}'
for name in ['course-app.js', 'linux-session.js', 'shell-worker.js', 'practical.css']:
    assert (ASSETS / name).is_file(), name

# 5. The Practical 02 lab: starter files and the checker exist.
LAB = ROOT / 'labs' / 'practical-02'
for name in ['p02.py', 'starter/sequential.py', 'starter/threaded.py', 'starter/cpu_compare.py', 'starter/counter.py', 'starter/ward_monitor.py']:
    assert (LAB / name).is_file(), f'labs/practical-02/{name}'

print('PASS: datasets unchanged (8/4 and 1000/100 records, 50 refused, 50 timeouts, 100 devices; 10 portal measurements); '
      f'browser copies identical; Practical 08 checksums (only P002.txt changed); Practical 11 teaching database (5/20/3/3/10); practicals ready: {", ".join(ready)}; Linux image matches manifest; '
      'theme assets and Practical 02 lab present')
