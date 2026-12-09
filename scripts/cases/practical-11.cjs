/*
 * Test cases for every exercise of Practical 11, shared by test_learning.cjs and
 * test_course_browser.cjs.
 *
 * SQL steps (mode 'sql'): answers are SQL strings. They run in the teaching SQL engine
 * (assets/sql-engine.js) on a fresh copy of the teaching data, and the page's verify() judges
 * the result. Report steps: answers as { fieldId: value }.
 */
module.exports = {
  saved: {},

  'model/anomalies': {
    wrong: [[{ a1: 'update', a2: 'delete', a3: 'insert' }, /insertion anomaly/], [{ a1: 'insert', a2: 'insert', a3: 'delete' }, /update anomaly/]],
    alts: [],
    model: { a1: 'update', a2: 'insert', a3: 'delete' },
  },
  'model/keys': {
    wrong: [[{ pk: 'pid', fk: 'fk', card: 'nm' }, /measurement_id is unique/], [{ pk: 'mid', fk: 'fk', card: 'list' }, /care_team/]],
    alts: [],
    model: { pk: 'mid', fk: 'fk', card: 'nm' },
  },
  'select/where': {
    wrong: [
      ["SELECT measured_at, heart_rate FROM measurements WHERE patient_id = 'P002' AND heart_rate > 100", /wrong order/],
      ["SELECT measured_at, heart_rate FROM measurements WHERE patient_id = 'P002' OR heart_rate > 100 ORDER BY measured_at DESC", /AND/],
      ["SELECT measured_at, heart_rate FROM measurements WHERE patient_id = 'P002' AND heart_rate > 120 ORDER BY measured_at DESC", /above 100/],
      ["SELECT * FROM measurements WHERE patient_id = 'P002' AND heart_rate > 100 ORDER BY measured_at DESC", /columns/],
      ["SELECT measured_at, heart_rate FROM measurement WHERE patient_id = 'P002'", /does not exist/],
    ],
    alts: ["select measured_at, heart_rate\nfrom measurements\nwhere heart_rate > 100 and patient_id = 'P002'\norder by measured_at desc;"],
    model: "SELECT measured_at, heart_rate\nFROM measurements\nWHERE patient_id = 'P002' AND heart_rate > 100\nORDER BY measured_at DESC;",
  },
  'select/limit': {
    wrong: [
      ['SELECT measured_at, heart_rate FROM measurements WHERE flagged LIMIT 2', /newest|ORDER BY/],
      ['SELECT measured_at, heart_rate FROM measurements ORDER BY measured_at DESC LIMIT 2', /not the two newest flagged|differ/],
      ['SELECT measured_at, heart_rate FROM measurements WHERE flagged ORDER BY measured_at DESC', /LIMIT 2/],
    ],
    alts: ['SELECT measured_at, heart_rate FROM measurements WHERE flagged = true ORDER BY measured_at DESC LIMIT 2;'],
    model: 'SELECT measured_at, heart_rate\nFROM measurements\nWHERE flagged\nORDER BY measured_at DESC\nLIMIT 2;',
  },
  'select/null': {
    wrong: [
      ['SELECT alert_id, measurement_id FROM alerts WHERE acknowledged_by = NULL', /IS NULL/],
      ['SELECT alert_id, measurement_id FROM alerts', /IS NULL/],
      ['SELECT alert_id FROM alerts WHERE acknowledged_by IS NULL', /columns?/],
    ],
    alts: ["SELECT alert_id, measurement_id FROM alerts WHERE status = 'open';"],
    model: 'SELECT alert_id, measurement_id\nFROM alerts\nWHERE acknowledged_by IS NULL;',
  },
  'join/inner': {
    wrong: [
      ['SELECT p.name, m.heart_rate, m.measured_at FROM measurements m, patients p WHERE m.flagged ORDER BY m.measured_at', /ON/],
      ['SELECT p.name, m.heart_rate, m.measured_at FROM measurements m JOIN patients p ON p.patient_id = m.patient_id WHERE m.flagged ORDER BY m.heart_rate', /wrong order/],
      ['SELECT name, heart_rate FROM measurements m JOIN patients p ON p.patient_id = m.patient_id WHERE flagged', /columns?/],
    ],
    alts: ['SELECT patients.name, measurements.heart_rate, measurements.measured_at FROM patients JOIN measurements ON measurements.patient_id = patients.patient_id WHERE measurements.flagged ORDER BY measurements.measured_at ASC;'],
    model: 'SELECT p.name, m.heart_rate, m.measured_at\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nWHERE m.flagged\nORDER BY m.measured_at;',
  },
  'join/left': {
    wrong: [
      ['SELECT p.name FROM patients p JOIN measurements m ON m.patient_id = p.patient_id WHERE m.measurement_id IS NULL', /LEFT JOIN/],
      ['SELECT p.name FROM patients p LEFT JOIN measurements m ON m.patient_id = p.patient_id', /IS NULL/],
    ],
    alts: ['SELECT p.name FROM patients p LEFT JOIN measurements m ON p.patient_id = m.patient_id WHERE m.patient_id IS NULL;'],
    model: 'SELECT p.name\nFROM patients p\nLEFT JOIN measurements m ON m.patient_id = p.patient_id\nWHERE m.measurement_id IS NULL;',
  },
  'join/nm': {
    wrong: [
      ["SELECT p.name FROM care_team ct JOIN patients p ON p.patient_id = ct.patient_id JOIN clinicians c ON c.clinician_id = ct.clinician_id WHERE c.name = 'K. Okafor'", /wrong order|Alphabetical/],
      ['SELECT p.name FROM care_team ct JOIN patients p ON p.patient_id = ct.patient_id ORDER BY p.name', /K\. Okafor/],
      ["SELECT c.name FROM care_team ct JOIN patients p ON p.patient_id = ct.patient_id JOIN clinicians c ON c.clinician_id = ct.clinician_id WHERE c.name = 'K. Okafor' ORDER BY c.name", /patients’ names|differ/],
    ],
    alts: ["SELECT p.name FROM clinicians c JOIN care_team ct ON ct.clinician_id = c.clinician_id JOIN patients p ON p.patient_id = ct.patient_id WHERE c.clinician_id = 'C02' ORDER BY p.name;"],
    model: "SELECT p.name\nFROM care_team ct\nJOIN patients p ON p.patient_id = ct.patient_id\nJOIN clinicians c ON c.clinician_id = ct.clinician_id\nWHERE c.name = 'K. Okafor'\nORDER BY p.name;",
  },
  'group/count': {
    wrong: [
      ['SELECT patient_id, COUNT(*), MAX(heart_rate) FROM measurements', /GROUP BY/],
      ['SELECT patient_id, heart_rate FROM measurements GROUP BY patient_id', /aggregate/],
      ['SELECT patient_id, COUNT(*), MAX(heart_rate) FROM measurements GROUP BY patient_id ORDER BY MAX(heart_rate) DESC', /wrong order/],
    ],
    alts: ['SELECT patient_id, COUNT(measurement_id) AS n, MAX(heart_rate) AS highest FROM measurements GROUP BY patient_id ORDER BY patient_id ASC;'],
    model: 'SELECT patient_id, COUNT(*) AS n, MAX(heart_rate) AS max_hr\nFROM measurements\nGROUP BY patient_id\nORDER BY patient_id;',
  },
  'group/having': {
    wrong: [
      ['SELECT patient_id, ROUND(AVG(heart_rate), 1) FROM measurements GROUP BY patient_id ORDER BY patient_id', /HAVING/],
      ['SELECT patient_id, ROUND(AVG(heart_rate), 1) FROM measurements WHERE AVG(heart_rate) > 80 GROUP BY patient_id', /HAVING|aggregate/],
      ['SELECT patient_id, ROUND(AVG(heart_rate), 1) FROM measurements GROUP BY patient_id HAVING AVG(heart_rate) > 100 ORDER BY patient_id', /too strict/],
    ],
    alts: ['SELECT patient_id, ROUND(AVG(heart_rate), 1) AS mean FROM measurements GROUP BY patient_id HAVING ROUND(AVG(heart_rate), 1) > 80 ORDER BY patient_id;'],
    model: 'SELECT patient_id, ROUND(AVG(heart_rate), 1) AS avg_hr\nFROM measurements\nGROUP BY patient_id\nHAVING AVG(heart_rate) > 80\nORDER BY patient_id;',
  },
  'group/ward': {
    wrong: [
      ['SELECT p.ward, COUNT(*) FROM measurements m JOIN patients p ON p.patient_id = m.patient_id GROUP BY p.ward ORDER BY p.ward', /WHERE m\.flagged/],
      ['SELECT p.ward, COUNT(*) FROM measurements m JOIN patients p ON p.patient_id = m.patient_id WHERE m.flagged GROUP BY p.ward ORDER BY p.ward DESC', /wrong order/],
    ],
    alts: ['SELECT p.ward, COUNT(m.measurement_id) FROM patients p JOIN measurements m ON m.patient_id = p.patient_id WHERE m.flagged = true GROUP BY p.ward ORDER BY p.ward;'],
    model: 'SELECT p.ward, COUNT(*) AS flagged\nFROM measurements m\nJOIN patients p ON p.patient_id = m.patient_id\nWHERE m.flagged\nGROUP BY p.ward\nORDER BY p.ward;',
  },
  'change/insert': {
    wrong: [
      ["INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (21, 'P009', 75, '2026-12-08 13:00', false);", /foreign key.*P005/],
      ["INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (14, 'P005', 75, '2026-12-08 13:00', false);", /duplicate key|21/],
      ["SELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005';", /No row was inserted/],
      ["INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged) VALUES (21, 'P005', 57, '2026-12-08 13:00', false); SELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005';", /values/],
    ],
    alts: ["insert into measurements values (21, 'P005', 75, '2026-12-08 13:00:00', false);\nselect patient_id, heart_rate from measurements where patient_id = 'P005';"],
    model: "INSERT INTO measurements (measurement_id, patient_id, heart_rate, measured_at, flagged)\nVALUES (21, 'P005', 75, '2026-12-08 13:00', false);\nSELECT patient_id, heart_rate FROM measurements WHERE patient_id = 'P005';",
  },
  'change/rollback': {
    wrong: [
      ["DELETE FROM alerts WHERE status = 'acknowledged'; SELECT COUNT(*) FROM alerts; ROLLBACK; SELECT COUNT(*) FROM alerts;", /BEGIN/],
      ["BEGIN; DELETE FROM alerts WHERE status = 'acknowledged'; SELECT COUNT(*) FROM alerts; COMMIT; SELECT COUNT(*) FROM alerts;", /ROLLBACK/],
      ["BEGIN; DELETE FROM alerts; SELECT COUNT(*) FROM alerts; ROLLBACK; SELECT COUNT(*) FROM alerts;", /two acknowledged/],
      ["BEGIN; DELETE FROM alerts WHERE status = 'acknowledged'; ROLLBACK; SELECT COUNT(*) FROM alerts;", /Count twice/],
    ],
    alts: ["begin;\ndelete from alerts where acknowledged_by = 'C01';\nselect count(*) from alerts;\nrollback;\nselect count(alert_id) from alerts;"],
    model: "BEGIN;\nDELETE FROM alerts WHERE status = 'acknowledged';\nSELECT COUNT(*) FROM alerts;\nROLLBACK;\nSELECT COUNT(*) FROM alerts;",
  },
  'change/retry': {
    wrong: [
      ["UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3; UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3; SELECT * FROM alerts WHERE alert_id = 3;", /AND status = 'open'/],
      ["UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND status = 'open'; SELECT * FROM alerts WHERE alert_id = 3;", /twice/],
      ["UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND status = 'acknowledged'; UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND status = 'acknowledged'; SELECT * FROM alerts WHERE alert_id = 3;", /exactly alert 3/],
    ],
    alts: ["UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND acknowledged_by IS NULL;\nUPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02' WHERE alert_id = 3 AND acknowledged_by IS NULL;\nSELECT alert_id, measurement_id, status, acknowledged_by FROM alerts WHERE alert_id = 3;"],
    model: "UPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02'\n  WHERE alert_id = 3 AND status = 'open';\nUPDATE alerts SET status = 'acknowledged', acknowledged_by = 'C02'\n  WHERE alert_id = 3 AND status = 'open';\nSELECT * FROM alerts WHERE alert_id = 3;",
  },
  'change/lost': {
    wrong: [[{ note: 'okafor', fix: 'version' }, /last write wins/], [{ note: 'brandt', fix: 'faster' }, /order of the writes/]],
    alts: [],
    model: { note: 'brandt', fix: 'version' },
  },
  'vector/keyword': {
    wrong: [
      ["SELECT title FROM documents WHERE body ILIKE '%heart%'", /whole phrase|heart attack/],
      ['SELECT title FROM documents', /ILIKE/],
      ["SELECT title FROM documents WHERE content ILIKE '%heart attack%'", /does not exist/],
    ],
    alts: ["SELECT title FROM documents WHERE body LIKE '%heart attack%';"],
    model: "SELECT title FROM documents\nWHERE body ILIKE '%heart attack%';",
  },
  'vector/nearest': {
    wrong: [
      ["SELECT d.title, cosine_distance(d.embedding, q.embedding) AS distance FROM documents d, queries q WHERE q.query_text = 'heart attack' ORDER BY distance DESC LIMIT 3", /not the three nearest|smallest/],
      ["SELECT d.title, cosine_distance(d.embedding, q.embedding) AS distance FROM documents d, queries q ORDER BY distance LIMIT 3", /not the three nearest|heart attack/],
      ["SELECT d.title, cosine_distance(d.embedding, q.embedding) AS distance FROM documents d, queries q WHERE q.query_text = 'heart attack' ORDER BY distance", /LIMIT 3/],
    ],
    alts: ["SELECT d.title, cosine_distance(d.embedding, q.embedding) FROM documents d, queries q WHERE q.query_text = 'heart attack' ORDER BY cosine_distance(d.embedding, q.embedding) LIMIT 3;"],
    model: "SELECT d.title,\n       ROUND(cosine_distance(d.embedding, q.embedding), 3) AS distance\nFROM documents d, queries q\nWHERE q.query_text = 'heart attack'\nORDER BY distance\nLIMIT 3;",
  },
  'vector/limits': {
    wrong: [[{ third: 'yes', watch: 'k', guard: ['thr', 'src'] }, /similar/], [{ third: 'no', watch: 'k', guard: ['thr', 'more'] }, /threshold/]],
    alts: [],
    model: { third: 'no', watch: 'k', guard: ['thr', 'src'] },
  },
};
