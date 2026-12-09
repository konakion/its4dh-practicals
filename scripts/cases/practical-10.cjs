/*
 * Test cases for every exercise of Practical 10, shared by test_learning.cjs and
 * test_course_browser.cjs. Every step is a report step: answers as { fieldId: value }.
 */
const AREAS = { w1: 'wd', w2: 'stage', w3: 'local', w4: 'remote' };
const LAYERS = { l1: 'lib', l2: 'config', l3: 'runtime', l4: 'os', l5: 'code' };
const TRACE = { p1: 'story', p2: 'branch', p3: 'commit', p4: 'pr', p5: 'merge' };
const STAGES = { s1: 'test', s2: 'build', s3: 'push', s4: 'staging', s5: 'prod' };
module.exports = {
  saved: {},

  'git/areas': {
    wrong: [[{ ...AREAS, w3: 'remote', w4: 'remote' }, /Nobody else has it/], [{ ...AREAS, w1: 'stage' }, /Saving changes only/]],
    alts: [],
    model: AREAS,
  },
  'git/log': {
    wrong: [[{ merge: '3f9d0b1', count: '2', head: 'main' }, /two lines/], [{ merge: '7c41a2e', count: '3', head: 'main' }, /right-hand line/], [{ merge: '7c41a2e', count: '2', head: 'none' }, /HEAD -> main/]],
    alts: [{ merge: '7c41a2e', count: ' 2 ', head: 'main' }],
    model: { merge: '7c41a2e', count: '2', head: 'main' },
  },
  'team/conflict': {
    wrong: [[{ keep: ['1', '4', '5'] }, /conflict markers/], [{ keep: ['2', '4'] }, /one under the other/], [{ keep: ['2'] }, /Ward 3/]],
    alts: [],
    model: { keep: ['4'] },
  },
  'team/secret': {
    wrong: [[{ gone: 'yes', do: 'rotate' }, /snapshot/], [{ gone: 'no', do: 'ignore' }, /untracked/], [{ gone: 'no', do: 'force' }, /must be changed/]],
    alts: [],
    model: { gone: 'no', do: 'rotate' },
  },
  'team/trace': {
    wrong: [[{ ...TRACE, p4: 'merge', p5: 'pr' }, /Step 4/], [{ ...TRACE, p2: 'story' }, /once/]],
    alts: [],
    model: TRACE,
  },
  'env/layers': {
    wrong: [[{ ...LAYERS, l1: 'code' }, /library/], [{ ...LAYERS, l2: 'code' }, /configuration/]],
    alts: [],
    model: LAYERS,
  },
  'env/vm': {
    wrong: [[{ v1: 'ct', v2: 'ct', v3: 'vm' }, /Windows kernel/], [{ v1: 'vm', v2: 'ct', v3: 'ct' }, /Separate kernels/]],
    alts: [],
    model: { v1: 'vm', v2: 'ct', v3: 'vm' },
  },
  'docker/cache': {
    wrong: [[{ first: '1', pip: 'no', swap: 'slow' }, /instruction 5/], [{ first: '5', pip: 'yes', swap: 'slow' }, /cached/], [{ first: '5', pip: 'no', swap: 'same' }, /pip install/]],
    alts: [],
    model: { first: '5', pip: 'no', swap: 'slow' },
  },
  'docker/tags': {
    wrong: [[{ t1: '030', t2: 'digest', t3: 'latest' }, /PATCH/], [{ t1: '021', t2: 'tag', t3: 'latest' }, /digest/], [{ t1: '021', t2: 'digest', t3: 'newest' }, /assumes the tag latest/]],
    alts: [],
    model: { t1: '021', t2: 'digest', t3: 'latest' },
  },
  'docker/process': {
    wrong: [[{ crash: 'run', stop: 'sig' }, /main process/], [{ crash: 'exit', stop: 'del' }, /signals the process/]],
    alts: [],
    model: { crash: 'exit', stop: 'sig' },
  },
  'compose/ports': {
    wrong: [
      [{ map: '8081:8080', url: '8081', db: 'no' }, /all interfaces/],
      [{ map: '127.0.0.1:8080:8081', url: '8081', db: 'no' }, /Host port first/],
      [{ map: '127.0.0.1:8081:8080', url: 'dash', db: 'no' }, /only inside the Compose network/],
      [{ map: '127.0.0.1:8081:8080', url: '8081', db: 'yes' }, /not published/],
    ],
    alts: [{ map: '"127.0.0.1:8081:8080"', url: '8081', db: 'no' }, { map: '- "127.0.0.1:8081:8080"', url: '8081', db: 'no' }],
    model: { map: '127.0.0.1:8081:8080', url: '8081', db: 'no' },
  },
  'compose/dns': {
    wrong: [[{ host: 'ok', ip: 'no', pw: 'env' }, /localhost means/], [{ host: 'fail', ip: 'yes', pw: 'env' }, /service names/], [{ host: 'fail', ip: 'no', pw: 'git' }, /\.env/]],
    alts: [],
    model: { host: 'fail', ip: 'no', pw: 'env' },
  },
  'compose/volumes': {
    wrong: [[{ o1: 'lost', o2: 'lost', o3: 'lost' }, /same named volume/], [{ o1: 'keep', o2: 'lost', o3: 'keep' }, /-v removes/]],
    alts: [],
    model: { o1: 'keep', o2: 'lost', o3: 'lost' },
  },
  'ci/regression': {
    wrong: [[{ pass: '10', why: 'never', fix: 'or' }, /3 failed/], [{ pass: '7', why: 'syntax', fix: 'or' }, /never true/], [{ pass: '7', why: 'never', fix: 'del' }, /hides the regression/]],
    alts: [],
    model: { pass: '7', why: 'never', fix: 'or' },
  },
  'ci/pipeline': {
    wrong: [
      [{ ...STAGES, s1: 'build', s2: 'test', stop: 'test', green: 'tested' }, /Stage 1/],
      [{ ...STAGES, stop: 'prod', green: 'tested' }, /3 fail/],
      [{ ...STAGES, stop: 'test', green: 'safe' }, /anticipated behaviour/],
    ],
    alts: [],
    model: { ...STAGES, stop: 'test', green: 'tested' },
  },
};
