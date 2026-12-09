/*
 * Content for Practical 11 · Asking the database (Pillar III, week 3).
 *
 * Rendered by the same engine as the other practicals (course-app.js). Follows Lecture 11:
 * why databases, tables and keys, SQL (SELECT, WHERE, ORDER BY, JOIN, LEFT JOIN, GROUP BY,
 * HAVING), changing data safely, transactions, retries, and vector search with its limits.
 *
 * This practical needs no Linux. Its SQL steps (mode 'sql') run in the teaching SQL engine of
 * Lecture 11 (assets/sql-engine.js, loaded by the page because docs/practical-11.md says
 * `engine: sql-engine`) on a fresh copy of the synthetic teaching database for every run.
 * Every result shown in the examples was produced by that engine. The engine is a small
 * interpreter of a SQL subset, not PostgreSQL; the lecture's practical runs the same data in
 * PostgreSQL. All patients, clinicians, values and documents are fictional; "above 120 bpm is
 * flagged" is a teaching rule, not clinical guidance.
 */
(() => {
  // ---------------------------------------------------------------- tiny SVG kit (author content only)
  const K = { ink: '#15232a', mut: '#53646a', line: '#b5c4c0', acc: '#2547a8', ok: '#17724b', warn: '#8f5100', red: '#b3261e', head: '#eef2f1' };
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-label="${esc(label)}" font-family="Atkinson Hyperlegible, Segoe UI, sans-serif">${body}</svg>`;
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12.5}" text-anchor="${o.anchor || 'start'}" font-weight="${o.weight || 400}" fill="${o.fill || K.ink}"${o.mono ? ' font-family="JetBrains Mono, monospace"' : ''}>${esc(s)}</text>`;
  function entity(x, y, name, cols, o = {}) {
    const w = o.w || 170, rh = 20, hh = 26, h = hh + cols.length * rh + 8;
    let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="${o.col || K.ink}" stroke-width="1.6"/>`;
    g += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="${o.col || K.ink}"/><rect x="${x}" y="${y + hh - 8}" width="${w}" height="8" fill="${o.col || K.ink}"/>`;
    g += T(x + 10, y + 18, name, { size: 13, weight: 700, fill: '#fff', mono: true });
    cols.forEach((c, i) => {
      const key = c.startsWith('PK ') ? 'PK' : c.startsWith('FK ') ? 'FK' : '';
      const name2 = key ? c.slice(3) : c;
      g += T(x + 10, y + hh + 15 + i * rh, key || '', { size: 10, weight: 700, fill: key === 'PK' ? K.warn : K.acc });
      g += T(x + 36, y + hh + 15 + i * rh, name2, { size: 12, mono: true, weight: key === 'PK' ? 700 : 400 });
    });
    return g;
  }
  const rel = (x1, y1, x2, y2, l1, l2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K.mut}" stroke-width="1.5" fill="none"/>` + T(x1 + (x2 > x1 ? 6 : -6), y1 - 6, l1, { size: 12, weight: 700, fill: K.mut, anchor: x2 > x1 ? 'start' : 'end' }) + T(x2 + (x2 > x1 ? -6 : 6), y2 - 6, l2, { size: 12, weight: 700, fill: K.mut, anchor: x2 > x1 ? 'end' : 'start' });
  const ERD = svg(760, 260, 'Entity-relationship diagram of the teaching database: patients, measurements, alerts, clinicians and the care_team table between patients and clinicians',
    entity(20, 20, 'patients', ['PK patient_id', 'name', 'birth_year', 'ward']) +
    entity(300, 20, 'measurements', ['PK measurement_id', 'FK patient_id', 'heart_rate', 'measured_at', 'flagged'], { w: 190, col: K.acc }) +
    entity(570, 20, 'alerts', ['PK alert_id', 'FK measurement_id', 'status', 'FK acknowledged_by'], { w: 175, col: K.red }) +
    entity(20, 160, 'care_team', ['PK FK patient_id', 'PK FK clinician_id'], { w: 170, col: K.mut }) +
    entity(570, 160, 'clinicians', ['PK clinician_id', 'name', 'role'], { w: 175, col: K.ok }) +
    rel(190, 60, 300, 60, '1', 'n') + rel(490, 60, 570, 60, '1', '0..1') +
    rel(105, 128, 105, 160, '', '') + T(112, 150, '1 : n', { size: 11, fill: K.mut }) +
    rel(190, 200, 570, 200, 'n', '1') + T(380, 222, 'many patients ↔ many clinicians (n : m) through care_team', { size: 11, fill: K.mut, anchor: 'middle' }) +
    `<path d="M657 160 L657 118" stroke="${K.mut}" stroke-width="1.5" stroke-dasharray="5 4"/>` + T(664, 142, 'acknowledged_by', { size: 10.5, fill: K.mut }));
  const JOINFIG = svg(720, 190, 'An inner join keeps only patients with a partner row in measurements; a left join also keeps Karim Haddad with NULL in the measurement columns',
    T(20, 22, 'patients', { weight: 700, mono: true }) + T(250, 22, 'measurements', { weight: 700, mono: true }) + T(500, 22, 'LEFT JOIN result (excerpt)', { weight: 700 }) +
    ['P001 Mara Weber', 'P002 Aylin Demir', 'P005 Karim Haddad'].map((t, i) => `<rect x="20" y="${34 + i * 44}" width="170" height="32" rx="6" fill="#fff" stroke="${i === 2 ? K.warn : K.line}" stroke-width="1.5"/>` + T(30, 55 + i * 44, t, { mono: true, size: 11.5 })).join('') +
    ['1 P001 72', '2 P002 88', '6 P002 131'].map((t, i) => `<rect x="250" y="${34 + i * 44}" width="170" height="32" rx="6" fill="#fff" stroke="${K.line}" stroke-width="1.5"/>` + T(260, 55 + i * 44, t, { mono: true, size: 11.5 })).join('') +
    `<path d="M190 50 L250 50 M190 94 L250 94 M190 94 L250 138" stroke="${K.acc}" stroke-width="1.6"/>` +
    ['Mara Weber   72', 'Aylin Demir  88', 'Aylin Demir 131', 'Karim Haddad NULL'].map((t, i) => T(500, 52 + i * 34, t, { mono: true, size: 12, fill: i === 3 ? K.warn : K.ink })).join('') +
    T(190, 178, 'P005 has no partner row: an inner join drops it, a left join keeps it.', { size: 11.5, fill: K.mut }));

  // ---------------------------------------------------------------- SQL checking helpers
  const E = () => window.ITS4DH_SQL;
  const runSql = sql => E().SQ.DB(E().DATA).run(sql);
  const cell = v => v == null ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 10) / 10) : typeof v === 'boolean' ? (v ? 't' : 'f') : String(v);
  const table = r => r.rows.map(row => r.names.map(n => cell(row[n])));
  const lastRows = res => [...res].reverse().find(r => r.type === 'rows');
  const firstError = res => res.find(r => r.type === 'error');
  const key = row => row.join('\u0001');
  const errorHelp = e => {
    const m = e.msg.replace(/^ERROR:\s+/, '');
    if (/does not exist/.test(m)) return `The engine says: ${m}. Check the spelling against the table list above.`;
    if (/syntax error/.test(m)) return `The engine says: ${m}. Look for a missing comma, quote or keyword just before that point.`;
    if (/must appear in the GROUP BY/.test(m)) return `The engine says: ${m}. Every column in SELECT must be grouped or inside an aggregate such as COUNT or MAX.`;
    return `The engine says: ${m}${e.detail ? ' (' + e.detail + ')' : ''}.`;
  };
  /*
   * Compare the student's result with the result of the model query on the same data.
   * o.ordered: the order matters (the task asked for an ORDER BY); o.what: wording for rows.
   */
  function sameAs(res, model, o = {}) {
    const err = firstError(res);
    if (err && !o.allowError) return { ok: false, msg: errorHelp(err) };
    const mine = lastRows(res), want = lastRows(runSql(model));
    if (!mine) return { ok: false, msg: 'Your statement ran, but it returned no table. A question to the database starts with SELECT.' };
    const a = table(mine), b = table(want);
    if (mine.names.length !== want.names.length)
      return { ok: false, partial: true, msg: `Your table has ${mine.names.length} column${mine.names.length === 1 ? '' : 's'} (${mine.names.join(', ')}); the task asks for ${want.names.length}: ${o.cols || want.names.join(', ')}.` };
    if (a.length !== b.length) {
      const more = a.length > b.length;
      return { ok: false, partial: true, msg: `${a.length} row${a.length === 1 ? '' : 's'}, but ${b.length} ${o.what || 'rows'} answer the question. ` + (more ? (o.tooMany || 'A condition is missing or too wide.') : (o.tooFew || 'A condition is too strict.')) };
    }
    const sa = a.map(key).sort(), sb = b.map(key).sort();
    if (sa.join('\n') !== sb.join('\n')) return { ok: false, partial: true, msg: o.different || 'The number of rows is right, but some values differ. Compare your columns with the task: same columns, same order?' };
    if (o.ordered && a.map(key).join('\n') !== b.map(key).join('\n')) return { ok: false, partial: true, msg: `The right rows, in the wrong order. ${o.orderHint || 'Add ORDER BY.'} Without ORDER BY, SQL promises no order at all.` };
    return { ok: true, msg: o.ok || 'Same result as the model query.' };
  };
  const text = res => (res.sql || '').replace(/\s+/g, ' ').trim();

  // ---------------------------------------------------------------- report-step data
  const ANOMALIES = [
    { id: 'a1', label: 'Aylin Demir moves to ward TM-B. In one big table her ward appears in 5 rows; someone changes only 4.', want: 'update' },
    { id: 'a2', label: 'A new patient is admitted but has not measured anything yet. The big table has no row to put her in.', want: 'insert' },
    { id: 'a3', label: 'The only measurement of a patient is deleted as a duplicate, and with it her name and ward disappear.', want: 'delete' },
  ];
  const AN_OPTS = [{ v: 'update', t: 'update anomaly' }, { v: 'insert', t: 'insertion anomaly' }, { v: 'delete', t: 'deletion anomaly' }];
  const KEYQ = [
    { id: 'pk', label: 'Which column identifies one measurement?', options: [{ v: 'mid', t: 'measurements.measurement_id (primary key)' }, { v: 'pid', t: 'measurements.patient_id' }, { v: 'time', t: 'measurements.measured_at' }], want: 'mid' },
    { id: 'fk', label: 'What does measurements.patient_id do?', options: [{ v: 'fk', t: 'it is a foreign key: it must name an existing patient' }, { v: 'pk', t: 'it is the primary key of measurements' }, { v: 'copy', t: 'it copies the patient’s name into every row' }], want: 'fk' },
    { id: 'card', label: 'Patients and clinicians: one patient has several clinicians, one clinician several patients. How is that stored?', options: [{ v: 'nm', t: 'n : m, in the extra table care_team with two foreign keys' }, { v: 'col', t: 'a column clinician_id in patients' }, { v: 'list', t: 'a comma-separated list of clinicians in each patient row' }], want: 'nm' },
  ];

window.PRACTICAL = {
  id: 'its4dh-p11',
  course: 'IT Systems for Digital Health Experts',
  title: 'Asking the database',
  number: 'Practical 11',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'sql-lab',

  intro: {
    lead: 'The monitoring system of the last weeks stores every heart-rate value in a database. Today you ask that database questions yourself: you read its tables and keys, write SQL that filters, joins and groups, change data and take the change back, and find out what a vector search finds and what it misses.',
    steps: [
      ['Read', 'a short explanation and one example query with its real result.'],
      ['Write', 'SQL in the page. It runs at once on the teaching database in your browser.'],
      ['Check', 'your result against the question. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'This practical needs **no Linux and no installation**: your SQL runs in the teaching SQL engine of Lecture 11, on a fresh copy of the synthetic teaching data for every run. It is a small interpreter of a SQL subset, **not PostgreSQL**; in the lecture’s practical the same data live in PostgreSQL. All patients and values are fictional, and “above 120 bpm is flagged” is a teaching rule, not clinical guidance. Your progress is saved in this browser only.',
    figure: ERD,
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'model',
      title: 'Tables, keys and relationships',
      minutes: 12,
      goal: 'Explain why one big table causes anomalies, and read primary keys, foreign keys and cardinalities in the teaching database.',
      steps: [
        {
          id: 'anomalies',
          title: 'What goes wrong in one big table',
          mode: 'report',
          learn: [
            'If every measurement row repeats the patient’s name and ward, the same fact is stored many times. That **redundancy** causes three kinds of **anomalies**: an update changes only some copies, a new patient cannot be stored without a measurement, deleting a row deletes facts about the patient.',
            'Splitting the data into tables, one per kind of thing, stores each fact once.',
          ],
          example: { code: 'measurement_id | patient_id | name        | ward | heart_rate\n             2 | P002       | Aylin Demir | TM-A |         88\n             6 | P002       | Aylin Demir | TM-A |        131\n            10 | P002       | Aylin Demir | TM-A |         95', file: 'one big table: name and ward repeated in every row' },
          task: 'Name the anomaly in each situation.',
          fields: ANOMALIES.map(a => ({ id: a.id, type: 'select', label: a.label, options: AN_OPTS })),
          verify: v => {
            const wrong = ANOMALIES.filter(a => v[a.id] !== a.want);
            if (!wrong.length) return { ok: true, msg: 'All three right. In the split design, the ward is stored once in patients, a patient can exist without measurements, and deleting a measurement leaves the patient untouched.' };
            const w = wrong[0];
            const why = { update: 'one fact, many copies, some changed: an update anomaly', insert: 'a fact cannot be stored without an unrelated one: an insertion anomaly', delete: 'removing one fact removes another: a deletion anomaly' };
            return { ok: false, partial: wrong.length < 3, msg: `Situation ${ANOMALIES.indexOf(w) + 1}: ${why[w.want]}.` };
          },
          hints: ['Ask for each case: is something changed, added or removed?', 'Changed in only some copies → update; cannot be added → insertion; lost together → deletion.'],
          solution: '1 update anomaly · 2 insertion anomaly · 3 deletion anomaly',
          success: 'Anomalies named.',
        },
        {
          id: 'keys',
          title: 'Read the keys',
          mode: 'report',
          learn: [
            'A **primary key** identifies one row; it is unique and never empty. A **foreign key** is a column that must contain the primary key of a row in another table, so the database refuses a measurement for a patient who does not exist.',
            'Cardinality says how many rows belong together: one patient, **many** measurements (1 : n). Many patients and many clinicians (n : m) need a table in between.',
          ],
          example: { figure: ERD, caption: 'The teaching database. PK primary key, FK foreign key; numbers at the lines are cardinalities.' },
          task: 'Answer three questions about the diagram.',
          fields: KEYQ.map(q => ({ id: q.id, type: 'choice', label: q.label, options: q.options })),
          verify: v => {
            for (const q of KEYQ) if (v[q.id] !== q.want) {
              const msg = { pk: 'A patient has many measurements, and two can share a time. Only measurement_id is unique per row.', fk: 'patient_id in measurements points to patients: a foreign key. The name stays in patients only.', card: 'A column or a list in patients cannot hold many clinicians cleanly. The n : m relationship gets its own table, care_team, with one row per pair.' }[q.id];
              return { ok: false, partial: true, msg };
            }
            return { ok: true, msg: 'Right. The foreign keys are rules the database itself enforces: in chapter 4 you will see it refuse a measurement for a patient P009 who does not exist.' };
          },
          hints: ['PK = unique per row; FK = points to a PK elsewhere.', 'n : m needs a table in between.'],
          solution: 'measurement_id · foreign key to patients · n : m through care_team',
          success: 'Keys read.',
        },
      ],
      quiz: [
        {
          q: 'When is a plain CSV file still the right choice?',
          options: [
            { t: 'A one-off export of anonymised values that one program reads once', correct: true, why: 'Nobody else writes, nothing must stay consistent over time: a file is enough.' },
            { t: 'The worklist ten nurses update during a shift', why: 'Shared, concurrent changes with rules: exactly what a database management system adds.' },
            { t: 'All measurements, queried every five seconds by the dashboard', why: 'Shared, growing and constantly queried: a database.' },
          ],
        },
        {
          q: 'Why must every table have a primary key?',
          options: [
            { t: 'So that every row can be identified and referenced without ambiguity', correct: true, why: 'Foreign keys, updates and deletes all need to name exactly one row.' },
            { t: 'Because SQL cannot sort without it', why: 'ORDER BY works on any column.' },
            { t: 'To make the table smaller on disk', why: 'Keys are about identity and integrity, not size.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'select',
      title: 'First questions: SELECT, WHERE, ORDER BY',
      minutes: 15,
      goal: 'Ask a table questions with SELECT, WHERE and ORDER BY, limit the answer, and find empty values with IS NULL.',
      steps: [
        {
          id: 'where',
          title: 'Filter and sort',
          mode: 'sql',
          learn: [
            '**SELECT** names the columns, **FROM** the table, **WHERE** keeps only rows for which a condition is true, **ORDER BY** sorts. Text values stand in single quotes: `\'P002\'`.',
            'SQL describes **what** you want, not how to find it: the database decides how. Without ORDER BY, the order of the rows is not guaranteed.',
          ],
          example: { code: "SELECT measured_at, heart_rate\nFROM measurements\nWHERE patient_id = 'P003'\nORDER BY heart_rate DESC\nLIMIT 2;\n\n     measured_at     | heart_rate\n---------------------+------------\n 2026-12-08 12:50:00 |         68\n 2026-12-07 19:40:00 |         66\n(2 rows)", file: 'one patient, sorted by value', note: 'DESC sorts from high to low; LIMIT is explained in the next step.' },
          task: 'Show **measured_at** and **heart_rate** of patient **P002** for all values **above 100**, the **newest first**.',
          rows: 5,
          verify: res => sameAs(res, "SELECT measured_at, heart_rate FROM measurements WHERE patient_id = 'P002' AND heart_rate > 100 ORDER BY measured_at DESC", {
            ordered: true, cols: 'measured_at, heart_rate', what: 'values of P002 above 100',
            tooMany: 'Both conditions must hold at the same time: combine them with AND.', tooFew: 'Check the number: above 100, not above 120.',
            orderHint: 'Newest first means ORDER BY measured_at DESC.',
            ok: 'Three values above 100: 118, 142 and 131 bpm, newest first. Two of them are also above the teaching threshold of 120 and are flagged.' }),
          hints: ['Two conditions in one WHERE: `patient_id = \'P002\' AND heart_rate > 100`.', 'Newest first: `ORDER BY measured_at DESC`.'],
          solution: "SELECT measured_at, heart_rate\nFROM measurements\nWHERE patient_id = 'P002' AND heart_rate > 100\nORDER BY measured_at DESC;",
          success: 'Filtered and sorted.',
        },
        {
          id: 'limit',
          title: 'Only the two newest',
          mode: 'sql',
          learn: [
            '**LIMIT n** keeps the first n rows of the sorted result. It only makes sense after ORDER BY: “the two newest” needs a defined order first.',
            'A column of type boolean can stand alone as a condition: `WHERE flagged` keeps rows where flagged is true.',
          ],
          example: { code: "SELECT patient_id, heart_rate\nFROM measurements\nORDER BY heart_rate\nLIMIT 1;\n\n patient_id | heart_rate\n------------+------------\n P003       |         61\n(1 row)", file: 'the lowest value of all' },
          task: 'Show **measured_at** and **heart_rate** of the **two newest flagged** measurements.',
          verify: res => sameAs(res, 'SELECT measured_at, heart_rate FROM measurements WHERE flagged ORDER BY measured_at DESC LIMIT 2', {
            ordered: true, cols: 'measured_at, heart_rate', what: 'measurements',
            tooMany: 'Keep only flagged rows (WHERE flagged) and only two of them (LIMIT 2).', orderHint: 'The newest first: ORDER BY measured_at DESC, then LIMIT 2.',
            different: 'Two rows, but not the two newest flagged ones. Sort by measured_at DESC before LIMIT.',
            ok: '142 bpm on 8 December and 127 bpm on 7 December: the newest flagged values. Without ORDER BY, LIMIT 2 would return any two rows.' }),
          hints: ['`WHERE flagged`', '`ORDER BY measured_at DESC LIMIT 2`'],
          solution: 'SELECT measured_at, heart_rate\nFROM measurements\nWHERE flagged\nORDER BY measured_at DESC\nLIMIT 2;',
          success: 'Limited.',
        },
        {
          id: 'null',
          title: 'Find what is missing',
          mode: 'sql',
          learn: [
            '**NULL** means “unknown” or “not there”. A comparison with NULL is neither true nor false, so `WHERE x = NULL` keeps **no** row. To find empty values, write **IS NULL**; to exclude them, **IS NOT NULL**.',
            'In the alerts table, acknowledged_by is NULL as long as no clinician has acknowledged the alert.',
          ],
          example: { code: "SELECT alert_id, acknowledged_by\nFROM alerts\nWHERE acknowledged_by IS NOT NULL;\n\n alert_id | acknowledged_by\n----------+-----------------\n        1 | C01\n        2 | C01\n(2 rows)", file: 'alerts that someone acknowledged' },
          task: 'Show **alert_id** and **measurement_id** of all alerts that **nobody has acknowledged** yet. Use the column acknowledged_by.',
          verify: res => {
            const mine = lastRows(res);
            if (!firstError(res) && mine && !mine.rows.length && /=\s*NULL/i.test(text(res)))
              return { ok: false, partial: true, msg: '`= NULL` is never true: NULL means unknown, and “unknown equals unknown” is unknown too. Write `IS NULL`.' };
            return sameAs(res, 'SELECT alert_id, measurement_id FROM alerts WHERE acknowledged_by IS NULL', { cols: 'alert_id, measurement_id', what: 'open alert', tooMany: 'Keep only rows where acknowledged_by IS NULL.', ok: 'One open alert: number 3, for measurement 14 (P002, 142 bpm). That is the worklist entry a nurse still has to handle.' });
          },
          hints: ['Not `= NULL`.', '`WHERE acknowledged_by IS NULL`'],
          solution: 'SELECT alert_id, measurement_id\nFROM alerts\nWHERE acknowledged_by IS NULL;',
          success: 'Missing value found.',
        },
      ],
      quiz: [
        {
          q: 'A query has no ORDER BY. In which order are the rows returned?',
          options: [
            { t: 'In no guaranteed order; it can change between runs or versions', correct: true, why: 'The database may return rows in any order unless ORDER BY says otherwise.' },
            { t: 'In the order they were inserted', why: 'Often it looks like that on small tables, but nothing promises it.' },
            { t: 'Sorted by the primary key', why: 'Only if you ask for it with ORDER BY.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'You run `INSERT … VALUES (21, \'P009\', …)` but no patient P009 exists. What happens in a database with a foreign key on patient_id?',
          options: [
            { t: 'The database refuses the row: the foreign key would point nowhere', correct: true, why: 'Integrity rules are enforced by the database, whichever program sends the row.' },
            { t: 'It stores the row and creates patient P009', why: 'A foreign key never creates rows; it only checks them.' },
            { t: 'It stores the row with patient_id NULL', why: 'It refuses the statement instead (you will see the message in chapter 4).' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'join',
      title: 'Combining tables: JOIN',
      minutes: 16,
      goal: 'Combine tables with JOIN … ON, keep rows without a partner with LEFT JOIN, and follow an n : m relationship through two joins.',
      steps: [
        {
          id: 'inner',
          title: 'Names instead of IDs',
          mode: 'sql',
          learn: [
            'A **JOIN** puts rows of two tables side by side when a condition holds, usually “foreign key equals primary key”: `JOIN patients p ON p.patient_id = m.patient_id`. Short **aliases** such as m and p keep queries readable.',
            'Without ON, every row is combined with every row: 5 patients × 20 measurements = 100 rows of nonsense.',
          ],
          example: { code: "SELECT p.name, m.heart_rate\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nWHERE m.heart_rate < 65;\n\n    name    | heart_rate\n------------+------------\n Jonas Berg |         64\n Jonas Berg |         61\n Jonas Berg |         63\n(3 rows)", file: 'low values with the patient’s name' },
          task: 'Show **name**, **heart_rate** and **measured_at** of every **flagged** measurement, the **oldest first**.',
          verify: res => sameAs(res, 'SELECT p.name, m.heart_rate, m.measured_at FROM measurements m JOIN patients p ON p.patient_id = m.patient_id WHERE m.flagged ORDER BY m.measured_at', {
            ordered: true, cols: 'name, heart_rate, measured_at', what: 'flagged measurements',
            tooMany: 'Are you missing `ON p.patient_id = m.patient_id`, or the condition `WHERE m.flagged`?', orderHint: 'Oldest first: ORDER BY m.measured_at.',
            ok: 'Three flagged values: Aylin Demir twice, Lea Fischer once. The names come from patients, the values from measurements, matched by the key.' }),
          hints: ['`FROM measurements m JOIN patients p ON p.patient_id = m.patient_id`', '`WHERE m.flagged ORDER BY m.measured_at`'],
          solution: 'SELECT p.name, m.heart_rate, m.measured_at\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nWHERE m.flagged\nORDER BY m.measured_at;',
          success: 'Joined.',
        },
        {
          id: 'left',
          title: 'Who has sent nothing?',
          mode: 'sql',
          learn: [
            'An inner join silently drops rows without a partner. A **LEFT JOIN** keeps every row of the left table and fills the columns of the right table with **NULL** where no partner exists.',
            'That makes it the tool for “who has no …?”: keep the rows where the right side IS NULL.',
          ],
          example: { figure: JOINFIG, caption: 'Karim Haddad (P005) has no measurements. Only the left join keeps him.' },
          task: 'Show the **name** of every patient who has **no measurement at all**.',
          verify: res => {
            const mine = lastRows(res);
            if (!firstError(res) && mine && !mine.rows.length && /\bJOIN\b/i.test(text(res)) && !/LEFT/i.test(text(res)))
              return { ok: false, partial: true, msg: 'An inner join keeps only patients that have a measurement, so it can never find the one without. Use LEFT JOIN.' };
            return sameAs(res, 'SELECT p.name FROM patients p LEFT JOIN measurements m ON m.patient_id = p.patient_id WHERE m.measurement_id IS NULL', {
              cols: 'name', what: 'patient', tooMany: 'Keep only rows where the measurement side is empty: `WHERE m.measurement_id IS NULL`.',
              ok: 'Karim Haddad. This is the nurses’ wish from Lecture 9, “show me who sent nothing”: a question an inner join would silently answer with nobody.' });
          },
          hints: ['Start from patients: `FROM patients p LEFT JOIN measurements m ON m.patient_id = p.patient_id`.', 'Then `WHERE m.measurement_id IS NULL`.'],
          solution: 'SELECT p.name\nFROM patients p\nLEFT JOIN measurements m ON m.patient_id = p.patient_id\nWHERE m.measurement_id IS NULL;',
          success: 'The missing patient found.',
        },
        {
          id: 'nm',
          title: 'Follow the care team',
          mode: 'sql',
          learn: [
            'An n : m relationship is stored in a table in between: **care_team** has one row per pair of patient and clinician. To get from a clinician to her patients, join **twice**: clinicians → care_team → patients.',
            'Each join follows one foreign key. Write them one after the other.',
          ],
          example: { code: "SELECT c.name\nFROM care_team ct\nJOIN clinicians c ON c.clinician_id = ct.clinician_id\nWHERE ct.patient_id = 'P001';\n\n   name\n-----------\n Dr. Lang\n K. Okafor\n(2 rows)", file: 'the clinicians of one patient' },
          task: 'Show the **name** of every patient in the care team of nurse **K. Okafor**, in **alphabetical order**.',
          verify: res => sameAs(res, "SELECT p.name FROM care_team ct JOIN patients p ON p.patient_id = ct.patient_id JOIN clinicians c ON c.clinician_id = ct.clinician_id WHERE c.name = 'K. Okafor' ORDER BY p.name", {
            ordered: true, cols: 'name (of the patient)', what: 'patients',
            tooMany: 'Did you filter for the clinician `WHERE c.name = \'K. Okafor\'`?', orderHint: 'Alphabetical: ORDER BY p.name.',
            different: 'Check that you show the patients’ names (p.name), not the clinician’s.',
            ok: 'Aylin Demir, Karim Haddad and Mara Weber. The same question decides in Lecture 12 which patients the MCP server lets nurse Okafor see.' }),
          hints: ['`FROM care_team ct JOIN patients p ON … JOIN clinicians c ON …`', "`WHERE c.name = 'K. Okafor' ORDER BY p.name`"],
          solution: "SELECT p.name\nFROM care_team ct\nJOIN patients p ON p.patient_id = ct.patient_id\nJOIN clinicians c ON c.clinician_id = ct.clinician_id\nWHERE c.name = 'K. Okafor'\nORDER BY p.name;",
          success: 'Two joins followed.',
        },
      ],
      quiz: [
        {
          q: 'There are 5 patients and 20 measurements; P005 has none. How many rows does `patients p LEFT JOIN measurements m ON m.patient_id = p.patient_id` produce?',
          options: [
            { t: '21', correct: true, why: '20 matched rows plus one row for P005 with NULL measurement columns.' },
            { t: '20', why: 'That is the inner join.' },
            { t: '100', why: 'That would be the join without any condition.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: '`WHERE acknowledged_by = NULL` returns no row. Why?',
          options: [
            { t: 'A comparison with NULL is unknown, never true; IS NULL is needed', correct: true, why: 'SQL uses three-valued logic: true, false, unknown.' },
            { t: 'There are no open alerts', why: 'There is one: alert 3. The comparison is the problem.' },
            { t: 'NULL must be written in quotes', why: "'NULL' in quotes would be the text NULL, a different thing." },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'group',
      title: 'Counting and grouping',
      minutes: 13,
      goal: 'Summarise rows with COUNT, AVG and MAX, form groups with GROUP BY, and filter groups with HAVING.',
      steps: [
        {
          id: 'count',
          title: 'One row per patient',
          mode: 'sql',
          learn: [
            '**GROUP BY** collects rows with the same value into one group; **aggregates** such as COUNT(*), AVG, MIN and MAX turn each group into one number. Every column in SELECT must either be grouped or inside an aggregate.',
            'COUNT(*) counts rows; COUNT(column) counts only values that are not NULL.',
          ],
          example: { code: "SELECT ward, COUNT(*) AS patients\nFROM patients\nGROUP BY ward\nORDER BY ward;\n\n ward | patients\n------+----------\n TM-A |        3\n TM-B |        2\n(2 rows)", file: 'patients per ward' },
          task: 'For every patient_id in measurements show **patient_id**, the **number** of measurements and the **highest** heart rate, ordered by patient_id.',
          verify: res => sameAs(res, 'SELECT patient_id, COUNT(*) AS n, MAX(heart_rate) AS max_hr FROM measurements GROUP BY patient_id ORDER BY patient_id', {
            ordered: true, cols: 'patient_id, number of measurements, highest heart rate', what: 'groups',
            tooMany: 'Without GROUP BY patient_id you get one row per measurement.', tooFew: 'Without GROUP BY, COUNT(*) summarises the whole table into one row.',
            ok: 'Four groups of 5 values each; the maxima 142 (P002) and 127 (P004) are the flagged ones. P005 is missing because it has no rows in measurements: a LEFT JOIN from patients would show it with 0.' }),
          hints: ['`SELECT patient_id, COUNT(*), MAX(heart_rate) FROM measurements`', '`GROUP BY patient_id ORDER BY patient_id`'],
          solution: 'SELECT patient_id, COUNT(*) AS n, MAX(heart_rate) AS max_hr\nFROM measurements\nGROUP BY patient_id\nORDER BY patient_id;',
          success: 'Grouped.',
        },
        {
          id: 'having',
          title: 'Filter the groups',
          mode: 'sql',
          learn: [
            '**WHERE** filters single rows **before** grouping and cannot use aggregates. **HAVING** filters whole groups **after** grouping: `HAVING AVG(heart_rate) > 80`.',
            'ROUND(x, 1) rounds a value to one decimal place, which keeps averages readable.',
          ],
          example: { code: "SELECT patient_id, MIN(heart_rate) AS lowest\nFROM measurements\nGROUP BY patient_id\nHAVING MIN(heart_rate) < 70;\n\n patient_id | lowest\n------------+--------\n P003       |     61\n(1 row)", file: 'patients whose lowest value is below 70' },
          task: 'Show **patient_id** and the **average heart rate rounded to one decimal** for every patient whose average is **above 80**, ordered by patient_id.',
          verify: res => {
            const err = firstError(res);
            if (err && /aggregate|WHERE/i.test(err.msg) && /WHERE[^;]*AVG/i.test(text(res)))
              return { ok: false, partial: true, msg: 'WHERE works on single rows before grouping, so it cannot use AVG. A condition on the group belongs into HAVING.' };
            return sameAs(res, 'SELECT patient_id, ROUND(AVG(heart_rate), 1) AS avg_hr FROM measurements GROUP BY patient_id HAVING AVG(heart_rate) > 80 ORDER BY patient_id', {
              ordered: true, cols: 'patient_id, average heart rate', what: 'patients',
              tooMany: 'Keep only the groups whose average is above 80: HAVING AVG(heart_rate) > 80.',
              orderHint: 'ORDER BY patient_id.',
              ok: 'P002 with 114.8 and P004 with 91.0. An average hides single peaks: P004 is above 80 mainly because of one value of 127.' });
          },
          hints: ['`GROUP BY patient_id` first, then `HAVING AVG(heart_rate) > 80`.', '`ROUND(AVG(heart_rate), 1)` in SELECT.'],
          solution: 'SELECT patient_id, ROUND(AVG(heart_rate), 1) AS avg_hr\nFROM measurements\nGROUP BY patient_id\nHAVING AVG(heart_rate) > 80\nORDER BY patient_id;',
          success: 'Groups filtered.',
        },
        {
          id: 'ward',
          title: 'Flagged values per ward',
          mode: 'sql',
          learn: [
            'JOIN and GROUP BY work together: first the join puts the ward next to each measurement, then WHERE keeps the flagged rows, then GROUP BY counts per ward.',
            'The database runs the clauses in this logical order: FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT. That explains why WHERE cannot use an aggregate.',
          ],
          example: { code: "SELECT p.ward, COUNT(*) AS measurements\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nGROUP BY p.ward\nORDER BY p.ward;\n\n ward | measurements\n------+--------------\n TM-A |           10\n TM-B |           10\n(2 rows)", file: 'measurements per ward' },
          task: 'Show **ward** and the **number of flagged measurements** per ward, ordered by ward.',
          verify: res => sameAs(res, 'SELECT p.ward, COUNT(*) AS flagged FROM measurements m JOIN patients p ON p.patient_id = m.patient_id WHERE m.flagged GROUP BY p.ward ORDER BY p.ward', {
            ordered: true, cols: 'ward, number of flagged measurements', what: 'wards',
            different: 'Two wards, but the counts differ. Did you keep only flagged rows (WHERE m.flagged) before grouping?',
            orderHint: 'ORDER BY p.ward.',
            ok: 'TM-A 2, TM-B 1. This is the kind of number a ward dashboard shows, computed in the database instead of in the browser.' }),
          hints: ['Join measurements and patients, then `WHERE m.flagged`.', '`GROUP BY p.ward ORDER BY p.ward`'],
          solution: 'SELECT p.ward, COUNT(*) AS flagged\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nWHERE m.flagged\nGROUP BY p.ward\nORDER BY p.ward;',
          success: 'Joined and grouped.',
        },
      ],
      quiz: [
        {
          q: 'Why may `WHERE AVG(heart_rate) > 80` not be written?',
          options: [
            { t: 'WHERE filters single rows before the groups exist; group conditions go into HAVING', correct: true, why: 'Logical order: FROM, WHERE, GROUP BY, HAVING, SELECT.' },
            { t: 'AVG only works with ROUND', why: 'AVG works on its own; ROUND only formats.' },
            { t: 'Averages cannot be compared with numbers', why: 'They can, in HAVING.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'You want every patient with the number of their measurements, Karim Haddad with 0 included. Which join?',
          options: [
            { t: 'patients LEFT JOIN measurements, counting COUNT(m.measurement_id)', correct: true, why: 'The left join keeps Karim; COUNT(column) counts his NULL as 0.' },
            { t: 'patients JOIN measurements with COUNT(*)', why: 'The inner join drops Karim before counting.' },
            { t: 'No join, COUNT(*) FROM patients', why: 'That counts patients, not measurements.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'change',
      title: 'Changing data safely',
      minutes: 18,
      goal: 'Insert, update and delete rows, see the database enforce its rules, undo changes with a transaction, and make a repeated request harmless.',
      steps: [
        {
          id: 'insert',
          title: 'The database checks the rules',
          mode: 'sql',
          learn: [
            '**INSERT INTO** table (columns) **VALUES** (…) adds a row. Before storing it, the database checks every rule: primary key unique, required columns not NULL, foreign keys pointing to existing rows. If one rule fails, nothing is stored.',
            'Several statements can be run at once, separated by semicolons. In this page each run starts from a fresh copy of the data.',
          ],
          example: { code: "INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged)\nVALUES (21, 'P009', 75, '2026-12-08 13:00', false);\n\nERROR:  insert or update on table \"measurements\" violates foreign key\n        constraint \"measurements_patient_id_fkey\"\nKey (patient_id)=(P009) is not present in table \"patients\".", file: 'a patient who does not exist', note: 'Line breaks added for readability.' },
          task: 'Store measurement **21** for patient **P005**: 75 bpm at `2026-12-08 13:00`, not flagged. In the same run, **show patient_id and heart_rate of all measurements of P005**.',
          rows: 7,
          verify: res => {
            const err = firstError(res);
            if (err) return { ok: false, msg: errorHelp(err) + (/foreign key/.test(err.msg) ? ' Use P005, a patient that exists.' : /duplicate key/.test(err.msg) ? ' measurement_id must be new: 21.' : '') };
            if (!res.some(r => r.type === 'msg' && /^INSERT 0 1/.test(r.msg))) return { ok: false, partial: true, msg: 'No row was inserted. Start with INSERT INTO measurements (…) VALUES (…);' };
            return sameAs(res, "INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (21, 'P005', 75, '2026-12-08 13:00', false); SELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005'", {
              cols: 'patient_id, heart_rate', what: 'measurement of P005', different: 'The row should have patient P005 and 75 bpm. Check the values in VALUES.',
              ok: 'INSERT 0 1, and Karim Haddad now has his first value. The same statement with P009 is refused by the database itself, whichever program sends it.' });
          },
          hints: ["`INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (21, 'P005', 75, '2026-12-08 13:00', false);`", "Then `SELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005';`"],
          solution: "INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged)\nVALUES (21, 'P005', 75, '2026-12-08 13:00', false);\nSELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005';",
          success: 'Row stored, rules checked.',
        },
        {
          id: 'rollback',
          title: 'All or nothing: a transaction',
          mode: 'sql',
          learn: [
            'A **transaction** groups statements: **BEGIN** starts it, **COMMIT** makes all changes permanent, **ROLLBACK** undoes all of them. Others never see half a change (**atomicity**).',
            'Try it on alerts: delete inside a transaction, look, and take it back.',
          ],
          example: { code: "DELETE FROM measurements WHERE measurement_id = 14;\n\nERROR:  update or delete on table \"measurements\" violates foreign key\n        constraint \"alerts_measurement_id_fkey\" on table \"alerts\"\nKey (measurement_id)=(14) is still referenced from table \"alerts\".", file: 'a measurement an alert still points to', note: 'Line breaks added. The rule protects the open alert.' },
          task: 'In one run: **BEGIN**, delete all alerts with status `acknowledged`, **count** the alerts, **ROLLBACK**, count again.',
          rows: 7,
          verify: res => {
            const err = firstError(res);
            if (err) return { ok: false, msg: errorHelp(err) };
            const msgs = res.filter(r => r.type === 'msg').map(r => r.msg.trim());
            const counts = res.filter(r => r.type === 'rows' && r.rows.length === 1 && r.names.length === 1).map(r => Number(Object.values(r.rows[0])[0]));
            if (!msgs.includes('BEGIN')) return { ok: false, partial: true, msg: 'Start the transaction with BEGIN; before the DELETE.' };
            if (!msgs.some(m => /^DELETE 2/.test(m))) return { ok: false, partial: true, msg: "The DELETE should remove the two acknowledged alerts: `DELETE FROM alerts WHERE status = 'acknowledged';`" };
            if (!msgs.includes('ROLLBACK')) return { ok: false, partial: true, msg: 'Undo the change with ROLLBACK; before the last count.' };
            if (counts.length < 2) return { ok: false, partial: true, msg: 'Count twice with `SELECT COUNT(*) FROM alerts;`: once before and once after ROLLBACK.' };
            if (counts[0] !== 1 || counts[counts.length - 1] !== 3) return { ok: false, partial: true, msg: `Your counts are ${counts.join(' and ')}. Inside the transaction 1 alert should remain, after ROLLBACK all 3 are back. Check the order of the statements.` };
            return { ok: true, msg: '1 inside the transaction, 3 after ROLLBACK. With COMMIT the deletion would have been permanent. A failed step in the middle of a transaction undoes all of it, so the data never end half changed.' };
          },
          hints: ["`BEGIN; DELETE FROM alerts WHERE status = 'acknowledged'; SELECT COUNT(*) FROM alerts;`", '`ROLLBACK; SELECT COUNT(*) FROM alerts;`'],
          solution: "BEGIN;\nDELETE FROM alerts WHERE status = 'acknowledged';\nSELECT COUNT(*) FROM alerts;\nROLLBACK;\nSELECT COUNT(*) FROM alerts;",
          success: 'Change undone.',
        },
        {
          id: 'retry',
          title: 'The same request twice',
          mode: 'sql',
          learn: [
            'Networks lose answers. If the app does not know whether the acknowledgement arrived, it sends it **again**. An operation is **idempotent** if repeating it does no further harm.',
            'Write the change so it only applies in the expected state: `… WHERE alert_id = 3 AND status = \'open\'`. The second run then changes **0** rows instead of overwriting someone else’s acknowledgement.',
          ],
          example: { code: "UPDATE alerts SET status = 'open' WHERE alert_id = 99;\n\nUPDATE 0", file: 'UPDATE reports how many rows it changed' },
          task: 'Let nurse **C02** acknowledge alert **3**: set status `acknowledged` and acknowledged_by `C02`, **only if it is still open**. Write the same UPDATE **twice** in one run, then show alert 3.',
          rows: 7,
          verify: res => {
            const err = firstError(res);
            if (err) return { ok: false, msg: errorHelp(err) };
            const ups = res.filter(r => r.type === 'msg' && /^UPDATE/.test(r.msg)).map(r => r.msg.trim());
            if (ups.length < 2) return { ok: false, partial: true, msg: 'Run the UPDATE twice, to simulate a retry after a lost answer.' };
            if (ups[0] !== 'UPDATE 1') return { ok: false, partial: true, msg: `The first UPDATE says “${ups[0]}”. It should change exactly alert 3: WHERE alert_id = 3 …` };
            if (ups[1] !== 'UPDATE 0') return { ok: false, partial: true, msg: 'The second UPDATE changed the row again. Add `AND status = \'open\'` to WHERE, so a repeat finds nothing left to do.' };
            return sameAs(res, "UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND status = 'open'; SELECT * FROM alerts WHERE alert_id = 3", {
              cols: 'alert_id, measurement_id, status, acknowledged_by (SELECT * is fine)', what: 'row',
              ok: 'UPDATE 1, then UPDATE 0. The retry is harmless, and if Dr. Lang had acknowledged the alert in between, his name would not be overwritten either.' });
          },
          hints: ["`UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND status = 'open';` twice", '`SELECT * FROM alerts WHERE alert_id = 3;`'],
          solution: "UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02'\n  WHERE alert_id = 3 AND status = 'open';\nUPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02'\n  WHERE alert_id = 3 AND status = 'open';\nSELECT * FROM alerts WHERE alert_id = 3;",
          success: 'Retry made harmless.',
        },
        {
          id: 'lost',
          title: 'Two nurses, one row',
          mode: 'report',
          learn: [
            'Two users read the same row, both change it in their app, both write it back: the second write silently replaces the first. This is a **lost update**.',
            'Remedies: change in the database relative to the current value (`SET … WHERE status = \'open\'`), lock the row inside a transaction, or check a version number and refuse stale writes.',
          ],
          example: { code: "10:00:00  Okafor reads alert 3: status open, note ''\n10:00:05  Brandt reads alert 3: status open, note ''\n10:00:20  Okafor writes: status acknowledged, note 'called patient'\n10:00:30  Brandt writes: status acknowledged, note 'sensor loose'", file: 'illustrative timeline (not run)' },
          task: 'Look at the timeline and answer.',
          fields: [
            { id: 'note', type: 'choice', label: 'Which note is stored in the end?', options: [{ v: 'brandt', t: '“sensor loose”: Okafor’s note is lost' }, { v: 'both', t: 'both notes' }, { v: 'okafor', t: '“called patient”, because it was written first' }] },
            { id: 'fix', type: 'choice', label: 'Which change prevents this?', options: [{ v: 'version', t: 'each write checks that the row is unchanged since it was read (version or status in WHERE) and is refused otherwise' }, { v: 'faster', t: 'a faster server' }, { v: 'index', t: 'an index on alert_id' }] },
          ],
          verify: v => {
            if (v.note !== 'brandt') return { ok: false, partial: v.fix === 'version', msg: 'Each write replaces the whole row with what that app read plus its own change. The last write wins: “sensor loose”. Okafor’s note disappears without any error.' };
            if (v.fix !== 'version') return { ok: false, partial: true, msg: 'Speed and indexes do not change the order of the writes. The write must notice that the row changed since it was read.' };
            return { ok: true, msg: 'Right. Brandt’s write would then find a changed row, get “UPDATE 0”, and her app could reload and show both notes. The database keeps the data correct only if the change is written to let it.' };
          },
          hints: ['Who writes last?', 'What must the second write check?'],
          solution: 'Stored: “sensor loose”, a lost update. Prevent it with a condition (version or status) in WHERE, or a lock inside a transaction.',
          success: 'Lost update understood.',
        },
      ],
      quiz: [
        {
          q: 'A transaction moves an alert to “acknowledged” and writes an audit row. The audit insert fails. What does the database guarantee after ROLLBACK?',
          options: [
            { t: 'Neither change is stored', correct: true, why: 'Atomicity: all or nothing.' },
            { t: 'The status change stays, only the audit row is missing', why: 'That half state is exactly what a transaction prevents.' },
            { t: 'The database repeats the insert until it works', why: 'It does not retry on its own; the application decides.' },
          ],
        },
        {
          review: 'Review from chapter 4',
          q: 'In which logical order are these clauses evaluated?',
          options: [
            { t: 'FROM/JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY', correct: true, why: 'That is why HAVING can use aggregates and WHERE cannot.' },
            { t: 'SELECT, FROM, WHERE, ORDER BY, GROUP BY', why: 'SELECT is written first but evaluated late.' },
            { t: 'In the order they are written', why: 'The written order and the logical order differ.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'vector',
      title: 'Search by meaning: vectors',
      minutes: 16,
      goal: 'Compare keyword search with vector search on the same documents, and explain why a near vector is not automatically a relevant answer.',
      steps: [
        {
          id: 'keyword',
          title: 'Searching for words',
          mode: 'sql',
          hideTables: [],
          learn: [
            'The table **documents** holds ten short patient information texts. A keyword search with **ILIKE** (case-insensitive) finds rows whose text contains the exact characters: `body ILIKE \'%chest pain%\'`. The % stands for any text.',
            'People rarely use the words the author used.',
          ],
          example: { code: "SELECT title FROM documents\nWHERE body ILIKE '%breath%';\n\n                title\n--------------------------------------\n Myocardial infarction: warning signs\n Inhaler technique in asthma\n COPD action plan for breathlessness\n(3 rows)", file: 'texts containing “breath”' },
          task: 'A patient types **heart attack**. Show the **title** of every document whose **body** contains “heart attack”.',
          verify: res => {
            const err = firstError(res);
            if (err) return { ok: false, msg: errorHelp(err) };
            const mine = lastRows(res);
            if (!mine) return { ok: false, msg: 'Write a SELECT on documents.' };
            if (!/ILIKE|LIKE/i.test(text(res)) || !/heart attack/i.test(text(res))) return { ok: false, partial: true, msg: "Search the body for the words: `WHERE body ILIKE '%heart attack%'`." };
            if (mine.rows.length) return { ok: false, partial: true, msg: `${mine.rows.length} rows: search for the whole phrase “heart attack”, not single words.` };
            return { ok: true, msg: '0 rows. The texts say “myocardial infarction” and “chest pain”, never “heart attack”. The right document exists, the words do not match.' };
          },
          hints: ['`SELECT title FROM documents`', "`WHERE body ILIKE '%heart attack%'`"],
          solution: "SELECT title FROM documents\nWHERE body ILIKE '%heart attack%';",
          success: 'Keyword search tried.',
        },
        {
          id: 'nearest',
          title: 'Searching for meaning',
          mode: 'sql',
          hideTables: [],
          learn: [
            'An **embedding** turns a text into a list of numbers (a **vector**) so that texts with similar meaning get nearby vectors. The **cosine distance** is 0 for the same direction and grows as meanings drift apart.',
            'Here the vectors are hand-made with 8 named dimensions; real models learn hundreds. The table **queries** holds the vector of each search phrase.',
          ],
          example: { code: "SELECT d.title,\n       ROUND(cosine_distance(d.embedding, q.embedding), 3) AS distance\nFROM documents d, queries q\nWHERE q.query_text = 'low blood sugar'\nORDER BY distance\nLIMIT 1;\n\n            title            | distance\n-----------------------------+----------\n Low blood sugar in diabetes |    0.000\n(1 row)", file: 'the nearest document to one query' },
          task: 'Show **title** and **distance** of the **three documents nearest** to the query **heart attack**, nearest first.',
          rows: 7,
          verify: res => sameAs(res, "SELECT d.title, ROUND(cosine_distance(d.embedding, q.embedding), 3) AS distance FROM documents d, queries q WHERE q.query_text = 'heart attack' ORDER BY distance LIMIT 3", {
            ordered: true, cols: 'title, distance', what: 'documents',
            tooMany: "Pick the query vector with `WHERE q.query_text = 'heart attack'` and keep the top three with `LIMIT 3`.",
            different: 'Three rows, but not the three nearest. Sort by the distance, smallest first, before LIMIT.',
            orderHint: 'Nearest first: ORDER BY distance (ascending).',
            ok: 'Myocardial infarction (0.018), Chest pain (0.038), Myocardial injury after surgery (0.069). No word matched, yet the right document comes first.' }),
          hints: ["`FROM documents d, queries q WHERE q.query_text = 'heart attack'`", '`ORDER BY cosine_distance(d.embedding, q.embedding) LIMIT 3`'],
          solution: "SELECT d.title,\n       ROUND(cosine_distance(d.embedding, q.embedding), 3) AS distance\nFROM documents d, queries q\nWHERE q.query_text = 'heart attack'\nORDER BY distance\nLIMIT 3;",
          success: 'Nearest neighbours found.',
        },
        {
          id: 'limits',
          title: 'Near is not the same as right',
          mode: 'report',
          learn: [
            'A vector search always returns the k nearest rows, even if none is relevant. “Myocardial injury after surgery” is close to “heart attack” in meaning, but it is a different condition.',
            'In health care, vector search finds **candidates**. A clinician, a rule or a distance threshold decides what is shown, and the source must stay visible.',
          ],
          example: { code: "query: 'watch not working', LIMIT 3\n\n                title                 | distance\n--------------------------------------+----------\n Wearable sensor shows no data        |    0.000\n Inhaler technique in asthma          |    0.940\n Myocardial infarction: warning signs |    1.000", file: 'result of the teaching engine' },
          task: 'Judge the results.',
          fields: [
            { id: 'third', type: 'choice', label: 'For “heart attack”, the third hit is “Myocardial injury after surgery”. Is it a correct answer for a patient with acute symptoms?', options: [{ v: 'no', t: 'No: similar words and meaning, but a different condition' }, { v: 'yes', t: 'Yes: its distance is small, so it is relevant' }] },
            { id: 'watch', type: 'choice', label: 'Why does “watch not working” return an asthma text at all?', options: [{ v: 'k', t: 'LIMIT 3 always returns three rows, however far they are' }, { v: 'bug', t: 'The engine has a bug' }, { v: 'sim', t: 'Asthma and wearables are similar topics' }] },
            { id: 'guard', type: 'choice', label: 'What makes a symptom search safer?', multi: true, options: [{ v: 'thr', t: 'a maximum distance, beyond which nothing is shown' }, { v: 'src', t: 'showing the source document with every hit' }, { v: 'hide', t: 'hiding the distance from the reader' }, { v: 'more', t: 'returning more hits so that something always matches' }] },
          ],
          verify: v => {
            if (v.third !== 'no') return { ok: false, partial: true, msg: 'A small distance means “similar”, not “correct”. Myocardial injury after surgery is a different situation from an acute heart attack.' };
            if (v.watch !== 'k') return { ok: false, partial: true, msg: 'Look at the distance: 0.940 is nearly unrelated. The search had to fill three places, so it took the next rows whatever their distance.' };
            const g = [...(v.guard || [])].sort().join(',');
            if (g !== 'src,thr') return { ok: false, partial: true, msg: 'Safer means: cut off far hits (threshold) and keep each hit traceable (source). Hiding the distance or adding hits does the opposite.' };
            return { ok: true, msg: 'Right. Lecture 12 builds on this: retrieval-augmented generation gives such hits to a language model, so their quality and their sources decide what the model says.' };
          },
          hints: ['Distance measures similarity, not truth.', 'LIMIT k always fills k places.'],
          solution: 'No, different condition · LIMIT 3 always fills three places · threshold and visible source',
          success: 'Limits named.',
        },
      ],
      quiz: [
        {
          q: 'Keyword search for “heart attack” finds nothing, vector search finds the right text. What made the difference?',
          options: [
            { t: 'Similar meanings have nearby vectors, even without shared words', correct: true, why: 'The embedding places “heart attack” near “myocardial infarction”.' },
            { t: 'Vector search reads the text more carefully', why: 'It compares numbers only; the meaning was encoded by the embedding.' },
            { t: 'ILIKE is broken for long texts', why: 'ILIKE worked correctly: the phrase is not in the texts.' },
          ],
        },
        {
          review: 'Review from chapter 5',
          q: 'An app sends “acknowledge alert 3” and gets no answer. Which statement makes a retry safe?',
          options: [
            { t: "UPDATE … WHERE alert_id = 3 AND status = 'open'", correct: true, why: 'The second run finds nothing to change: UPDATE 0.' },
            { t: 'UPDATE … WHERE alert_id = 3', why: 'A retry would overwrite whoever acknowledged in between.' },
            { t: "INSERT a new alert with status 'acknowledged'", why: 'Each retry would add another row.' },
          ],
        },
        {
          q: 'Which sentence about the teaching engine is correct?',
          options: [
            { t: 'It is a small SQL interpreter for this course; the real system uses PostgreSQL', correct: true, why: 'Same data, same queries, but not a full database system.' },
            { t: 'It is PostgreSQL compiled for the browser', why: 'No: a teaching engine with a SQL subset.' },
            { t: 'It sends your queries to a server', why: 'Everything runs in your browser.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['Table, key', 'one table per kind of thing; the primary key identifies a row, a foreign key points to another table'],
    ['SELECT … WHERE … ORDER BY', 'choose columns, keep rows, sort; without ORDER BY no order is promised'],
    ['IS NULL', 'finds missing values; = NULL is never true'],
    ['JOIN / LEFT JOIN', 'combine rows by key; LEFT JOIN keeps rows without a partner'],
    ['GROUP BY, HAVING', 'one row per group with aggregates; HAVING filters groups'],
    ['Constraint', 'a rule the database enforces itself, e.g. a foreign key'],
    ['Transaction', 'BEGIN … COMMIT or ROLLBACK: all changes or none'],
    ['Idempotent', 'repeating the request does no further harm (UPDATE 0)'],
    ['Lost update', 'the last write silently replaces another one'],
    ['Vector search', 'nearest embeddings; finds similar meaning, not guaranteed relevance'],
  ],

  done: {
    plain: true,
    lead: 'You read keys and relationships, filtered, joined and grouped the teaching data, saw the database refuse a row that breaks its rules, undid a deletion with ROLLBACK, made a retry harmless, and compared keyword search with vector search.',
    columns: ['Concept', 'In one line'],
    recap: [
      '**Tables and keys** store each fact once; primary and foreign keys are rules the database enforces, whichever program writes.',
      '**SQL** says what you want: SELECT, WHERE, ORDER BY, LIMIT. NULL is found with IS NULL, never with = NULL.',
      '**JOIN** combines tables by key; **LEFT JOIN** keeps rows without a partner, which is how you find patients who sent nothing.',
      '**GROUP BY** and aggregates summarise; **HAVING** filters groups, WHERE filters rows.',
      '**Transactions** make changes all or nothing; a condition in UPDATE makes retries harmless and prevents lost updates.',
      '**Vector search** finds similar meaning without shared words, but always returns k rows: near is not the same as right. Next week the database moves into the cloud and is reached by an AI assistant through MCP.',
    ],
  },
};
})();
