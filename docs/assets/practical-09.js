/*
 * Content for Practical 09 · From requirements to system architecture (Pillar III, week 1).
 *
 * Rendered by the same engine as Practicals 01 to 08 (course-app.js). Text fields support
 * `code` and **bold**. Follows Lecture 9: requirements, the development process (Scrum, user
 * stories, acceptance criteria, Definition of Done), BPMN, UML sequence diagrams,
 * architecture (monolith, modular monolith, services, partial failure) and communication
 * (synchronous, asynchronous, message queues).
 *
 * This practical needs no Linux: every step is a report step or the message-queue simulation
 * (mode 'queue'), so the page does not start the browser Linux. Diagrams are static SVG drawn
 * by the small helpers below (example.figure, step.figure, intro.figure).
 *
 * The case continues the in-class exercise of Lecture 9: telemonitoring of 300 patients after
 * discharge with heart failure (weight, blood pressure, questionnaire on a home tablet).
 * Rule R1 and every number in it are invented teaching values, not clinical guidance. All
 * patients and data are fictional.
 */
(() => {
  // ---------------------------------------------------------------- tiny SVG kit (author content only)
  const K = { ink: '#15232a', mut: '#53646a', line: '#b5c4c0', acc: '#2547a8', ok: '#17724b', warn: '#8f5100', red: '#b3261e', lane: '#f7f9f8', lane2: '#fbf7f0', ph: '#fff8eb' };
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const DEFS = `<defs>
    <marker id="p9-af" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${K.ink}"/></marker>
    <marker id="p9-ao" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10" fill="none" stroke="${K.ink}" stroke-width="1.6"/></marker>
    <marker id="p9-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fff" stroke="${K.mut}" stroke-width="1.3"/></marker>
    <marker id="p9-mc" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6"><circle cx="5" cy="5" r="3.6" fill="#fff" stroke="${K.mut}" stroke-width="1.3"/></marker>
  </defs>`;
  const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-label="${esc(label)}" font-family="Atkinson Hyperlegible, Segoe UI, sans-serif">${DEFS}${body}</svg>`;
  function T(x, y, str, o = {}) {
    const size = o.size || 13, lines = String(str).split('\n'), lh = size * 1.18;
    const y0 = y - (lines.length - 1) * lh / 2 + size * 0.35;
    return `<text x="${x}" y="${y0}" font-size="${size}" text-anchor="${o.anchor || 'middle'}" font-weight="${o.weight || 400}" fill="${o.fill || K.ink}"${o.mono ? ' font-family="JetBrains Mono, monospace"' : ''}${o.italic ? ' font-style="italic"' : ''}>` +
      lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('') + '</text>';
  }
  const task = (x, y, w, hh, label, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9" fill="${o.fill || '#fff'}" stroke="${o.stroke || K.ink}" stroke-width="1.6"/>` + T(x + w / 2, y + hh / 2, label, { size: o.size || 12.5 });
  function ev(x, y, kind, label, o = {}) {
    let g = `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="${K.ink}" stroke-width="${/end/.test(kind) ? 3.4 : 1.6}"/>`;
    if (kind === 'msg' || kind === 'msgend') g += `<rect x="${x - 7}" y="${y - 5}" width="14" height="10" fill="${kind === 'msgend' ? K.ink : '#fff'}" stroke="${K.ink}" stroke-width="1.2"/><path d="M${x - 7} ${y - 5} L${x} ${y + 1} L${x + 7} ${y - 5}" fill="none" stroke="${kind === 'msgend' ? '#fff' : K.ink}" stroke-width="1.1"/>`;
    if (kind === 'timer') g += `<circle cx="${x}" cy="${y}" r="8.5" fill="#fff" stroke="${K.ink}" stroke-width="1.2"/><path d="M${x} ${y - 6} V${y} L${x + 4} ${y + 3}" fill="none" stroke="${K.ink}" stroke-width="1.2"/>`;
    if (label) g += T(x + (o.dx || 0), y + (o.dy == null ? 25 : o.dy), label, { size: o.size || 11, fill: K.mut, anchor: o.anchor });
    return g;
  }
  function gw(x, y, type, label, o = {}) {
    let g = `<path d="M${x} ${y - 19} L${x + 19} ${y} L${x} ${y + 19} L${x - 19} ${y} z" fill="#fff" stroke="${K.ink}" stroke-width="1.6"/>`;
    g += type === '+' ? `<path d="M${x - 8} ${y} H${x + 8} M${x} ${y - 8} V${y + 8}" stroke="${K.ink}" stroke-width="2.6"/>`
      : type === 'x' ? `<path d="M${x - 6} ${y - 6} L${x + 6} ${y + 6} M${x + 6} ${y - 6} L${x - 6} ${y + 6}" stroke="${K.ink}" stroke-width="2.6"/>` : '';
    if (label) g += T(x + (o.dx || 0), y + (o.dy == null ? -30 : o.dy), label, { size: 11, fill: K.mut });
    return g;
  }
  const pts = p => p.map(q => q.join(' ')).join(' L');
  const flow = (p, o = {}) => `<path d="M${pts(p)}" fill="none" stroke="${o.col || K.ink}" stroke-width="${o.w || 1.5}" marker-end="url(#p9-af)"/>` + (o.label ? T(o.lx, o.ly, o.label, { size: 11, fill: K.mut }) : '');
  const mflow = (p, o = {}) => `<path d="M${pts(p)}" fill="none" stroke="${K.mut}" stroke-width="1.3" stroke-dasharray="6 4" marker-start="url(#p9-mc)" marker-end="url(#p9-ah)"/>` + (o.label ? T(o.lx, o.ly, o.label, { size: 11, fill: K.mut }) : '');
  const ph = (x, y, w, hh, letter, diamond) => diamond
    ? `<path d="M${x} ${y - 21} L${x + 21} ${y} L${x} ${y + 21} L${x - 21} ${y} z" fill="${K.ph}" stroke="${K.warn}" stroke-width="1.6" stroke-dasharray="5 4"/>` + T(x, y, letter, { size: 15, weight: 700, fill: K.warn })
    : `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="9" fill="${K.ph}" stroke="${K.warn}" stroke-width="1.6" stroke-dasharray="6 4"/>` + T(x + w / 2, y + hh / 2, letter, { size: 16, weight: 700, fill: K.warn });
  const badge = (x, y, n, col) => `<circle cx="${x}" cy="${y}" r="10.5" fill="${col || K.acc}"/>` + T(x, y, n, { size: 12, weight: 700, fill: '#fff' });
  function pool(x, y, w, hh, label, lanes) {
    let g = `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#fff" stroke="${K.ink}" stroke-width="1.5"/><rect x="${x}" y="${y}" width="24" height="${hh}" fill="#eef2f1" stroke="${K.ink}" stroke-width="1.5"/>`;
    g += `<text transform="translate(${x + 16} ${y + hh / 2}) rotate(-90)" text-anchor="middle" font-size="12" font-weight="700" fill="${K.ink}">${esc(label)}</text>`;
    let yy = y;
    (lanes || []).forEach((l, i) => {
      g += `<rect x="${x + 24}" y="${yy}" width="22" height="${l.h}" fill="${i % 2 ? K.lane2 : K.lane}" stroke="${K.ink}" stroke-width="1.1"/>`;
      g += `<text transform="translate(${x + 39} ${yy + l.h / 2}) rotate(-90)" text-anchor="middle" font-size="10.5" fill="${K.mut}">${esc(l.label)}</text>`;
      if (i) g += `<line x1="${x + 24}" y1="${yy}" x2="${x + w}" y2="${yy}" stroke="${K.ink}" stroke-width="1.1"/>`;
      yy += l.h;
    });
    return g;
  }
  const life = (x, top, bot, label, col) => `<line x1="${x}" y1="${top + 30}" x2="${x}" y2="${bot}" stroke="#93a3a0" stroke-width="1.3" stroke-dasharray="5 4"/>` +
    `<rect x="${x - 54}" y="${top}" width="108" height="30" rx="6" fill="#fff" stroke="${col || K.ink}" stroke-width="1.8"/>` + T(x, top + 15, label, { size: 12, weight: 700 });
  // a number badge just before the centred label of a message
  const nbadge = (x1, x2, y, label, n) => badge((x1 + x2) / 2 - label.length * 3.5 - 15, y - 9, n);
  const actv = (x, y1, y2) => `<rect x="${x - 5}" y="${y1}" width="10" height="${y2 - y1}" fill="#e8edfa" stroke="${K.acc}" stroke-width="1.2"/>`;
  function msg(x1, x2, y, label, kind, o = {}) {
    const d = x2 > x1 ? 1 : -1, a = x1 + d * 6, b = x2 - d * 6;
    const line = `<path d="M${a} ${y} L${b} ${y}" fill="none" stroke="${K.ink}" stroke-width="1.4"${kind === 'reply' ? ' stroke-dasharray="6 4"' : ''} marker-end="url(#${kind === 'sync' ? 'p9-af' : 'p9-ao'})"/>`;
    return line + T((x1 + x2) / 2 + (o.dx || 0), y - 9, label, { size: 11.5, mono: o.mono !== false });
  }
  const selfmsg = (x, y, label) => `<path d="M${x + 6} ${y} H${x + 40} V${y + 18} H${x + 8}" fill="none" stroke="${K.ink}" stroke-width="1.4" marker-end="url(#p9-af)"/>` + T(x + 46, y + 9, label, { size: 11.5, anchor: 'start', mono: true });
  const comp = (x, y, w, hh, label, col, size) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="#fff" stroke="${col || K.ink}" stroke-width="1.8"/>` +
    `<rect x="${x + w - 22}" y="${y + 7}" width="13" height="16" fill="#fff" stroke="${K.ink}" stroke-width="1"/><rect x="${x + w - 25}" y="${y + 10}" width="6" height="3" fill="#fff" stroke="${K.ink}" stroke-width="0.9"/><rect x="${x + w - 25}" y="${y + 16}" width="6" height="3" fill="#fff" stroke="${K.ink}" stroke-width="0.9"/>` +
    T(x + (w - 16) / 2, y + hh / 2, label, { size: size || 12.5, weight: 700 });
  const link = (p, label, lx, ly, o = {}) => `<path d="M${pts(p)}" fill="none" stroke="${K.mut}" stroke-width="1.4"${o.dash ? ' stroke-dasharray="6 4"' : ''} marker-end="url(#p9-ao)"/>` + (label ? T(lx, ly, label, { size: 11, fill: K.mut, mono: true }) : '');

  // ---------------------------------------------------------------- the figures
  const HERO = svg(470, 300, 'From a home tablet over an API and a queue to the nurse’s worklist', [
    comp(8, 36, 136, 52, 'Home tablet', K.acc, 14.5), comp(168, 36, 136, 52, 'Submission\nAPI', '#b1063a', 14.5), comp(328, 36, 136, 52, 'Database', '#7a4a2f', 14.5),
    comp(168, 170, 136, 52, 'Message\nqueue', K.warn, 14.5), comp(328, 170, 136, 52, 'Rule engine', K.ok, 14.5), comp(8, 170, 136, 52, 'Nurse’s\nworklist', '#6b4fa0', 14.5),
    link([[144, 62], [166, 62]], '', 0, 0), link([[304, 62], [326, 62]], '', 0, 0), link([[236, 88], [236, 168]], 'event', 262, 128, { dash: 1 }),
    link([[304, 196], [326, 196]], '', 0, 0), link([[396, 222], [396, 262], [76, 262], [76, 224]], 'new flag', 236, 252, { dash: 1 }),
    T(235, 290, 'Fictional system · synthetic data', { size: 12, fill: K.mut }),
  ].join(''));

  const LEGEND = svg(720, 150, 'BPMN symbols with their names', [
    ev(40, 52, 'timer', 'timer start\nevent', { dy: 34 }), ev(120, 52, 'msg', 'message start\nevent', { dy: 34 }), task(170, 32, 100, 40, 'Task'), T(220, 92, 'task', { size: 11, fill: K.mut }),
    gw(320, 52, 'x', ''), T(320, 92, 'exclusive\ngateway (XOR)', { size: 11, fill: K.mut }), gw(410, 52, '+', ''), T(410, 92, 'parallel\ngateway (AND)', { size: 11, fill: K.mut }),
    ev(490, 52, 'end', 'end event', { dy: 30 }), ev(560, 52, 'msgend', 'message end\nevent', { dy: 34 }),
    flow([[600, 40], [700, 40]]), T(650, 28, 'sequence flow', { size: 11, fill: K.mut }), mflow([[600, 78], [700, 78]]), T(650, 98, 'message flow', { size: 11, fill: K.mut }),
    T(360, 140, 'Pools are participants; lanes divide a pool into roles. Message flows connect pools.', { size: 11.5, fill: K.mut }),
  ].join(''));

  // the morning process of one patient, with five numbered elements to identify
  const NUMBERED = svg(740, 250, 'Patient pool and the start of the hospital process, five elements numbered', [
    pool(10, 10, 720, 80, 'Patient', []),
    ev(70, 50, 'timer', '7:00', { dy: 24 }), task(105, 30, 120, 40, 'Measure weight\nand blood pressure', { size: 11.5 }), task(250, 30, 110, 40, 'Answer\nquestionnaire', { size: 11.5 }), task(385, 30, 80, 40, 'Submit'), ev(500, 50, 'end', ''),
    flow([[83, 50], [105, 50]]), flow([[225, 50], [250, 50]]), flow([[360, 50], [385, 50]]), flow([[465, 50], [487, 50]]),
    pool(10, 110, 720, 130, 'Example Hospital', [{ label: 'RPM system', h: 130 }]),
    mflow([[425, 70], [425, 100], [90, 100], [90, 161]]),
    ev(90, 175, 'msg', ''), task(120, 155, 110, 40, 'Validate\nsubmission', { size: 11.5 }), flow([[103, 175], [120, 175]]), gw(290, 175, 'x', 'Complete and plausible?', { dy: 34 }),
    flow([[230, 175], [271, 175]]), flow([[290, 156], [290, 128], [366, 128]], { label: 'no', lx: 315, ly: 120 }), ev(380, 128, 'msgend', 'Ask to repeat', { dx: 20, dy: 0, anchor: 'start' }),
    flow([[309, 175], [372, 175]], { label: 'yes', lx: 338, ly: 166 }), task(372, 155, 120, 40, 'Store and\nevaluate R1', { size: 11.5 }),
    badge(70, 22, '1'), badge(140, 22, '2', K.acc), badge(250, 100, '3'), badge(268, 158, '4'), badge(400, 110, '5'),
  ].join(''));

  // the starter model from the lecture, with lettered places to complete
  const HEAD = [
    pool(10, 10, 740, 82, 'Patient', []),
    ev(70, 51, 'timer', '7:00', { dy: 24 }), task(100, 31, 110, 40, 'Measure weight\nand BP', { size: 11.5 }), task(232, 31, 110, 40, 'Answer\nquestionnaire', { size: 11.5 }), task(364, 31, 80, 40, 'Submit'), ev(478, 51, 'end', ''),
    flow([[83, 51], [100, 51]]), flow([[210, 51], [232, 51]]), flow([[342, 51], [364, 51]]), flow([[444, 51], [465, 51]]),
    pool(10, 110, 740, 310, 'Example Hospital', [{ label: 'RPM system', h: 130 }, { label: 'Nurse', h: 100 }, { label: 'Cardiologist', h: 80 }]),
    mflow([[404, 71], [404, 100], [74, 100], [74, 156]]),
    ev(74, 170, 'msg', ''), task(100, 150, 96, 40, 'Validate\nsubmission', { size: 11.5 }), flow([[87, 170], [100, 170]]),
    gw(232, 170, 'x', ''), T(232, 205, 'Complete and\nplausible?', { size: 10.5, fill: K.mut }), flow([[196, 170], [213, 170]]),
    flow([[232, 151], [232, 128], [300, 128]], { label: 'no', lx: 252, ly: 121 }), ev(313, 128, 'msgend', 'Ask to repeat', { dx: 20, dy: 0, anchor: 'start' }),
    flow([[251, 170], [276, 170]], { label: 'yes', lx: 262, ly: 161 }),
  ].join('');
  const STARTER = svg(760, 430, 'Starter BPMN model with five lettered places to complete', HEAD + [
    ph(276, 150, 104, 40, 'A'),
    flow([[380, 170], [412, 170]]), ph(433, 170, 0, 0, 'B', true), flow([[454, 170], [505, 170]], { label: 'no', lx: 480, ly: 161 }), ev(518, 170, 'end', 'no flag', { dx: 18, dy: 0, anchor: 'start' }),
    flow([[433, 191], [433, 290], [450, 290]], { label: 'yes', lx: 447, ly: 250 }), ph(450, 270, 110, 40, 'C'),
    flow([[560, 290], [596, 290]]), ph(617, 290, 0, 0, 'D', true), flow([[638, 290], [690, 290]], { label: 'no', lx: 664, ly: 281 }), ev(703, 290, 'end', '', {}),
    flow([[617, 311], [617, 350]], { label: 'yes', lx: 632, ly: 325 }), task(567, 350, 100, 40, 'Decide therapy\nchange', { size: 11.5 }), flow([[667, 370], [690, 370]]), ev(703, 370, 'end', ''),
    ph(590, 126, 140, 64, 'E'),
  ].join(''));

  // the completed model (solution of the starter) with named end events
  const COMPLETE = svg(760, 430, 'Completed BPMN model of the morning process with five end events', HEAD + [
    task(276, 150, 104, 40, 'Store and\nevaluate R1', { size: 11.5 }),
    flow([[380, 170], [414, 170]]), gw(433, 170, 'x', 'Flag?', { dy: -28 }), flow([[452, 170], [505, 170]], { label: 'no', lx: 480, ly: 161 }), ev(518, 170, 'end', 'no flag', { dx: 18, dy: 0, anchor: 'start' }),
    flow([[433, 189], [433, 290], [450, 290]], { label: 'yes', lx: 447, ly: 250 }), task(450, 270, 110, 40, 'Review and\ncall patient', { size: 11.5 }),
    flow([[560, 290], [598, 290]]), gw(617, 290, 'x', 'Cardiologist\nneeded?', { dy: -36 }), flow([[636, 290], [690, 290]], { label: 'no', lx: 664, ly: 281 }), ev(703, 290, 'end', 'advice\ndocumented', { dy: 31 }),
    flow([[617, 309], [617, 350]], { label: 'yes', lx: 632, ly: 325 }), task(567, 350, 100, 40, 'Decide therapy\nchange', { size: 11.5 }), flow([[667, 370], [690, 370]]), ev(703, 370, 'end', 'therapy\ndecided', { dy: 31 }),
    ev(592, 146, 'timer', '10:00', { dy: 24 }), task(618, 126, 112, 40, 'List patients\nwithout data', { size: 11 }), flow([[605, 146], [618, 146]]),
    flow([[674, 166], [674, 193]]), ev(674, 206, 'end', 'nurse contacts\nthe patient', { dx: -20, dy: 0, anchor: 'end' }),
  ].join(''));

  // a model with four modelling mistakes
  const FLAWED = svg(760, 330, 'A BPMN model with several modelling mistakes', [
    pool(10, 10, 740, 76, 'Patient', []),
    ev(70, 48, 'timer', '', {}), task(100, 28, 130, 40, 'Measure and\nanswer', { size: 11.5 }), task(262, 28, 90, 40, 'Submit'), ev(390, 48, 'end', ''),
    flow([[83, 48], [100, 48]]), flow([[230, 48], [262, 48]]), flow([[352, 48], [377, 48]]),
    pool(10, 104, 740, 216, 'Example Hospital', [{ label: 'RPM system', h: 122 }, { label: 'Nurse', h: 94 }]),
    flow([[307, 68], [307, 92], [150, 92], [150, 137]]),
    task(100, 137, 100, 40, 'Validate\nsubmission', { size: 11.5 }), flow([[200, 157], [235, 157]]),
    gw(256, 157, 'x', 'Check weight\nand decide', { dy: -32 }), flow([[256, 176], [256, 200], [330, 200]]), task(330, 182, 120, 36, 'Ask patient\nto repeat', { size: 11 }),
    flow([[275, 157], [330, 157]]), task(330, 137, 100, 36, 'Store', { size: 11.5 }), flow([[430, 155], [470, 155]]),
    gw(490, 155, 'x', 'Flag?', { dy: -28 }), flow([[490, 174], [490, 250], [530, 250]], { label: 'yes', lx: 505, ly: 238 }), task(530, 230, 104, 40, 'Call patient', { size: 11.5 }),
    flow([[509, 155], [570, 155]], { label: 'no', lx: 540, ly: 146 }), task(570, 137, 90, 36, 'Document', { size: 11.5 }),
    flow([[634, 250], [690, 250], [690, 222]]), flow([[660, 155], [690, 155], [690, 184]]), gw(690, 203, '+', ''), flow([[709, 203], [724, 203]]), ev(737, 203, 'end', ''),
  ].join(''));

  // the submission as a UML sequence diagram, with numbered messages
  const SEQ = svg(760, 330, 'UML sequence diagram of one submission with seven numbered messages', [
    life(70, 10, 320, 'Scale'), life(215, 10, 320, 'Tablet app', K.acc), life(380, 10, 320, 'Submission API', '#b1063a'), life(545, 10, 320, 'Database', '#7a4a2f'), life(690, 10, 320, 'Queue', K.warn),
    actv(215, 100, 262), actv(380, 105, 278), actv(545, 168, 202),
    msg(70, 215, 72, 'weight(84.9 kg)', 'async'), msg(215, 380, 108, 'POST /api/submissions', 'sync'), selfmsg(380, 132, 'validate()'),
    msg(380, 545, 172, 'INSERT submission', 'sync'), msg(545, 380, 200, 'ok', 'reply'), msg(380, 215, 236, '201 Created', 'reply'), msg(380, 690, 268, 'submissionStored', 'async'),
    nbadge(70, 215, 72, 'weight(84.9 kg)', '1'), nbadge(215, 380, 108, 'POST /api/submissions', '2'), badge(512, 141, '3'),
    nbadge(380, 545, 172, 'INSERT submission', '4'), nbadge(545, 380, 200, 'ok', '5'), nbadge(380, 215, 236, '201 Created', '6'), nbadge(380, 690, 268, 'submissionStored', '7'),
  ].join(''));

  const SEQ_EMPTY = svg(760, 150, 'Participants of the submission without messages', [
    life(110, 10, 140, 'Tablet app', K.acc), life(300, 10, 140, 'Submission API', '#b1063a'), life(490, 10, 140, 'Database', '#7a4a2f'), life(660, 10, 140, 'Queue', K.warn),
  ].join(''));

  const ALT = svg(760, 290, 'Sequence diagram with an alt fragment whose guards and one reply are missing', [
    life(150, 10, 280, 'Tablet app', K.acc), life(390, 10, 280, 'Submission API', '#b1063a'), life(620, 10, 280, 'Database', '#7a4a2f'),
    msg(150, 390, 66, 'POST /api/submissions', 'sync'), selfmsg(390, 84, 'validate()'),
    `<rect x="60" y="120" width="660" height="160" fill="rgba(37,71,168,0.04)" stroke="${K.acc}" stroke-width="1.4"/><path d="M60 120 H112 V134 L104 142 H60 z" fill="#e8edfa" stroke="${K.acc}" stroke-width="1.2"/>`,
    T(84, 131, 'alt', { size: 12, weight: 700, fill: K.acc }), T(150, 132, '[ G1 ]', { size: 12, weight: 700, fill: K.warn, mono: true }),
    msg(390, 620, 160, 'INSERT submission', 'sync'), msg(620, 390, 186, 'ok', 'reply'), msg(390, 150, 212, '201 Created', 'reply'),
    `<line x1="60" y1="228" x2="720" y2="228" stroke="${K.acc}" stroke-width="1.2" stroke-dasharray="6 4"/>`, T(110, 242, '[ G2 ]', { size: 12, weight: 700, fill: K.warn, mono: true }),
    `<path d="M384 264 L156 264" fill="none" stroke="${K.warn}" stroke-width="1.5" stroke-dasharray="6 4" marker-end="url(#p9-ao)"/>`, T(270, 254, 'R = ?', { size: 12, weight: 700, fill: K.warn, mono: true }),
  ].join(''));

  const COMPS = svg(760, 260, 'Component diagram of the telemonitoring system', [
    `<rect x="10" y="10" width="180" height="240" rx="12" fill="rgba(37,71,168,0.04)" stroke="${K.acc}" stroke-dasharray="6 5"/>`, T(100, 28, 'patient’s home', { size: 11, fill: K.acc }),
    `<rect x="230" y="10" width="520" height="240" rx="12" fill="rgba(177,6,58,0.03)" stroke="#b1063a" stroke-dasharray="6 5"/>`, T(690, 28, 'EU data centre', { size: 11, fill: '#b1063a' }),
    comp(25, 100, 140, 50, 'Tablet app', K.acc), comp(250, 100, 150, 50, 'Submission\nAPI', '#b1063a'), comp(250, 190, 150, 46, 'Database', '#7a4a2f'),
    comp(430, 44, 140, 46, 'Message\nqueue', K.warn), comp(600, 44, 130, 46, 'Rule engine', K.ok), comp(600, 140, 130, 46, 'Worklist', '#6b4fa0'), comp(430, 190, 140, 46, 'EHR adapter', K.mut),
    link([[165, 125], [248, 125]], 'HTTPS', 210, 114), link([[325, 150], [325, 188]], 'SQL', 344, 172), link([[400, 112], [428, 75]], '', 0, 0, { dash: 1 }), link([[570, 67], [598, 67]], '', 0, 0, { dash: 1 }),
    link([[665, 90], [665, 138]], 'flags', 690, 116), link([[400, 140], [428, 200]], '', 0, 0, { dash: 1 }),
  ].join(''));

  const TIMEOUT = svg(760, 190, 'Timeline: the tablet sends, the API stores, the answer is lost, the tablet times out', [
    life(150, 10, 180, 'Tablet app', K.acc), life(520, 10, 180, 'Submission API', '#b1063a'),
    msg(150, 520, 66, 'POST /api/submissions', 'sync'), `<text x="530" y="98" font-size="12" fill="${K.ok}" font-weight="700">INSERT ok: stored</text>`,
    `<path d="M514 124 L340 124" fill="none" stroke="${K.ink}" stroke-width="1.4" stroke-dasharray="6 4"/>`, T(430, 114, '201 Created', { size: 11.5, mono: true }),
    `<path d="M322 114 L338 134 M338 114 L322 134" stroke="${K.red}" stroke-width="3"/>`, T(330, 150, 'lost in the network', { size: 11, fill: K.red }),
    `<path d="M150 78 V170" stroke="${K.warn}" stroke-width="3"/>`, T(78, 170, 'timeout after 15 s', { size: 11.5, fill: K.warn, weight: 700 }),
  ].join(''));

  // ---------------------------------------------------------------- answer data
  const KINDS = [{ v: 'fr', t: 'functional requirement' }, { v: 'nfr', t: 'non-functional requirement' }, { v: 'con', t: 'constraint' }];
  const STATEMENTS = [
    { id: 's1', label: '“A patient can submit weight, blood pressure and the questionnaire in one session.”', want: 'fr', why: 'It says **what** the system does for a user: a function.' },
    { id: 's2', label: '“Submissions made by 8:00 that meet rule R1 appear on the nurse’s worklist by 9:00.”', want: 'nfr', why: 'The function (show flags) already exists; this states **how well**: a time limit, a performance quality.' },
    { id: 's3', label: '“By contract, the hospital hosts all personal data in an EU data centre.”', want: 'con', why: 'A given restriction on the solution, set by a contract: a constraint. The GDPR itself does not require EU-only hosting.' },
    { id: 's4', label: '“The nurse sees a list of patients who sent nothing by 10:00.”', want: 'fr', why: 'A function the nurse uses. Missing data is a clinical signal in itself.' },
    { id: 's5', label: '“Only staff of the programme can read patient data; every access is logged.”', want: 'nfr', why: 'A security quality (confidentiality, accountability), not a separate function.' },
  ];
  const VAGUE = [
    { id: 'fast', label: '“The app must be fast.”', options: [
      { v: 'a', t: 'The app is fast and user-friendly.' },
      { v: 'b', t: 'For 95 % of submissions the tablet shows “saved” within 3 s while 300 patients submit between 7:00 and 8:00.', ok: true },
      { v: 'c', t: 'The app uses a fast database.' }] },
    { id: 'safe', label: '“No data may be lost.”', options: [
      { v: 'a', t: 'The system uses reliable technology.' },
      { v: 'b', t: 'Data is backed up.' },
      { v: 'c', t: 'Every submission that the tablet showed as saved (201) is in the database; a daily check reports any gap.', ok: true }] },
    { id: 'alert', label: '“Unusual weight gains are noticed.”', options: [
      { v: 'a', t: 'Submissions that meet rule R1 (defined by the clinical team) are on the worklist on the same working day.', ok: true },
      { v: 'b', t: 'The nurse looks at the data regularly.' },
      { v: 'c', t: 'An AI detects unusual values.' }] },
  ];
  const TRACE = [
    { id: 'buffer', label: 'The tablet keeps unsent submissions for 7 days and retries.', want: 'NFR2' },
    { id: 'missing', label: 'A timer at 10:00 lists patients without a submission.', want: 'FR3' },
    { id: 'log', label: 'The worklist writes an access log entry for every patient record opened.', want: 'NFR3' },
    { id: 'queue', label: 'A queue between API and rule engine absorbs the 7:00 to 8:00 peak.', want: 'NFR1' },
  ];
  const SCRUM_WHO = [{ v: 'po', t: 'Product Owner' }, { v: 'sm', t: 'Scrum Master' }, { v: 'dev', t: 'Developers' }, { v: 'nurses', t: 'the nurses (stakeholders)' }];
  const SCRUM_EV = [{ v: 'review', t: 'Sprint Review' }, { v: 'retro', t: 'Sprint Retrospective' }, { v: 'daily', t: 'Daily Scrum' }];
  const IDS = [{ v: 'FR1', t: 'FR1 submit in one session' }, { v: 'FR3', t: 'FR3 list of missing submissions' }, { v: 'NFR1', t: 'NFR1 flags on the worklist by 9:00' }, { v: 'NFR2', t: 'NFR2 nothing confirmed is lost' }, { v: 'NFR3', t: 'NFR3 access only for the programme, logged' }];
  const ELEMENTS = [{ v: 'timer', t: 'timer start event' }, { v: 'task', t: 'task' }, { v: 'mflow', t: 'message flow' }, { v: 'xor', t: 'exclusive gateway' }, { v: 'msgend', t: 'message end event' }, { v: 'and', t: 'parallel gateway' }];
  const NUMS = [{ id: 'n1', want: 'timer' }, { id: 'n2', want: 'task' }, { id: 'n3', want: 'mflow' }, { id: 'n4', want: 'xor' }, { id: 'n5', want: 'msgend' }];
  const PLACES = [
    { v: 'store', t: 'Task: Store submission and evaluate rule R1' },
    { v: 'flag', t: 'Exclusive gateway: Flag?' },
    { v: 'review', t: 'Task (nurse): Review values and call the patient' },
    { v: 'cardio', t: 'Exclusive gateway: Cardiologist needed?' },
    { v: 'timer', t: 'Timer start event 10:00, then task: List patients without a submission' },
    { v: 'and', t: 'Parallel gateway: store and flag at the same time' },
    { v: 'inform', t: 'Message end event: Inform the patient' },
  ];
  const SLOT = { A: 'store', B: 'flag', C: 'review', D: 'cardio', E: 'timer' };
  const ENDS = [{ v: 'noflag', t: 'no flag' }, { v: 'repeat', t: 'Ask to repeat' }, { v: 'advice', t: 'advice documented' }, { v: 'therapy', t: 'therapy decided' }, { v: 'contact', t: 'nurse contacts the patient (no data)' }];
  const CASES9 = [
    { id: 'mara', label: 'Mara Weber: 71.2 kg (yesterday 71.0), blood pressure and questionnaire complete.', want: 'noflag', why: 'Complete and plausible, and +0.2 kg does not meet R1.' },
    { id: 'jonas', label: 'Jonas Berg: 84.9 kg, but the blood pressure is missing because the cuff failed.', want: 'repeat', why: 'Incomplete: the first gateway sends it back to the patient.' },
    { id: 'aylin', label: 'Aylin Demir: +2.3 kg in two days (meets R1). The nurse calls; no cardiologist needed.', want: 'advice', why: 'Flag yes, nurse reviews and calls, “cardiologist needed?” no.' },
    { id: 'p004', label: 'Patient P004 has sent nothing by 10:00.', want: 'contact', why: 'No submission means no message start; the 10:00 timer finds the patient.' },
  ];
  const MISTAKES = [
    { v: 'seq', t: 'A solid sequence flow goes from the patient’s pool into the hospital’s pool.', ok: true },
    { v: 'gate', t: 'The first gateway “decides” by itself, and its outgoing flows carry no conditions.', ok: true },
    { v: 'join', t: 'An exclusive split (“Flag?”) is closed by a parallel join.', ok: true },
    { v: 'end', t: '“Ask patient to repeat” has no outgoing flow and no end event.', ok: true },
    { v: 'pools', t: 'Nurse and RPM system must be two pools, not two lanes.', ok: false },
    { v: 'oneend', t: 'A process may have only one end event.', ok: false },
  ];
  const MSGS = [{ v: 'post', t: 'POST /api/submissions' }, { v: 'validate', t: 'validate()' }, { v: 'insert', t: 'INSERT submission' }, { v: 'ok', t: 'ok (from the database)' }, { v: 'created', t: '201 Created' }, { v: 'event', t: 'submissionStored (to the queue)' }];
  const RESP = [
    { id: 'r1', label: 'Checks that values are complete and plausible', want: 'api' },
    { id: 'r2', label: 'Keeps unsent submissions while there is no Internet', want: 'tablet' },
    { id: 'r3', label: 'Evaluates rule R1 and creates flags', want: 'rules' },
    { id: 'r4', label: 'Sends FHIR Observations to the hospital EHR', want: 'ehr' },
    { id: 'r5', label: 'Holds events between API and rule engine', want: 'queue' },
  ];
  const COMPONENTS = [{ v: 'tablet', t: 'Tablet app' }, { v: 'api', t: 'Submission API' }, { v: 'db', t: 'Database' }, { v: 'queue', t: 'Message queue' }, { v: 'rules', t: 'Rule engine' }, { v: 'list', t: 'Worklist' }, { v: 'ehr', t: 'EHR adapter' }];
  const LINKS = [
    { id: 'l1', label: 'Tablet app → Submission API: send the morning submission', want: 'sync', why: 'The patient waits for “saved” (201) or an error.' },
    { id: 'l2', label: 'Submission API → Database: store it', want: 'sync', why: '201 is only honest after the database confirmed.' },
    { id: 'l3', label: 'Submission API → Rule engine: evaluate R1', want: 'async', why: 'The patient need not wait for the rule engine; an event via the queue decouples them.' },
    { id: 'l4', label: 'Rule engine → Worklist: a new flag', want: 'async', why: 'Nobody waits for it at that moment; the flag appears on the list.' },
    { id: 'l5', label: 'Nurse opens the worklist', want: 'sync', why: 'A person waits for the page.' },
    { id: 'l6', label: 'EHR adapter → hospital EHR: send Observations', want: 'async', why: 'The EHR may be in maintenance; send later with retries.' },
  ];
  const ASSUME = [
    { v: 'all', t: 'Every submission needs every component in the chain', ok: true },
    { v: 'indep', t: 'The components fail independently of each other', ok: true },
    { v: 'noredund', t: 'There is no redundancy or retry that hides a failure', ok: true },
    { v: 'same', t: 'All components run on the same server', ok: false },
  ];
  const RISKS = [
    { v: 'gap', t: 'The API stores the submission and crashes before it publishes the event', ok: true, why: 'stored, but no event: no flag, and nobody notices' },
    { v: 'dup', t: 'The rule engine takes an event, crashes before acknowledging it, and gets it again', ok: true, why: 'a duplicate: the same flag twice unless processing ignores repeats' },
    { v: 'order', t: 'With two rule-engine instances, events of one patient are processed in a different order', ok: true, why: 'ordering is not guaranteed by default' },
    { v: 'restart', t: 'The durable queue loses its events when the broker restarts', ok: false, why: 'durable means written to disk: they survive a restart' },
  ];
  const picked = v => [].concat(v || []);
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const QCFG = { rate: 8, speed: 10, cap: 300, speeds: [5, 10, 15] };

window.PRACTICAL = {
  id: 'its4dh-p09',
  course: 'IT Systems for Digital Health Experts',
  title: 'From requirements to architecture',
  number: 'Practical 09',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'design-lab',

  intro: {
    lead: 'Pillar III starts with design. Example Hospital wants to follow 300 patients after discharge with heart failure: every morning they weigh themselves, measure their blood pressure and answer a short questionnaire on a home tablet. Today you turn that wish into requirements and user stories for a Scrum team, a process model and a sequence diagram, choose an architecture, and find out what a message queue does and does not guarantee.',
    steps: [
      ['Read', 'a short explanation and one example diagram.'],
      ['Decide', 'in the form: classify, complete a diagram, order messages, run a queue.'],
      ['Check', 'your answer. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'This practical needs **no Linux**: you work with diagrams and decisions, like an architect before the first line of code. It continues the in-class exercise of Lecture 9. Rule R1 and all numbers are invented teaching values, not clinical guidance; all patients are fictional. Your progress is saved in this browser only.',
    figure: HERO,
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'req',
      title: 'Requirements: what, how well, within which limits',
      minutes: 12,
      goal: 'Tell functional and non-functional requirements and constraints apart, turn vague wishes into testable requirements, and trace design decisions back to requirement IDs.',
      steps: [
        {
          id: 'kinds',
          title: 'Three kinds of statements',
          mode: 'report',
          learn: [
            'A **functional requirement** says what the system does. A **non-functional requirement** says how well: performance, availability, security, usability. A **constraint** is given, not chosen: a law, a contract, an existing system.',
            'Non-functional requirements shape the architecture most: the same functions with stricter qualities need a very different system.',
          ],
          example: { code: 'FR    The nurse can mark a flag as reviewed.\nNFR   The worklist opens within 2 s for 95 % of requests.\nC     The EHR interface uses HL7 FHIR (existing hospital system).', file: 'one of each kind', note: 'Values such as 2 s or 95 % are illustrative; stakeholders agree on them.' },
          task: 'Classify five statements from the hospital’s workshop.',
          fields: STATEMENTS.map(s => ({ id: s.id, type: 'select', label: s.label, options: KINDS })),
          verify: v => {
            const wrong = STATEMENTS.filter(s => v[s.id] !== s.want);
            if (!wrong.length) return { ok: true, msg: 'All five right. Note statement 3: “EU-only hosting” is this hospital’s contractual decision. The GDPR allows processing outside the EU under conditions (its Chapter V).' };
            const s = wrong[0];
            return { ok: false, partial: wrong.length < 3, msg: [`${wrong.length} of 5 not yet right.`, `${s.label} is a ${KINDS.find(k => k.v === s.want).t}: ${s.why}`] };
          },
          hints: ['Ask: does it describe a function, a quality of a function, or a limit someone else set?', 'Statement 2 adds a time limit to an existing function; statement 3 comes from a contract.'],
          solution: '1 functional · 2 non-functional · 3 constraint · 4 functional · 5 non-functional',
          success: 'Classified.',
        },
        {
          id: 'measurable',
          title: 'From vague to testable',
          mode: 'report',
          learn: [
            '“Fast”, “secure”, “unusual” or “no data lost” are wishes. A good requirement is **specific**, **measurable** and **testable**: a tester can decide pass or fail. It also describes the need, **not a solution**.',
            'Acceptance criteria often follow **Given / When / Then**: a situation, an event, an observable result.',
          ],
          example: { code: 'Given  a registered patient with a paired scale\nWhen   she submits 71.2 kg at 7:10\nThen   the tablet shows “saved” within 3 s\nAnd    the value is in her record with the time 7:10', file: 'an acceptance criterion' },
          task: 'For each vague wish, pick the version a tester could check.',
          fields: VAGUE.map(q => ({ id: q.id, type: 'choice', label: q.label, options: q.options.map(({ v, t }) => ({ v, t })) })),
          verify: v => {
            for (const q of VAGUE) {
              const good = q.options.find(o => o.ok).v;
              if (v[q.id] !== good) {
                const chosen = q.options.find(o => o.v === v[q.id]);
                const why = /AI|database/.test(chosen.t) ? 'it names a solution, not a checkable need' : 'nobody can decide pass or fail with it';
                return { ok: false, partial: true, msg: `${q.label}: “${chosen.t}” is not testable yet: ${why}. Look for numbers, a defined rule, or an observable check.` };
              }
            }
            return { ok: true, msg: 'Each chosen version names who, what, how much and when. The 3 s, 95 % and “same working day” are illustrative values that the clinical and operational team must agree on.' };
          },
          hints: ['Testable versions contain numbers, a defined rule or a concrete check.', '“Uses a fast database” and “an AI detects” describe solutions, not needs.'],
          solution: 'fast: 95 % within 3 s during the 7:00 to 8:00 peak · lost: every 201 is in the database, daily check · alert: rule R1 flags on the worklist the same working day',
          success: 'Three wishes made testable.',
        },
        {
          id: 'trace',
          title: 'Trace decisions to requirement IDs',
          mode: 'report',
          learn: [
            'Requirements get **IDs** such as FR1 or NFR2. Every later design element should point back to one: that is **traceability**. It shows why something exists, and which test proves it.',
            'In regulated Digital Health software, traceability from requirement to design to test is expected, for example in IEC 62304 for medical device software.',
          ],
          example: { code: 'FR1   A patient submits weight, BP and answers in one session.\nFR3   The nurse sees patients without a submission by 10:00.\nNFR1  Submissions by 8:00 that meet R1 are on the worklist by 9:00.\nNFR2  Nothing the tablet showed as saved is lost.\nNFR3  Only programme staff read patient data; access is logged.', file: 'the requirement set of this practical' },
          task: 'Which requirement does each design decision serve?',
          fields: TRACE.map(t => ({ id: t.id, type: 'select', label: t.label, options: IDS })),
          verify: v => {
            const wrong = TRACE.filter(t => v[t.id] !== t.want);
            if (!wrong.length) return { ok: true, msg: 'Every decision now has a reason. If someone later asks “can we drop the 10:00 timer?”, FR3 answers: no, unless the requirement changes.' };
            const w = wrong[0];
            const tip = { NFR2: 'Keeping data until it is confirmed protects against loss: NFR2.', FR3: 'The 10:00 list is the function “patients without a submission”: FR3.', NFR3: 'Logging every access belongs to the security requirement: NFR3.', NFR1: 'Absorbing the morning peak keeps the 9:00 deadline: NFR1.' };
            return { ok: false, partial: wrong.length < 3, msg: `“${w.label}” ${tip[w.want]}` };
          },
          hints: ['Ask for each decision: what would go wrong without it?', 'Buffer → loss; timer → missing data; log → access; queue → the morning peak.'],
          solution: 'buffer NFR2 · timer FR3 · access log NFR3 · queue NFR1',
          success: 'Decisions traced.',
        },
      ],
      quiz: [
        {
          q: 'A physician says: “We need a big red alarm button in the app.” What is the best next step?',
          options: [
            { t: 'Ask which problem the button should solve and write that need as a requirement', correct: true, why: 'Perhaps the need is help in an emergency, which this programme explicitly does not provide: then the requirement is to tell patients clearly whom to call.' },
            { t: 'Add FR7: red alarm button', why: 'That records a solution, not the need behind it.' },
            { t: 'Ignore it, physicians do not use the patient app', why: 'Physicians are important stakeholders even if they never open the app.' },
          ],
        },
        {
          q: 'Why do non-functional requirements matter so much for the architecture?',
          options: [
            { t: 'The same functions can be built simply or need a robust distributed design, depending on load, availability and security', correct: true, why: 'A spreadsheet can “submit values”; only the qualities force queues, replicas or access control.' },
            { t: 'They are optional and can be added later', why: '“Non-functional” does not mean optional; reliability and security are hard to add late.' },
            { t: 'They describe which programming language to use', why: 'That would be a constraint or a design decision.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'scrum',
      title: 'Development process: Scrum and user stories',
      minutes: 12,
      goal: 'Assign Scrum’s accountabilities and events, turn a requirement into a user story with a testable acceptance criterion, and place a non-functional requirement.',
      steps: [
        {
          id: 'roles',
          title: 'Who does what in Scrum?',
          mode: 'report',
          learn: [
            'Requirements change because people learn when they see working software. **Iterative** development repeats short cycles that each end with a usable **increment**. **Scrum** does this in fixed **sprints**. The **Product Owner** orders the **Product Backlog**, the **Developers** decide how to build, the **Scrum Master** makes Scrum work and removes impediments.',
          ],
          example: { code: "Sprint (2 weeks)\n  Sprint Planning      why, what and how for this sprint (Sprint Goal)\n  Daily Scrum          15 min: progress toward the Sprint Goal, plan for the next day\n  Sprint Review        team and stakeholders inspect the increment, adapt the backlog\n  Sprint Retrospective the team improves how it works", file: 'the five events of the Scrum Guide (2020); the sprint contains the other four' },
          task: 'After the first sprint review, the nurses ask: “Show us each patient’s weight trend of the last seven days.” Who or which event handles each point?',
          fields: [
            { id: 'r1', type: 'select', label: 'Decides whether the wish enters the Product Backlog and where it is ordered', options: SCRUM_WHO },
            { id: 'r2', type: 'select', label: 'Decides how the trend is built: query, chart, tests', options: SCRUM_WHO },
            { id: 'r3', type: 'select', label: 'Notices that the test tablet has been missing for a week and gets it replaced', options: SCRUM_WHO },
            { id: 'r4', type: 'select', label: 'The event in which the nurses see the finished trend and give feedback', options: SCRUM_EV },
          ],
          verify: v => {
            if (v.r1 !== 'po') return { ok: false, partial: true, msg: v.r1 === 'sm' ? 'The Scrum Master enables Scrum but does not decide about product content.' : 'Stakeholders give input; one person, the Product Owner, orders the backlog so that priorities stay consistent.' };
            if (v.r2 !== 'dev') return { ok: false, partial: true, msg: 'How to turn a backlog item into a done increment is the Developers’ decision.' };
            if (v.r3 !== 'sm') return { ok: false, partial: true, msg: 'A missing test device is an impediment. Removing impediments is part of the Scrum Master’s accountability.' };
            if (v.r4 !== 'review') return { ok: false, partial: true, msg: 'Stakeholders inspect the increment in the Sprint Review. The Retrospective is about how the team works, the Daily Scrum is for the Developers.' };
            return { ok: true, msg: 'Right. The running sprint stays focused on its Sprint Goal; the new wish normally waits for the next Sprint Planning.' };
          },
          hints: ['Product content → Product Owner; how to build → Developers; impediments → Scrum Master.', 'Which event includes the stakeholders?'],
          solution: 'Product Owner · Developers · Scrum Master · Sprint Review',
          success: 'Accountabilities assigned.',
        },
        {
          id: 'story',
          title: 'From requirement to user story',
          mode: 'report',
          learn: [
            'A **user story** says who needs what and why: As a [role], I want [goal], so that [benefit]. It does not replace the requirement ID; it adds the benefit. **Acceptance criteria** make it testable: Given … When … Then …. Good stories follow **INVEST**: independent, negotiable, valuable, estimable, small, testable.',
            'Non-functional requirements usually go into acceptance criteria or the **Definition of Done**.',
          ],
          example: { code: "FR3   The nurse sees patients without a submission by 10:00.\n\nAs a telemonitoring nurse, I want to see who has not submitted today,\nso that I can call them before noon.\n\nGiven a patient without a submission today, when I open the worklist at 10:00,\nthen the patient is listed under “missing”.", file: 'FR3 as a user story with one acceptance criterion (illustrative)' },
          task: 'Judge three candidates for the backlog of this project.',
          fields: [
            { id: 'story', type: 'choice', label: 'Which one is a user story?', options: [
              { v: 'good', t: 'As a heart-failure nurse, I want the weight trend of the last 7 days, so that I notice fluid retention early.' },
              { v: 'tech', t: 'As a developer, I want a table weight_history in the database.' },
              { v: 'vague', t: 'The worklist should be user-friendly.' },
            ] },
            { id: 'ac', type: 'choice', label: 'Which acceptance criterion can a test check?', options: [
              { v: 'gwt', t: 'Given 7 submissions of one patient, when I open her record, then a chart shows all 7 weights in date order.' },
              { v: 'nice', t: 'The trend is displayed in an attractive way.' },
              { v: 'fast', t: 'The trend loads fast.' },
            ] },
            { id: 'nfr', type: 'choice', label: 'Where does NFR3 (access only for programme staff, logged) belong?', options: [
              { v: 'dod', t: 'Into the Definition of Done: every new screen writes an access log entry' },
              { v: 'story', t: 'Into one separate story, built once in sprint 7' },
              { v: 'later', t: 'Nowhere: security is added after the last sprint' },
            ] },
          ],
          verify: v => {
            if (v.story !== 'good') return { ok: false, partial: true, msg: v.story === 'tech' ? 'No user benefit is visible: a database table is a task in the Sprint Backlog of a real story.' : 'No role, no goal, no benefit, and nothing to test: a wish, not a story.' };
            if (v.ac !== 'gwt') return { ok: false, partial: true, msg: '“Attractive” and “fast” cannot fail a test. Given/When/Then with an observable result can.' };
            if (v.nfr !== 'dod') return { ok: false, partial: true, msg: 'NFR3 concerns every screen that shows patient data. As part of the Definition of Done it is checked for every increment, not once.' };
            return { ok: true, msg: 'Right. FR3 stays the traceable ID; the story adds who benefits and why; the criterion becomes a test (Week 10); NFR3 holds for every increment.' };
          },
          hints: ['Look for role, goal and benefit.', 'Could the criterion fail a test?', 'Does NFR3 concern one screen or all of them?'],
          solution: 'the weight-trend story · the Given/When/Then criterion · Definition of Done',
          success: 'Story sharpened.',
        },
      ],
      quiz: [
        {
          q: 'The RPM software may be a medical device. What does an agile team still have to produce?',
          options: [
            { t: 'Plans, requirements, architecture, risk management and test evidence, updated with every increment', correct: true, why: 'IEC 62304 requires these records but no sequential lifecycle; agile teams produce them incrementally.' },
            { t: 'Nothing beyond working software: agile values it over documentation', why: 'The manifesto prefers working software, and says the right-hand items still have value; regulation still applies.' },
            { t: 'Only a final document at the end of the project', why: 'Evidence must grow with the product, including risk management (ISO 14971) and data protection by design (GDPR Art. 25).' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: '“Hosting in the EU only” in this project is …',
          options: [
            { t: 'a constraint from the contract', correct: true, why: 'Given, not chosen. It is not a GDPR rule here.' },
            { t: 'a functional requirement', why: 'It does not describe what the system does.' },
            { t: 'a user story for the Product Owner to order', why: 'A constraint is not negotiable backlog content.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'bpmn',
      title: 'The process in BPMN',
      minutes: 15,
      goal: 'Read the essential BPMN symbols, complete the starter model of the lecture, predict where a token ends, and find typical modelling mistakes.',
      steps: [
        {
          id: 'symbols',
          title: 'Name the symbols',
          mode: 'report',
          learn: [
            'BPMN (OMG, version 2.0.2) needs only a few symbols for most processes: **events** (circles: start thin, end thick), **tasks** (rounded rectangles), **gateways** (diamonds: × exclusive, + parallel) and **flows**.',
            'Solid **sequence flows** order the work inside one pool. Dashed **message flows** connect different pools, here the patient and the hospital.',
          ],
          example: { figure: LEGEND, caption: 'The essential symbols with their names.', code: 'timer start event   the process starts at a time (7:00)\nmessage end event   the process ends by sending a message', file: 'two typed events' },
          task: 'Name the five numbered elements of the morning process.',
          figure: NUMBERED,
          figureCaption: 'The patient’s morning and the start of the hospital’s process.',
          fields: NUMS.map((n, i) => ({ id: n.id, type: 'select', label: `Element ${i + 1}`, options: ELEMENTS })),
          verify: v => {
            const wrong = NUMS.filter(n => v[n.id] !== n.want);
            if (!wrong.length) return { ok: true, msg: 'All five named. The clock marks a timer start, the dashed line with a circle at its start is a message flow between pools, and the filled envelope sends a message when the path ends.' };
            const tip = { timer: 'Element 1 is a thin circle with a clock: a timer start event.', task: 'Element 2 is a rounded rectangle: a task.', mflow: 'Element 3 is dashed, starts with a small circle and crosses from one pool to the other: a message flow.', xor: 'Element 4 is a diamond with ×: an exclusive gateway.', msgend: 'Element 5 is a thick circle with a filled envelope: a message end event.' };
            return { ok: false, partial: wrong.length < 3, msg: tip[wrong[0].want] };
          },
          hints: ['Circles are events, rectangles tasks, diamonds gateways.', 'Thin circle = start, thick circle = end; the icon inside says what kind.'],
          solution: '1 timer start event · 2 task · 3 message flow · 4 exclusive gateway · 5 message end event',
          success: 'Symbols named.',
        },
        {
          id: 'complete',
          title: 'Complete the starter model',
          mode: 'report',
          learn: [
            'This is the starter model from the lecture. The hospital pool has three **lanes**: RPM system, nurse and cardiologist. A **gateway only routes**; the checking happens in the task before it, and the outgoing flows carry the conditions.',
            'Every path must end in an end event, including the path for patients who sent nothing.',
          ],
          example: { code: 'Validate submission → ⟨Complete and plausible?⟩ –no→ (Ask to repeat)\n                                        –yes→ next task', file: 'the given part, read as text', note: 'A task does the check, the gateway routes, the conditions are on the flows.' },
          task: 'Choose what belongs at each lettered place A to E.',
          figure: STARTER,
          figureCaption: 'Starter model: dashed places A to E are missing.',
          fields: Object.keys(SLOT).map(k => ({ id: k, type: 'select', label: `Place ${k}`, options: PLACES })),
          verify: v => {
            const tip = {
              A: 'Place A comes after “yes, plausible”: the submission must be stored and checked against R1 before anything can be flagged.',
              B: 'Place B is a diamond with a “no flag” end: it routes on the result of R1, an exclusive gateway “Flag?”.',
              C: 'Place C is in the nurse lane after “yes”: the nurse reviews and calls.',
              D: 'Place D is a diamond in the nurse lane whose “yes” leads to the cardiologist: “Cardiologist needed?”.',
              E: 'Place E stands alone in the RPM lane: patients who sent nothing never start the message path, so a timer at 10:00 must find them.',
            };
            const used = Object.keys(SLOT).map(k => v[k]);
            if (used.includes('and')) return { ok: false, partial: true, msg: 'A parallel gateway would start storing and flagging at the same time, but flagging needs the stored, evaluated values. The order matters here, so it is sequence, not parallel.' };
            if (used.includes('inform')) return { ok: false, partial: true, msg: 'Informing the patient happens after a decision, not in these places. Look at what each place needs before it and leads to after it.' };
            const wrong = Object.keys(SLOT).filter(k => v[k] !== SLOT[k]);
            if (!wrong.length) return { ok: true, msg: 'Model complete. Read it aloud as a story: “At 7:00 the patient measures … if it is plausible, the system stores it and evaluates R1 …”. Every path ends, including the one for missing data.' };
            return { ok: false, partial: wrong.length < 3, msg: tip[wrong[0]] };
          },
          hints: ['Go left to right: what must happen to a plausible submission before anybody can decide on a flag?', 'Diamonds (B, D) need gateways; rectangles (A, C) tasks; E is a separate start.'],
          solution: 'A Store and evaluate R1 · B Flag? · C Review and call · D Cardiologist needed? · E timer 10:00 + list patients without a submission',
          success: 'Starter model completed.',
        },
        {
          id: 'tokens',
          title: 'Where does the token end?',
          mode: 'report',
          learn: [
            'Think of a **token** that walks through the model, one per process instance. At an **exclusive** gateway it takes exactly one outgoing flow. A **parallel** split would create one token per flow, and the parallel join waits for all of them.',
            'Predicting where a token ends is how you test a model with clinicians before anything is built.',
          ],
          example: { figure: COMPLETE, caption: 'The completed model with its five end events.', code: 'Mara: plausible → stored → Flag? no → (no flag)', file: 'one token, one path' },
          task: 'Four mornings. Which end event does each token reach? (R1 is the invented rule “more than 2 kg in 2 days”.)',
          fields: CASES9.map(c => ({ id: c.id, type: 'select', label: c.label, options: ENDS })),
          verify: v => {
            const wrong = CASES9.filter(c => v[c.id] !== c.want);
            if (!wrong.length) return { ok: true, msg: 'All four right. Note P004: without a submission there is no message, so no token starts at “received”. Only the separate timer catches the patient, which is why the starter model needed place E.' };
            const c = wrong[0];
            return { ok: false, partial: wrong.length < 3, msg: `${c.label.split(':')[0]}: ${c.why}` };
          },
          hints: ['Follow the gateways in order: complete and plausible? flag? cardiologist needed?', 'A patient who sends nothing never reaches “received”.'],
          solution: 'Mara: no flag · Jonas: Ask to repeat · Aylin: advice documented · P004: nurse contacts the patient',
          success: 'Tokens followed.',
        },
        {
          id: 'mistakes',
          title: 'Find the mistakes',
          mode: 'report',
          learn: [
            'Typical BPMN mistakes: a **sequence flow** between pools (pools talk only by message flows), a gateway that decides by itself without labelled flows, a path **without an end event**, and a split closed by a join of the **other type**.',
            'An exclusive split closed by a parallel join waits forever for a token that never comes: a deadlock.',
          ],
          example: { code: 'XOR split → one token → AND join waits for two → stuck forever\nAND split → two tokens → XOR merge lets both pass → next task runs twice', file: 'mismatched split and join' },
          task: 'A colleague drew this model. Select **every** mistake.',
          figure: FLAWED,
          figureCaption: 'A model with modelling mistakes.',
          fields: [{ id: 'found', type: 'choice', multi: true, label: 'Which statements describe real mistakes in this model?', options: MISTAKES.map(({ v, t }) => ({ v, t })) }],
          verify: v => {
            const got = picked(v.found);
            if (got.includes('pools')) return { ok: false, msg: 'Nurse and RPM system belong to one organisation and one process, so lanes in one pool are correct. Pools are for independent participants such as the patient.' };
            if (got.includes('oneend')) return { ok: false, msg: 'A process may have several end events, one for each way it can finish. The completed model of the previous step had five.' };
            const missing = MISTAKES.filter(m => m.ok && !got.includes(m.v));
            if (!missing.length) return { ok: true, msg: 'All four found: use a message flow between the pools, put the check into a task and label the flows, end every path, and close an exclusive split with an exclusive merge.' };
            const tip = { seq: 'Look at the line from “Submit” to “Validate”: solid, so a sequence flow, but it crosses into another pool.', gate: 'Look at “Check weight and decide”: a gateway should only route, and its two outgoing flows have no conditions.', join: 'Look at the end: “Flag?” chooses one path, but the + join waits for both.', end: 'Look at “Ask patient to repeat”: where does that path end?' };
            return { ok: false, partial: true, msg: `${missing.length} mistake${missing.length > 1 ? 's' : ''} not found yet. ${tip[missing[0].v]}` };
          },
          hints: ['Check each line that crosses a pool border, each gateway, each path end, and each join.', 'There are four mistakes.'],
          solution: 'sequence flow between pools · decision inside the gateway without labelled flows · XOR split with AND join · path without end event',
          success: 'Mistakes found.',
        },
      ],
      quiz: [
        {
          q: 'Why are the patient and the hospital two **pools**, but the nurse and the cardiologist two **lanes**?',
          options: [
            { t: 'The patient is an independent participant with her own process; nurse and cardiologist are roles in the hospital’s process', correct: true, why: 'Pools are participants, lanes are responsibilities within one participant.' },
            { t: 'Lanes are for people, pools for computers', why: 'Both can contain people and systems.' },
            { t: 'There is no difference, it is a matter of taste', why: 'Between pools you may only use message flows; that is a real difference.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: '“The nurse sees a list of patients who sent nothing by 10:00.” Which BPMN element made this requirement visible in the model?',
          options: [
            { t: 'A separate timer start event at 10:00', correct: true, why: 'Missing data starts no message path, so only a timer can catch it. The model revealed a requirement (FR3) that is easy to forget.' },
            { t: 'The message start event “received”', why: 'Without a submission there is no message to start with.' },
            { t: 'The parallel gateway', why: 'The model needs no parallel gateway for this.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'uml',
      title: 'Interactions in UML sequence diagrams',
      minutes: 12,
      goal: 'Read synchronous, asynchronous and reply messages, put the messages of one submission in a safe order, and complete an alt fragment.',
      steps: [
        {
          id: 'read',
          title: 'Read the arrows',
          mode: 'report',
          learn: [
            'A **sequence diagram** shows participants with dashed **lifelines**; time runs downwards. A **synchronous** message (filled arrowhead) makes the sender wait. An **asynchronous** message (open arrowhead) is sent and the sender continues. A **reply** is dashed.',
            'Thin bars on a lifeline are **activations**: the participant is busy.',
          ],
          example: { code: '─────▶   synchronous   the sender waits for the reply\n─────>   asynchronous  the sender continues\n- - ->   reply         the answer to a synchronous message', file: 'three kinds of arrows' },
          task: 'Read the diagram of one morning submission.',
          figure: SEQ,
          figureCaption: 'One submission, seven numbered messages.',
          fields: [
            { id: 'async', type: 'choice', multi: true, label: 'Which messages are asynchronous?', options: ['1', '2', '3', '4', '5', '6', '7'].map(n => ({ v: n, t: 'message ' + n })) },
            { id: 'waiting', type: 'choice', label: 'While message 4 (INSERT) is being processed, who is waiting?', options: [{ v: 'both', t: 'the tablet app and the Submission API' }, { v: 'api', t: 'only the Submission API' }, { v: 'none', t: 'nobody' }] },
          ],
          verify: v => {
            const a = picked(v.async).sort();
            if (!same(a, ['1', '7'])) {
              if (a.includes('5') || a.includes('6')) return { ok: false, partial: true, msg: 'Messages 5 and 6 are **replies** (dashed). They answer the synchronous messages 4 and 2.' };
              if (a.includes('2') || a.includes('4')) return { ok: false, partial: true, msg: 'Messages 2 and 4 have filled arrowheads: synchronous. The sender waits for the reply.' };
              return { ok: false, partial: true, msg: 'Look for solid lines with an **open** arrowhead: the scale pushing its reading, and the event to the queue.' };
            }
            if (v.waiting !== 'both') return { ok: false, partial: true, msg: 'The tablet is still waiting for the reply to message 2, and the API waits for the reply to message 4. Synchronous calls stack up.' };
            return { ok: true, msg: 'Right: 1 and 7 are asynchronous. During the INSERT both the tablet and the API wait: every synchronous call in a chain adds its time to what the patient waits for.' };
          },
          hints: ['Filled head = synchronous, open head = asynchronous, dashed = reply.', 'Message 2 has not been answered yet while message 4 runs.'],
          solution: 'asynchronous: 1 and 7 · waiting: tablet app and Submission API',
          success: 'Diagram read.',
        },
        {
          id: 'order',
          title: 'Put the messages in a safe order',
          mode: 'report',
          learn: [
            'The **order** of messages is a design decision. `201 Created` is a promise: “your data is safe”. If the API answered before the database confirmed, a failed INSERT would leave the patient believing her values were saved.',
            'The event for the rule engine should also refer to data that really exists.',
          ],
          example: { code: '1  POST /api/submissions\n2  validate()\n3  INSERT submission\n…', file: 'the first three messages', note: 'Finish the order yourself in the task.' },
          task: 'Put the six messages of a valid submission in an order that keeps NFR2 (nothing confirmed is lost).',
          figure: SEQ_EMPTY,
          fields: [1, 2, 3, 4, 5, 6].map(n => ({ id: 'p' + n, type: 'select', label: `Message ${n}`, options: MSGS })),
          verify: v => {
            const seq = [1, 2, 3, 4, 5, 6].map(n => v['p' + n]);
            if (new Set(seq).size !== 6) return { ok: false, msg: 'Use each of the six messages exactly once.' };
            const at = m => seq.indexOf(m);
            if (at('post') !== 0) return { ok: false, partial: true, msg: 'Everything starts with the tablet’s request: POST /api/submissions comes first.' };
            if (at('validate') > at('insert')) return { ok: false, partial: true, msg: 'Validate before storing: invalid data should never reach the database.' };
            if (at('ok') < at('insert')) return { ok: false, partial: true, msg: 'The database can only answer ok after it received the INSERT.' };
            if (at('created') < at('ok')) return { ok: false, partial: true, msg: '201 before the database confirmed breaks NFR2: if the INSERT fails, the tablet shows “saved” for data that does not exist.' };
            if (at('event') < at('ok')) return { ok: false, partial: true, msg: 'The event announces stored data. Sent before the database confirmed, the rule engine might look for a submission that was never stored.' };
            return { ok: true, msg: 'Safe order. Whether 201 or the event comes first does not matter for NFR2: both come after the database confirmed. The lecture drew 201 first so that the patient waits as briefly as possible.' };
          },
          hints: ['Start with POST; the database answer must come before anything that relies on stored data.', 'POST, validate, INSERT, ok, then 201 and the event in either order.'],
          solution: 'POST · validate() · INSERT · ok · 201 Created · submissionStored   (201 and the event may swap)',
          success: 'Order chosen.',
        },
        {
          id: 'alt',
          title: 'Complete the alt fragment',
          mode: 'report',
          learn: [
            'A **combined fragment** `alt` shows alternatives, each with a **guard** in square brackets; exactly one applies. It is the counterpart of an exclusive gateway. `opt` marks an optional part, `loop` a repetition.',
            'Status codes tell the client what to do next: 4xx means the request itself was wrong, 5xx that the server could not do it right now (Lecture 6).',
          ],
          example: { code: 'alt [stock available]\n    shop → client : 200 OK\n[else]\n    shop → client : 409 Conflict', file: 'an alt fragment in text form' },
          task: 'Fill in the guards and the missing reply, then decide what the tablet does when the database is down.',
          figure: ALT,
          figureCaption: 'An alt fragment with two missing guards and one missing reply.',
          fields: [
            { id: 'g1', type: 'select', label: 'Guard G1 (top part, ends with 201)', options: [{ v: 'valid', t: '[valid]' }, { v: 'invalid', t: '[invalid]' }, { v: 'stored', t: '[stored]' }] },
            { id: 'r', type: 'select', label: 'Reply R in the lower part, guard G2 = [invalid]', options: [{ v: '400', t: '400 Bad Request' }, { v: '201', t: '201 Created' }, { v: '503', t: '503 Service Unavailable' }] },
            { id: 'down', type: 'select', label: 'The submission is valid, but the database does not answer. The honest reply is …', options: [{ v: '503', t: '503 Service Unavailable' }, { v: '201', t: '201 Created, the database will catch up' }, { v: '400', t: '400 Bad Request' }] },
            { id: 'tablet', type: 'select', label: 'After a 503 the tablet should …', options: [{ v: 'keep', t: 'keep the submission and send it again later' }, { v: 'drop', t: 'discard it and show “failed”' }, { v: 'saved', t: 'show “saved”, because the values were valid' }] },
          ],
          verify: v => {
            if (v.g1 !== 'valid') return { ok: false, partial: true, msg: 'The guard is the condition checked by validate(): the top part, with INSERT and 201, is for [valid] data.' };
            if (v.r !== '400') return { ok: false, partial: true, msg: 'Invalid data is the client’s fault and nothing is stored: 400 Bad Request (a 4xx code).' };
            if (v.down !== '503') return { ok: false, partial: true, msg: '201 would promise “stored” for data that is not stored, against NFR2. 400 would blame the patient. 503 says honestly: try again later.' };
            if (v.tablet !== 'keep') return { ok: false, partial: true, msg: 'The values are valid and the patient already measured. NFR2 asks the tablet to keep them until it gets a 201.' };
            return { ok: true, msg: 'Guards, reply and error handling fit together: 201 only after storing, 400 when the data is wrong, 503 when the server cannot store right now, and the tablet keeps the data until it is confirmed.' };
          },
          hints: ['G1 belongs to the path that stores the data.', '4xx: the client sent something wrong. 5xx: the server could not do it.'],
          solution: 'G1 [valid] · R 400 Bad Request · database down: 503 · tablet keeps the submission and sends it again later',
          success: 'Fragment completed.',
        },
      ],
      quiz: [
        {
          q: 'What is the difference between a BPMN model and a UML sequence diagram of the same system?',
          options: [
            { t: 'BPMN shows the work of people and organisations; the sequence diagram shows the messages between software components in time order', correct: true, why: 'One BPMN task like “Store and evaluate R1” can hide a whole sequence diagram.' },
            { t: 'They show the same thing in different colours', why: 'They answer different questions for different readers.' },
            { t: 'Sequence diagrams replace BPMN once the software is built', why: 'Both stay useful: the process for clinicians, the interactions for developers and testers.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'Which BPMN element corresponds most closely to an `alt` fragment?',
          options: [
            { t: 'An exclusive gateway', correct: true, why: 'Both choose exactly one of several alternatives by a condition.' },
            { t: 'A parallel gateway', why: 'That runs all paths, like a `par` fragment.' },
            { t: 'A message flow', why: 'A message flow corresponds to a message between participants.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'arch',
      title: 'Architecture: components and one decision',
      minutes: 14,
      goal: 'Give each component one clear responsibility, decide between monolith, modular monolith and services with requirement IDs, and understand what a timeout does and does not tell you.',
      steps: [
        {
          id: 'parts',
          title: 'One responsibility per component',
          mode: 'report',
          learn: [
            'A **component** encapsulates one responsibility behind an **interface**. Aim for **high cohesion** (related things together) and **low coupling** (few, stable dependencies): then a change stays inside one component.',
            'Each crossing between the patient’s home and the data centre is a **trust boundary**. TLS protects the channel; the receiving side must still authenticate, authorise, validate input and log.',
          ],
          example: { figure: COMPS, caption: 'Components of the telemonitoring system. Dashed arrows are events.', code: 'Database   responsibility: store submissions durably\n           interface: SQL, used only by the Submission API', file: 'one component, described' },
          task: 'Which component is responsible?',
          fields: RESP.map(r => ({ id: r.id, type: 'select', label: r.label, options: COMPONENTS })),
          verify: v => {
            const wrong = RESP.filter(r => v[r.id] !== r.want);
            if (!wrong.length) return { ok: true, msg: 'Each responsibility has exactly one home. If the EHR changes its interface, only the EHR adapter changes: low coupling in practice.' };
            const tip = { api: 'Validation belongs to the entry point of the backend: the Submission API, before anything is stored.', tablet: 'Only the tablet is there when the Internet is gone: it must keep the data (NFR2).', rules: 'Evaluating R1 is the rule engine’s single job.', ehr: 'Talking FHIR to the EHR is isolated in the EHR adapter, so the rest does not depend on the EHR.', queue: 'Holding events between producer and consumer is the message queue.' };
            return { ok: false, partial: wrong.length < 3, msg: tip[wrong[0].want] };
          },
          hints: ['Ask: which component would have to change if this responsibility changed?', 'Offline buffering can only happen at home.'],
          solution: 'plausibility: Submission API · offline buffer: Tablet app · R1: Rule engine · FHIR: EHR adapter · events: Message queue',
          success: 'Responsibilities assigned.',
        },
        {
          id: 'decide',
          title: 'Monolith, modular monolith or services?',
          mode: 'report',
          learn: [
            'A **monolith** is one deployable unit. A **modular monolith** is still one process, but with clear internal modules. **Microservices** run as separate processes, scale and deploy independently, and talk over the network.',
            'Distribution buys flexibility with complexity: latency, partial failure, data consistency and much more to operate. No style is better in general; requirements and team decide.',
          ],
          example: { code: '                     monolith   modular monolith   services\nbug crashes R1       all down   all down           R1 down, rest runs\nscale only R1        no         no                 yes\noperations effort    low        low                high', file: 'three styles, three situations' },
          task: 'Decide for this hospital: 300 patients, a burst between 7:00 and 8:00, three developers.',
          fields: [
            { id: 'crash', type: 'select', label: 'A bug crashes the rule engine. In which style do submissions keep working?', options: [{ v: 'mono', t: 'monolith' }, { v: 'mod', t: 'modular monolith' }, { v: 'svc', t: 'services' }] },
            { id: 'choice', type: 'select', label: 'Your architecture for version 1', options: [{ v: 'modq', t: 'modular monolith plus a durable queue in front of the rule engine' }, { v: 'svc', t: 'seven microservices, one per component' }, { v: 'mono', t: 'one monolith without internal module boundaries' }] },
            { id: 'why', type: 'choice', multi: true, label: 'Which reasons support your choice?', options: [{ v: 'team', t: 'three developers must operate it: low operations effort' }, { v: 'peak', t: 'the queue absorbs the 7:00 to 8:00 burst (NFR1)' }, { v: 'modern', t: 'microservices are the modern standard' }, { v: 'eu', t: 'EU hosting (C1) requires separate services' }] },
          ],
          verify: v => {
            const why = picked(v.why);
            if (v.crash !== 'svc') return { ok: false, partial: true, msg: 'Monolith and modular monolith run in one process: a crash takes everything down. Modularity is a property of the code, isolation of the runtime.' };
            if (v.choice === 'svc') return { ok: false, partial: true, msg: 'Seven services, seven deployments, networking and monitoring are a lot to operate for three developers, and 300 patients need no independent scaling. Services pay off for real, measured needs.' };
            if (v.choice === 'mono') return { ok: false, partial: true, msg: 'A monolith works, but without module boundaries it becomes hard to change and impossible to split later. And without a queue, the burst hits the rule engine directly.' };
            if (why.includes('modern')) return { ok: false, partial: true, msg: '“Modern” is not a requirement. Justify with requirement IDs and the team, not with fashion.' };
            if (why.includes('eu')) return { ok: false, partial: true, msg: 'Where the system runs (C1) says nothing about how many processes it has. A modular monolith can run in an EU data centre just as well.' };
            if (!why.includes('team') || !why.includes('peak')) return { ok: false, partial: true, msg: 'Name both reasons: the team’s operations effort and the morning burst (NFR1).' };
            return { ok: true, msg: 'A reasonable choice, justified by the team and NFR1. It is not automatically sufficient: a load test of the morning burst and failure tests must confirm it. The rule engine can be split off later if a real need appears.' };
          },
          hints: ['One process means one fate.', 'Which style keeps operations small while still absorbing the burst?'],
          solution: 'crash: services · version 1: modular monolith plus a durable queue · reasons: team of three, morning burst (NFR1)',
          success: 'Architecture chosen.',
        },
        {
          id: 'partial',
          title: 'A timeout tells you less than you think',
          mode: 'report',
          learn: [
            'Inside one process a call returns, or everything crashes together. Over a network there is a third outcome: **no answer**. The request may be lost, the server may have crashed, or it may have stored the data and only the reply got lost.',
            'This is **partial failure**: parts fail independently, and the caller cannot tell what happened. Coping strategies are Week 11.',
          ],
          example: { code: 'request lost before the API     → not stored\nAPI crashed before INSERT       → not stored\nAPI stored, reply lost          → stored\n                       the tablet sees: timeout, three times', file: 'three causes, one symptom' },
          task: 'The tablet sends Jonas Berg’s morning values and gets no answer within 15 s.',
          figure: TIMEOUT,
          figureCaption: 'What really happened. The tablet only sees the timeout.',
          fields: [
            { id: 'know', type: 'select', label: 'What does the tablet know about the submission?', options: [{ v: 'unknown', t: 'It cannot know whether it was stored' }, { v: 'no', t: 'It was not stored' }, { v: 'yes', t: 'It was stored' }] },
            { id: 'do', type: 'select', label: 'What should the tablet do?', options: [{ v: 'retry', t: 'keep the values and send them again later, marked with the same submission ID' }, { v: 'fail', t: 'delete the values and ask Jonas to measure again' }, { v: 'saved', t: 'show “saved”, it was probably stored' }] },
            { id: 'dup', type: 'select', label: 'If the API does not recognise a repeated submission, the retry …', options: [{ v: 'twice', t: 'stores the values twice' }, { v: 'safe', t: 'is harmless' }, { v: 'lost', t: 'loses the first values' }] },
          ],
          verify: v => {
            if (v.know !== 'unknown') return { ok: false, partial: true, msg: 'In the figure the data **was** stored, yet the tablet saw the same timeout as for a lost request. From the tablet’s view both are possible.' };
            if (v.do === 'saved') return { ok: false, partial: true, msg: '“Probably” is not enough for NFR2. The tablet must not claim success it has not seen.' };
            if (v.do === 'fail') return { ok: false, partial: true, msg: 'Deleting valid values risks losing them, and Jonas measured already. Keep them until a 201 arrives.' };
            if (v.dup !== 'twice') return { ok: false, partial: true, msg: 'In the figure the first attempt was stored. A second, unrecognised attempt is stored again: a duplicate weight that may distort the trend.' };
            return { ok: true, msg: 'Exactly the dilemma of partial failure: without a retry data may be lost, with a naive retry it may be duplicated. Marking each submission with an ID so that the API can ignore repeats (idempotency) is one of the Week 11 tools.' };
          },
          hints: ['Look at the figure: was the data stored? Did the tablet see that?', 'A retry repeats the same POST.'],
          solution: 'know: cannot know · do: keep and send again later with the same submission ID · without recognition: stored twice',
          success: 'Partial failure understood.',
        },
      ],
      quiz: [
        {
          q: 'Which statement about a modular monolith is right?',
          options: [
            { t: 'It is one deployment with clear internal modules; a crash in one module still stops all of them', correct: true, why: 'Modules are a code structure; they share the process at runtime.' },
            { t: 'Each module runs in its own process', why: 'Then it would be a set of services.' },
            { t: 'It is always the best architecture', why: 'It is often a sensible start; whether it suffices is checked against the requirements.' },
          ],
        },
        {
          review: 'Review from chapter 4',
          q: 'Why may the API answer 201 only after the database confirmed the INSERT?',
          options: [
            { t: '201 promises that the data is stored; otherwise a failed INSERT would be confirmed as saved', correct: true, why: 'Order of messages is a reliability decision (NFR2).' },
            { t: 'Because HTTP forbids early answers', why: 'HTTP allows the server to answer whenever it wants.' },
            { t: 'Because the database must send the 201 itself', why: 'The API sends the 201; it should do so only after the database confirmed.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'comm',
      title: 'Communication: wait, or send and continue',
      minutes: 15,
      goal: 'Choose synchronous or asynchronous communication, compute what a synchronous chain does to availability, run a message queue through a morning, and name what a queue does not guarantee.',
      steps: [
        {
          id: 'choose',
          title: 'Synchronous or asynchronous?',
          mode: 'report',
          learn: [
            '**Synchronous**: the caller waits for the answer, like a phone call. **Asynchronous**: the sender hands over a message and continues, like a text message; a **queue** holds it until a consumer takes it.',
            'Rule of thumb: synchronous when the caller needs the result to continue; asynchronous when it does not, or when the work is slow, bursty or the receiver may be down.',
          ],
          example: { code: 'login check of the nurse     synchronous   she cannot continue without it\nnightly quality report       asynchronous  nobody waits for it', file: 'two decisions' },
          task: 'Decide for six connections of the telemonitoring system.',
          fields: LINKS.map(l => ({ id: l.id, type: 'select', label: l.label, options: [{ v: 'sync', t: 'synchronous' }, { v: 'async', t: 'asynchronous' }] })),
          verify: v => {
            const wrong = LINKS.filter(l => v[l.id] !== l.want);
            if (!wrong.length) return { ok: true, msg: 'Each choice follows one question: does someone need the result right now? Where nobody waits, asynchrony decouples the parts in time.' };
            const l = wrong[0];
            return { ok: false, partial: wrong.length < 3, msg: `${l.label.split(':')[0]}: ${l.want === 'sync' ? 'synchronous' : 'asynchronous'}. ${l.why}` };
          },
          hints: ['For each connection ask: is someone waiting for the result?', 'Three are synchronous, three asynchronous.'],
          solution: 'tablet → API sync · API → DB sync · API → rule engine async · rule engine → worklist async · nurse opens worklist sync · adapter → EHR async',
          success: 'Connections decided.',
        },
        {
          id: 'availability',
          title: 'What a synchronous chain costs',
          mode: 'report',
          learn: [
            'If a submission needs several components one after the other, it succeeds only if **all** of them work. Under assumptions, their availabilities **multiply**: 99 % × 99 % ≈ 98 %.',
            'The product rule is a first estimate. Shared servers, replicas or retries change the picture.',
          ],
          example: { code: 'API 99.9 %  ×  Database 99.5 %\n= 0.999 × 0.995 = 0.994  →  99.4 %', file: 'two components in a chain', note: 'Illustrative availabilities.' },
          task: 'Design A lets the API wait for the rule engine (99.0 %). Design B stores, answers 201 and sends an event. Use API 99.9 % and database 99.5 %.',
          fields: [
            { id: 'a', type: 'number', label: 'Availability of a submission in design A (API, database, rule engine)', unit: '%' },
            { id: 'b', type: 'number', label: 'Availability of a submission in design B (API, database)', unit: '%' },
            { id: 'assume', type: 'choice', multi: true, label: 'Which assumptions does the multiplication make?', options: ASSUME.map(({ v, t }) => ({ v, t })) },
          ],
          verify: (v, ctx) => {
            const pct = x => ctx.number(String(x == null ? '' : x).replace(/\s*%\s*$/, ''));
            const a = pct(v.a), b = pct(v.b);
            if (a == null || b == null) return { ok: false, msg: 'Enter both availabilities as numbers in percent, for example 97.5.' };
            if (Math.abs(a - 98.41) > 0.06) return { ok: false, partial: true, msg: a > 99 ? 'In design A the rule engine joins the chain: multiply all three, 0.999 × 0.995 × 0.990.' : 'Multiply the three as fractions: 0.999 × 0.995 × 0.990 ≈ 0.984, so about 98.4 %.' };
            if (Math.abs(b - 99.40) > 0.06) return { ok: false, partial: true, msg: 'In design B only API and database are needed for the submission: 0.999 × 0.995 ≈ 0.994, about 99.4 %.' };
            const got = picked(v.assume);
            if (got.includes('same')) return { ok: false, partial: true, msg: 'On one shared server the components would tend to fail **together**. That violates independence, one of the assumptions of the product rule.' };
            if (!same(got, ['all', 'indep', 'noredund'])) return { ok: false, partial: true, msg: 'The product rule needs three assumptions: every submission needs every component, failures are independent, and nothing (redundancy, retries) hides a failure.' };
            return { ok: true, msg: 'Design A ≈ 98.4 %, design B ≈ 99.4 %: about 139 versus 53 hours per year in which submissions fail. Taking the rule engine out of the synchronous chain helps, but only under the stated assumptions.' };
          },
          hints: ['Write the percentages as fractions and multiply: 0.999 × 0.995 × 0.990.', 'Design B leaves out the rule engine.'],
          solution: 'A: 0.999 × 0.995 × 0.990 ≈ 98.41 %\nB: 0.999 × 0.995 ≈ 99.40 %\nassumptions: all needed, independent failures, no redundancy or retry',
          success: 'Availability computed.',
        },
        {
          id: 'queue',
          title: 'Run the queue through a morning',
          mode: 'queue',
          queue: QCFG,
          learn: [
            'A **message queue** sits between a **producer** (the API) and a **consumer** (the rule engine). It absorbs bursts and lets the consumer be down for a while: the events wait.',
            'A queue cannot fix a permanent shortage: if fewer events leave than arrive, it grows until it is full. And an **in-memory** queue loses everything on a restart; only a **durable** queue writes events to disk.',
          ],
          example: { code: 'arrive 12 per second, process 10 per second\n→ the queue grows by 2 per second, 7,200 per hour', file: 'a permanent shortage', note: 'Remember Lecture 3: producer and consumer with a bounded buffer.' },
          task: 'Simulate a morning: absorb the **morning peak**, survive **one broker restart without losing an event**, and finish with an **empty queue** and nothing rejected. Then check your run.',
          verify: st => {
            if (st.lost > 0) return { ok: false, msg: `${st.lost} events were lost in a broker restart: the queue kept them in memory only. Start over and make the queue durable before you restart it.` };
            if (st.rejected > 0) return { ok: false, msg: `${st.rejected} measurements were rejected because the queue was full (capacity ${st.cap}). The analysis was too slow or stopped for too long. Start over and keep it running fast enough.` };
            if (!st.peaks) return { ok: false, partial: true, msg: 'The morning peak is missing: add the burst of 150 submissions once.' };
            if (!st.restarts) return { ok: false, partial: true, msg: 'Restart the broker once to see what survives.' };
            if (st.q > 0) return { ok: false, partial: true, msg: `${st.q} events are still waiting. Let the analysis catch up: run more seconds, or make it faster.` };
            return { ok: true, msg: `Morning survived: ${st.processed} events processed, none lost, none rejected, the largest backlog was ${st.maxQ}. The queue absorbed the burst and the durable setting carried the events through the restart. It still cannot guarantee everything, as the next step shows.` };
          },
          hints: ['Tick “durable queue” before you restart the broker.', 'With 8 arriving and 10 processed per second, the queue shrinks by 2 per second; at 15 per second by 7.'],
          solution: 'durable queue on · Morning peak · Restart the broker · Analysis speed 15 per second · Run 10 seconds three times (until 0 waiting) · Check my run',
          solutionNote: 'One possible run. Other orders work too, as long as the queue is durable at the restart, never full, and empty at the end.',
          success: 'Morning simulated.',
        },
        {
          id: 'limits',
          title: 'What a queue does not guarantee',
          mode: 'report',
          learn: [
            'Asynchrony solves a timing problem, not a reliability problem. Most queues deliver **at least once**, so duplicates happen; **ordering** is not guaranteed with several consumers; **exactly once** is not guaranteed end to end.',
            'Even a durable, monitored queue leaves a gap: the API writes to the database **and** publishes to the queue, two systems without a shared transaction.',
          ],
          example: { code: 'INSERT ok   →   crash   →   (event never published)\nstored: yes     flag: never     noticed: no', file: 'the gap between database and queue', note: 'Solutions such as the outbox pattern, retries and idempotency follow in Week 11.' },
          task: 'The queue is durable and monitored. What can **still** go wrong?',
          fields: [{ id: 'risks', type: 'choice', multi: true, label: 'Select every real risk', options: RISKS.map(({ v, t }) => ({ v, t })) }],
          verify: v => {
            const got = picked(v.risks);
            if (got.includes('restart')) return { ok: false, msg: 'Durable means written to disk: the events survive a broker restart. You saw that in the simulation.' };
            const missing = RISKS.filter(r => r.ok && !got.includes(r.v));
            if (!missing.length) return { ok: true, msg: 'All three: a lost event between database and queue, duplicates from at-least-once delivery, and changed order. End-to-end reliability is a property of the whole chain, not of one component. Week 11 brings the tools.' };
            return { ok: false, partial: true, msg: `Not yet complete. “${missing[0].t}”: ${missing[0].why}.` };
          },
          hints: ['Think of the moments before the queue, inside the consumer, and with two consumers.', 'Three of the four are real risks.'],
          solution: 'gap between database and queue · duplicates (at least once) · changed order',
          success: 'Limits named.',
        },
      ],
      quiz: [
        {
          q: 'Analysis is down for 20 minutes. Design A waits for it, design B uses a durable queue. What do patients notice?',
          options: [
            { t: 'In A their submissions fail; in B they are saved and the flags come later', correct: true, why: 'The queue decouples submission from analysis in time. The price: flags are delayed, and a growing queue must be noticed by monitoring.' },
            { t: 'Nothing in either design', why: 'In A the submission waits for the analysis and fails with it.' },
            { t: 'In B their submissions are lost', why: 'A durable queue keeps the events until the analysis is back.' },
          ],
        },
        {
          review: 'Review from chapter 5',
          q: 'Why is a timeout harder to handle over a network than a failed function call in one process?',
          options: [
            { t: 'The caller cannot tell whether the request was carried out', correct: true, why: 'Lost request, crashed server and lost reply look the same: partial failure.' },
            { t: 'Networks are always slower than function calls', why: 'They are slower, but the real problem is the uncertainty.' },
            { t: 'Timeouts never happen in one process', why: 'The difference is that in one process caller and callee fail together.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 7
    {
      id: 'review',
      title: 'Design review: one requirement, every view',
      minutes: 10,
      goal: 'Follow NFR2 through requirements, BPMN, sequence diagram, components and communication, the way an architect reviews a design.',
      steps: [
        {
          id: 'nfr',
          title: 'Where is NFR2 guaranteed?',
          mode: 'report',
          learn: [
            'Your views describe **one** system. A good review picks an important requirement and asks, view by view: **where is this guaranteed?** If no view can answer, the design has a gap.',
            'NFR2 says: nothing that the tablet showed as saved is lost.',
          ],
          example: { code: 'NFR3 (access only for programme staff, logged)\n  sequence:   the API checks the token before reading\n  components: the worklist writes the access log', file: 'the same review for NFR3' },
          task: 'For each view, pick the element that carries NFR2.',
          fields: [
            { id: 'bpmn', type: 'select', label: 'BPMN', options: [{ v: 'repeat', t: 'incomplete data leads to “Ask to repeat”, no path ends silently' }, { v: 'and', t: 'a parallel gateway for informing and documenting' }, { v: 'lane', t: 'a separate lane for the cardiologist' }] },
            { id: 'seq', type: 'select', label: 'Sequence diagram', options: [{ v: 'after', t: '201 only after the database answered ok' }, { v: 'early', t: '201 as soon as the POST arrives' }, { v: 'event', t: 'the event before the INSERT' }] },
            { id: 'comp', type: 'select', label: 'Components', options: [{ v: 'buffer', t: 'the tablet keeps a submission until it receives 201' }, { v: 'ehr', t: 'the EHR adapter' }, { v: 'list', t: 'the worklist’s access log' }] },
            { id: 'comm', type: 'select', label: 'Communication', options: [{ v: 'durable', t: 'a durable, monitored queue, plus a safe hand-over from database to queue (Week 11)' }, { v: 'async', t: 'asynchronous messaging, which is reliable by itself' }, { v: 'sync', t: 'making every connection synchronous' }] },
          ],
          verify: v => {
            if (v.bpmn !== 'repeat') return { ok: false, partial: true, msg: 'In the process, NFR2 means: no path ends without anybody noticing. The explicit “Ask to repeat” path does that.' };
            if (v.seq !== 'after') return { ok: false, partial: true, msg: 'Chapter 4: 201 is a promise. It must come after the database confirmed.' };
            if (v.comp !== 'buffer') return { ok: false, partial: true, msg: 'Chapter 5: when the network fails, only the tablet still has the data. It must keep it until the 201 arrives.' };
            if (v.comm === 'async') return { ok: false, partial: true, msg: 'Chapter 6: asynchrony alone guarantees nothing.' };
            if (v.comm !== 'durable') return { ok: false, partial: true, msg: 'Making everything synchronous would chain the availabilities again (chapter 6) and still not close the gap between database and queue.' };
            return { ok: true, msg: 'NFR2 is carried by every view: a process path, a message order, a component responsibility and a communication property. Where a view could not answer, for example the hand-over from database to queue, you know what Week 11 has to solve.' };
          },
          hints: ['Go back through chapters 2 to 5: each one had a step about not losing data.', 'In communication, asynchrony alone is not enough.'],
          solution: 'BPMN: Ask to repeat · sequence: 201 after ok · components: tablet keeps until 201 · communication: durable, monitored queue + safe hand-over',
          success: 'Design reviewed.',
        },
      ],
      quiz: [
        {
          q: 'A new requirement arrives: “Patients get a reminder at 9:00 if they have not measured yet.” Which view do you change first?',
          options: [
            { t: 'The BPMN model: a timer event and a new path for the patient', correct: true, why: 'First the process (when, who, what), then interactions and components follow.' },
            { t: 'The component diagram: add a reminder microservice', why: 'Jumping to a solution. Perhaps an existing component can send the reminder.' },
            { t: 'None, it is a small feature', why: 'Even small features change behaviour that patients and nurses must agree on.' },
          ],
        },
        {
          review: 'Review from chapter 6',
          q: 'Which statement about a durable, monitored queue is right?',
          options: [
            { t: 'It keeps events through restarts, but an event can still be lost before it reaches the queue, and duplicates are possible', correct: true, why: 'Reliability is a property of the whole chain. The gap and duplicates are Week 11 topics.' },
            { t: 'It guarantees exactly-once processing', why: 'Most queues deliver at least once; exactly once needs careful processing design.' },
            { t: 'It makes the monitoring unnecessary', why: 'A growing queue fails quietly; somebody has to watch it.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['Functional requirement', 'what the system does (FR1 submit in one session)'],
    ['Non-functional requirement', 'how well: performance, availability, security; measurable and testable'],
    ['Constraint', 'given, not chosen: law, contract (EU hosting here), existing systems'],
    ['Traceability', 'every design element points to a requirement ID, every requirement to a test'],
    ['Scrum', 'sprints; Product Owner orders the backlog, Developers decide how, Scrum Master enables'],
    ['User story, acceptance criterion', 'As a … I want … so that …; Given/When/Then makes it testable'],
    ['Definition of Done', 'quality every increment meets; the place for NFRs such as access logging'],
    ['BPMN pool / lane', 'participant / role inside a participant; message flows only between pools'],
    ['Exclusive / parallel gateway', '× exactly one path · + all paths, the join waits for all'],
    ['Sequence diagram', 'lifelines, time downwards; filled head sync, open head async, dashed reply; alt = alternatives'],
    ['Cohesion / coupling', 'related things together / few, stable dependencies between components'],
    ['Monolith / modular monolith / services', 'one unit / one unit with modules / separate processes over the network'],
    ['Partial failure', 'a timeout does not say whether the request was carried out'],
    ['Synchronous / asynchronous', 'the caller waits / the sender continues; a queue holds the message'],
    ['Durable queue', 'survives restarts; still at least once, no ordering guarantee, gap before the queue'],
  ],

  done: {
    plain: true,
    lead: 'You classified and sharpened requirements and traced decisions to their IDs, assigned Scrum’s accountabilities and wrote a testable user story, completed and tested a BPMN model, read and ordered a sequence diagram, chose an architecture for a small team, saw what a timeout hides, computed the cost of a synchronous chain, ran a queue through a morning, and reviewed one requirement through every view.',
    columns: ['Concept', 'In one line'],
    recap: [
      '**Requirements** first: functional, non-functional and constraints, measurable and with IDs. EU-only hosting was a contract here, not a GDPR rule.',
      '**Scrum** turns requirements into user stories with testable acceptance criteria, built in short sprints; NFRs live in the Definition of Done. Regulation and risk management stay in every sprint.',
      '**BPMN** models the work: pools and lanes, events, tasks, exclusive and parallel gateways, sequence and message flows. Every path ends.',
      '**UML sequence diagrams** model the messages: 201 only after the database confirmed; alt for alternatives.',
      '**Architecture**: one responsibility per component, low coupling. A modular monolith with a queue was a reasonable choice for this team, to be confirmed by tests.',
      '**Distribution** brings partial failure: a timeout leaves the caller uncertain.',
      '**Asynchrony** decouples in time. A durable queue survives restarts, but end-to-end reliability needs more: Week 11. Next week: how to run the same components consistently on other computers.',
    ],
  },
};
})();
