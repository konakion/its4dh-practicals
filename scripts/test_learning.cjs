/*
 * Learning tests for all practicals, without a browser:  node scripts/test_learning.cjs
 *
 * 1. Unit tests of the engine (course-app.js): result checker, result codes, scheduler.
 * 2. Structure of every ready practical listed in docs/assets/practicals.js: Learn / Example /
 *    Your turn / hints / quiz in every chapter, test cases for every exercise.
 * 3. Practical 01: every example, model solution, alternative solution and wrong attempt
 *    runs in a real POSIX shell with GNU tools, in a temporary home folder laid out like the
 *    browser Linux. The same checker decides whether the result is accepted.
 * 4. Practical 02: the Codespaces lab checker is run for real (scripts/test_lab_02.py); its
 *    result codes, the student answers and the scheduler orders go through the page's own
 *    verify() functions; every Python example runs and must print exactly what the page shows.
 *    The shell steps of Practical 02 need BusyBox job control and process tools, so they are
 *    tested in the real browser Linux only (test_course_browser.cjs).
 *
 * 5. Practicals 09 to 12 need no Linux: every answer (report fields, queue actions, SQL) goes
 *    through the page's own verify(); for Practical 11 every SQL example and model query runs in
 *    the teaching SQL engine and must print exactly what the page shows.
 *
 * Needs Linux (GNU coreutils/grep) and python3. Run it as a normal user, not as root.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'docs/assets');
const norm = t => t.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

// Load the engine with one practical, as the browser does (practicals.js, content, engine).
function load(slug) {
  const window = {};
  const sandbox = { window, document: { getElementById: () => null, currentScript: { src: 'http://x/assets/a.js' } }, localStorage: { getItem: () => null, setItem() {} }, console, TextEncoder };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ASSETS, 'practicals.js'), 'utf8'), sandbox);
  if (slug) {
    const engine = (fs.readFileSync(path.join(ROOT, 'docs', slug + '.md'), 'utf8').match(/^engine:\s*(\S+)/m) || [])[1];
    if (engine) vm.runInContext(fs.readFileSync(path.join(ASSETS, engine + '.js'), 'utf8'), sandbox);
    vm.runInContext(fs.readFileSync(path.join(ASSETS, slug + '.js'), 'utf8'), sandbox);
  }
  vm.runInContext(fs.readFileSync(path.join(ASSETS, 'course-app.js'), 'utf8'), sandbox);
  return window;
}
const LAB = load(null).ITS4DH_LAB;
const READY = LAB.sessions.filter(s => s.status === 'ready');
const res = o => Object.assign({ stdout: '', stderr: '', status: 0, cwd: '/home/student', probe: '', probeStatus: 0, timedOut: false, restarted: false }, o);

// ---------------------------------------------------------------- 1. engine
{
  const window = load('practical-01');
  const { evaluate, compare, numberOf } = window.ITS4DH;
  const C = window.PRACTICAL;
  const step = id => { const [c, s] = id.split('/'); return C.chapters.find(x => x.id === c).steps.find(x => x.id === s); };
  // comparison modes
  assert(compare.lines('a\nb\n', 'a\nb'));
  assert(compare.lines('a  \nb\n\n', 'a\nb\n'));
  assert(!compare.lines('a\n', 'a\nb\n'));
  assert(!compare.lines('', ''));
  assert(compare.number('1000 data/upload.log\n', '1000\n'));
  assert(compare.number('  100\n', '100'));
  assert(!compare.number('100 200\n', '100'));
  assert(!compare.number('errors: 100', '100'));
  assert(compare.names('-rw 1 x 36800 upload.log\n-rw 288 upload_small.log', 'upload.log upload_small.log\n36800'));
  assert(!compare.names('upload.log', 'upload.log upload_small.log'));
  assert(compare.lineset('     50 upload timeout\n     50 connection refused\n', '     50 connection refused\n     50 upload timeout\n'));
  assert.equal(numberOf('8 data/upload_small.log'), 8);
  assert(compare.numbers('faults: 40\nfaults: 2088\n', 'faults: 39\nfaults: 2090\n', { tol: 10 }));
  assert(compare.numbers('40 2088', 'faults: 39\nfaults: 2090\n', { tol: 10 }));
  assert(!compare.numbers('faults: 40\nfaults: 2200\n', 'faults: 39\nfaults: 2090\n', { tol: 10 }));
  assert(!compare.numbers('faults: 40\n', 'faults: 39\nfaults: 2090\n', { tol: 10 }));
  assert(!compare.numbers('', ''));

  // output exercise: right, wrong, error explanations
  const grepC = step('search/grep-c');
  assert.equal(evaluate(grepC, res({ stdout: '100\n', probe: '100\n' }), 'grep -c ERROR data/upload.log').ok, true);
  assert.match(evaluate(grepC, res({ stdout: '0\n', probe: '100\n', status: 1 }), 'grep -c error data/upload.log').msg, /case-sensitive/);
  assert.match(evaluate(grepC, res({ stderr: 'sh: gerp: not found\n', status: 127, probe: '100\n' }), 'gerp').msg, /does not know the command “gerp”/);
  assert.match(evaluate(grepC, res({ timedOut: true, status: 130 }), 'grep ERROR').msg, /10 seconds/);

  // state exercise: reason codes and the {cwd} placeholder
  const cd = step('navigate/cd');
  assert.equal(evaluate(cd, res({ probe: 'OK\n', cwd: '/home/student/data' }), 'cd data').ok, true);
  assert.match(evaluate(cd, res({ probe: 'WRONG_DIR\n', cwd: '/home/student/notes' }), 'cd notes').msg, /in ~\/notes, not in the data folder/);
  assert.match(evaluate(cd, res({ probe: 'WRONG_DIR\n', status: 2, stderr: "sh: cd: line 1: can't cd to dat: No such file or directory\n" }), 'cd dat').msg, /does not exist/);

  // secondary technique requirement
  const abs = step('navigate/absolute');
  const partial = evaluate(abs, res({ probe: 'OK\n' }), 'cd ~/notes');
  assert(partial.partial && !partial.ok);
  assert.equal(evaluate(abs, res({ probe: 'OK\n' }), 'cd /home/student/notes').ok, true);

  // result codes: same checksum as the Python checker
  const { signature, parseResult, parseNumber, sched } = window.ITS4DH;
  const lab = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lab_codes.json'), 'utf8'));
  for (const [body, sig] of Object.entries(lab.vectors)) assert.equal(signature(body), sig, `checksum of ${body}`);
  assert.equal(JSON.stringify(parseResult('Your result code: P02-THREADS-2.01-' + signature('P02-THREADS-2.01'), 'P02', 'threads').values), '[2.01]');
  assert.equal(parseResult('P02-THREADS-2.01-AAAA', 'P02', 'threads').error, 'checksum');
  assert.equal(parseResult('P02-THREADS-2.02-' + signature('P02-THREADS-2.01'), 'P02', 'threads').error, 'checksum');
  assert.equal(parseResult('P02-HELLO-' + signature('P02-HELLO'), 'P02', 'cpu-threads').error, 'other-task');
  assert.equal(parseResult('nothing here', 'P02', 'hello').error, 'missing');
  assert.equal(parseNumber('2,95'), 2.95);
  assert.equal(parseNumber(' 3 × '), 3);
  assert.equal(parseNumber('3x faster'), null);
  // scheduler: lost update without lock, never with lock
  const free = { threads: ['A', 'B'], start: 10 };
  assert.equal(sched.run(free, [0, 1, 0, 1, 0, 1]).counter, 11);
  assert.equal(sched.run(free, [0, 0, 0, 1, 1, 1]).counter, 12);
  const locked = { threads: ['A', 'B'], start: 10, lock: true };
  const orders = [];
  (function all(prefix, a, b) {          // every interleaving of 5 + 5 steps, with waiting attempts
    if (a === 5 && b === 5) { orders.push(prefix); return; }
    if (a < 5) all(prefix.concat(0), a + 1, b);
    if (b < 5) all(prefix.concat(1), a, b + 1);
  })([], 0, 0);
  for (const order of orders) {
    let st = sched.run(locked, order);     // a thread that finds the lock taken just waits
    for (let k = 0; !sched.done(st) && k < 40; k++) st = sched.step(st, k % 2);
    assert(sched.done(st) && st.counter === 12, 'with a lock every order ends at 12: ' + order.join(''));
  }
  console.log(`PASS 1: checker modes, diagnoses, error explanations; result-code checksum identical to the Python checker; scheduler: lost update without lock, 12 in all ${orders.length} interleavings with lock`);
}

// ---------------------------------------------------------------- 2. structure of every practical
const steps = {};
for (const sess of READY) {
  const window = load(sess.slug);
  const C = window.PRACTICAL;
  const CASES = require(`./cases/${sess.slug}.cjs`);
  assert.equal(C.id, sess.id, `${sess.slug}: id matches the registry`);
  assert(fs.existsSync(path.join(ROOT, 'docs', sess.slug + '.md')), `${sess.slug}: page exists`);
  let n = 0;
  for (const ch of C.chapters) {
    assert(ch.quiz.length >= 2 && ch.quiz.length <= 3, `${sess.slug} ${ch.id}: 2-3 quiz questions`);
    ch.quiz.forEach((q, i) => {
      assert(q.options.length >= 3 && q.options.every(o => o.t && o.why), `${ch.id} quiz ${i + 1}: options explained`);
      const right = q.options.filter(o => o.correct).length;
      assert(q.multi ? right >= 1 : right === 1, `${ch.id} quiz ${i + 1}: correct answers`);
    });
    if (C.chapters.indexOf(ch) > 0) assert(ch.quiz.some(q => q.review), `${sess.slug} ${ch.id}: one review question from an earlier chapter`);
    for (const st of ch.steps) {
      const id = `${ch.id}/${st.id}`;
      n++;
      const words = st.learn.join(' ').split(/\s+/).length;
      assert(words >= 25 && words <= 85, `${sess.slug} ${id}: learn text has ${words} words`);
      for (const k of ['title', 'example', 'task', 'hints', 'solution', 'success']) assert(st[k], `${id}: ${k}`);
      assert(CASES[id], `${sess.slug} ${id}: test cases`);
      if (!st.mode) {
        assert(st.check && (st.check.state || compare(window)[st.check.output]), `${id}: valid check`);
        assert(st.example.cmd && st.example.out, `${id}: example with output`);
        assert.notEqual(norm(st.example.cmd), norm(st.solution), `${id}: example and exercise differ`);
        assert(CASES[id].wrong.length && CASES[id].alts.length, `${id}: wrong and alternative test cases`);
        if (st.check.state) for (const code of (st.check.state.match(/echo ([A-Z0-9_]+)/g) || []).map(s => s.slice(5)))
          assert(code === 'OK' || (st.reasons && st.reasons[code]), `${id}: feedback for ${code}`);
      } else {
        assert(st.example.cmd || st.example.code || st.example.figure, `${id}: example`);
        if (st.mode === 'sql') assert(window.ITS4DH_SQL, `${id}: the page loads the SQL engine (engine: sql-engine)`);
        assert.equal(typeof st.verify, 'function', `${id}: verify()`);
        assert(CASES[id].wrong.length && CASES[id].model, `${id}: wrong cases and a model answer`);
        if (st.mode === 'report') assert(st.fields.length && st.fields.every(f => f.id && f.label && f.type), `${id}: fields`);
        if (st.where === 'codespace') assert(st.commands.length, `${id}: commands for the Codespaces terminal`);
      }
    }
  }
  const caseIds = Object.keys(CASES).filter(k => k.includes('/'));
  assert.equal(caseIds.length, n, `${sess.slug}: test cases for exactly the existing exercises`);
  steps[sess.slug] = n;
  console.log(`PASS 2 ${sess.slug}: ${C.chapters.length} chapters, ${n} exercises with the same Learn/Example/Your turn structure; quizzes valid`);
}
function compare(window) { return window.ITS4DH.compare; }

// ---------------------------------------------------------------- 3. Practical 01 in a real shell
assert(process.getuid() !== 0, 'Run the learning tests as a normal user, not as root.');
{
  const window = load('practical-01');
  const { evaluate } = window.ITS4DH;
  const C = window.PRACTICAL;
  const CASES = require('./cases/practical-01.cjs');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'its4dh-learning-'));
  const HOME = path.join(work, 'student');
  const RUN = path.join(work, 'run');
  fs.mkdirSync(RUN);
  const local = t => t.split(C.home).join(HOME);
  const shellEnv = { PATH: process.env.PATH, HOME, LC_ALL: 'C', USER: os.userInfo().username, SHELL: '/bin/sh' };
  const freshHome = () => {
    if (fs.existsSync(HOME)) execFileSync('chmod', ['-R', 'u+w', HOME]);
    fs.rmSync(HOME, { recursive: true, force: true, maxRetries: 2 });
    for (const f of C.files) {
      const target = path.join(HOME, f.path);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(ASSETS, f.url), target);
    }
    for (const f of C.files.filter(f => f.readOnly)) fs.chmodSync(path.join(HOME, f.path), 0o444);
    for (const d of new Set(C.files.filter(f => f.readOnly).map(f => path.dirname(path.join(HOME, f.path))))) fs.chmodSync(d, 0o555);
  };
  let cwd = HOME;
  // Same protocol as shell-worker.js: run the command in a child shell, remember its final
  // folder, then run the checker's probe in that folder.
  const exec = (command, probe) => {
    fs.writeFileSync(path.join(RUN, 'task.sh'), local(command) + '\n');
    fs.writeFileSync(path.join(RUN, 'probe.sh'), (probe || ':') + '\n');
    const script =
      'cd "$1" || exit 1; ' +
      'sh -c \'trap "pwd > \\"$0\\"" EXIT; . "$1"\' "$2/cwd" "$2/task.sh" </dev/null >"$2/o" 2>"$2/e"; echo $? >"$2/st"; ' +
      'c=$(cat "$2/cwd" 2>/dev/null); [ -n "$c" ] && [ -d "$c" ] && cd "$c"; ' +
      '( . "$2/probe.sh" ) </dev/null >"$2/po" 2>&1; pwd >"$2/pwd"';
    fs.rmSync(path.join(RUN, 'cwd'), { force: true });
    execFileSync('sh', ['-c', script, 'sh', cwd, RUN], { env: shellEnv, timeout: 20000 });
    const read = n => fs.readFileSync(path.join(RUN, n), 'utf8');
    cwd = read('pwd').trim();
    const back = t => t.split(HOME).join(C.home);
    return { stdout: back(read('o')), stderr: back(read('e')), status: Number(read('st')), cwd: back(cwd), probe: back(read('po')), probeStatus: 0, timedOut: false, restarted: false };
  };
  const startAt = st => {
    cwd = (st.start || '~').replace(/^~/, HOME);
    if (st.setup) exec(st.setup);
  };
  try {
    // Examples, each from a fresh home folder. Outputs that depend on the browser Linux itself
    // (file dates, system folders) are covered by the browser test only.
    let examples = 0;
    for (const ch of C.chapters) for (const st of ch.steps) {
      const ex = st.example;
      if (ex.volatile || /whoami|hostname|ls \/home/.test(ex.cmd)) continue;
      freshHome();
      cwd = (ex.start || st.start || '~').replace(/^~/, HOME);
      const r = exec(ex.cmd);
      assert.equal(r.stderr, '', `${ch.id}/${st.id}: example stderr`);
      assert.equal(norm(r.stdout), norm(ex.out), `${ch.id}/${st.id}: example output`);
      examples++;
    }
    console.log(`PASS 3a practical-01: ${examples} example outputs reproduced in ${execFileSync('sh', ['-c', 'uname -s'], { encoding: 'utf8' }).trim()} with the course files`);

    // Exercises in course order in one home folder, like a student session.
    freshHome();
    let wrong = 0, alts = 0;
    for (const ch of C.chapters) for (const st of ch.steps) {
      const id = `${ch.id}/${st.id}`, cases = CASES[id];
      const check = st.check.state || st.check.expect;
      const verdict = cmd => { startAt(st); return evaluate(st, exec(cmd, check), cmd); };
      for (const [cmd, , undo] of cases.wrong) {
        const v = verdict(cmd);
        assert(!v.ok, `${id}: wrong command accepted: ${JSON.stringify(cmd)}`);
        if (undo) exec(undo);
        wrong++;
      }
      for (const alt of cases.alts) {
        const [cmd, undo] = Array.isArray(alt) ? alt : [alt];
        const v = verdict(cmd);
        assert(v.ok, `${id}: alternative rejected: ${JSON.stringify(cmd)}: ${v.msg}`);
        if (undo) exec(undo);
        alts++;
      }
      const v = verdict(st.solution);
      assert(v.ok, `${id}: model solution rejected: ${v.msg}`);
    }
    const report = exec('cat ~/reports/report.txt').stdout;
    assert.equal(report, '100\n50\n50\n', 'final report from the mini-challenge');
    console.log(`PASS 3b practical-01: ${steps['practical-01']} model solutions and ${alts} alternative solutions accepted, ${wrong} wrong attempts rejected; final report 100/50/50`);
  } finally {
    execFileSync('chmod', ['-R', 'u+w', work]);
    fs.rmSync(work, { recursive: true, force: true });
  }
  // The datasets themselves were not touched.
  const sha = f => require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
  for (const f of ['upload_small.log', 'upload.log']) assert.equal(sha('docs/assets/fixtures/' + f), sha('data/logs/' + f), f);
}

// ---------------------------------------------------------------- 4. Practical 02: lab, answers, Python examples
if (READY.some(s => s.slug === 'practical-02')) {
  const python = process.env.PYTHON || 'python3';
  if (!process.env.SKIP_LAB) {
    const out = execFileSync(python, [path.join(ROOT, 'scripts/test_lab_02.py')], { encoding: 'utf8', timeout: 600000 });
    process.stdout.write(out.replace(/^PASS/m, 'PASS 4a'));
  }
  delete require.cache[require.resolve('./cases/practical-02.cjs')];
  delete require.cache[require.resolve('./lab_codes.json')];
  const CASES = require('./cases/practical-02.cjs');
  const window = load('practical-02');
  const { parseResult, parseNumber, sched } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = saved => ({ saved: id => (saved || {})[id] || null, parse: parseResult, number: parseNumber });
  let answers = 0, examples = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (!st.mode) continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    const judge = v => (st.mode === 'interleave' ? st.verify(sched.run(st.scheduler, v), ctx(CASES.saved)) : st.verify(v, ctx(CASES.saved)));
    for (const [v, re] of cases.wrong) {
      const r = judge(v);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = judge(v);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      if (st.chart) assert(st.chart(r.save, ctx(CASES.saved)), `${id}: chart from the saved values`);
      answers++;
    }
    if (/speedup/.test(st.id)) assert.match(st.verify(cases.model, ctx({})).msg, /first/, `${id}: asks for the earlier measurements`);
    // Python examples: run them and compare with the output shown on the page
    const ex = st.example;
    if (ex.cmd && /^python3\b/.test(ex.cmd)) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'its4dh-example-'));
      if (ex.code && ex.file) fs.writeFileSync(path.join(dir, ex.file), ex.code + '\n');
      const out = execFileSync('sh', ['-c', ex.cmd.replace(/^python3\b/, python)], { cwd: dir, encoding: 'utf8', timeout: 30000 });
      const shown = ex.cmd.includes('cpu_count') ? out.replace(/^\d+$/m, '2') : out;    // the core count depends on the machine
      const masked = s => (ex.volatile === 'numbers' ? s.replace(/\d+/g, 'N') : s);    // measured times
      assert.equal(masked(norm(shown)), masked(norm(ex.out)), `${id}: Python example output`);
      fs.rmSync(dir, { recursive: true, force: true });
      examples++;
    }
  }
  console.log(`PASS 4b practical-02: ${answers} answers through the page's verify() (real result codes, wrong answers explained), ${examples} Python examples print exactly what the page shows`);
}
// ---------------------------------------------------------------- 5. Practical 03: answers worked out by hand
if (READY.some(s => s.slug === 'practical-03')) {
  const CASES = require('./cases/practical-03.cjs');
  const window = load('practical-03');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0, charts = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
    if (st.chart) {
      const spec = st.chart(st.verify(cases.model, ctx).save, ctx);
      assert(spec, `${id}: chart`);
      if (spec.type === 'gantt') {
        // the chart shows a complete schedule: every job runs exactly its CPU burst, without overlaps
        const segs = spec.rows.flatMap(r => r.segs).sort((a, b) => a.start - b.start);
        segs.forEach((g, i) => i && assert(g.start >= segs[i - 1].end, `${id}: no two jobs at the same time`));
        assert.equal(segs.reduce((n, g) => n + g.end - g.start, 0), 16, `${id}: 16 ms of work in total`);
      }
      charts++;
    }
  }
  // the model solutions shown on the page match the recomputed schedules
  const sch = C.chapters.find(c => c.id === 'schedule');
  assert.match(sch.steps[0].solution, /average = 26 ÷ 4 = 6\.5 ms/);
  assert.match(sch.steps[1].solution, /average = 14 ÷ 4 = 3\.5 ms/);
  assert.match(sch.steps[2].solution, /L finishes at 16 ms/);
  console.log(`PASS 5 practical-03: ${answers} hand-calculated answers through the page's verify() (wrong answers explained), ${charts} charts drawn from the correct schedules`);
}
// ---------------------------------------------------------------- 6. Practical 04: answers worked out by hand
if (READY.some(s => s.slug === 'practical-04')) {
  const CASES = require('./cases/practical-04.cjs');
  const window = load('practical-04');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0, charts = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
    if (st.chart) {
      const spec = st.chart(st.verify(cases.model, ctx).save, ctx);
      assert(spec && spec.bars.length >= 2 && spec.bars.every(b => b.value > 0), `${id}: chart`);
      charts++;
    }
  }
  // the page-replacement answers, recomputed independently of the page's own simulation
  const refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
  const misses = (lru, n) => {
    let frames = [], m = 0;
    for (const p of refs) {
      if (frames.includes(p)) { if (lru) frames = frames.filter(x => x !== p).concat(p); continue; }
      m++; if (frames.length === n) frames.shift(); frames.push(p);
    }
    return { m, end: frames.slice().sort().join() };
  };
  assert.deepEqual(misses(false, 3), { m: 9, end: '3,4,5' });
  assert.equal(misses(false, 4).m, 10, 'Belady: FIFO with 4 frames');
  assert.equal(misses(true, 4).m, 8, 'LRU with 4 frames');
  const rep = C.chapters.find(c => c.id === 'replace');
  assert.match(rep.steps[0].solution, /9 misses, pages 3 4 5/);
  assert.match(rep.steps[1].solution, /10 misses/);
  assert.match(rep.steps[2].solution, /8 misses/);
  // address translation: 30000 = 7 × 4096 + 1328, page 7 → frame 2
  assert.equal(2 * 4096 + (30000 % 4096), 9520);
  assert.match(C.chapters.find(c => c.id === 'paging').steps[1].solution, /= 9520/);
  console.log(`PASS 6 practical-04: ${answers} answers through the page's verify() (wrong answers explained), ${charts} charts; FIFO 9/10 misses (Belady) and LRU 8 misses recomputed`);
}
// ---------------------------------------------------------------- 7. Practical 05: answers worked out by hand
if (READY.some(s => s.slug === 'practical-05')) {
  const CASES = require('./cases/practical-05.cjs');
  const window = load('practical-05');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
  }
  // private ranges, recomputed with prefix masks instead of the page's own comparison
  const n32 = a => a.split('.').reduce((x, o) => x * 256 + Number(o), 0);
  const inNet = (a, net, bits) => Math.floor(n32(a) / 2 ** (32 - bits)) === Math.floor(n32(net) / 2 ** (32 - bits));
  const priv = a => inNet(a, '10.0.0.0', 8) || inNet(a, '172.16.0.0', 12) || inNet(a, '192.168.0.0', 16);
  const all = ['10.20.3.44', '172.20.1.5', '172.40.1.5', '192.168.178.42', '192.0.2.80', '8.8.8.8'];
  assert.deepEqual(all.filter(priv), CASES['local/private'].model.priv);
  // direct or gateway from 192.168.1.10/24
  const dec = CASES['local/decide'].model;
  for (const [k, addr] of Object.entries({ printer: '192.168.1.20', pc: '192.168.1.37', portal: '192.0.2.80', ward4: '192.168.2.20', edge: '192.168.1.254' }))
    assert.equal(dec[k], inNet(addr, '192.168.1.10', 24) ? 'direct' : 'gateway', `decide ${addr}`);
  // packets: 5,000,000 bytes with 1,460 bytes per packet
  assert.equal(Math.ceil(5000000 / 1460), 3425);
  assert(C.chapters.find(c => c.id === 'packets').steps.find(s => s.id === 'count').solution.includes('3,425'));
  // routing: follow the tables independently, before and after the failure of R2–R5
  const T = { R1: ['R2', 'R3'], R2: ['R5', 'R4'], R3: ['R4', 'R6'], R4: ['R5', 'R6'], R5: [null, 'R4'], R6: ['R4', null] };
  const follow = (col, t = T) => { const p = ['R1']; while (t[p[p.length - 1]][col]) p.push(t[p[p.length - 1]][col]); return p.join(' '); };
  assert.equal(follow(0), CASES['routing/forward'].model.portal);
  assert.equal(follow(1), CASES['routing/forward'].model.uni);
  assert.equal(follow(0, Object.assign({}, T, { R2: ['R4', 'R4'] })), CASES['routing/broken'].model.path);
  console.log(`PASS 7 practical-05: ${answers} answers through the page's verify() (wrong answers explained); private ranges, direct/gateway, packet count and both routing paths recomputed`);
}
// ---------------------------------------------------------------- 8. Practical 06: answers worked out by hand
if (READY.some(s => s.slug === 'practical-06')) {
  const CASES = require('./cases/practical-06.cjs');
  const window = load('practical-06');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
  }
  // standard ports from the URL scheme, recomputed with the WHATWG URL parser
  const port = u => { const x = new URL(u); return Number(x.port || { 'http:': 80, 'https:': 443 }[x.protocol]); };
  const urls = CASES['ports/urls'].model;
  assert.equal(port('https://portal.example.org/patients'), Number(urls.https));
  assert.equal(port('http://lab.example.org:8080/results'), Number(urls.lab));
  assert.equal(port('http://portal.example.org/'), Number(urls.http));
  // the handshake numbers of the example: ack = seq + 1 in both directions
  const hs = CASES['handshake/numbers'].model;
  assert.equal(Number(hs.sack), Number(hs.syn) + 1);
  assert.equal(Number(hs.ack), Number(hs.sseq) + 1);
  // TCP byte numbering: 4,000 bytes in 1,000-byte segments from seq 1, simulated byte by byte
  const segs = []; for (let b = 1; b <= 4000; b += 1000) segs.push(b);
  assert.equal(segs.join(' '), CASES['reliable/segments'].model.seqs);
  assert.equal(String(4000 + 1), CASES['reliable/segments'].model.ack);
  // receiver with a gap: cumulative ACK = first byte not yet received
  const got = new Set();
  const ackAfter = seq => { for (let b = seq; b < seq + 1000; b++) got.add(b); let n = 1; while (got.has(n)) n++; return n; };
  const acks = [1, 2001, 3001].map(ackAfter);
  assert.equal(acks.join(' '), CASES['reliable/loss'].model.acks);
  assert.equal(String(ackAfter(1001)), CASES['reliable/loss'].model.after);
  // status codes: the class of each code decides its meaning
  const cls = { 2: 'ok', 3: 'moved', 5: 'server' };
  for (const [k, want] of Object.entries(CASES['methods/codes'].model)) {
    const code = Number(k.slice(1));
    const mean = cls[Math.floor(code / 100)] || { 401: 'login', 403: 'forbidden', 404: 'address' }[code];
    assert.equal(mean, want, `meaning of ${code}`);
  }
  console.log(`PASS 8 practical-06: ${answers} answers through the page's verify() (wrong answers explained); standard ports, handshake numbers, TCP segments and duplicate ACKs, status code classes recomputed`);
}
// ---------------------------------------------------------------- 9. Practical 07: answers worked out by hand
if (READY.some(s => s.slug === 'practical-07')) {
  const CASES = require('./cases/practical-07.cjs');
  const window = load('practical-07');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    assert(cases, `${id}: no test cases`);
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
  }
  const fs = require('node:fs');
  const P = require('node:path').join(__dirname, '..', 'data', 'practical-07');
  const rows = fs.readFileSync(P + '/db/measurements.db', 'utf8').trim().split('\n').map(l => JSON.parse(l));
  const api = fs.readFileSync(P + '/srv/api.lua', 'utf8');
  const type = t => { const m = api.match(new RegExp(`\\n  ${t} = \\{ unit = '([^']+)'[^}]*loinc = '([^']+)'[^}]*ucum = '([^']+)'`)); return { unit: m[1], loinc: m[2], ucum: m[3] }; };
  // the header sizes of the model answer: Ethernet 14 + IPv4 20 + TCP with timestamps 32
  const sz = CASES['layers/sizes'].model;
  assert.equal(Number(sz.frame) - Number(sz.data), Number(sz.headers));
  assert.equal(14 + 20 + 32, Number(sz.headers));
  // the address taken apart with the WHATWG URL parser (verify() does the same)
  const u = new URL('http://portal.example.org:80/api/patients/P002/measurements?type=spo2');
  assert.deepEqual(CASES['read/anatomy'].model, { host: u.hostname, port: String(u.port || 80), patient: u.pathname.split('/')[3], filter: u.searchParams.get('type') });
  // CRUD status codes as the backend sends them
  const crud = CASES['write/crud'].model;
  assert(api.includes("send(201, 'Created'") && crud.createc === '201');
  assert(api.includes("send(204, 'No Content'") && crud.deletec === '204');
  // the Observation of M006 recomputed from the database and the backend's code table
  const m6 = rows.find(r => r.id === 'M006'), t6 = type(m6.measurement);
  assert.deepEqual(CASES['interop/observation'].model, { loinc: t6.loinc, ucum: t6.ucum, subject: 'Patient/' + m6.patientId });
  // the legacy view: the latest heart rate of P001 is what /legacy/wearable/P001 shows as pulse
  const lastHr = pid => rows.filter(r => r.patientId === pid && r.measurement === 'heart_rate').pop().value;
  assert.equal(lastHr('P001'), 74);
  // the mini challenge: latest heart rate of P002 and the LOINC code of SpO2
  const good = require('node:fs').readFileSync(require.resolve('./cases/practical-07.cjs'), 'utf8');
  assert(good.includes(`'p002_hr=${lastHr('P002')}'`) && good.includes(`'loinc_spo2=${type('spo2').loinc}'`));
  // four heart rates of P001 (the filter step) and ten rows (the database step)
  assert.equal(rows.filter(r => r.patientId === 'P001' && r.measurement === 'heart_rate').length, 4);
  assert.equal(rows.length, 10);
  console.log(`PASS 9 practical-07: ${answers} answers through the page's verify() (wrong answers explained); header sizes, URL parts, CRUD codes, FHIR codes and the report values recomputed from the data`);
}
if (READY.some(s => s.slug === 'practical-08')) {
  const CASES = require('./cases/practical-08.cjs');
  const window = load('practical-08');
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: id => (CASES.saved || {})[id] || null, parse: parseResult, number: parseNumber };
  let answers = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    if (st.mode !== 'report') continue;
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    assert(cases, `${id}: no test cases`);
    for (const [v, re] of cases.wrong) {
      const r = st.verify(v, ctx);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match(r.msg, re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = st.verify(v, ctx);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
  }
  // Recompute the data with independent code (Node's crypto and BigInt), not with wardcrypto.lua.
  const crypto = require('node:crypto');
  const D = path.join(ROOT, 'data', 'practical-08');
  const rd = p => fs.readFileSync(path.join(D, p), 'utf8');
  const caesar = (t, n) => t.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + n) % 26 + 26) % 26 + b); });
  assert.equal(caesar(rd('home/inbox/note.txt'), -3).trim(), 'Room 14: patient P002 is allergic to penicillin.');
  const hits = [...Array(25)].map((_, k) => caesar(rd('home/inbox/intercept.txt'), -(k + 1))).filter(t => t.includes('patient'));
  assert.equal(hits.length, 1);
  // SHA-256 and HMAC-SHA256 of the lab results: only P002.txt differs from what the lab sent
  const key = rd('home/keys/ward-lab.key').replace(/\n$/, '');
  const list = f => Object.fromEntries(rd('home/results/' + f).trim().split('\n').map(l => l.split('  ').reverse()));
  const sums = list('SHA256SUMS'), tags = list('HMACS');
  for (const f of ['P001.txt', 'P002.txt', 'P003.txt']) {
    const data = fs.readFileSync(path.join(D, 'home/results', f));
    assert.equal(crypto.createHash('sha256').update(data).digest('hex') === sums[f], f !== 'P002.txt', `SHA-256 of ${f}`);
    assert.equal(crypto.createHmac('sha256', key).update(data).digest('hex') === tags[f], f !== 'P002.txt', `HMAC of ${f}`);
  }
  // the example outputs that show a hash or a tag
  const ex = id => { const [c, s] = id.split('/'); return C.chapters.find(x => x.id === c).steps.find(x => x.id === s).example.out; };
  assert(ex('hash/avalanche').startsWith(crypto.createHash('sha256').update('potassium 4.1').digest('hex')));
  assert(ex('hash/hmac').startsWith(crypto.createHmac('sha256', key).update(fs.readFileSync(path.join(D, 'home/results/P001.txt'))).digest('hex')));
  // Diffie-Hellman with p = 23, g = 5
  const pw = (b, e, m) => { let r = 1n; b = BigInt(b) % BigInt(m); e = BigInt(e); m = BigInt(m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
  assert.equal(pw(5, 6, 23), 8n); assert.equal(pw(5, 15, 23), 19n); assert.equal(pw(19, 6, 23), 2n); assert.equal(pw(8, 15, 23), 2n);
  assert.deepEqual([...Array(22)].map((_, i) => i + 1).filter(x => pw(5, x, 23) === 19n), [15]);
  assert(CASES['challenge/report'].alts[0].includes(`secret=${pw(19, 9, 23)}`));
  // Schnorr signatures in the toy group, verified with BigInt: reports and certificates
  const P = 2147483579n, Q = 1073741789n, G = 4n;
  const hnum = s => (BigInt('0x' + crypto.createHash('sha256').update(s).digest('hex').slice(0, 16)) & 0x7fffffffffffffffn) % Q;
  const hex8 = x => x.toString(16).padStart(8, '0');
  const verify = (y, msg, sig) => { const e = BigInt('0x' + sig.slice(0, 8)), s = BigInt('0x' + sig.slice(8)); const r = pw(G, s, P) * pw(y, (Q - e) % Q, P) % P; return hnum(hex8(r) + msg) === e; };
  const lab = BigInt('0x' + rd('home/keys/lab.pub').match(/public: (\w+)/)[1]);
  for (const f of ['report-P001.txt', 'report-P002.txt', 'report-P003.txt']) {
    const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(D, 'home/signed', f))).digest('hex');
    assert.equal(verify(lab, digest, rd('home/signed/' + f + '.sig').match(/signature: (\w+)/)[1]), f !== 'report-P003.txt', `signature of ${f}`);
  }
  const certs = t => t.split(/(?=^Certificate$)/m).map(c => ({ body: c.slice(0, c.indexOf('Signature:')), sig: c.match(/Signature:\s+(\w+)/)[1], key: BigInt('0x' + c.match(/Public key:\s+(\w+)/)[1]), subject: c.match(/Subject:\s+CN=(.+)/)[1], issuer: c.match(/Issuer:\s+CN=(.+)/)[1], until: c.match(/Not after:\s+(\S+)/)[1] }));
  const roots = Object.fromEntries(['hospital-root.crt', 'demo-root.crt'].map(f => certs(rd('trust/' + f))[0]).map(c => [c.subject, c]));
  const signedBy = (c, by) => verify(by.key, c.body, c.sig);
  const [pl, pi] = certs(rd('home/certs/portal.example.org.crt'));
  assert(signedBy(pl, pi) && signedBy(pi, roots[pi.issuer]), 'portal chain');
  const [ll, li] = certs(rd('home/certs/lab.example.org.crt'));
  assert(signedBy(ll, li) && signedBy(li, roots[li.issuer]), 'lab chain');
  assert.equal(certs(rd('home/certs/archive.example.org.crt'))[0].until, '2026-06-30');
  assert(!signedBy(certs(rd('home/certs/wearable.example.org.crt'))[0], li), 'wearable certificate changed after signing');
  assert(!roots[certs(rd('home/certs/cafe/portal.example.org.crt'))[1].subject], 'café root not trusted');
  assert.equal(rd('srv/portal.chain'), rd('home/certs/portal.example.org.crt'));
  console.log(`PASS 10 practical-08: ${answers} answers through the page's verify() (wrong answers explained); Caesar, SHA-256, HMAC, Diffie-Hellman, signatures and certificate chains recomputed with Node's crypto and BigInt`);
}
if (READY.some(s => s.slug === 'practical-09')) {
  // Practical 09 needs no Linux: report steps and the message-queue simulation (mode 'queue').
  const CASES = require('./cases/practical-09.cjs');
  const window = load('practical-09');
  const { parseResult, parseNumber, queue } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: () => null, parse: parseResult, number: parseNumber };
  assert(C.chapters.every(ch => ch.steps.every(st => st.mode)), 'practical-09: every step has a mode, so no Linux is started');
  assert(!C.files, 'practical-09: no course files');
  let answers = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    assert(cases, `${id}: no test cases`);
    const judge = st.mode === 'queue' ? v => st.verify(queue.run(st.queue, v), ctx) : v => st.verify(v, ctx);
    for (const [v, re] of cases.wrong) {
      const r = judge(v);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match([].concat(r.msg).join(' '), re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = judge(v);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
    // every select/choice field offers the value that the model answer uses
    if (st.mode === 'report') for (const f of st.fields) if (f.options) {
      const vals = f.options.map(o => o.v);
      for (const x of [].concat(cases.model[f.id])) assert(vals.includes(x), `${id}: model value ${x} is an option of ${f.id}`);
    }
  }
  // the queue simulation, recomputed by hand: 8 arrive and 10 leave per second
  let st = queue.run({ rate: 8, speed: 10, cap: 300 }, ['run']);
  assert.equal(st.q, 0); assert.equal(st.processed, 80);
  st = queue.run({ rate: 8, speed: 5, cap: 300 }, ['run']);
  assert.equal(st.q, 30);                                     // 3 per second stay
  st = queue.run({ rate: 8, speed: 10, cap: 300 }, ['toggle', 'peak', 'run', 'run']);
  assert.equal(st.q, 300); assert.equal(st.rejected, 10);     // 150 + 160 arrivals, capacity 300
  st = queue.run({ rate: 8, speed: 10, cap: 300 }, ['peak', 'restart']);
  assert.equal(st.lost, 150); assert.equal(st.q, 0);          // in memory: gone
  st = queue.run({ rate: 8, speed: 10, cap: 300 }, ['durable', 'peak', 'restart']);
  assert.equal(st.lost, 0); assert.equal(st.q, 150);          // durable: kept
  // availability of the two designs (product rule)
  assert.equal(Math.round(0.999 * 0.995 * 0.990 * 10000) / 100, 98.41);
  assert.equal(Math.round(0.999 * 0.995 * 10000) / 100, 99.4);
  console.log(`PASS 11 practical-09: ${answers} answers through the page's verify() (wrong answers explained), no Linux and no course files; queue simulation and availabilities recomputed`);
}
for (const slug of ['practical-10', 'practical-11', 'practical-12']) {
  if (!READY.some(s => s.slug === slug)) continue;
  // No Linux: report steps (answers as fields) and, in Practical 11, SQL steps that run in the
  // teaching SQL engine of Lecture 11 on a fresh copy of the data for every run.
  const CASES = require(`./cases/${slug}.cjs`);
  const window = load(slug);
  const { parseResult, parseNumber } = window.ITS4DH;
  const C = window.PRACTICAL;
  const ctx = { saved: () => null, parse: parseResult, number: parseNumber };
  assert(C.chapters.every(ch => ch.steps.every(st => st.mode)), `${slug}: every step has a mode, so no Linux is started`);
  assert(!C.files, `${slug}: no course files`);
  let answers = 0, sql = 0;
  for (const ch of C.chapters) for (const st of ch.steps) {
    const id = `${ch.id}/${st.id}`, cases = CASES[id];
    assert(cases, `${id}: no test cases`);
    const judge = st.mode === 'sql' ? v => st.verify(window.ITS4DH.sqlResults(v), ctx) : v => st.verify(v, ctx);
    if (st.mode === 'sql') sql++;
    for (const [v, re] of cases.wrong) {
      const r = judge(v);
      assert(!r.ok, `${id}: wrong answer accepted: ${JSON.stringify(v)}`);
      assert.match([].concat(r.msg).join(' '), re, `${id}: feedback for ${JSON.stringify(v)}`);
      answers++;
    }
    for (const v of cases.alts.concat([cases.model])) {
      const r = judge(v);
      assert(r.ok, `${id}: correct answer rejected: ${JSON.stringify(v)}: ${r.msg}`);
      answers++;
    }
    if (st.mode === 'sql') assert.equal(norm(st.solution), norm(cases.model), `${id}: the solution shown is the tested model query`);
    if (st.mode === 'report') for (const f of st.fields) if (f.options) {
      const vals = f.options.map(o => o.v);
      for (const x of [].concat(cases.model[f.id])) assert(vals.includes(x), `${id}: model value ${x} is an option of ${f.id}`);
    }
  }
  let examples = 0;
  if (slug === 'practical-11') {
    // every example query prints exactly what the page shows (whitespace and line breaks aside)
    const { SQ, DATA } = window.ITS4DH_SQL;
    const flat = t => t.replace(/\s+/g, ' ').trim();
    for (const ch of C.chapters) for (const st of ch.steps) {
      const code = st.example && st.example.code;
      if (!code || !/^(SELECT|INSERT|UPDATE|DELETE)/.test(code)) continue;
      const [query, ...shown] = code.split('\n\n');
      const out = SQ.DB(DATA).run(query).map(r => r.type === 'rows' ? SQ.table(r) : r.msg + (r.detail ? ' ' + r.detail : '')).join('\n');
      assert.equal(flat(out), flat(shown.join('\n\n')), `${ch.id}/${st.id}: example output`);
      examples++;
    }
    // the key facts of the feedback, recomputed in the engine
    const q = s => SQ.DB(DATA).run(s);
    assert.equal(q("SELECT name FROM patients p LEFT JOIN measurements m ON m.patient_id = p.patient_id WHERE m.measurement_id IS NULL")[0].rows[0].name, 'Karim Haddad');
    assert.equal(q("SELECT alert_id FROM alerts WHERE acknowledged_by = NULL")[0].rows.length, 0);
    assert.equal(q("SELECT title FROM documents WHERE body ILIKE '%heart attack%'")[0].rows.length, 0);
    assert.equal(q("SELECT d.title FROM documents d, queries q WHERE q.query_text = 'heart attack' ORDER BY cosine_distance(d.embedding, q.embedding) LIMIT 1")[0].rows[0].title, 'Myocardial infarction: warning signs');
    assert.match(q("INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (21, 'P009', 75, '2026-12-08 13:00', false)")[0].msg, /foreign key/);
  }
  console.log(`PASS 12 ${slug}: ${answers} answers through the page's verify() (wrong answers explained), ${sql} SQL steps, no Linux and no course files` + (examples ? `; ${examples} SQL examples print exactly what the page shows` : ''));
}
console.log('PASS: all learning tests');
