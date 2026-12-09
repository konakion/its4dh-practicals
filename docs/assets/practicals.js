/*
 * The practical sessions of the lab (level 1 of the navigation).
 *
 * To add a session: write docs/assets/practical-NN.js (window.PRACTICAL with the same
 * `id` as here), add docs/practical-NN.md with `practical: practical-NN` in its front
 * matter, add it to `nav` in mkdocs.yml, and set its entry below to status: 'ready'.
 * Entries with status 'soon' are shown as "Coming soon" and are not clickable.
 */
window.ITS4DH_LAB = {
  course: 'IT Systems for Digital Health Experts',
  title: 'ITS4DH Practical Lab',
  lead: 'One hands-on practical per lecture week. Each one takes about 90 minutes: read a little, try it yourself in a real Linux system, get feedback straight away.',
  note: 'Progress is saved in this browser only. All data in the practicals is synthetic: no real patients are involved.',
  sessions: [
    { id: 'its4dh-p01', slug: 'practical-01', number: 'Practical 01', title: 'OS fundamentals', navTitle: 'Linux terminal fundamentals',
      subtitle: 'The Linux terminal: files, folders, logs and pipes.', pillar: 'Pillar 1: Operating systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p02', slug: 'practical-02', number: 'Practical 02', title: 'Processes & threads', navTitle: 'Processes & threads',
      subtitle: 'Run, inspect and stop processes. Make waiting programs faster with threads, and keep shared data safe.', pillar: 'Pillar 1: Operating systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p03', slug: 'practical-03', number: 'Practical 03', title: 'IPC & scheduling', navTitle: 'IPC & scheduling',
      subtitle: 'Let processes talk through pipes and sockets, cause and fix a race and a deadlock, and be the scheduler.', pillar: 'Pillar 1: Operating systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p04', slug: 'practical-04', number: 'Practical 04', title: 'Memory & file systems', navTitle: 'Memory & file systems',
      subtitle: 'Look inside the address space of a process, watch pages load on demand, cause an out-of-memory kill, and solve a full disk that still has free space.', pillar: 'Pillar 1: Operating systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p05', slug: 'practical-05', number: 'Practical 05', title: 'Networks & the Internet', navTitle: 'Networks & the Internet',
      subtitle: 'Find the address and the way out of a ward laptop, watch real packets leave it, route a packet by hand, and walk the DNS hierarchy yourself.', pillar: 'Pillar 2: Internet & WWW', minutes: 90, status: 'ready' },
    { id: 'its4dh-p06', slug: 'practical-06', number: 'Practical 06', title: 'Transport & the Web', navTitle: 'Transport & the Web',
      subtitle: 'Find out who listens on which port, watch the TCP handshake, talk HTTP by hand to a patient portal, and see why it needs HTTPS.', pillar: 'Pillar 2: Internet & WWW', minutes: 90, status: 'ready' },
    { id: 'its4dh-p07', slug: 'practical-07', number: 'Practical 07', title: 'Web applications & APIs', navTitle: 'Web applications & APIs',
      subtitle: 'Follow one request through every layer, open up a patient portal into web server, backend and database, and read, write and break its REST API.', pillar: 'Pillar 2: Internet & WWW', minutes: 90, status: 'ready' },
    { id: 'its4dh-p08', slug: 'practical-08', number: 'Practical 08', title: 'Secure web communication', navTitle: 'Secure web communication',
      subtitle: 'Encrypt, hash and sign, agree on a key in public, check a chain of certificates, watch a TLS handshake, and find out where patient data is readable behind a load balancer.', pillar: 'Pillar 2: Internet & WWW', minutes: 90, status: 'ready' },
    { id: 'its4dh-p09', slug: 'practical-09', number: 'Practical 09', title: 'From requirements to architecture', navTitle: 'Requirements to architecture',
      subtitle: 'Sharpen requirements, write user stories for a Scrum team, complete and test a BPMN model, order a sequence diagram, choose an architecture for a small team, and run a message queue through a morning.', pillar: 'Pillar 3: Complex IT systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p10', slug: 'practical-10', number: 'Practical 10', title: 'Build, package, deliver', navTitle: 'Git, Docker & CI/CD',
      subtitle: 'Follow a change through Git and resolve a conflict, read a Dockerfile and a Compose file, predict ports, names and volumes, and catch a regression before it reaches the ward.', pillar: 'Pillar 3: Complex IT systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p11', slug: 'practical-11', number: 'Practical 11', title: 'Asking the database', navTitle: 'Databases & SQL',
      subtitle: 'Write real SQL in your browser: filter, join and group monitoring data, change it safely with transactions, and compare keyword search with vector search.', pillar: 'Pillar 3: Complex IT systems', minutes: 90, status: 'ready' },
    { id: 'its4dh-p12', slug: 'practical-12', number: 'Practical 12', title: 'Scale, operate, extend', navTitle: 'Cloud, Kubernetes & AI',
      subtitle: 'Split duties in the cloud, calculate capacity and downtime, read a Kubernetes manifest, investigate a slow worklist, fill in a permission matrix, and follow a question through MCP.', pillar: 'Pillar 3: Complex IT systems', minutes: 90, status: 'ready' },
  ],
};
