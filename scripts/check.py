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
    assert urls, f'no course files declared in {slug}.js'
    for url in urls:
        assert (ASSETS / url).is_file(), f'missing course file {url}'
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
      f'browser copies identical; practicals ready: {", ".join(ready)}; Linux image matches manifest; '
      'theme assets and Practical 02 lab present')
