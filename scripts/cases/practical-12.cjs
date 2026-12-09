/*
 * Test cases for every exercise of Practical 12, shared by test_learning.cjs and
 * test_course_browser.cjs. Every step is a report step: answers as { fieldId: value }.
 */
const PAAS = { r1: 'you', r2: 'you', r3: 'you', r4: 'prov', r5: 'prov' };
const EVENTS = { e1: 'restart', e2: 'replace', e3: 'replace', e4: 'restart' };
const SIGNALS = { g1: 'metric', g2: 'log', g3: 'trace' };
const IAM = { c1: 'deny', c2: 'allow', c3: 'deny', c4: 'allow', c5: 'deny', c6: 'allow' };
module.exports = {
  saved: {},

  'cloud/paas': {
    wrong: [[{ ...PAAS, r2: 'prov' }, /Access management/], [{ ...PAAS, r4: 'you' }, /patches/]],
    alts: [],
    model: PAAS,
  },
  'cloud/stays': {
    wrong: [[{ ok: ['gov', 'acc', 'dpa', 'enc'] }, /Encryption/], [{ ok: ['gov', 'acc'] }, /Three statements/]],
    alts: [],
    model: { ok: ['gov', 'acc', 'dpa'] },
  },
  'scale/capacity': {
    wrong: [[{ min: '2.5', n1: '4', two: 'queue' }, /round up/], [{ min: '3', n1: '3', two: 'queue' }, /N\+1/], [{ min: '3', n1: '4', two: 'drop' }, /queue/]],
    alts: [{ min: ' 3', n1: '4 ', two: 'queue' }],
    model: { min: '3', n1: '4', two: 'queue' },
  },
  'scale/nines': {
    wrong: [[{ h: '87.6', spof: 'no' }, /8\.76/], [{ h: '8.76', spof: 'yes' }, /needs the database/]],
    alts: [{ h: '8.8', spof: 'no' }, { h: '8,76 h', spof: 'no' }],
    model: { h: '8.76', spof: 'no' },
  },
  'k8s/reconcile': {
    wrong: [[{ ...EVENTS, e1: 'replace' }, /kubelet/], [{ ...EVENTS, e2: 'restart' }, /ReplicaSet/]],
    alts: [],
    model: EVENTS,
  },
  'k8s/manifest': {
    wrong: [[{ rep: '3', max: '3', notready: 'out' }, /replicas: 2/], [{ rep: '2', max: '2', notready: 'out' }, /maxSurge/], [{ rep: '2', max: '3', notready: 'restart' }, /liveness/]],
    alts: [],
    model: { rep: '2', max: '3', notready: 'out' },
  },
  'k8s/rollout': {
    wrong: [[{ users: 'errors', next: 'undo' }, /maxUnavailable/], [{ users: 'nothing', next: 'delete' }, /Roll back/]],
    alts: [],
    model: { users: 'nothing', next: 'undo' },
  },
  'observe/signals': {
    wrong: [[{ ...SIGNALS, g1: 'log' }, /metric/], [{ ...SIGNALS, g3: 'metric' }, /trace/]],
    alts: [],
    model: SIGNALS,
  },
  'observe/incident': {
    wrong: [[{ share: '50', cause: 'index', confirm: 'p95' }, /92/], [{ share: '92', cause: 'k8s', confirm: 'p95' }, /ruled out/], [{ share: '92', cause: 'index', confirm: 'ask' }, /p95/]],
    alts: [{ share: '91.6', cause: 'index', confirm: 'p95' }, { share: '92 %', cause: 'index', confirm: 'p95' }],
    model: { share: '92', cause: 'index', confirm: 'p95' },
  },
  'iam/matrix': {
    wrong: [[{ ...IAM, c1: 'allow' }, /role alone/], [{ ...IAM, c4: 'deny' }, /never has more rights/], [{ ...IAM, c5: 'allow' }, /read-only/]],
    alts: [],
    model: IAM,
  },
  'iam/audit': {
    wrong: [[{ who: 'model', flag: 'sim' }, /trusted code/], [{ who: 'server', flag: 'tls' }, /connection/], [{ who: 'server', flag: 'safe' }, /records what happened/]],
    alts: [],
    model: { who: 'server', flag: 'sim' },
  },
  'ai/rag': {
    wrong: [[{ p1: 'augment', p2: 'retrieve', p3: 'generate', judge: 'no' }, /retrieve, augment, generate/], [{ p1: 'retrieve', p2: 'augment', p3: 'generate', judge: 'yes' }, /Similarity/]],
    alts: [],
    model: { p1: 'retrieve', p2: 'augment', p3: 'generate', judge: 'no' },
  },
  'ai/mcpmsg': {
    wrong: [[{ count: '3', which: 'sc', exec: 'server' }, /count/], [{ count: '2', which: 'content', exec: 'server' }, /typed fields/], [{ count: '2', which: 'sc', exec: 'model' }, /proposes a call/]],
    alts: [],
    model: { count: '2', which: 'sc', exec: 'server' },
  },
  'ai/injection': {
    wrong: [[{ safe: ['authz', 'ro', 'audit', 'admin'] }, /Least privilege/], [{ safe: ['prompt'] }, /only protection/], [{ safe: ['authz', 'ro'] }, /Three safeguards/]],
    alts: [],
    model: { safe: ['authz', 'ro', 'audit'] },
  },
};
