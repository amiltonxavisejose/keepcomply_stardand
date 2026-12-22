import { formatDate, kz, isoDay } from './format.js'

export const f = (k, label, o = {}) => ({ k, label, ...o })
const sel = (k, label, options, value, o = {}) => f(k, label, { options, value, ...o })
const splitOptions = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean)

const getKC = () => window.KC
const catalog = () => window.KC_MOCKS.catalog

/* ---------- Sessão e subscrição ---------- */

function enterUser(s, router, KC, u) {
  s.run(() => { s.db.s = { u: u.id }; KC.log('Início de sessão', u.email) })
  router.push('/painel')
}

export function loginFlow(s, router) {
  const KC = getKC()
  s.ask('Entrar', [
    f('email', 'E-mail', { type: 'email', placeholder: 'nome@organizacao.ao', autocomplete: 'email' }),
    f('pass', 'Palavra-passe', { type: 'password', optional: true, placeholder: 'demo123', help: 'Obrigatória, excepto para recuperar a palavra-passe.' }),
    f('rec', 'Esqueci-me da palavra-passe', { type: 'checkbox', optional: true })
  ], d => {
    if (d.rec) {
      const u = s.db.users.find(u => u.email === d.email && u.active) || KC.fail('E-mail não encontrado.')
      return passwordFlow(s, u, 'Recuperar palavra-passe (ligação simulada)')
    }
    const u = KC.services.login(d.email, d.pass)
    if (u.role !== 'Administrador') return enterUser(s, router, KC, u)
    const code = String(100000 + Math.random() * 9e5 | 0)
    s.ask('Segundo factor', [
      f('c', 'Código de verificação', {
        placeholder: '000000', inputmode: 'numeric', maxlength: 6, half: true,
        validate: v => String(v).trim() === code || 'Código errado. Tente novamente.'
      })
    ], g => {
      if (g.c !== code) KC.fail('Código errado.')
      enterUser(s, router, KC, u)
    }, 'Introduza o código de 6 dígitos enviado por SMS simulado.', {
      submitLabel: 'Confirmar código',
      details: [{ label: 'SMS simulado', value: code, mono: true }, { label: 'Conta', value: u.email }]
    })
  }, 'Demonstração: palavra-passe demo123.', {
    submitLabel: 'Entrar',
    validate: d => !d.rec && !String(d.pass || '').trim() ? [{ name: 'pass', message: 'Introduza a palavra-passe.' }] : []
  })
}

export function passwordFlow(s, u, title = 'Definir palavra-passe (ligação simulada)') {
  const KC = getKC()
  s.ask(title, [
    f('p', 'Nova palavra-passe', {
      type: 'password', placeholder: 'Mínimo 6 caracteres',
      validate: v => String(v).length >= 6 || 'A palavra-passe deve ter pelo menos 6 caracteres.'
    })
  ], d => {
    Object.assign(u, { pass: d.p, active: true, locked: false, tries: 0 })
    KC.log('Palavra-passe definida', u.email, 'Sucesso', u.t)
    s.msg = { title: 'Palavra-passe definida. Já pode entrar.', color: 'success' }
  }, 'A ligação de definição de palavra-passe é simulada nesta demonstração.', { submitLabel: 'Definir palavra-passe' })
}

export function paymentFlow(s, t) {
  const KC = getKC()
  const p = s.db.pays.find(p => p.t === t && p.state !== 'Pago')
  if (!p) return KC.fail('Não existe referência pendente para esta organização.')
  if (KC.now() > p.expires) {
    Object.assign(p, { state: 'Pendente', ref: String(1e8 + Math.random() * 9e8 | 0), expires: KC.now() + 3 * KC.DAY })
    KC.log('Nova referência', p.ref, 'Sucesso', t)
  }
  s.ask('Referência Multicaixa (fictícia)', [], () => {
    KC.services.pay(p.id)
    const u = s.db.users.find(u => u.t === t)
    passwordFlow(s, u, 'Activar conta: definir palavra-passe')
  }, 'Confirme para simular o pagamento. Sem pagamento confirmado a conta não é activada e a palavra-passe não é definida.', {
    submitLabel: 'Simular pagamento',
    details: [
      { label: 'Referência', value: p.ref, mono: true },
      { label: 'Valor', value: kz(p.value) },
      { label: 'Validade', value: formatDate(p.expires) }
    ]
  })
}

export function subscribeFlow(s, plan) {
  const KC = getKC()
  s.ask('Subscrever ' + plan, [
    f('name', 'Nome da entidade'),
    f('nif', 'NIF', { half: true, inputmode: 'numeric' }),
    sel('category', 'Categoria (art. 2.º)', catalog().categories, undefined, { half: true }),
    f('admin', 'Nome do administrador'),
    f('email', 'E-mail do administrador', { type: 'email', placeholder: 'admin@organizacao.ao' }),
    f('ok', 'Aceito os termos (demonstração)', {
      type: 'checkbox',
      validate: v => v === true || 'É necessário aceitar os termos para continuar.'
    })
  ], d => {
    const p = KC.services.subscribe({ ...d, plan })
    paymentFlow(s, p.t)
  }, 'Depois de subscrever receberá uma referência Multicaixa fictícia para simular o pagamento.', { submitLabel: 'Continuar para pagamento' })
}

/* ---------- Clientes e KYC ---------- */

export function openClientForm(s, x, type, c = {}) {
  const { KC } = x
  const col = type === 'Colectiva'
  const custom = KC.config.fieldsFor(c, KC.ten()).map(fd => {
    if (fd.type !== 'select') return f(fd.key, fd.label, { type: fd.type || 'text', value: c[fd.key] ?? '', optional: true, half: true })
    const options = splitOptions(fd.options)
    return sel(fd.key, fd.label, options, options.includes(c[fd.key]) ? c[fd.key] : undefined, { optional: true, half: true })
  })
  const fields = [
    f('name', col ? 'Denominação social' : 'Nome completo', { value: c.name || '' }),
    f('nif', 'NIF', { value: c.nif || '', half: true, inputmode: 'numeric' }),
    f('country', col ? 'País de constituição' : 'Nacionalidade', { value: c.country || 'Angola', half: true }),
    f('address', 'Morada', { value: c.address || '' }),
    ...(col
      ? [f('sector', 'Sector de actividade', { value: c.sector || '', half: true }), f('reps', 'Representantes', { value: c.reps || '', half: true })]
      : [f('dob', 'Data de nascimento', { type: 'date', value: c.dob || '', half: true })]),
    ...custom
  ]
  s.ask(c.id ? 'Editar cliente' : 'Registar ' + (col ? 'pessoa colectiva' : 'pessoa singular'), fields, d => {
    KC.services.client({ ...d, type }, c.id)
    s.msg = { title: c.id ? 'Cliente actualizado.' : 'Cliente registado.', color: 'success' }
  }, custom.length ? 'Inclui campos personalizados definidos pelo administrador.' : '', {
    submitLabel: c.id ? 'Guardar alterações' : 'Registar cliente'
  })
}

export function searchFlow(s, x, c) {
  const { KC, go } = x
  const list = KC.mine('clients').filter(x => x.active)
  s.ask('Consultar listas', [
    sel('client', 'Cliente', [{ label: 'Nenhum cliente associado', value: '_none' }, ...list.map(c => ({ label: c.name, value: c.id }))], c?.id || '_none'),
    f('name', 'Nome a pesquisar', { value: c?.name || '', placeholder: 'Ex.: Santos Joao' }),
    f('dob', 'Data de nascimento', { type: 'date', value: c?.dob || '', optional: true, half: true }),
    f('nation', 'Nacionalidade', { value: c?.type === 'Singular' ? c.country || '' : '', optional: true, half: true })
  ], d => {
    const k = KC.services.search({ ...d, client: d.client === '_none' ? '' : d.client })
    go('/consultas/' + k.id)
  }, 'Pesquisa aproximada (acentos, ordem dos nomes e grafias). Data de nascimento e nacionalidade ajudam a confirmar a correspondência.', { submitLabel: 'Consultar listas' })
}

export function ownerFlow(s, KC, clientId, owners) {
  s.ask('Adicionar beneficiário efectivo', [
    f('name', 'Nome (pessoa ou entidade)'),
    sel('parent', 'Detém participação em / controla', [{ label: 'O próprio cliente', value: '_self' }, ...owners.map(o => ({ label: o.name, value: o.id }))], '_self'),
    sel('kind', 'Relação', ['Participação', 'Controlo'], undefined, { half: true }),
    f('pct', 'Percentagem', { type: 'number', min: 0, max: 100, half: true })
  ], d => {
    KC.services.owner(clientId, { ...d, parent: d.parent === '_self' ? '' : d.parent })
    s.msg = { title: 'Beneficiário efectivo registado.', color: 'success' }
  }, 'Não há limite mínimo de 25%: registe também quem controla por outros meios.', { submitLabel: 'Registar beneficiário' })
}

export function docFlow(s, KC, clientId) {
  s.ask('Anexar documento', [
    sel('type', 'Tipo de documento', catalog().docTypes, undefined),
    f('number', 'Número / identificação'),
    f('expiry', 'Validade', { type: 'date', optional: true, half: true })
  ], d => {
    KC.services.doc(clientId, d)
    s.msg = { title: 'Documento anexado.', color: 'success' }
  }, 'O documento fica «Por verificar» até validação por um utilizador.', { submitLabel: 'Anexar documento' })
}

export function classifyFlow(s, KC, checkId, index, hit) {
  s.ask('Classificar resultado', [
    sel('status', 'Classificação', catalog().matchStatuses, hit.status),
    f('why', 'Justificação', { type: 'textarea', value: hit.why || '', placeholder: 'Explique porque confirma ou exclui esta correspondência.' })
  ], d => {
    KC.services.classify(checkId, index, d)
    s.msg = { title: 'Classificação registada.', color: 'success' }
  }, `Resultado: ${hit.name} · ${hit.type} · ${hit.score}% de semelhança.`, { submitLabel: 'Registar classificação' })
}

export function assessFlow(s, KC, c) {
  if (!KC.mine('checks').some(k => k.client === c.id)) return KC.fail('Faça primeiro a consulta a listas deste cliente.')
  const mat = KC.config.matrixFor(c, KC.ten())
  const fields = mat.criteria.map(cr => sel(cr.key, cr.label + ((cr.weight ?? 1) !== 1 ? ` (peso ×${cr.weight})` : ''), cr.options.map(o => o.label)))
  const matInfo = `Matriz de risco v${mat.matrixVersion}${mat.hasOverride ? ' (personalizada para este cliente)' : ''} · ${mat.criteria.length} critério(s) · médio ≥ ${mat.thresholds.medium}; alto ≥ ${mat.thresholds.high} ou possível PEP/sanção.`
  s.ask('Avaliação de risco — ' + c.name, fields, d => {
    const a = KC.services.assess(c.id, d)
    const dil = KC.config.diligenceFor(KC.ten(), c, a.level, !!a.flags.length)
    const high = a.level === 'Alto'
    s.ask(`Resultado: risco ${a.level}`, [
      sel('decision', 'Decisão', catalog().decisions, undefined),
      f('why', 'Justificação', { type: 'textarea', value: '', optional: !high, placeholder: high ? 'Obrigatória para risco alto.' : 'Opcional.' }),
      f('measures', 'Medidas de diligência reforçada', { type: 'textarea', value: dil?.measures || '', optional: !high })
    ], g => {
      KC.services.decide(a, g)
      s.msg = { title: 'Avaliação e decisão registadas.', color: 'success' }
    }, a.flags.length ? 'Agravado por PEP ou sanção: decisão humana obrigatória.' : 'Decisão humana obrigatória.', {
      submitLabel: 'Registar decisão',
      details: [
        { label: 'Nível de risco', value: a.level, badge: { kind: 'risk', value: a.level } },
        { label: 'Pontuação', value: `${a.points} pontos` },
        { label: 'Diligência sugerida', value: dil?.measures || '—', full: true },
        ...(a.flags.length ? [{ label: 'Alertas', value: a.flags.join('; '), full: true }] : []),
        ...a.factors.map(x => ({ label: x[0], value: `${x[1]} (+${x[2]})` }))
      ]
    })
  }, matInfo, { submitLabel: 'Calcular risco', wide: true })
}

export function approveKycFlow(s, KC, c) {
  const info = KC.kyc.info(c)
  const months = KC.config.matrixFor(c, KC.ten()).reviewMonths[info.latestAssess?.level] || 12
  s.confirm({
    title: 'Aprovar KYC',
    message: `Aprovar o KYC de «${c.name}» e agendar a próxima reavaliação para daqui a ${months} meses?`,
    confirmLabel: 'Aprovar KYC',
    color: 'primary',
    success: 'KYC aprovado e reavaliação agendada.',
    onConfirm() {
      KC.services.approve(c.id)
    }
  })
}

export function deactivateClientFlow(s, KC, c) {
  s.confirm({
    title: 'Desactivar cliente',
    message: `Desactivar «${c.name}»? Os registos são conservados para auditoria, mas o cliente deixa de aparecer nas novas consultas.`,
    confirmLabel: 'Desactivar',
    color: 'error',
    success: 'Cliente desactivado.',
    onConfirm() {
      KC.write()
      c.active = false
      KC.log('Cliente desactivado', c.name)
    }
  })
}

/* ---------- Matriz, critérios e campos ---------- */

function validateMatrix(d) {
  const errors = []
  const medium = Number(d.medium), high = Number(d.high)
  if (!(medium >= 0) || !Number.isFinite(medium)) errors.push({ name: 'medium', message: 'Indique um limiar válido (0 ou mais).' })
  if (!(high > medium) || !Number.isFinite(high)) errors.push({ name: 'high', message: 'O limiar alto tem de ser superior ao médio.' })
  for (const [k, label] of [['mB', 'baixo'], ['mM', 'médio'], ['mA', 'alto']]) {
    const m = Number(d[k])
    if (!(m >= 1) || !Number.isFinite(m)) errors.push({ name: k, message: `Indique um prazo válido para risco ${label} (mínimo 1 mês).` })
  }
  return errors
}

export function editMatrixFlow(s, KC) {
  const cf = KC.config.cfg(KC.ten())
  s.ask('Editar limiares e prazos', [
    f('medium', 'Limiar risco médio (pontos)', { type: 'number', min: 0, value: cf.thresholds.medium, half: true }),
    f('high', 'Limiar risco alto (pontos)', { type: 'number', min: 1, value: cf.thresholds.high, half: true }),
    f('mB', 'Reavaliação risco baixo (meses)', { type: 'number', min: 1, value: cf.reviewMonths.Baixo, half: true }),
    f('mM', 'Reavaliação risco médio (meses)', { type: 'number', min: 1, value: cf.reviewMonths.Médio, half: true }),
    f('mA', 'Reavaliação risco alto (meses)', { type: 'number', min: 1, value: cf.reviewMonths.Alto, half: true })
  ], d => {
    KC.admin(); KC.write()
    const cfg = KC.config.cfg(KC.ten())
    const medium = +d.medium, high = +d.high
    if (!(medium >= 0) || !(high > medium)) KC.fail('O limiar alto tem de ser superior ao médio.')
    const months = ['mB', 'mM', 'mA'].map(k => +d[k])
    if (months.some(m => !(m >= 1) || !Number.isFinite(m))) KC.fail('Prazos de reavaliação inválidos.')
    cfg.thresholds = { medium, high }
    cfg.reviewMonths = { Baixo: months[0], Médio: months[1], Alto: months[2] }
    cfg.matrixVersion++
    KC.log('Matriz de risco actualizada', `Limiares ${medium}/${high}; reavaliação ${months.join('/')} meses`)
    s.msg = { title: 'Limiares e prazos actualizados.', color: 'success' }
  }, 'Aplica-se a toda a organização, excepto a clientes com personalização própria.', { validate: validateMatrix, submitLabel: 'Guardar limiares e prazos' })
}

export function editCriterionFlow(s, KC, key) {
  const cf = KC.config.cfg(KC.ten())
  const cr = cf.criteria.find(x => x.key === key)
  if (!cr) return KC.fail('Critério inexistente.')
  const fields = [
    ...(cr.legal ? [] : [f('label', 'Nome do critério', { value: cr.label })]),
    f('weight', 'Peso do critério', { type: 'number', min: 0, value: cr.weight ?? 1, half: true }),
    ...cr.options.flatMap((o, i) => [
      ...(cr.legal ? [] : [f('l' + i, `Texto da opção ${i + 1}`, { value: o.label, half: true })]),
      f('p' + i, `Pontos — ${o.label}`, { type: 'number', min: 0, value: o.points, half: true })
    ])
  ]
  s.ask('Editar critério — ' + cr.label, fields, d => {
    KC.admin(); KC.write()
    const cfg = KC.config.cfg(KC.ten())
    const item = cfg.criteria.find(x => x.key === key) || KC.fail('Critério inexistente.')
    const w = +d.weight
    if (!(w >= 0) || !Number.isFinite(w)) KC.fail('Peso inválido.')
    item.weight = w
    item.options.forEach((o, i) => {
      const p = +d['p' + i]
      if (!(p >= 0) || !Number.isFinite(p)) KC.fail('Pontuação inválida.')
      o.points = p
      if (!item.legal) {
        if (!String(d['l' + i] || '').trim()) KC.fail('Texto da opção obrigatório.')
        o.label = String(d['l' + i]).trim()
      }
    })
    if (!item.legal) {
      if (!String(d.label || '').trim()) KC.fail('Nome do critério obrigatório.')
      item.label = String(d.label).trim()
    }
    cfg.matrixVersion++
    KC.log('Matriz de risco actualizada', `Critério ${item.label} (peso ${w})`)
    s.msg = { title: 'Critério actualizado.', color: 'success' }
  }, cr.legal
    ? 'Critério exigido por lei: pode calibrar o peso e as pontuações, mas não alterar os textos nem remover.'
    : 'Campo personalizado: pode alterar nome, texto das opções, peso e pontuações.', { submitLabel: 'Guardar critério' })
}

function ownClientIds(KC, ids) {
  return (Array.isArray(ids) ? ids : []).filter(id => KC.mine('clients').some(c => c.id === id))
}

export function addCriterionFlow(s, KC, presetClientId = '') {
  const clientOpts = KC.mine('clients').map(c => ({ label: c.name, value: c.id }))
  s.ask('Adicionar campo de avaliação de risco', [
    f('label', 'Nome do campo'),
    f('weight', 'Peso do campo', { type: 'number', min: 0, value: 1, half: true }),
    f('o1', 'Opção 1 (menor risco)', { value: '', half: true }),
    f('p1', 'Pontos da opção 1', { type: 'number', min: 0, value: 0, half: true }),
    f('o2', 'Opção 2', { value: '', half: true }),
    f('p2', 'Pontos da opção 2', { type: 'number', min: 0, value: 1, half: true }),
    f('o3', 'Opção 3 (opcional)', { value: '', optional: true, half: true }),
    f('p3', 'Pontos da opção 3', { type: 'number', min: 0, value: 2, optional: true, half: true }),
    f('clients', 'Aplicar a clientes (vazio = todos)', { options: clientOpts, multiple: true, optional: true, value: presetClientId ? [presetClientId] : [] })
  ], d => {
    KC.admin(); KC.write()
    const label = String(d.label || '').trim()
    if (!label) KC.fail('Indique o nome do campo.')
    const weight = +d.weight
    if (!(weight >= 0) || !Number.isFinite(weight)) KC.fail('Peso inválido.')
    const options = [1, 2, 3].map(i => ({ label: String(d['o' + i] || '').trim(), points: Number(d['p' + i] || 0) })).filter(o => o.label)
    if (options.length < 2) KC.fail('Indique pelo menos duas opções.')
    if (options.some(o => !(o.points >= 0) || !Number.isFinite(o.points))) KC.fail('Pontuações inválidas.')
    const cfg = KC.config.cfg(KC.ten())
    const clients = ownClientIds(KC, d.clients)
    cfg.criteria.push({ key: 'cr_' + KC.uid(), label, legal: false, weight, clients, options })
    cfg.matrixVersion++
    KC.log('Campo de risco adicionado', label + ' — ' + (clients.length ? clients.length + ' cliente(s)' : 'todos os clientes'))
    s.msg = { title: 'Campo de avaliação de risco adicionado.', color: 'success' }
  }, 'O novo campo pode aplicar-se a toda a organização, a um único cliente ou a vários. Os critérios exigidos por lei não podem ser substituídos nem removidos.', {
    submitLabel: 'Adicionar campo de risco',
    validate: d => String(d.o3 || '').trim() && String(d.p3 ?? '') === '' ? [{ name: 'p3', message: 'Indique a pontuação da opção 3.' }] : []
  })
}

export function deleteCriterionFlow(s, KC, key) {
  const cf = KC.config.cfg(KC.ten())
  const item = cf.criteria.find(x => x.key === key)
  if (!item) return KC.fail('Critério inexistente.')
  if (item.legal) return KC.fail('Critério exigido por lei: não pode ser removido.')
  s.confirm({
    title: 'Remover campo de risco',
    message: `Remover o campo «${item.label}» da matriz? As avaliações já registadas mantêm os seus resultados.`,
    confirmLabel: 'Remover',
    color: 'error',
    success: 'Campo de avaliação de risco removido.',
    onConfirm() {
      KC.admin(); KC.write()
      const cfg = KC.config.cfg(KC.ten())
      const i = cfg.criteria.findIndex(x => x.key === key)
      if (i < 0) KC.fail('Critério inexistente.')
      cfg.criteria.splice(i, 1)
      Object.values(cfg.clientOverrides || {}).forEach(ov => { if (ov.weights) delete ov.weights[key] })
      cfg.matrixVersion++
      KC.log('Campo de risco removido', item.label)
    }
  })
}

export function overrideFlow(s, KC, clientId) {
  const c = KC.own('clients', clientId)
  const cf = KC.config.cfg(KC.ten())
  const ov = (cf.clientOverrides || {})[clientId] || {}
  const th = { ...cf.thresholds, ...(ov.thresholds || {}) }
  const rm = { ...cf.reviewMonths, ...(ov.reviewMonths || {}) }
  const applicable = cf.criteria.filter(cr => !cr.clients?.length || cr.clients.includes(clientId))
  s.ask('Matriz personalizada — ' + c.name, [
    ...applicable.map(cr => f('w_' + cr.key, `Peso — ${cr.label}${cr.legal ? ' (exigido por lei)' : ''}`, {
      type: 'number', min: 0, half: true, value: (ov.weights && ov.weights[cr.key]) ?? cr.weight ?? 1
    })),
    f('medium', 'Limiar risco médio (pontos)', { type: 'number', min: 0, value: th.medium, half: true }),
    f('high', 'Limiar risco alto (pontos)', { type: 'number', min: 1, value: th.high, half: true }),
    f('mB', 'Reavaliação risco baixo (meses)', { type: 'number', min: 1, value: rm.Baixo, half: true }),
    f('mM', 'Reavaliação risco médio (meses)', { type: 'number', min: 1, value: rm.Médio, half: true }),
    f('mA', 'Reavaliação risco alto (meses)', { type: 'number', min: 1, value: rm.Alto, half: true })
  ], d => {
    KC.admin(); KC.write()
    const cfg = KC.config.cfg(KC.ten())
    const medium = +d.medium, high = +d.high
    if (!(medium >= 0) || !(high > medium)) KC.fail('O limiar alto tem de ser superior ao médio.')
    const months = ['mB', 'mM', 'mA'].map(k => +d[k])
    if (months.some(m => !(m >= 1) || !Number.isFinite(m))) KC.fail('Prazos de reavaliação inválidos.')
    const weights = {}
    applicable.forEach(cr => {
      const w = +d['w_' + cr.key]
      if (!(w >= 0) || !Number.isFinite(w)) KC.fail('Peso inválido: ' + cr.label)
      weights[cr.key] = w
    })
    cfg.clientOverrides = { ...(cfg.clientOverrides || {}), [clientId]: { weights, thresholds: { medium, high }, reviewMonths: { Baixo: months[0], Médio: months[1], Alto: months[2] } } }
    cfg.matrixVersion++
    KC.log('Matriz personalizada', c.name)
    s.msg = { title: 'Matriz do cliente actualizada.', color: 'success' }
  }, 'Esta personalização aplica-se apenas a este cliente; os restantes mantêm a matriz da organização.', {
    submitLabel: 'Guardar matriz do cliente', wide: true,
    validate: d => {
      const errors = validateMatrix(d)
      applicable.forEach(cr => {
        const w = Number(d['w_' + cr.key])
        if (!(w >= 0) || !Number.isFinite(w)) errors.push({ name: 'w_' + cr.key, message: 'Peso inválido.' })
      })
      return errors
    }
  })
}

export function clearOverrideFlow(s, KC, clientId) {
  const c = KC.own('clients', clientId)
  s.confirm({
    title: 'Remover personalização da matriz',
    message: `Remover a personalização da matriz de «${c.name}»? O cliente passa a usar a matriz da organização.`,
    confirmLabel: 'Remover personalização',
    color: 'error',
    success: 'Personalização removida.',
    onConfirm() {
      KC.admin(); KC.write()
      const cfg = KC.config.cfg(KC.ten())
      if (cfg.clientOverrides) delete cfg.clientOverrides[clientId]
      KC.log('Matriz personalizada removida', c.name)
    }
  })
}

export function addFieldFlow(s, KC, presetClientId = '') {
  const clientOpts = KC.mine('clients').map(c => ({ label: c.name, value: c.id }))
  s.ask('Adicionar campo ao cliente', [
    f('label', 'Nome do campo'),
    sel('type', 'Tipo', [
      { label: 'Texto', value: 'text' },
      { label: 'Data', value: 'date' },
      { label: 'Número', value: 'number' },
      { label: 'Lista', value: 'select' }
    ], 'text', { half: true }),
    f('options', 'Opções (só para campo de lista)', { optional: true, placeholder: 'Separadas por vírgula. Ex.: Sim, Não', help: 'Obrigatório apenas quando o tipo é Lista.' }),
    f('clients', 'Aplicar a clientes (vazio = todos)', { options: clientOpts, multiple: true, optional: true, value: presetClientId ? [presetClientId] : [] })
  ], d => {
    KC.admin(); KC.write()
    const label = String(d.label || '').trim()
    if (!label) KC.fail('Indique o nome do campo.')
    if (!['text', 'date', 'number', 'select'].includes(d.type)) KC.fail('Tipo inválido.')
    const options = splitOptions(d.options)
    if (d.type === 'select' && !options.length) KC.fail('Indique as opções da lista.')
    const cfg = KC.config.cfg(KC.ten())
    const clients = ownClientIds(KC, d.clients)
    cfg.customFields.push({ key: 'cf_' + KC.uid(), label, type: d.type, options: d.type === 'select' ? options.join(', ') : '', clients })
    KC.log('Campo de cliente adicionado', label + ' — ' + (clients.length ? clients.length + ' cliente(s)' : 'todos os clientes'))
    s.msg = { title: 'Campo adicionado aos formulários de cliente.', color: 'success' }
  }, 'Os campos exigidos por lei continuam obrigatórios e não podem ser alterados nem removidos. O novo campo pode aplicar-se a todos os clientes, a um ou a vários.', {
    submitLabel: 'Adicionar campo',
    validate: d => d.type === 'select' && !splitOptions(d.options).length ? [{ name: 'options', message: 'Indique pelo menos uma opção para o campo de lista.' }] : []
  })
}

export function deleteFieldFlow(s, KC, key) {
  const cf = KC.config.cfg(KC.ten())
  const fd = (cf.customFields || []).find(x => x.key === key)
  if (!fd) return KC.fail('Campo inexistente.')
  s.confirm({
    title: 'Remover campo personalizado',
    message: `Remover o campo «${fd.label}» dos formulários de cliente? Os valores já guardados deixam de ser apresentados.`,
    confirmLabel: 'Remover',
    color: 'error',
    success: 'Campo removido.',
    onConfirm() {
      KC.admin(); KC.write()
      const cfg = KC.config.cfg(KC.ten())
      cfg.customFields = cfg.customFields.filter(x => x.key !== key)
      KC.log('Campo de cliente removido', fd.label)
    }
  })
}

/* ---------- Utilizadores, subscrição e operador ---------- */

export function createUserFlow(s, KC) {
  s.ask('Criar utilizador', [
    f('name', 'Nome'),
    f('email', 'E-mail', { type: 'email', placeholder: 'nome@organizacao.ao' }),
    sel('role', 'Perfil', ['Analista', 'Administrador'], undefined)
  ], d => {
    KC.services.user(d)
    s.msg = { title: 'Utilizador criado. Palavra-passe de demonstração: demo123.', color: 'success' }
  }, 'Convite simulado. O novo utilizador entra com a palavra-passe de demonstração demo123.', { submitLabel: 'Criar utilizador' })
}

export function editUserFlow(s, KC, u, me) {
  s.ask('Editar utilizador', [
    f('name', 'Nome', { value: u.name }),
    sel('role', 'Perfil', ['Analista', 'Administrador'], u.role, { half: true })
  ], d => {
    KC.admin(); KC.write()
    if (u.id === me.id && d.role !== u.role) KC.fail('Não pode alterar o seu próprio perfil.')
    Object.assign(u, d)
    KC.log('Utilizador editado', u.email)
    s.msg = { title: 'Utilizador actualizado.', color: 'success' }
  }, '', { submitLabel: 'Guardar alterações' })
}

export function toggleUserFlow(s, KC, u, me) {
  const perform = () => {
    KC.admin(); KC.write()
    if (!u.active) KC.room(KC.ten())
    u.active = !u.active
    KC.log(u.active ? 'Utilizador reactivado' : 'Utilizador desactivado', u.email)
  }
  if (u.active) {
    s.confirm({
      title: 'Desactivar utilizador',
      message: `Desactivar «${u.name}» (${u.email})? Deixa de conseguir iniciar sessão, mas os registos são conservados.`,
      confirmLabel: 'Desactivar',
      color: 'error',
      success: 'Utilizador desactivado.',
      onConfirm: perform
    })
  } else {
    s.run(perform, 'Utilizador reactivado.')
  }
}

export function changePlanFlow(s, KC) {
  const t = KC.ten()
  s.ask('Mudar de plano', [
    sel('plan', 'Plano', Object.keys(s.db.plans), t.plan, { half: true })
  ], d => {
    KC.admin(); KC.write()
    if (KC.mine('users').filter(u => u.active).length > s.db.plans[d.plan].users) KC.fail('Desactive utilizadores antes de reduzir o plano.')
    t.plan = d.plan
    s.db.pays = s.db.pays.filter(p => p.t !== t.id || p.state !== 'Pendente')
    KC.log('Plano alterado', d.plan)
    s.msg = { title: 'Plano alterado. O novo valor aplica-se à próxima referência.', color: 'success' }
  }, 'Demonstração: o novo valor aplica-se à próxima referência. As referências pendentes são canceladas.', { submitLabel: 'Guardar plano' })
}

export function operatorUpdateListsFlow(s, KC) {
  s.run(() => {
    s.db.listDate = new Date(KC.now()).toISOString().slice(0, 10)
    KC.log('Listas actualizadas', s.db.listDate)
  }, 'Listas actualizadas.')
}

export function operatorPublishMatrixFlow(s, KC) {
  s.confirm({
    title: 'Publicar nova versão da matriz',
    message: 'Publicar uma nova versão da matriz global? As avaliações antigas mantêm a versão que utilizaram.',
    confirmLabel: 'Publicar versão',
    color: 'primary',
    success: 'Nova versão da matriz publicada.',
    onConfirm() {
      s.db.matrix++
      KC.log('Matriz publicada', 'v' + s.db.matrix)
    }
  })
}

export function editTenantFlow(s, KC, t) {
  s.ask('Editar organização — ' + t.name, [
    f('name', 'Nome', { value: t.name }),
    f('nif', 'NIF', { value: t.nif || '', half: true }),
    sel('category', 'Categoria', catalog().categories, t.category, { half: true }),
    sel('plan', 'Plano', Object.keys(s.db.plans), t.plan, { half: true }),
    f('due', 'Vencimento da subscrição', { type: 'date', value: t.due ? isoDay(t.due) : '', half: true })
  ], d => {
    const name = String(d.name || '').trim()
    if (!name) KC.fail('Indique o nome.')
    if (!s.db.plans[d.plan]) KC.fail('Plano inválido.')
    t.name = name; t.nif = d.nif; t.category = d.category; t.plan = d.plan
    if (d.due) t.due = new Date(d.due + 'T12:00:00').getTime()
    KC.log('Organização editada', t.name, 'Sucesso', t.id)
    s.msg = { title: 'Organização actualizada.', color: 'success' }
  }, 'O operador gere subscrições e planos; não tem acesso aos clientes, consultas ou avaliações da organização.', { submitLabel: 'Guardar organização' })
}

export function operatorNewTenantFlow(s, KC) {
  s.ask('Nova organização', [
    f('name', 'Nome da organização'),
    f('nif', 'NIF', { half: true }),
    sel('category', 'Categoria (art. 2.º)', catalog().categories, undefined, { half: true }),
    sel('plan', 'Plano', Object.keys(s.db.plans), undefined, { half: true }),
    f('admin', 'Nome do administrador', { half: true }),
    f('email', 'E-mail do administrador', {
      type: 'email', placeholder: 'admin@organizacao.ao',
      validate: v => !s.db.users.some(u => u.email === v) || 'Já existe um utilizador com este e-mail.'
    })
  ], d => {
    const name = String(d.name || '').trim()
    if (!name) KC.fail('Indique o nome da organização.')
    if (!d.email || s.db.users.some(u => u.email === d.email)) KC.fail('E-mail inválido ou já registado.')
    if (!s.db.plans[d.plan]) KC.fail('Plano inválido.')
    const id = KC.uid(), config = window.KC_MOCKS.defaultConfig()
    config.matrixVersion = s.db.matrix
    s.db.tenants.push({ id, name, nif: d.nif, category: d.category, plan: d.plan, start: KC.now(), due: KC.now() + 30 * KC.DAY, config })
    s.db.users.push({ id: KC.uid(), t: id, name: d.admin, email: d.email, pass: 'demo123', role: 'Administrador', active: true })
    KC.log('Organização criada', name + ' — admin ' + d.email, 'Sucesso', id)
    s.msg = { title: `Organização criada. Acesso: ${d.email} / demo123`, color: 'success' }
  }, 'Organização activa por 30 dias (demo). O administrador criado recebe acesso imediato com a palavra-passe demo123.', { submitLabel: 'Criar organização' })
}

export function operatorToggleTenantFlow(s, KC, t) {
  const st = KC.state(t)
  const block = st === 'Suspenso' || st === 'Em tolerância'
  if (block) {
    s.run(() => {
      t.due = KC.now() + 30 * KC.DAY
      KC.log('Organização reactivada', t.name, 'Sucesso', t.id)
    }, 'Organização reactivada por 30 dias (demo).')
  } else {
    s.confirm({
      title: 'Suspender organização',
      message: `Suspender «${t.name}»? A conta fica em modo só de leitura e os dados são conservados.`,
      confirmLabel: 'Suspender',
      color: 'error',
      success: 'Organização suspensa: conta só de leitura.',
      onConfirm() {
        t.due = KC.now() - (KC.TOL + 1) * KC.DAY
        KC.log('Organização suspensa', t.name, 'Sucesso', t.id)
      }
    })
  }
}

export function operatorRefFlow(s, KC, t) {
  s.run(() => {
    const plan = s.db.plans[t.plan] || KC.fail('Plano inválido.')
    const ref = String(1e8 + Math.random() * 9e8 | 0)
    s.db.pays.push({ id: KC.uid(), t: t.id, plan: t.plan, value: plan.price, ref, state: 'Pendente', expires: KC.now() + 3 * KC.DAY })
    KC.log('Referência gerada', ref, 'Sucesso', t.id)
    s.msg = { title: `Referência gerada para ${t.name}: ${ref}`, color: 'success' }
  })
}

export function operatorNewPlanFlow(s, KC) {
  s.ask('Novo plano', [
    f('name', 'Nome do plano', {
      validate: v => !s.db.plans[String(v || '').trim()] || 'Já existe um plano com esse nome.'
    }),
    f('users', 'Limite de utilizadores', { type: 'number', min: 1, value: 3, half: true }),
    f('price', 'Preço mensal (Kz)', { type: 'number', min: 1, value: 25000, half: true }),
    f('features', 'Descrição / funcionalidades', { type: 'textarea', optional: true, rows: 2 })
  ], d => {
    const name = String(d.name || '').trim()
    if (!name) KC.fail('Indique o nome do plano.')
    if (s.db.plans[name]) KC.fail('Já existe um plano com esse nome.')
    if (!(d.users >= 1) || !(d.price > 0)) KC.fail('Valores inválidos.')
    s.db.plans[name] = { users: Math.round(+d.users), price: +d.price, features: String(d.features || '').trim() }
    KC.log('Plano criado', name)
    s.msg = { title: 'Plano criado.', color: 'success' }
  }, '', { submitLabel: 'Criar plano' })
}

export function operatorEditPlanFlow(s, KC, n) {
  const p = s.db.plans[n]
  s.ask('Plano ' + n, [
    f('u', 'Limite de utilizadores', { type: 'number', min: 1, value: p.users, half: true }),
    f('v', 'Preço mensal (Kz)', { type: 'number', min: 1, value: p.price, half: true }),
    f('f', 'Descrição / funcionalidades', { type: 'textarea', optional: true, rows: 2, value: p.features || '' })
  ], d => {
    if (!(d.u >= 1 && d.v > 0)) KC.fail('Valores inválidos.')
    s.db.plans[n] = { ...s.db.plans[n], users: Math.round(+d.u), price: +d.v, features: String(d.f || '').trim() }
    KC.log('Plano editado', n)
    s.msg = { title: 'Plano actualizado.', color: 'success' }
  }, '', { submitLabel: 'Guardar alterações' })
}
