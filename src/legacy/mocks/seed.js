window.KC_MOCKS = window.KC_MOCKS || {};

/* Dados de demonstração iniciais (tenants, utilizadores, clientes, processos KYC/AML). */
KC_MOCKS.seed = function () {
  'use strict';
  const M = window.KC_MOCKS;
  const DAY = 864e5, now = Date.now();
  const iso = ms => new Date(ms).toISOString().slice(0, 10);

  const db = {
    v: 3, s: null, offset: 0,
    matrix: M.riskMatrix.version,
    listDate: iso(now),
    plans: JSON.parse(JSON.stringify(M.plans)),
    tenants: [], users: [], clients: [], owners: [], documents: [],
    checks: [], assess: [], pays: [], audit: []
  };

  [['t1', 'Sousa & Associados (Advocacia)', 'Essencial', 40, 'Advocacia'],
   ['t2', 'Contas Certas (Contabilidade)', 'Starter', -3, 'Contabilidade'],
   ['t3', 'Imobiliária Kianda', 'Profissional', -20, 'Imobiliário']
  ].forEach(([id, name, plan, n, category], i) => {
    db.tenants.push({ id, name, category, plan, nif: '500000000' + i, start: now - 60 * DAY, due: now + n * DAY, config: M.defaultConfig() });
    db.users.push({ id: 'a' + id, t: id, name: 'Admin ' + (i + 1), email: `admin${i + 1}@demo.ao`, pass: 'demo123', role: 'Administrador', active: true });
    db.pays.push({ id: 'p' + id, t: id, plan, ref: '91000000' + i, value: M.plans[plan].price, state: 'Pago', date: now - 30 * DAY });
  });
  db.users.push({ id: 'an1', t: 't1', name: 'Ana Analista', email: 'analista@demo.ao', pass: 'demo123', role: 'Analista', active: true });

  db.clients.push(
    { id: 'c1', t: 't1', type: 'Colectiva', name: 'Kwanza Trading, Lda', nif: '541700001', country: 'Angola', sector: 'Comércio por grosso', reps: 'João Santos', address: 'Rua da Missão, n.º 12, Luanda', active: true },
    { id: 'c2', t: 't1', type: 'Singular', name: 'Joao Santos', nif: '541700002', country: 'Angola', dob: '1980-05-15', address: 'Rua da Missão, n.º 12, Luanda', active: true },
    { id: 'c3', t: 't2', type: 'Singular', name: 'Viktor Petrov', nif: '541700003', country: 'Rússia', dob: '1975-02-11', address: 'Av. 4 de Fevereiro, Luanda', active: true },
    { id: 'c4', t: 't3', type: 'Singular', name: 'Carla Domingos', nif: '541700004', country: 'Angola', dob: '1990-08-03', address: 'Talatona, Luanda', active: true }
  );

  db.owners.push(
    { id: 'o1', t: 't1', c: 'c1', name: 'Holding Atlântico, SA', parent: '', pct: 80, kind: 'Participação' },
    { id: 'o2', t: 't1', c: 'c1', name: 'Marta Ngola Sebastião', parent: 'o1', pct: 20, kind: 'Controlo' }
  );

  db.documents.push(
    { id: 'd1', t: 't1', c: 'c1', type: 'Certidão comercial', number: 'CERT-2026/0412', expiry: iso(now + 300 * DAY), verified: true },
    { id: 'd2', t: 't1', c: 'c1', type: 'Documento de identificação', number: '004123456LA041', expiry: iso(now + 500 * DAY), verified: true },
    { id: 'd3', t: 't1', c: 'c2', type: 'Documento de identificação', number: '004567890LA042', expiry: iso(now + 400 * DAY), verified: true },
    { id: 'd4', t: 't3', c: 'c4', type: 'Documento de identificação', number: '005111222LA043', expiry: iso(now - 30 * DAY), verified: true }
  );

  const listDate = db.listDate;
  const pepHit = {
    listId: 'pep-001', type: 'PEP', name: 'João Manuel dos Santos', aliases: ['João Santos', 'J. M. dos Santos'],
    position: 'Ex-Secretário de Estado das Finanças', country: 'Angola', nationality: 'Angolana', dob: '1962-04-18',
    source: 'Registo PEP — Angola (fictício)', score: 100, status: 'Falso positivo',
    why: 'Homónimo: data de nascimento e nacionalidade diferentes; documento de identificação confirma.'
  };
  const sanHit = {
    listId: 'san-001', type: 'Sanção', name: 'Viktor Petrov', aliases: ['Viktor Petrof', 'V. Petrov'],
    program: 'Rede de tráfico de armas (fictício)', country: 'Rússia', nationality: 'Russa', dob: '1975-02-11',
    source: 'Sanções ONU (fictícia)', score: 100, status: 'Confirmado',
    why: 'Nome, data de nascimento e nacionalidade coincidem com a entrada da lista.'
  };

  db.checks.push(
    { id: 'k1', t: 't1', client: 'c1', name: 'Kwanza Trading, Lda', dob: '', nation: '', date: now - 12 * DAY, who: 'Admin 1', listDate, hits: [] },
    { id: 'k2', t: 't1', client: 'c1', name: 'Holding Atlântico, SA', dob: '', nation: '', date: now - 12 * DAY, who: 'Admin 1', listDate, hits: [] },
    { id: 'k3', t: 't1', client: 'c1', name: 'Marta Ngola Sebastião', dob: '', nation: '', date: now - 12 * DAY, who: 'Admin 1', listDate, hits: [] },
    { id: 'k4', t: 't1', client: 'c2', name: 'Joao Santos', dob: '1980-05-15', nation: 'Angola', date: now - 8 * DAY, who: 'Admin 1', listDate, hits: [pepHit] },
    { id: 'k5', t: 't2', client: 'c3', name: 'Viktor Petrov', dob: '1975-02-11', nation: 'Rússia', date: now - 20 * DAY, who: 'Admin 2', listDate, hits: [sanHit] }
  );

  db.assess.push(
    { id: 'a1', t: 't1', client: 'c1', name: 'Kwanza Trading, Lda', level: 'Médio', points: 3,
      factors: [['Natureza do cliente', 'Sociedade comercial', 1], ['Origem dos fundos', 'Actividade comercial', 1], ['Geografia', 'Angola', 0], ['Relação de negócio', 'Continuada', 1], ['Canal de distribuição', 'Presencial', 0]],
      flags: [], decision: 'Aceitar com monitorização', why: 'Documentação completa e actividade comercial documentada.', measures: '',
      date: now - 11 * DAY, who: 'Admin 1', matrix: 1 },
    { id: 'a2', t: 't1', client: 'c2', name: 'Joao Santos', level: 'Baixo', points: 0,
      factors: [['Natureza do cliente', 'Pessoa singular residente', 0], ['Origem dos fundos', 'Salário documentado', 0], ['Geografia', 'Angola', 0], ['Relação de negócio', 'Pontual de baixo valor', 0], ['Canal de distribuição', 'Presencial', 0]],
      flags: [], decision: 'Aceitar relação', why: 'Risco baixo; correspondência PEP classificada como falso positivo.', measures: '',
      date: now - 6 * DAY, who: 'Admin 1', matrix: 1 },
    { id: 'a3', t: 't2', client: 'c3', name: 'Viktor Petrov', level: 'Alto', points: 9,
      factors: [['Natureza do cliente', 'Sociedade comercial', 1], ['Origem dos fundos', 'Não comprovada', 2], ['Geografia', 'Jurisdição de risco elevado', 2], ['Relação de negócio', 'Elevado valor / invulgar', 2], ['Canal de distribuição', 'À distância sem verificação', 2]],
      flags: ['Sanção: Viktor Petrov (Confirmado)'], decision: 'Recusar relação',
      why: 'Correspondência confirmada em lista de sanções; relação recusada.',
      measures: 'Nenhuma operação iniciada; registo interno da decisão. Comunicação à UIF é manual e externa ao protótipo.',
      date: now - 19 * DAY, who: 'Admin 2', matrix: 1 }
  );

  db.clients.find(c => c.id === 'c1').kyc = { status: 'Aprovado', approvedAt: now - 10 * DAY, approvedBy: 'Admin 1', assessId: 'a1', checkId: 'k3', nextReview: now + 350 * DAY };

  db.audit.push(
    { date: now - 20 * DAY, who: 'Admin 2', t: 't2', op: 'Cliente registado', obj: 'Viktor Petrov', res: 'Sucesso' },
    { date: now - 19 * DAY, who: 'Admin 2', t: 't2', op: 'Avaliação e decisão registadas', obj: 'Viktor Petrov — Alto', res: 'Sucesso' },
    { date: now - 11 * DAY, who: 'Admin 1', t: 't1', op: 'Avaliação e decisão registadas', obj: 'Kwanza Trading, Lda — Médio', res: 'Sucesso' },
    { date: now - 10 * DAY, who: 'Admin 1', t: 't1', op: 'KYC aprovado', obj: 'Kwanza Trading, Lda — risco Médio; reavaliação em 12 meses', res: 'Sucesso' }
  );

  return db;
};
