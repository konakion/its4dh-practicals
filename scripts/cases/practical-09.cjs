/*
 * Test cases for every exercise of Practical 09, shared by test_learning.cjs and
 * test_course_browser.cjs.
 *
 * Report steps: answers as { fieldId: value }; verify() judges them.
 * The queue step: a list of actions, clicked in the page in this order
 * (run, peak, toggle, restart, durable, speed:N); verify() judges the final state.
 */
const MODEL_KINDS = { s1: 'fr', s2: 'nfr', s3: 'con', s4: 'fr', s5: 'nfr' };
const ORDER = ['post', 'validate', 'insert', 'ok', 'created', 'event'];
const order = seq => Object.fromEntries(seq.map((m, i) => ['p' + (i + 1), m]));
const ALT_OK = { g1: 'valid', r: '400', down: '503', tablet: 'keep' };
const DEC_OK = { crash: 'svc', choice: 'modq', why: ['team', 'peak'] };
const PART_OK = { know: 'unknown', do: 'retry', dup: 'twice' };
const AV_OK = { a: '98.41', b: '99.40', assume: ['all', 'indep', 'noredund'] };
const REV_OK = { bpmn: 'repeat', seq: 'after', comp: 'buffer', comm: 'durable' };
const LINKS_OK = { l1: 'sync', l2: 'sync', l3: 'async', l4: 'async', l5: 'sync', l6: 'async' };
module.exports = {
  saved: {},

  'req/kinds': {
    wrong: [[{ ...MODEL_KINDS, s3: 'nfr' }, /contract/], [{ ...MODEL_KINDS, s2: 'fr' }, /how well/]],
    alts: [],
    model: MODEL_KINDS,
  },
  'req/measurable': {
    wrong: [[{ fast: 'c', safe: 'c', alert: 'a' }, /solution/], [{ fast: 'b', safe: 'a', alert: 'a' }, /pass or fail/]],
    alts: [],
    model: { fast: 'b', safe: 'c', alert: 'a' },
  },
  'req/trace': {
    wrong: [[{ buffer: 'NFR1', missing: 'FR3', log: 'NFR3', queue: 'NFR1' }, /NFR2/], [{ buffer: 'NFR2', missing: 'FR1', log: 'NFR3', queue: 'NFR1' }, /FR3/]],
    alts: [],
    model: { buffer: 'NFR2', missing: 'FR3', log: 'NFR3', queue: 'NFR1' },
  },
  'scrum/roles': {
    wrong: [[{ r1: 'sm', r2: 'dev', r3: 'sm', r4: 'review' }, /does not decide/], [{ r1: 'nurses', r2: 'dev', r3: 'sm', r4: 'review' }, /one person, the Product Owner/], [{ r1: 'po', r2: 'dev', r3: 'sm', r4: 'retro' }, /Sprint Review/]],
    alts: [],
    model: { r1: 'po', r2: 'dev', r3: 'sm', r4: 'review' },
  },
  'scrum/story': {
    wrong: [[{ story: 'tech', ac: 'gwt', nfr: 'dod' }, /No user benefit/], [{ story: 'good', ac: 'fast', nfr: 'dod' }, /cannot fail a test/], [{ story: 'good', ac: 'gwt', nfr: 'story' }, /every increment/]],
    alts: [],
    model: { story: 'good', ac: 'gwt', nfr: 'dod' },
  },
  'bpmn/symbols': {
    wrong: [[{ n1: 'timer', n2: 'task', n3: 'xor', n4: 'xor', n5: 'msgend' }, /message flow/], [{ n1: 'timer', n2: 'task', n3: 'mflow', n4: 'and', n5: 'msgend' }, /exclusive gateway/]],
    alts: [],
    model: { n1: 'timer', n2: 'task', n3: 'mflow', n4: 'xor', n5: 'msgend' },
  },
  'bpmn/complete': {
    wrong: [
      [{ A: 'and', B: 'flag', C: 'review', D: 'cardio', E: 'timer' }, /parallel gateway/],
      [{ A: 'store', B: 'flag', C: 'review', D: 'cardio', E: 'inform' }, /Informing the patient/],
      [{ A: 'store', B: 'flag', C: 'review', D: 'cardio', E: 'store' }, /timer at 10:00/],
    ],
    alts: [],
    model: { A: 'store', B: 'flag', C: 'review', D: 'cardio', E: 'timer' },
  },
  'bpmn/tokens': {
    wrong: [[{ mara: 'noflag', jonas: 'repeat', aylin: 'advice', p004: 'repeat' }, /timer/], [{ mara: 'noflag', jonas: 'advice', aylin: 'advice', p004: 'contact' }, /Incomplete/]],
    alts: [],
    model: { mara: 'noflag', jonas: 'repeat', aylin: 'advice', p004: 'contact' },
  },
  'bpmn/mistakes': {
    wrong: [[{ found: ['seq', 'gate', 'join', 'end', 'pools'] }, /lanes in one pool/], [{ found: ['seq', 'gate', 'end'] }, /\+ join waits/], [{ found: ['seq', 'gate', 'join', 'end', 'oneend'] }, /several end events/]],
    alts: [],
    model: { found: ['seq', 'gate', 'join', 'end'] },
  },
  'uml/read': {
    wrong: [[{ async: ['1', '6', '7'], waiting: 'both' }, /replies/], [{ async: ['1', '7'], waiting: 'api' }, /stack up/], [{ async: ['1', '2', '7'], waiting: 'both' }, /filled arrowheads/]],
    alts: [],
    model: { async: ['1', '7'], waiting: 'both' },
  },
  'uml/order': {
    wrong: [
      [order(['post', 'validate', 'created', 'insert', 'ok', 'event']), /breaks NFR2/],
      [order(['post', 'validate', 'insert', 'event', 'ok', 'created']), /never stored/],
      [order(['post', 'post', 'insert', 'ok', 'created', 'event']), /exactly once/],
      [order(['post', 'insert', 'validate', 'ok', 'created', 'event']), /Validate before storing/],
    ],
    alts: [order(['post', 'validate', 'insert', 'ok', 'event', 'created'])],
    model: order(ORDER),
  },
  'uml/alt': {
    wrong: [[{ ...ALT_OK, down: '201' }, /promise/], [{ ...ALT_OK, r: '503' }, /client’s fault/], [{ ...ALT_OK, tablet: 'drop' }, /keep them/]],
    alts: [],
    model: ALT_OK,
  },
  'arch/parts': {
    wrong: [[{ r1: 'api', r2: 'api', r3: 'rules', r4: 'ehr', r5: 'queue' }, /Internet is gone/], [{ r1: 'db', r2: 'tablet', r3: 'rules', r4: 'ehr', r5: 'queue' }, /entry point/]],
    alts: [],
    model: { r1: 'api', r2: 'tablet', r3: 'rules', r4: 'ehr', r5: 'queue' },
  },
  'arch/decide': {
    wrong: [
      [{ ...DEC_OK, crash: 'mod' }, /one process/],
      [{ ...DEC_OK, choice: 'svc' }, /three developers/],
      [{ ...DEC_OK, why: ['team', 'peak', 'modern'] }, /fashion/],
      [{ ...DEC_OK, why: ['team'] }, /both reasons/],
    ],
    alts: [],
    model: DEC_OK,
  },
  'arch/partial': {
    wrong: [[{ ...PART_OK, know: 'no' }, /was\*\* stored|was stored/], [{ ...PART_OK, do: 'saved' }, /Probably/i], [{ ...PART_OK, dup: 'safe' }, /duplicate/]],
    alts: [],
    model: PART_OK,
  },
  'comm/choose': {
    wrong: [[{ ...LINKS_OK, l3: 'sync' }, /need not wait/], [{ ...LINKS_OK, l2: 'async' }, /only honest/]],
    alts: [],
    model: LINKS_OK,
  },
  'comm/availability': {
    wrong: [
      [{ ...AV_OK, a: '99.4' }, /multiply all three/],
      [{ ...AV_OK, b: '98.41' }, /only API and database/],
      [{ ...AV_OK, assume: ['all', 'indep', 'noredund', 'same'] }, /together/],
      [{ ...AV_OK, assume: ['all'] }, /three assumptions/],
    ],
    alts: [{ ...AV_OK, a: '98.4', b: '99.4' }, { ...AV_OK, a: ' 98,41 ', b: '99,40' }],
    model: AV_OK,
  },
  'comm/queue': {
    wrong: [
      [['peak', 'restart', 'run', 'run'], /in memory/],
      [['durable', 'toggle', 'peak', 'run', 'run', 'run', 'run'], /rejected/],
      [['durable', 'peak', 'restart'], /still waiting/],
      [['durable', 'restart', 'run'], /morning peak is missing/],
      [['peak', 'run', 'run', 'run', 'run', 'run', 'run', 'run', 'run'], /Restart the broker once/],
    ],
    alts: [
      ['peak', 'durable', 'run', 'restart', 'speed:15', 'run', 'run'],
      ['durable', 'peak', 'restart', 'run', 'run', 'run', 'run', 'run', 'run', 'run', 'run'],
    ],
    model: ['durable', 'peak', 'restart', 'speed:15', 'run', 'run', 'run'],
  },
  'comm/limits': {
    wrong: [[{ risks: ['gap', 'dup', 'order', 'restart'] }, /written to disk/], [{ risks: ['dup', 'order'] }, /no flag/]],
    alts: [],
    model: { risks: ['gap', 'dup', 'order'] },
  },
  'review/nfr': {
    wrong: [[{ ...REV_OK, comm: 'async' }, /guarantees nothing/], [{ ...REV_OK, seq: 'early' }, /promise/], [{ ...REV_OK, comp: 'ehr' }, /only the tablet/]],
    alts: [],
    model: REV_OK,
  },
};
