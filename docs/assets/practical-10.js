/*
 * Content for Practical 10 · Build, package, deliver (Pillar III, week 2).
 *
 * Rendered by the same engine as the other practicals (course-app.js). Follows Lecture 10:
 * Git (three areas, commits, remote, branches, conflicts, pull requests, secrets), execution
 * environments (virtual machines and containers), Docker (images, Dockerfile, layer cache,
 * tags, a container is a process), networking, configuration, volumes and Compose, testing
 * and CI/CD.
 *
 * This practical needs no Linux and no installation: every step is a report step that is
 * checked in the browser. The hands-on part with the real RPM repository (clone, branch,
 * docker compose up) is the practical of Lecture 10 and runs on the students' laptops.
 * File contents quoted here (Dockerfile, compose.yaml, rules.py, the test output) come from
 * the RPM teaching repository and the recorded test run of Lecture 10; Git histories and
 * terminal snippets marked "illustrative" show the expected form, not a recorded run.
 * All patients and values are fictional.
 */
(() => {
  // ---------------------------------------------------------------- tiny SVG kit (author content only)
  const K = { ink: '#15232a', mut: '#53646a', line: '#b5c4c0', acc: '#2547a8', ok: '#17724b', warn: '#8f5100', red: '#b3261e', soft: '#f3f6f5' };
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-label="${esc(label)}" font-family="Atkinson Hyperlegible, Segoe UI, sans-serif">${body}</svg>`;
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12.5}" text-anchor="${o.anchor || 'start'}" font-weight="${o.weight || 400}" fill="${o.fill || K.ink}"${o.mono ? ' font-family="JetBrains Mono, monospace"' : ''}>${esc(s)}</text>`;
  const box = (x, y, w, h, title, sub, col) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="${col}" stroke-width="2"/>` + T(x + w / 2, y + 24, title, { anchor: 'middle', weight: 700, fill: col, size: 13.5 }) + (sub ? T(x + w / 2, y + 44, sub, { anchor: 'middle', size: 11.5, fill: K.mut }) : '');
  const arrow = (x1, y, x2, label, col = K.acc) => `<path d="M${x1} ${y} L${x2 - 8} ${y}" stroke="${col}" stroke-width="2"/><path d="M${x2 - 9} ${y - 5} L${x2} ${y} L${x2 - 9} ${y + 5}Z" fill="${col}"/>` + T((x1 + x2) / 2, y - 7, label, { anchor: 'middle', mono: true, size: 11.5, fill: col, weight: 700 });

  const AREAS = svg(760, 150, 'Git: working directory, staging area, local repository and remote; git add, git commit and git push move a change from left to right',
    box(10, 40, 150, 62, 'Working directory', 'files you edit', K.ink) +
    box(205, 40, 150, 62, 'Staging area', 'next commit', K.warn) +
    box(400, 40, 150, 62, 'Local repository', '.git · your laptop', K.acc) +
    box(595, 40, 155, 62, 'Remote', 'e.g. GitHub · the team', K.ok) +
    arrow(160, 71, 205, 'add') + arrow(355, 71, 400, 'commit') + arrow(550, 71, 595, 'push') +
    T(380, 132, 'git status and git diff show what is where. Saving a file changes only the left box.', { anchor: 'middle', size: 11.5, fill: K.mut }));

  const COMPOSE = svg(760, 230, 'Docker Compose network: only the dashboard and the API are published on 127.0.0.1; the database is reachable only inside the network, by the service name db',
    `<rect x="232" y="14" width="520" height="196" rx="12" fill="${K.soft}" stroke="${K.line}" stroke-dasharray="6 4"/>` + T(246, 34, 'Compose network · embedded DNS 127.0.0.11', { size: 11.5, fill: K.mut }) +
    box(8, 84, 116, 58, 'Your browser', 'on the laptop', K.ink) +
    box(252, 50, 140, 56, 'dashboard', 'listens on 8080', K.acc) +
    box(252, 136, 140, 56, 'api', 'listens on 8000', K.ok) +
    box(452, 136, 140, 56, 'db', 'PostgreSQL 5432', K.warn) +
    box(452, 50, 140, 56, 'generator', 'sends values', K.mut) +
    `<path d="M124 100 L252 78 M124 126 L252 164" stroke="${K.ink}" stroke-width="1.6"/>` +
    T(132, 80, '127.0.0.1:8080', { size: 10.5, mono: true }) + T(132, 162, '127.0.0.1:8000', { size: 10.5, mono: true }) +
    `<path d="M392 164 L452 164" stroke="${K.warn}" stroke-width="1.8"/>` + T(422, 156, 'db:5432', { size: 10.5, mono: true, anchor: 'middle', fill: K.warn }) +
    `<path d="M322 106 L322 136" stroke="${K.acc}" stroke-width="1.6"/>` + T(328, 125, 'api:8000', { size: 10.5, mono: true, fill: K.acc }) +
    `<path d="M452 80 C425 100 415 130 392 150" stroke="${K.mut}" stroke-width="1.4" fill="none"/>` +
    `<rect x="616" y="136" width="124" height="56" rx="10" fill="#fff" stroke="${K.warn}" stroke-dasharray="4 3"/>` + T(678, 159, 'rpm-db-data', { anchor: 'middle', mono: true, size: 11.5, weight: 700, fill: K.warn }) + T(678, 178, 'named volume', { anchor: 'middle', size: 11, fill: K.mut }) +
    `<path d="M592 164 L616 164" stroke="${K.warn}" stroke-width="1.6"/>`);

  const PIPE = svg(760, 120, 'A CI/CD pipeline: push, test, build image, push to registry, deploy to staging, release to production; a failing stage stops the pipeline',
    ['push / PR', 'test', 'build image', 'push image', 'staging', 'production'].map((s, i) => `<rect x="${8 + i * 125}" y="30" width="110" height="46" rx="10" fill="#fff" stroke="${i === 5 ? K.warn : K.acc}" stroke-width="2"/>` + T(63 + i * 125, 58, s, { anchor: 'middle', weight: 700, size: 12.5, fill: i === 5 ? K.warn : K.ink }) + (i < 5 ? `<path d="M${118 + i * 125} 53 L${133 + i * 125} 53" stroke="${K.mut}" stroke-width="2"/>` : '')).join('') +
    T(380, 104, 'Every stage must pass before the next starts. Production: a person decides (Continuous Delivery).', { anchor: 'middle', size: 11.5, fill: K.mut }));

  const num = s => { const m = String(s == null ? '' : s).trim().replace(',', '.').match(/^-?\d+(\.\d+)?$/); return m ? Number(m[0]) : NaN; };
  const firstWrong = (rows, v) => rows.find(r => [].concat(v[r.id]).sort().join(',') !== [].concat(r.want).sort().join(','));

  // ---------------------------------------------------------------- report-step data
  const WHERE = [
    { id: 'w1', label: 'You edited `dashboard/static/index.html` and saved it.', want: 'wd' },
    { id: 'w2', label: 'Then you ran `git add dashboard/static/index.html`.', want: 'stage' },
    { id: 'w3', label: 'Then `git commit -m "Dashboard: show team name"`.', want: 'local' },
    { id: 'w4', label: 'Then `git push`.', want: 'remote' },
  ];
  const WHERE_OPTS = [{ v: 'wd', t: 'working directory only' }, { v: 'stage', t: 'staged, not yet committed' }, { v: 'local', t: 'committed on my laptop only' }, { v: 'remote', t: 'also on the remote' }];
  const CONFLICT = [
    { v: '1', t: '<<<<<<< HEAD' },
    { v: '2', t: '<p class="sub">Example Hospital · synthetic data only · teaching system</p>' },
    { v: '3', t: '=======' },
    { v: '4', t: '<p class="sub">Example Hospital · Ward 3 telemonitoring · synthetic data</p>' },
    { v: '5', t: '>>>>>>> origin/exercise/merge-conflict' },
  ];
  const TRACE = ['story', 'branch', 'commit', 'pr', 'merge'];
  const TRACE_OPTS = [{ v: 'story', t: 'backlog item US-2 “trend view”' }, { v: 'branch', t: 'branch feature/us-2-trend' }, { v: 'commit', t: 'commits “US-2: …”' }, { v: 'pr', t: 'pull request “Closes US-2”, review, tests' }, { v: 'merge', t: 'merge into main, release 0.2.0' }];
  const LAYERS = [
    { id: 'l1', label: '`ModuleNotFoundError: No module named \'psycopg\'` on Tom’s laptop', want: 'lib' },
    { id: 'l2', label: 'The API connects to an empty test database because `DATABASE_URL` points elsewhere', want: 'config' },
    { id: 'l3', label: 'The code uses a feature of Python 3.12; the server has Python 3.9', want: 'runtime' },
    { id: 'l4', label: 'A path written as `C:\\data\\rpm` works on Windows only', want: 'os' },
    { id: 'l5', label: 'A colleague changed `HIGH_BPM` in `rules.py`', want: 'code' },
  ];
  const LAYER_OPTS = [{ v: 'code', t: 'code' }, { v: 'config', t: 'configuration' }, { v: 'lib', t: 'libraries' }, { v: 'runtime', t: 'runtime' }, { v: 'os', t: 'operating system' }];
  const VMC = [
    { id: 'v1', label: 'A vendor’s Windows-only imaging application on our Linux server', want: 'vm' },
    { id: 'v2', label: 'The four RPM components, started in about a second each for every test run', want: 'ct' },
    { id: 'v3', label: 'Two customers of a cloud provider who must be separated as strongly as possible', want: 'vm' },
  ];
  const VMC_OPTS = [{ v: 'vm', t: 'virtual machine' }, { v: 'ct', t: 'container' }];
  const TAGS = [
    { id: 't1', label: 'You fixed a bug in release 0.2.0 of your API. The new image tag:', options: [{ v: '021', t: '0.2.1' }, { v: '030', t: '0.3.0' }, { v: 'latest', t: 'latest' }], want: '021' },
    { id: 't2', label: 'A regulated deployment must record exactly which image ran. It records:', options: [{ v: 'digest', t: 'the digest postgres@sha256:…' }, { v: 'tag', t: 'the tag postgres:17' }, { v: 'latest', t: 'latest, because it is the newest' }], want: 'digest' },
    { id: 't3', label: '`docker pull postgres` without a tag pulls:', options: [{ v: 'latest', t: 'the tag latest, whatever it currently points to' }, { v: 'newest', t: 'always the newest stable version' }, { v: 'err', t: 'nothing: a tag is required' }], want: 'latest' },
  ];
  const VOL = [
    { id: 'o1', label: 'PostgreSQL stores its files in the named volume `rpm-db-data`. You run `docker compose rm -sf db`, then `docker compose up -d`.', want: 'keep' },
    { id: 'o2', label: 'The API writes a temporary file to `/tmp` inside its container. The container is removed and created again.', want: 'lost' },
    { id: 'o3', label: 'You run `docker compose down -v`.', want: 'lost' },
  ];
  const VOL_OPTS = [{ v: 'keep', t: 'the data survive' }, { v: 'lost', t: 'the data are gone' }];
  const STAGES = ['test', 'build', 'push', 'staging', 'prod'];
  const STAGE_OPTS = [{ v: 'test', t: 'run unit and API tests' }, { v: 'build', t: 'build the images' }, { v: 'push', t: 'push images with a version tag to the registry' }, { v: 'staging', t: 'deploy to the test environment (staging)' }, { v: 'prod', t: 'release to production' }];
  const order = (ids, opts, prefix) => ids.map((_, i) => ({ id: prefix + (i + 1), type: 'select', label: `Step ${i + 1}`, options: opts }));

window.PRACTICAL = {
  id: 'its4dh-p10',
  course: 'IT Systems for Digital Health Experts',
  title: 'Build, package, deliver',
  number: 'Practical 10',
  minutes: 90,
  home: '/home/student',
  user: 'student',
  host: 'build-lab',

  intro: {
    lead: 'Last week you designed the Remote Patient Monitoring system. Today you follow its code from a laptop to a running system: you track changes with Git, resolve a conflict, decide what belongs into a container, read a Dockerfile and a Compose file, and find out what a test pipeline stops and what it does not.',
    steps: [
      ['Read', 'a short explanation and one example, often a real file from the RPM repository.'],
      ['Decide', 'in the form below the example: which area, which command, which result.'],
      ['Check', 'your answers. You get feedback straight away and can retry as often as you like.'],
    ],
    note: 'This practical needs **no Linux and no installation**: every step is checked in your browser. Running the real repository (`git clone`, `docker compose up`) is the practical of Lecture 10 on your laptop; its study mode lists every command with recorded outputs. Snippets marked *illustrative* show the expected form, not a recorded run. All patients and values are fictional. Your progress is saved in this browser only.',
    figure: COMPOSE,
  },

  chapters: [
    // ---------------------------------------------------------------- 1
    {
      id: 'git',
      title: 'Recording changes with Git',
      minutes: 14,
      goal: 'Say where a change is after each Git command, and read a commit history with branches.',
      steps: [
        {
          id: 'areas',
          title: 'Where is my change?',
          mode: 'report',
          learn: [
            'Git has three local places: the **working directory** (your files), the **staging area** (what goes into the next commit) and the **repository** (all commits, in `.git`). `git add` stages, `git commit` records a snapshot. Commits stay on your laptop until `git push` sends them to the **remote**.',
            'Run `git status` whenever you are unsure.',
          ],
          example: { figure: AREAS, caption: 'From an edit to the team: add, commit, push.' },
          task: 'Follow one change through four commands. Where is it after each one?',
          fields: WHERE.map(w => ({ id: w.id, type: 'select', label: w.label, options: WHERE_OPTS })),
          verify: v => {
            const w = firstWrong(WHERE, v);
            if (!w) return { ok: true, msg: 'Right. Only after the push can Tom see the change; until then a broken laptop would take it with it.' };
            const why = { wd: 'Saving changes only the working directory: Git has no record yet.', stage: 'git add copies the current state into the staging area; it is not a commit yet.', local: 'A commit is recorded in your local repository. Nobody else has it before git push.', remote: 'git push uploads your commits to the remote, where the team can fetch them.' };
            return { ok: false, partial: true, msg: why[w.want] };
          },
          hints: ['Each command moves the change one box to the right in the figure.', 'add → staging, commit → local repository, push → remote.'],
          solution: 'working directory · staged · committed locally · on the remote',
          success: 'Three areas and the remote placed.',
        },
        {
          id: 'log',
          title: 'Read the history',
          mode: 'report',
          learn: [
            'A **commit** is a snapshot of the whole project with author, date, message and a link to its parent. Its hash, shortened to seven characters, names it. A **branch** is a movable pointer to a commit; **HEAD** marks where you work.',
            '`git log --oneline --graph --all` draws the history: one line per commit, newest on top.',
          ],
          example: { code: "* 7c41a2e (HEAD -> main) Merge branch 'feature/us-2-trend'\n|\\\n| * 3f9d0b1 (feature/us-2-trend) US-2: trend arrow per patient\n| * a81e6c4 US-2: worklist sorted newest first\n* | 5be2f70 Dashboard: show team name in the title\n|/\n* 01fff5d Initial version of the RPM teaching system", file: 'git log --oneline --graph --all (illustrative)' },
          task: 'Answer three questions about this history.',
          fields: [
            { id: 'merge', type: 'choice', label: 'Which commit has two parents?', options: [{ v: '7c41a2e', t: '7c41a2e' }, { v: '3f9d0b1', t: '3f9d0b1' }, { v: '01fff5d', t: '01fff5d' }] },
            { id: 'count', type: 'number', label: 'How many commits were made on the branch feature/us-2-trend before the merge?' },
            { id: 'head', type: 'choice', label: 'On which branch are you working now?', options: [{ v: 'main', t: 'main' }, { v: 'feat', t: 'feature/us-2-trend' }, { v: 'none', t: 'none: HEAD points to a commit' }] },
          ],
          verify: v => {
            if (v.merge !== '7c41a2e') return { ok: false, partial: true, msg: 'A merge commit joins two lines of the graph: it is the commit where the two lines meet, the merge at the top.' };
            if (num(v.count) !== 2) return { ok: false, partial: true, msg: 'Count the commits on the right-hand line only: a81e6c4 and 3f9d0b1.' };
            if (v.head !== 'main') return { ok: false, partial: true, msg: '`HEAD -> main` means: HEAD points to the branch main, which points to 7c41a2e.' };
            return { ok: true, msg: 'Right. Changing anything in an old commit would change its hash and every later one: the history is tamper-evident, which supports traceability for medical software.' };
          },
          hints: ['A merge commit has two lines going down from it.', 'Look for the word after `HEAD ->`.'],
          solution: '7c41a2e is the merge commit · 2 commits on the branch · HEAD on main',
          success: 'History read.',
        },
      ],
      quiz: [
        {
          q: 'Which statement about Git and GitHub is correct?',
          options: [
            { t: 'Git is a program on every developer’s computer; GitHub is a platform that hosts repositories and adds pull requests and review', correct: true, why: 'Every clone has the full history; the platform is a convention of the team.' },
            { t: 'Git needs a connection to GitHub to commit', why: 'Committing is local and works offline.' },
            { t: 'GitHub is the only place Git repositories can live', why: 'GitLab, Bitbucket or a hospital’s own server work the same way.' },
          ],
        },
        {
          q: 'Lena committed but has not pushed. Her laptop is stolen. What is lost?',
          options: [
            { t: 'The commits that exist only on her laptop', correct: true, why: 'Commits are local until pushed: push often.' },
            { t: 'Nothing: commits are synchronised automatically', why: 'Git synchronises only when you push or pull.' },
            { t: 'The whole repository for everyone', why: 'Every other clone and the remote keep their full history.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'team',
      title: 'Branches, conflicts and review',
      minutes: 16,
      goal: 'Resolve a merge conflict, react correctly to a committed secret, and trace a requirement through branch, commits and pull request.',
      steps: [
        {
          id: 'conflict',
          title: 'Resolve the conflict',
          mode: 'report',
          learn: [
            'Git merges line by line. If two branches changed **the same line** differently, it stops and writes both versions between **conflict markers**. A person decides; the result may combine both. Then delete the three marker lines, `git add` the file and `git commit`.',
            'A conflict is a question about intent: in clinical software, ask the authors.',
          ],
          example: { code: "$ git merge origin/exercise/merge-conflict\nAuto-merging dashboard/static/index.html\nCONFLICT (content): Merge conflict in dashboard/static/index.html\nAutomatic merge failed; fix conflicts and then commit the result.", file: 'the conflict prepared in the RPM repository (illustrative)' },
          task: 'The team agrees to keep **the Ward 3 subtitle**. Tick exactly the lines that stay in the file.',
          fields: [{ id: 'keep', type: 'lines', label: 'dashboard/static/index.html, line 12 after the merge', options: CONFLICT }],
          verify: v => {
            const k = [...(v.keep || [])].sort();
            if (k.some(x => ['1', '3', '5'].includes(x))) return { ok: false, partial: true, msg: 'Lines 1, 3 and 5 are conflict markers. Git does not check content: committed markers become part of the page or break the code.' };
            if (k.join() === '2,4') return { ok: false, partial: true, msg: 'Both subtitles would show one under the other. The team agreed on one: the Ward 3 subtitle.' };
            if (k.join() !== '4') return { ok: false, partial: true, msg: 'Keep the line that comes from the other branch: the Ward 3 telemonitoring subtitle.' };
            return { ok: true, msg: 'Right: only line 4 stays. Then `git add dashboard/static/index.html` and `git commit` complete the merge; `git merge --abort` would have cancelled it.' };
          },
          hints: ['Marker lines start with <<<<<<<, ======= or >>>>>>>.', 'Keep only the subtitle that mentions Ward 3.'],
          solution: 'Keep line 4 only; delete the markers (1, 3, 5) and the other version (2).',
          success: 'Conflict resolved.',
        },
        {
          id: 'secret',
          title: 'A password in the history',
          mode: 'report',
          learn: [
            'Every clone, the platform, CI systems and backups copy the whole history. So **no patient data and no secrets** ever go into a repository. The real password lives in `.env`, which `.gitignore` excludes; the repository holds only the template `.env.example`.',
            '`.gitignore` does not clean the past: a file committed once stays in that commit.',
          ],
          example: { code: "# Secrets and local configuration never go into Git\n.env\n# Local databases and Python caches\n*.db\n__pycache__/\n.venv/", file: '.gitignore of the RPM repository' },
          task: 'Tom committed `.env` with the database password, pushed, and deleted it in the next commit.',
          fields: [
            { id: 'gone', type: 'choice', label: 'Is the password gone from the repository?', options: [{ v: 'no', t: 'No: the earlier commit still contains it, in every clone' }, { v: 'yes', t: 'Yes: the latest commit no longer has the file' }] },
            { id: 'do', type: 'choice', label: 'What must happen first?', options: [{ v: 'rotate', t: 'Treat the password as compromised and change it' }, { v: 'ignore', t: 'Add .env to .gitignore; that is enough' }, { v: 'force', t: 'Rewrite the history with a force-push; then it is safe' }] },
          ],
          verify: v => {
            if (v.gone !== 'no') return { ok: false, partial: v.do === 'rotate', msg: 'Every commit is a snapshot. The commit that added .env still contains it, and others already cloned it.' };
            if (v.do !== 'rotate') return { ok: false, partial: true, msg: v.do === 'ignore' ? '.gitignore only stops untracked files from being added; it does not reach the past.' : 'Rewriting history is laborious and does not reach copies others already have. The secret must be changed.' };
            return { ok: true, msg: 'Right. Changing the password makes the leaked copy worthless. A real patient record in a repository would be a data-protection incident in the same way.' };
          },
          hints: ['A commit is a snapshot, and clones copy all commits.', 'Which action makes the leaked copy useless?'],
          solution: 'No, it is still in the history · change the password',
          success: 'Secret handled.',
        },
        {
          id: 'trace',
          title: 'From backlog item to release',
          mode: 'report',
          learn: [
            'A **pull request** asks the platform to merge one branch into another. It shows the diff, links the backlog item and collects **code review** comments and automated test results. Many teams protect `main`: no direct pushes, only approved pull requests with passing checks.',
            'The chain links each requirement to its code and tests, the traceability IEC 62304 asks for.',
          ],
          example: { code: "US-2: worklist sorted newest first\n\nThe nurse sees the most recent flagged value at the top\n(acceptance criterion 1 of US-2).", file: 'a good commit message: what and why, with the backlog item' },
          task: 'Put the chain from Lecture 9’s user story to the release in order.',
          fields: order(TRACE, TRACE_OPTS, 'p'),
          verify: v => {
            const got = TRACE.map((_, i) => v['p' + (i + 1)]);
            if (new Set(got).size < got.length) return { ok: false, partial: true, msg: 'Use each element once.' };
            const i = got.findIndex((x, j) => x !== TRACE[j]);
            if (i < 0) return { ok: true, msg: 'Right. From any line of code you can now go back to the reason it exists, and from US-2 forward to the code and the release that contains it.' };
            return { ok: false, partial: i > 0, msg: `Step ${i + 1} is not right. Work starts with the backlog item, happens on its own branch, is reviewed in a pull request and only then reaches main.` };
          },
          hints: ['What exists before any code is written?', 'The review happens before the merge.'],
          solution: 'US-2 → feature/us-2-trend → commits “US-2: …” → pull request with review and tests → merge, release 0.2.0',
          success: 'Chain traced.',
        },
      ],
      quiz: [
        {
          q: 'Two branches changed **different files**. What happens at `git merge`?',
          options: [
            { t: 'Git combines both changes automatically', correct: true, why: 'Conflicts arise only where the same lines were changed differently.' },
            { t: 'Git asks which branch should win', why: 'Only for conflicting lines.' },
            { t: 'The newer branch overwrites the older one', why: 'Git never decides by time and never discards work.' },
          ],
        },
        {
          review: 'Review from chapter 1',
          q: 'You saved a file and ran `git commit` without `git add`. What does the commit contain?',
          options: [
            { t: 'Not your edit: only staged changes go into a commit', correct: true, why: 'git status still lists the file as modified.' },
            { t: 'Your edit, because the file is saved', why: 'Saving changes the working directory, not the staging area.' },
            { t: 'Your edit, already on the remote', why: 'Commits never reach the remote without git push.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'env',
      title: 'It works on my machine',
      minutes: 12,
      goal: 'Name the layer of the execution environment behind a failure, and choose between a virtual machine and a container.',
      steps: [
        {
          id: 'layers',
          title: 'Which layer differs?',
          mode: 'report',
          learn: [
            'Besides its code, a program needs an **execution environment**: configuration (environment variables), libraries in certain versions, a language runtime (Python 3.12) and an operating system with its kernel. Git versions the code, usually not the rest.',
            'So the same commit can run on one laptop and fail on another.',
          ],
          example: { code: "$ python app.py\nTraceback (most recent call last):\n  ...\nModuleNotFoundError: No module named 'psycopg'", file: 'Tom’s laptop, same commit as Lena’s (illustrative)' },
          task: 'For each failure, name the layer that is different.',
          fields: LAYERS.map(l => ({ id: l.id, type: 'select', label: l.label, options: LAYER_OPTS })),
          verify: v => {
            const w = firstWrong(LAYERS, v);
            if (!w) return { ok: true, msg: 'Right. Only the last one is in Git. A container image packs libraries, runtime and the user-space files of the OS together with the code; configuration is passed in at start.' };
            const why = { lib: 'psycopg is a library the code imports: installed on Lena’s laptop, missing on Tom’s.', config: 'DATABASE_URL is a setting passed from outside: configuration.', runtime: 'Python itself is the runtime that runs the code.', os: 'Drive letters and backslashes are rules of the operating system.', code: 'rules.py is the program itself: code, versioned by Git.' };
            return { ok: false, partial: true, msg: why[w.want] };
          },
          hints: ['Is it a setting, a package, the interpreter, the system, or the program text?'],
          solution: 'libraries · configuration · runtime · operating system · code',
          success: 'Layers named.',
        },
        {
          id: 'vm',
          title: 'Virtual machine or container?',
          mode: 'report',
          learn: [
            'A **virtual machine** runs a complete guest operating system with its own kernel on virtual hardware: strong isolation, gigabytes, boots in seconds to minutes. A **container** is a process with its own view of files and network that **shares the host kernel**: megabytes, starts in about a second.',
            'Cloud providers often run containers inside VMs.',
          ],
          example: { code: "                 virtual machine          container\nown kernel       yes                      no, shares the host's\nsize             gigabytes                megabytes\nstart            seconds to minutes       about a second\nother OS         yes (Windows on Linux)   Linux programs on Linux", file: 'summary of Lecture 10' },
          task: 'Choose the better fit for each situation.',
          fields: VMC.map(c => ({ id: c.id, type: 'select', label: c.label, options: VMC_OPTS })),
          verify: v => {
            const w = firstWrong(VMC, v);
            if (!w) return { ok: true, msg: 'Right. In practice both are combined: the RPM containers can run in a Linux VM next to the Windows VM, on the same hypervisor.' };
            const why = { v1: 'A Windows program needs a Windows kernel. Containers share the Linux host kernel, so only a VM can run it here.', v2: 'Fast, repeatable starts of Linux programs are what containers are for.', v3: 'Separate kernels give stronger isolation than containers that share one kernel.' };
            return { ok: false, partial: true, msg: why[w.id] };
          },
          hints: ['Does it need its own kernel or another operating system?', 'How fast must it start?'],
          solution: 'VM · container · VM',
          success: 'Technology chosen.',
        },
      ],
      quiz: [
        {
          q: '“If it is in Git, it is reproducible.” Why is that not enough?',
          options: [
            { t: 'Git reproduces the code, but runtime, libraries, configuration and OS also decide whether it runs the same way', correct: true, why: 'Containers package most of this; pinned versions and kept images narrow the rest.' },
            { t: 'Git loses files after a while', why: 'Git keeps every committed snapshot.' },
            { t: 'Git cannot store Python files', why: 'It stores any file.' },
          ],
        },
        {
          review: 'Review from chapter 2',
          q: 'Where does the real database password of the RPM system live on a developer laptop?',
          options: [
            { t: 'In .env, which .gitignore excludes; the repository has only .env.example', correct: true, why: 'The secret never enters the history.' },
            { t: 'In compose.yaml, so everybody has it', why: 'compose.yaml is committed; it only refers to ${POSTGRES_PASSWORD}.' },
            { t: 'In the commit message', why: 'Commit messages are part of the history too.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'docker',
      title: 'Images and containers',
      minutes: 16,
      goal: 'Read a Dockerfile, predict which layers the build cache reuses, choose image tags, and explain what a running container is.',
      steps: [
        {
          id: 'cache',
          title: 'Which layers are rebuilt?',
          mode: 'report',
          learn: [
            'An **image** is a read-only package built from a **Dockerfile**; a **container** is a running instance of it. FROM, COPY and RUN each add a **layer**. When you build again, Docker reuses cached layers until the first instruction whose input changed, and rebuilds everything after it.',
            'So stable steps come first, the often-changed code last.',
          ],
          example: { code: "FROM python:3.12-slim                               # 1\nWORKDIR /app                                         # 2\nCOPY requirements.txt .                              # 3\nRUN pip install --no-cache-dir -r requirements.txt   # 4\nCOPY . .                                             # 5\nEXPOSE 8000                                          # 6\nCMD [\"python\", \"app.py\"]                             # 7", file: 'api/Dockerfile of the RPM repository (numbers added)' },
          task: 'You changed one line in `api/rules.py` and build again.',
          fields: [
            { id: 'first', type: 'choice', label: 'From which instruction on does Docker rebuild?', options: [{ v: '5', t: '5 · COPY . .' }, { v: '3', t: '3 · COPY requirements.txt .' }, { v: '1', t: '1 · FROM: always everything' }, { v: '4', t: '4 · RUN pip install' }] },
            { id: 'pip', type: 'choice', label: 'Does pip install the libraries again?', options: [{ v: 'no', t: 'No: requirements.txt did not change, layer 4 comes from the cache' }, { v: 'yes', t: 'Yes: every build runs every RUN' }] },
            { id: 'swap', type: 'choice', label: 'What would happen if `COPY . .` came before the `RUN pip install` line?', options: [{ v: 'slow', t: 'Every code change would reinstall all libraries' }, { v: 'same', t: 'Nothing changes' }, { v: 'fail', t: 'The build fails' }] },
          ],
          verify: v => {
            if (v.first !== '5') return { ok: false, partial: true, msg: 'rules.py is copied by instruction 5. Everything before it has unchanged inputs and comes from the cache.' };
            if (v.pip !== 'no') return { ok: false, partial: true, msg: 'Layer 4 depends only on layer 3, and requirements.txt is unchanged: cached.' };
            if (v.swap !== 'slow') return { ok: false, partial: true, msg: 'Then the COPY of all code would come first; any code change invalidates it and every layer after it, including the slow pip install.' };
            return { ok: true, msg: 'Right. That is why the Dockerfile copies the dependency list separately and the code last. EXPOSE only documents the port; it publishes nothing.' };
          },
          hints: ['Which instruction reads rules.py?', 'A layer is reused if its instruction and its inputs are unchanged.'],
          solution: 'From 5 · no, cached · every code change would reinstall the libraries',
          success: 'Cache predicted.',
        },
        {
          id: 'tags',
          title: 'Which image exactly?',
          mode: 'report',
          learn: [
            'An image reference has the form `[registry/]name[:tag]`, for example `postgres:17`. Without a tag, Docker uses **latest**: a default name, not a promise of the newest version. Tags can be moved by the publisher; a **digest** (`@sha256:…`) names exact content and never changes.',
            'Own images often use semantic versioning: MAJOR.MINOR.PATCH.',
          ],
          example: { code: "postgres:17                          # newest 17.x build, moves over time\nregistry.example.org/rpm-api:0.2.0   # own registry, own version\npostgres@sha256:…                    # exactly this content, forever", file: 'three image references' },
          task: 'Choose the right reference.',
          fields: TAGS.map(t => ({ id: t.id, type: 'choice', label: t.label, options: t.options })),
          verify: v => {
            const w = TAGS.find(t => v[t.id] !== t.want);
            if (!w) return { ok: true, msg: 'Right. Tag the release image with its version, tag the Git commit with the same version, and record the digest of what you deploy.' };
            const why = { t1: 'A bug fix raises the PATCH number: 0.2.0 → 0.2.1. MINOR is for new features.', t2: 'Only a digest names exactly one content; a tag can point elsewhere tomorrow.', t3: 'Without a tag Docker assumes the tag latest, whatever the publisher made it point to.' };
            return { ok: false, partial: true, msg: why[w.id] };
          },
          hints: ['MAJOR.MINOR.PATCH: which part does a bug fix change?', 'Which reference can never be moved?'],
          solution: '0.2.1 · the digest · latest',
          success: 'References chosen.',
        },
        {
          id: 'process',
          title: 'A container is a process',
          mode: 'report',
          learn: [
            '`docker run` stacks the image layers, adds a writable layer, gives the new process its own **namespaces** (PIDs, network, mounts) and a **cgroup** for CPU and memory limits, and starts the image’s command. Seen from the host, it is an ordinary process (Pillar I).',
            'When that process ends, the container stops.',
          ],
          example: { code: "$ docker compose ps\nNAME              SERVICE     STATUS\nrpm-app-api-1     api         Up 2 minutes\nrpm-app-db-1      db          Up 2 minutes (healthy)\n$ docker compose logs api\n... what the API process wrote to standard output ...", file: 'illustrative, shortened' },
          task: 'Answer two questions.',
          fields: [
            { id: 'crash', type: 'choice', label: 'The API program crashes with an exception. What happens to its container?', options: [{ v: 'exit', t: 'It stops (exited), because its main process ended' }, { v: 'run', t: 'It keeps running without the program' }, { v: 'vm', t: 'The whole Docker host restarts' }] },
            { id: 'stop', type: 'choice', label: 'What does `docker stop` do?', options: [{ v: 'sig', t: 'Sends the process a termination signal, and kills it after a grace period (10 s by default)' }, { v: 'del', t: 'Deletes the container and its image' }, { v: 'pause', t: 'Freezes the process until docker start' }] },
          ],
          verify: v => {
            if (v.crash !== 'exit') return { ok: false, partial: true, msg: 'A container lives exactly as long as its main process. The crash ends the process, so the container is exited; docker logs shows the traceback.' };
            if (v.stop !== 'sig') return { ok: false, partial: true, msg: 'docker stop signals the process (Pillar I, signals) and waits; the container and the image remain.' };
            return { ok: true, msg: 'Right. In Compose, a restart policy, and in Week 12 Kubernetes, can start a new process automatically after a crash.' };
          },
          hints: ['How long does a container live?', 'Remember signals from Pillar I.'],
          solution: 'It stops (exited) · termination signal, kill after the grace period',
          success: 'Container understood as a process.',
        },
      ],
      quiz: [
        {
          q: 'What is the difference between an image and a container?',
          options: [
            { t: 'An image is a read-only package; a container is a running (or stopped) instance with its own writable layer', correct: true, why: 'Like a program file and a process: many containers can start from one image.' },
            { t: 'They are two words for the same thing', why: 'One image, many containers.' },
            { t: 'A container is a smaller image', why: 'A container is an instance, not a package.' },
          ],
        },
        {
          review: 'Review from chapter 3',
          q: 'Why can a Linux container not run a Windows program directly?',
          options: [
            { t: 'Containers share the host’s kernel; a Windows program needs a Windows kernel', correct: true, why: 'That is a case for a virtual machine.' },
            { t: 'Containers are too small', why: 'Size is not the reason; the kernel is.' },
            { t: 'Docker forbids it by licence', why: 'It is a technical limit, not a legal one.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'compose',
      title: 'Many containers, one system',
      minutes: 18,
      goal: 'Read port mappings, service names, configuration and volumes in the RPM compose.yaml, and predict what is reachable and what survives.',
      steps: [
        {
          id: 'ports',
          title: 'Host port and container port',
          mode: 'report',
          learn: [
            'Each container has its own network stack; inside it, `localhost` is the container itself. **Publishing** a port lets Docker forward a host port to a container port: `host address : host port : container port`. The container port is fixed by the program, the host port is your choice.',
            'With 127.0.0.1, only your own computer can connect.',
          ],
          example: { figure: COMPOSE, caption: 'The RPM system in Compose. Only dashboard and API are published, both on 127.0.0.1.' },
          task: 'Port 8080 is already taken on your laptop by another program. You want the dashboard on **8081**, reachable only from your laptop.',
          fields: [
            { id: 'map', type: 'text', wide: true, label: 'The ports entry of the dashboard', help: 'Form: address:hostport:containerport' },
            { id: 'url', type: 'choice', label: 'Which address do you open in the browser?', options: [{ v: '8081', t: 'http://localhost:8081' }, { v: '8080', t: 'http://localhost:8080' }, { v: 'dash', t: 'http://dashboard:8080' }] },
            { id: 'db', type: 'choice', label: 'Can you reach PostgreSQL from your laptop at localhost:5432?', options: [{ v: 'no', t: 'No: the db service publishes no port' }, { v: 'yes', t: 'Yes: every container port is reachable' }] },
          ],
          verify: v => {
            const m = String(v.map || '').replace(/["'\s-]/g, '');
            if (m === '8081:8080' || m === '0.0.0.0:8081:8080') return { ok: false, partial: true, msg: 'Without 127.0.0.1 Docker publishes on all interfaces: anyone in the same Wi-Fi could open the dashboard. Put 127.0.0.1: in front.' };
            if (m === '127.0.0.1:8080:8081') return { ok: false, partial: true, msg: 'Host port first, container port second. The dashboard still listens on 8080 inside its container.' };
            if (m !== '127.0.0.1:8081:8080') return { ok: false, partial: true, msg: 'Form: 127.0.0.1 : the free host port : the port the dashboard listens on inside (8080).' };
            if (v.url !== '8081') return { ok: false, partial: true, msg: v.url === 'dash' ? 'The name dashboard is resolved only inside the Compose network, not by your browser.' : 'Port 8080 on your laptop belongs to the other program; Docker forwards 8081.' };
            if (v.db !== 'no') return { ok: false, partial: true, msg: 'Ports that are not published are reachable only from other containers in the same network. The database has no ports entry, on purpose.' };
            return { ok: true, msg: 'Right: `"127.0.0.1:8081:8080"`. The database stays invisible from outside; only the API talks to it.' };
          },
          hints: ['Order: host address, host port, container port.', 'The program inside does not change its port.'],
          solution: '"127.0.0.1:8081:8080" · http://localhost:8081 · no, db is not published',
          success: 'Port mapped.',
        },
        {
          id: 'dns',
          title: 'How does the API find the database?',
          mode: 'report',
          learn: [
            'In a Compose network, Docker runs an **embedded DNS server** that resolves each **service name** to the current IP address of its container. Container IPs change when a container is recreated; names stay.',
            '**Configuration** such as the database address is passed in as environment variables, so the tested image itself goes to production.',
          ],
          example: { code: "  api:\n    build: ./api\n    environment:\n      DATABASE_URL: postgresql://rpm:${POSTGRES_PASSWORD}@db:5432/rpm   # \"db\" = service name\n      APP_VERSION: ${APP_VERSION:-0.1.0}\n    ports:\n      - \"127.0.0.1:8000:8000\"", file: 'excerpt of compose.yaml' },
          task: 'A colleague wants to change the API configuration.',
          fields: [
            { id: 'host', type: 'choice', label: 'He suggests `@localhost:5432` instead of `@db:5432`. What happens?', options: [{ v: 'fail', t: 'The API cannot connect: localhost is the API container itself' }, { v: 'ok', t: 'It works the same' }, { v: 'faster', t: 'It is faster, because no DNS is needed' }] },
            { id: 'ip', type: 'choice', label: 'He suggests the container IP `172.18.0.2` he saw yesterday. Good idea?', options: [{ v: 'no', t: 'No: the IP can change when db is recreated; the name stays' }, { v: 'yes', t: 'Yes: IPs are more precise than names' }] },
            { id: 'pw', type: 'choice', label: 'Where does `${POSTGRES_PASSWORD}` come from?', options: [{ v: 'env', t: 'From the file .env next to compose.yaml, which is not in Git' }, { v: 'image', t: 'It is built into the image' }, { v: 'git', t: 'From compose.yaml in Git' }] },
          ],
          verify: v => {
            if (v.host !== 'fail') return { ok: false, partial: true, msg: 'Inside a container, localhost means that same container. No database runs in the API container.' };
            if (v.ip !== 'no') return { ok: false, partial: true, msg: 'Container IPs are assigned at creation. Names are resolved fresh by Docker’s DNS: always use service names.' };
            if (v.pw !== 'env') return { ok: false, partial: true, msg: 'Compose reads variables from .env. That file is listed in .gitignore; without it Compose stops with an error, because the variable is required.' };
            return { ok: true, msg: 'Right. Names from DNS (Lecture 5), ports from Lecture 6: containers communicate like any other networked programs.' };
          },
          hints: ['What does localhost mean inside a container?', 'What changes when a container is recreated?'],
          solution: 'fails · no, use the name · from .env',
          success: 'Service names understood.',
        },
        {
          id: 'volumes',
          title: 'Where do the data survive?',
          mode: 'report',
          learn: [
            'Everything a container writes goes to its **writable layer**, which is deleted with the container. A **named volume** is storage managed by Docker outside any container; it survives when the container is removed and can be attached to a new one.',
            'The RPM database mounts `rpm-db-data:/var/lib/postgresql/data`, so its measurements outlive the container (NFR1).',
          ],
          example: { code: "  db:\n    image: postgres:17\n    volumes:\n      - rpm-db-data:/var/lib/postgresql/data   # data outlives the container\n...\nvolumes:\n  rpm-db-data:", file: 'excerpt of compose.yaml' },
          task: 'Predict each case.',
          fields: VOL.map(o => ({ id: o.id, type: 'select', label: o.label, options: VOL_OPTS })),
          verify: v => {
            const w = firstWrong(VOL, v);
            if (!w) return { ok: true, msg: 'Right. A volume protects against a removed container, not against deleting the volume or losing the disk: backups are Lecture 11’s topic.' };
            const why = { o1: 'The new db container mounts the same named volume and finds all files of PostgreSQL there.', o2: '/tmp is in the writable layer of that container, which is deleted with it.', o3: '-v removes the named volumes too. The measurements are gone.' };
            return { ok: false, partial: true, msg: why[w.id] };
          },
          hints: ['Is the path inside a named volume or in the writable layer?', 'What does -v mean for down?'],
          solution: 'survive · gone · gone',
          success: 'Persistence predicted.',
        },
      ],
      quiz: [
        {
          q: 'What does `docker compose up -d --build` do?',
          options: [
            { t: 'Builds the images where needed and starts all services in the background', correct: true, why: 'Compose works out what to create or change from the declared state.' },
            { t: 'Pushes the images to Docker Hub', why: 'Pushing is a separate step.' },
            { t: 'Deletes all volumes and starts fresh', why: 'That would need down -v.' },
          ],
        },
        {
          review: 'Review from chapter 4',
          q: 'EXPOSE 8000 in the API’s Dockerfile. Can your browser reach the API because of it?',
          options: [
            { t: 'No: EXPOSE only documents the port; publishing happens in ports', correct: true, why: 'Compose publishes it with "127.0.0.1:8000:8000".' },
            { t: 'Yes: EXPOSE opens the port on the host', why: 'EXPOSE publishes nothing.' },
            { t: 'Only on Windows', why: 'The rule is the same everywhere.' },
          ],
        },
      ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'ci',
      title: 'Tests and delivery',
      minutes: 14,
      goal: 'Read a failing test run, order the stages of a CI/CD pipeline, and say what green tests do not prove.',
      steps: [
        {
          id: 'regression',
          title: 'One word, one missed patient',
          mode: 'report',
          learn: [
            'A **regression** is something that worked and stops working after a change. A **unit test** checks one function with known inputs and expected outputs; an **integration test** checks parts together, here the API over HTTP with a database. Running all tests after every change is **regression testing**.',
            'The acceptance criteria of user stories become tests.',
          ],
          example: { code: "-    return heart_rate > HIGH_BPM\n+    return heart_rate > HIGH_BPM and heart_rate < LOW_BPM\n\n$ python -m unittest discover -s api\nFAIL: test_high_value_is_stored_and_appears_on_worklist\nFAIL: test_high_heart_rate_is_flagged\nFAIL: test_low_heart_rate_is_flagged\n...\nRan 10 tests in 0.525s\nFAILED (failures=3)", file: 'api/rules.py on branch exercise/failing-test, and the real test output (shortened)' },
          task: 'Look at the change and the test run.',
          fields: [
            { id: 'pass', type: 'number', label: 'How many tests passed?' },
            { id: 'why', type: 'choice', label: 'Why is nothing flagged any more?', options: [{ v: 'never', t: 'No value can be above 120 and below 40 at the same time: the condition is never true' }, { v: 'syntax', t: 'The program has a syntax error' }, { v: 'db', t: 'The database is down' }] },
            { id: 'fix', type: 'choice', label: 'Which change makes all 10 tests pass?', options: [{ v: 'or', t: 'replace and by or' }, { v: 'del', t: 'delete the three failing tests' }, { v: 'gt', t: 'replace > by >=' }] },
          ],
          verify: v => {
            if (num(v.pass) !== 7) return { ok: false, partial: true, msg: '10 tests ran, 3 failed. The rest passed.' };
            if (v.why !== 'never') return { ok: false, partial: true, msg: 'The program still runs and the dashboard loads. The logic is wrong: “above 120 and below 40” is never true.' };
            if (v.fix !== 'or') return { ok: false, partial: true, msg: v.fix === 'del' ? 'Deleting tests hides the regression; P002’s 142 bpm would still vanish from the worklist.' : '>= would also flag exactly 120, which test_threshold_itself_is_not_flagged forbids, and the and stays wrong.' };
            return { ok: true, msg: 'Right: 7 passed. Without the tests, the change would have looked fine: no error, and an empty worklist looks like good news.' };
          },
          hints: ['Ran 10, failures 3.', 'Can a number be above 120 and below 40?'],
          solution: '7 · the condition is never true · replace and by or',
          success: 'Regression found.',
        },
        {
          id: 'pipeline',
          title: 'From commit to production',
          mode: 'report',
          learn: [
            '**Continuous Integration**: every change is built and tested automatically. A **pipeline** runs stages in order; a failing stage stops it. **Continuous Delivery** makes every passing change releasable, a person decides on production; **Continuous Deployment** releases automatically.',
            'Medical software usually uses delivery: release needs documented approval.',
          ],
          example: { figure: PIPE, caption: 'A typical pipeline for the RPM system.' },
          task: 'Order the stages after a push, and judge the result.',
          fields: order(STAGES, STAGE_OPTS, 's').concat([
            { id: 'stop', type: 'choice', label: 'Tom pushes the and-bug. Where does the pipeline stop?', options: [{ v: 'test', t: 'at the tests: no image is built' }, { v: 'prod', t: 'only in production, when nurses complain' }, { v: 'build', t: 'at the image build' }] },
            { id: 'green', type: 'choice', label: 'All tests are green. What is established?', options: [{ v: 'tested', t: 'The anticipated behaviour holds; clinical validity and safety need more evidence' }, { v: 'safe', t: 'The alert rule is clinically safe' }, { v: 'mdr', t: 'The software complies with MDR' }] },
          ]),
          verify: v => {
            const got = STAGES.map((_, i) => v['s' + (i + 1)]);
            if (new Set(got).size < got.length) return { ok: false, partial: true, msg: 'Use each stage once.' };
            const i = got.findIndex((x, j) => x !== STAGES[j]);
            if (i >= 0) return { ok: false, partial: true, msg: `Stage ${i + 1} is not right. Test first, then build and publish the image, then try it in staging, production last.` };
            if (v.stop !== 'test') return { ok: false, partial: true, msg: 'The first stage runs the tests; 3 fail, so the pipeline stops there.' };
            if (v.green !== 'tested') return { ok: false, partial: true, msg: 'Tests show that specific, anticipated behaviour holds. Clinical validity, MDR conformity and patient safety need clinical evaluation, risk management and human approval.' };
            return { ok: true, msg: 'Right. The Definition of Done from Lecture 9 can require “reviewed in a pull request, all CI checks green, image built”: each increment is then tested, versioned and traceable.' };
          },
          hints: ['Nothing is built from code that failed its tests.', 'Tests check what someone thought of.'],
          solution: 'test → build → push image → staging → production · stops at the tests · tests are one piece of evidence, not a safety case',
          success: 'Pipeline ordered.',
        },
      ],
      quiz: [
        {
          q: 'A rollback in production means:',
          options: [
            { t: 'Deploying the previous image tag again; schema or data changes may need more work', correct: true, why: 'Images are immutable and versioned, data are not (Lecture 11).' },
            { t: 'Running git revert on the production server', why: 'Production runs images, not a Git checkout.' },
            { t: 'Restoring last night’s backup in every case', why: 'Only if data were damaged; usually the previous version suffices.' },
          ],
        },
        {
          review: 'Review from chapter 5',
          q: 'The CI build stage runs `cp .env.example .env` before `docker compose build`. Why?',
          options: [
            { t: 'compose.yaml requires POSTGRES_PASSWORD; the template supplies a placeholder, the real secret stays out of Git', correct: true, why: 'Without .env, Compose stops with an explicit error.' },
            { t: 'To publish the real password to the pipeline', why: '.env.example contains only a placeholder.' },
            { t: 'Because Docker cannot build without a password', why: 'The requirement comes from compose.yaml, not from Docker.' },
          ],
        },
      ],
    },
  ],

  summary: [
    ['Working directory, staging area, repository', 'edit, git add, git commit; git push shares it with the remote'],
    ['Commit', 'snapshot of the whole project with author, message and parent; named by a hash'],
    ['Branch, merge', 'a movable pointer; merging combines two lines, conflicts only on the same lines'],
    ['Pull request', 'platform request to merge, with diff, review and automated checks'],
    ['Execution environment', 'configuration, libraries, runtime, operating system around the code'],
    ['VM / container', 'own kernel, strong isolation / shared kernel, light and fast'],
    ['Image, layer, cache', 'read-only package built from a Dockerfile; unchanged layers are reused'],
    ['Tag / digest', 'movable name / exact content'],
    ['Published port', 'host address : host port : container port'],
    ['Service name', 'resolved by Docker’s DNS inside the Compose network'],
    ['Named volume', 'storage outside the container; survives its removal'],
    ['CI / Continuous Delivery', 'build and test every change / every passing change releasable, a person releases'],
  ],

  done: {
    plain: true,
    lead: 'You followed a change through Git and resolved a conflict, handled a leaked password, named what differs between two laptops, read a Dockerfile and the RPM compose.yaml, predicted the build cache, ports, names and volumes, and found a regression before it reached the ward.',
    columns: ['Concept', 'In one line'],
    recap: [
      '**Git** records snapshots with intent; commits are local until pushed; branches and pull requests let a team work in parallel and trace requirements to code.',
      '**Nothing secret or real** goes into a repository: the history keeps everything.',
      '**Containers** package code with its runtime and libraries; they share the host kernel, VMs do not.',
      '**Dockerfiles** build images in layers; order them so the cache helps. Record digests for exact reproducibility.',
      '**Compose** declares the system: published ports on 127.0.0.1, service names instead of IPs, configuration from outside, named volumes for data.',
      '**Tests and CI** catch regressions early; green tests are evidence, not a safety case. Next week: the database behind the API.',
    ],
  },
};
})();
