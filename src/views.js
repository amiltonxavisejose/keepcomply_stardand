/* Ecrãs descritos como dados; as regras de negócio continuam em legacy/ */
export const f = (k, label, o = {}) => ({ k, label, ...o })
const dt = v => v ? new Date(v).toLocaleString('pt-PT') : '—'
const kz = v => 'Kz ' + v.toLocaleString('pt-PT')
const row = (cells, ...actions) => ({ cells, actions: actions.filter(Boolean) })
const table = (title, cols, rows) => ({ title, cols, rows })
const sel = (k, label, options, value) => f(k, label, { options, value })
const roles = ['Analista', 'Administrador']

export function password(s, u) {
  s.ask('Definir palavra-passe (ligação simulada)', [f('p', 'Nova palavra-passe (mín. 6)', { type: 'password' })], d => {
    if (d.p.length < 6) window.KC.fail('Mínimo 6 caracteres.')
    Object.assign(u, { pass: d.p, active: true, locked: false, tries: 0 })
    window.KC.log('Palavra-passe definida', u.email, 'Sucesso', u.t)
    s.msg = { title: 'Palavra-passe definida. Já pode entrar.', color: 'success' }
  })
}
export function pay(s, t) {
  const KC = window.KC, p = s.db.pays.find(p => p.t === t && p.state !== 'Pago')
  if (KC.now() > p.expires) Object.assign(p, { state: 'Pendente', ref: String(1e8 + Math.random() * 9e8 | 0), expires: KC.now() + 3 * KC.DAY })
  s.ask('Referência Multicaixa (fictícia)', [], () => { KC.services.pay(p.id); password(s, s.db.users.find(u => u.t === t)) },
    `Referência ${p.ref} · ${kz(p.value)}. Confirmar simula o pagamento; sem ele a conta não é activada.`)
}
function clientForm({ s, KC }, type, c = {}) {
  const col = type === 'Colectiva'
  const fields = [['name', col ? 'Denominação social' : 'Nome completo'], ['nif', 'NIF'], ['country', col ? 'País de constituição' : 'Nacionalidade'], ['address', 'Morada'], ...(col ? [['sector', 'Sector de actividade'], ['reps', 'Representantes']] : [['dob', 'Data de nascimento', 'date']])]
  s.ask(c.id ? 'Editar cliente' : 'Registar ' + type, fields.map(([k, l, t]) => f(k, l, { type: t, value: c[k] })), d => KC.services.client({ ...d, type }, c.id))
}
function search({ s, KC, go }, c) {
  const list = KC.mine('clients').filter(x => x.active)
  s.ask('Consultar listas', [sel('client', 'Cliente', ['—', ...list.map(x => ({ label: x.name, value: x.id }))], c?.id), f('name', 'Nome', { value: c?.name }), f('dob', 'Data de nascimento', { type: 'date', optional: true }), f('nation', 'Nacionalidade', { optional: true })],
    d => go('/consultas/' + KC.services.search(d).id))
}
function assess({ s, KC }, c) {
  const m = KC.config.matrixFor(c, KC.ten())
  s.ask('Avaliação de risco', m.criteria.map(x => sel(x.key, x.label, x.options.map(o => o.label))), d => {
    const a = KC.services.assess(c.id, d), high = a.level === 'Alto'
    s.ask(`Resultado: risco ${a.level} (${a.points} pontos)`, [sel('decision', 'Decisão', window.KC_MOCKS.catalog.decisions), f('why', 'Justificação', { optional: !high }), f('measures', 'Medidas de diligência reforçada', { optional: !high })],
      g => KC.services.decide(a, g), a.flags.length ? 'Agravado: ' + a.flags.join('; ') : 'Decisão humana obrigatória.')
  })
}
const checkRows = (x, list) => list.map(k => row([dt(k.date), k.name, k.who, k.hits.length], ['Ver', () => x.go('/consultas/' + k.id)]))
const auditTable = list => table('Registos (só de acréscimo)', ['Data', 'Quem', 'Operação', 'Entidade', 'Resultado'], list.slice().reverse().map(a => row([dt(a.date), a.who, a.op, a.obj, a.res])))

export const views = {
  dash({ KC }) {
    const t = KC.ten(), c = KC.mine('clients').filter(c => c.active), i = c.map(KC.kyc.info)
    const hits = KC.mine('checks').flatMap(k => k.hits).filter(h => h.status !== 'Falso positivo')
    return { title: 'Painel', note: KC.state(t) === 'Suspenso' ? 'Conta suspensa: apenas leitura e exportação.' : '',
      cards: [['Clientes activos', c.length], ['Consultas', KC.mine('checks').length], ...['Baixo', 'Médio', 'Alto'].map(l => ['Risco ' + l, i.filter(x => x.latestAssess?.level === l).length]), ['Avaliações pendentes', i.filter(x => !x.latestAssess).length], ['Possíveis PEP', hits.filter(h => h.type === 'PEP').length], ['Possíveis sanções', hits.filter(h => h.type !== 'PEP').length], ['Subscrição', KC.state(t)]],
      tables: [table('Alertas', ['Cliente', 'Alerta'], c.flatMap((c, n) => i[n].alerts.map(a => row([c.name, a.text]))))] }
  },
  clients(x) {
    return { title: 'Clientes', actions: ['Singular', 'Colectiva'].map(t => ['Novo: ' + t, () => clientForm(x, t)]),
      tables: [table('', ['Nome', 'Tipo', 'NIF', 'KYC'], x.KC.mine('clients').map(c => row([c.name, c.type, c.nif, c.active ? x.KC.kyc.info(c).status : 'Desactivado'], ['Abrir', () => x.go('/clientes/' + c.id)])))] }
  },
  client(x) {
    const { s, KC, id } = x, c = KC.own('clients', id), i = KC.kyc.info(c)
    const owners = i.owners, parent = o => owners.find(p => p.id === o.parent)?.name || c.name
    const owner = () => s.ask('Beneficiário efectivo', [f('name', 'Nome'), sel('parent', 'Participa em / controla', ['—', ...owners.map(o => ({ label: o.name, value: o.id }))]), sel('kind', 'Relação', ['Participação', 'Controlo']), f('pct', 'Percentagem', { type: 'number' })], d => KC.services.owner(id, d))
    const doc = () => s.ask('Documento', [sel('type', 'Tipo', window.KC_MOCKS.catalog.docTypes), f('number', 'Número'), f('expiry', 'Validade', { type: 'date', optional: true })], d => KC.services.doc(id, d))
    return { title: c.name, note: `${c.type} · NIF ${c.nif} · KYC: ${i.status}`,
      actions: [['Editar', () => clientForm(x, c.type, c)], ...(c.active ? [['Anexar documento', doc], ['Beneficiário', owner], ['Consultar listas', () => search(x, c)], ['Avaliar risco', () => assess(x, c)], ['Aprovar KYC', () => KC.services.approve(id)],
        ['Desactivar', () => { if (confirm('Desactivar este cliente?')) { KC.write(); c.active = false; KC.log('Cliente desactivado', c.name) } }]] : [])],
      tables: [
        table('Etapas KYC', ['Etapa', 'Estado', 'Detalhe'], i.steps.map(e => row([e.label, e.ok ? '✓' : 'Pendente', e.detail]))),
        table('Documentos', ['Tipo', 'Número', 'Estado'], i.docs.map(d => row([d.type, d.number, KC.kyc.docState(d)], ['Verificar / anular', () => KC.services.verifyDoc(d.id)]))),
        table('Cadeia de controlo (sem limite mínimo de 25%)', ['Nome', 'Em', 'Relação', '%'], owners.map(o => row([o.name, parent(o), o.kind, o.pct]))),
        table('Consultas', ['Data', 'Pesquisa', 'Utilizador', 'Resultados'], checkRows(x, KC.mine('checks').filter(k => k.client === id))),
        table('Avaliações', ['Data', 'Nível', 'Decisão'], KC.mine('assess').filter(a => a.client === id).map(a => row([dt(a.date), a.level, a.decision], ['Relatório', () => x.go('/relatorios/' + a.id)]))),
        auditTable(KC.mine('audit').filter(a => a.obj.includes(c.name)))] }
  },
  checks(x) { return { title: 'Consultas', note: 'Uma correspondência é apenas um indício: a decisão é do utilizador.', actions: [['Nova consulta', () => search(x)]], tables: [table('', ['Data', 'Pesquisa', 'Utilizador', 'Resultados'], checkRows(x, x.KC.mine('checks')))] } },
  check({ s, KC, id }) {
    const k = KC.own('checks', id)
    return { title: 'Consulta: ' + k.name, note: `${dt(k.date)} · ${k.who} · listas de ${k.listDate}`, actions: [['Exportar PDF', () => print()]],
      tables: [table('Correspondências', ['Nome', 'Tipo', 'Fonte', 'Semelhança', 'Classificação', 'Justificação'], k.hits.map((h, n) => row([h.name, h.type, h.source, h.score + '%', h.status, h.why], ['Classificar', () => s.ask('Classificar', [sel('status', 'Classificação', window.KC_MOCKS.catalog.matchStatuses), f('why', 'Justificação')], d => KC.services.classify(id, n, d))])))] }
  },
  report({ KC, id }) {
    const a = KC.own('assess', id)
    return { title: 'Relatório de risco: ' + a.name, note: `${KC.ten().name} · ${dt(a.date)} · ${a.who} · matriz v${a.matrix}. Avaliação não editável.`, cards: [['Nível', a.level], ['Pontos', a.points], ['Decisão', a.decision]], actions: [['Exportar PDF', () => print()]],
      tables: [table('Factores', ['Critério', 'Resposta', 'Pontos'], a.factors.map(x => row(x))), table('Fundamentação', ['Alertas', 'Justificação', 'Diligência'], [row([a.flags.join('; ') || '—', a.why || '—', a.measures || '—'])])] }
  },
  lists() {
    const M = window.KC_MOCKS
    return { title: 'Listas (fictícias)', tables: [table('PEP e sanções', ['Nome', 'Tipo', 'Fonte', 'Nacionalidade'], [...M.peps, ...M.sanctions].map(e => row([e.name, e.type, e.source, e.nationality || e.country || '—'])))] }
  },
  diligences({ s, KC }) {
    const t = KC.ten(), c = KC.config.cfg(t)
    return { title: 'Diligências', actions: s.user.role === 'Administrador' ? [['Editar limiares', () => s.ask('Limiares (pontos)', [f('medium', 'Médio a partir de', { type: 'number', value: c.thresholds.medium }), f('high', 'Alto a partir de', { type: 'number', value: c.thresholds.high })], d => {
        KC.write(); if (!(+d.medium > 0 && +d.high > +d.medium)) KC.fail('O limiar alto deve ser superior ao médio.'); c.thresholds = { medium: +d.medium, high: +d.high }; KC.log('Limiares alterados', t.name) })]] : [],
      tables: [table('Por nível', ['Nível', 'Intervalo', 'Medidas'], KC.config.diligencesFor(t).map(d => row([d.level, d.range, d.measures])))] }
  },
  users({ s, KC }) {
    const me = KC.me()
    return { title: 'Utilizadores', note: `Plano ${KC.ten().plan}: até ${KC.limit(KC.ten())} utilizadores activos.`,
      actions: [['Criar utilizador', () => s.ask('Novo utilizador (palavra-passe demo123)', [f('name', 'Nome'), f('email', 'E-mail', { type: 'email' }), sel('role', 'Perfil', roles)], d => KC.services.user(d))]],
      tables: [table('', ['Nome', 'E-mail', 'Perfil', 'Estado'], KC.mine('users').map(u => row([u.name, u.email, u.role, u.active ? 'Activo' : 'Inactivo'],
        ['Editar', () => s.ask('Editar utilizador', [f('name', 'Nome', { value: u.name }), sel('role', 'Perfil', roles, u.role)], d => { KC.admin(); KC.write(); if (u.id === me.id && d.role !== u.role) KC.fail('Não pode alterar o seu próprio perfil.'); Object.assign(u, d); KC.log('Utilizador editado', u.email) })],
        u.id !== me.id && [u.active ? 'Desactivar' : 'Reactivar', () => { KC.admin(); KC.write(); if (!u.active) KC.room(KC.ten()); u.active = !u.active; KC.log(u.active ? 'Utilizador reactivado' : 'Utilizador desactivado', u.email) }])))] }
  },
  billing({ s, KC }) {
    const t = KC.ten(), days = Math.ceil((t.due - KC.now()) / KC.DAY)
    return { title: 'Subscrição', note: days > 0 && days <= 15 ? `A subscrição vence em ${days} dia(s).` : 'Após a tolerância a conta fica só de leitura; os dados não são apagados.',
      cards: [['Plano', t.plan], ['Valor', kz(s.db.plans[t.plan].price)], ['Vencimento', dt(t.due)], ['Estado', KC.state(t)]],
      actions: [['Gerar referência', () => KC.services.reference()], ['Mudar de plano', () => s.ask('Mudar de plano', [sel('plan', 'Plano', Object.keys(s.db.plans), t.plan)], d => {
        KC.admin(); KC.write(); if (KC.mine('users').filter(u => u.active).length > s.db.plans[d.plan].users) KC.fail('Desactive utilizadores antes de reduzir o plano.')
        t.plan = d.plan; s.db.pays = s.db.pays.filter(p => p.t !== t.id || p.state !== 'Pendente'); KC.log('Plano alterado', d.plan) })], ['Demo: avançar 10 dias', () => { s.db.offset += 10; KC.log('Demo: data avançada', '10 dias') }]],
      tables: [table('Pagamentos', ['Referência', 'Plano', 'Valor', 'Estado'], KC.mine('pays').map(p => row([p.ref, p.plan, kz(p.value), p.state === 'Pendente' && KC.now() > p.expires ? 'Expirado' : p.state], p.state === 'Pendente' && ['Simular pagamento', () => KC.services.pay(p.id)])))] }
  },
  audit({ s, KC }) {
    const hidden = /Cliente|Consulta|Correspondência|Avaliação|Beneficiário|Documento|Verificação|KYC|Relação|Limiares/
    return { title: 'Auditoria', tables: [auditTable(s.operator ? s.db.audit.filter(a => !hidden.test(a.op)) : KC.mine('audit'))] }
  },
  operator({ s, KC }) {
    const d = s.db
    return { title: 'Painel KeepComply', note: 'Sem acesso a clientes, consultas ou avaliações dos tenants.',
      cards: [['Tenants', d.tenants.length], ['Suspensos', d.tenants.filter(t => KC.state(t) === 'Suspenso').length], ['Receita simulada', kz(d.pays.filter(p => p.state === 'Pago').reduce((n, p) => n + p.value, 0))], ['Listas / matriz', `${d.listDate} / v${d.matrix}`]],
      actions: [['Actualizar listas', () => { d.listDate = new Date(KC.now()).toISOString().slice(0, 10); KC.log('Listas actualizadas', d.listDate) }], ['Nova versão da matriz', () => { if (confirm('Publicar nova versão?')) { d.matrix++; KC.log('Matriz publicada', 'v' + d.matrix) } }]],
      tables: [table('Organizações', ['Nome', 'Plano', 'Estado', 'Vencimento'], d.tenants.map(t => row([t.name, t.plan, KC.state(t), dt(t.due)]))),
        table('Planos', ['Plano', 'Utilizadores', 'Preço'], Object.entries(d.plans).map(([n, p]) => row([n, p.users, kz(p.price)], ['Editar', () => s.ask('Plano ' + n, [f('u', 'Limite de utilizadores', { type: 'number', value: p.users }), f('v', 'Preço mensal (Kz)', { type: 'number', value: p.price })], x => {
          if (!(+x.u >= 1 && +x.v > 0)) KC.fail('Valores inválidos.'); d.plans[n] = { ...p, users: +x.u, price: +x.v }; KC.log('Plano editado', n) })])))] }
  }
}
