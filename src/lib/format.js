const pad = n => String(n).padStart(2, '0')

function toDate(value) {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value + 'T12:00:00')
  return new Date(value)
}

export function formatDate(value) {
  const d = toDate(value)
  if (!d || Number.isNaN(d.getTime())) return '—'
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/* A hora só é mostrada na auditoria e no histórico. */
export function formatDateTime(value) {
  const d = toDate(value)
  if (!d || Number.isNaN(d.getTime())) return '—'
  return `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function kz(value) {
  return `Kz ${Number(value || 0).toLocaleString('pt-PT')}`
}

export function isoDay(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function statusColor(kind, value) {
  const map = {
    risk: { Baixo: 'success', 'Médio': 'warning', Alto: 'error', Agravado: 'error' },
    kyc: { Aprovado: 'success', 'Pronto para decisão': 'warning', 'Em revisão': 'warning', 'Em análise': 'warning', 'Em onboarding': 'neutral', Recusado: 'error' },
    doc: { Verificado: 'success', 'Por verificar': 'warning', Expirado: 'error' },
    payment: { Pago: 'success', Pendente: 'warning', Expirado: 'error', 'Em tolerância': 'warning', Suspenso: 'error' },
    match: { Confirmado: 'error', 'Em análise': 'warning', 'Falso positivo': 'success' },
    user: { Activo: 'success', Inactivo: 'neutral' },
    result: { Sucesso: 'success', Recusado: 'error', Pendente: 'warning', Falhado: 'error' },
    list: { PEP: 'warning', 'Sanção': 'error' },
    matrix: { Personalizada: 'warning', 'Campos específicos': 'neutral', 'Matriz da organização': 'neutral' },
    client: { Activo: 'success', Desactivado: 'neutral' }
  }
  return map[kind]?.[value] || 'neutral'
}
