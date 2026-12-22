<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import {
  openClientForm, docFlow, ownerFlow, searchFlow, assessFlow, approveKycFlow, deactivateClientFlow
} from '../lib/flows.js'
import { formatDate, formatDateTime } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import { useMedia } from '../lib/viewport.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const route = useRoute()
const router = useRouter()
const KC = window.KC
const x = { s, KC, go: p => router.push(p) }
const isMobile = useMedia('(max-width: 639px)')

const tab = ref('dados')
const step = ref('identificacao')

const client = computed(() => {
  try {
    return KC.own('clients', String(route.params.id))
  } catch {
    return null
  }
})
usePageTitle(() => client.value?.name || 'Ficha do cliente')

const info = computed(() => (client.value ? KC.kyc.info(client.value) : null))
const matrix = computed(() => (client.value ? KC.config.matrixFor(client.value, KC.ten()) : null))

const customFields = computed(() => {
  if (!client.value) return []
  return KC.config.fieldsFor(client.value, KC.ten()).map(fd => ({
    label: fd.label,
    value: fd.type === 'date' ? formatDate(client.value[fd.key]) : (String(client.value[fd.key] ?? '').trim() || '—')
  }))
})

const detailItems = computed(() => {
  const c = client.value
  if (!c) return []
  const col = c.type === 'Colectiva'
  return [
    { label: 'Tipo de cliente', value: col ? 'Pessoa colectiva' : 'Pessoa singular' },
    { label: 'NIF', value: c.nif || '—' },
    { label: col ? 'País de constituição' : 'Nacionalidade', value: c.country || '—' },
    col ? { label: 'Sector de actividade', value: c.sector || '—' } : { label: 'Data de nascimento', value: formatDate(c.dob) },
    ...(col ? [{ label: 'Representantes', value: c.reps || '—' }] : []),
    { label: 'Morada', value: c.address || '—', full: true }
  ]
})

/* Etapas KYC */
const stepItems = computed(() => (info.value?.steps || []).map((st, idx) => ({
  value: st.key, title: st.label, ok: st.ok, n: idx + 1,
  description: st.ok ? 'Concluída' : 'Pendente'
})))
const selectedStep = computed(() => {
  const steps = info.value?.steps || []
  const st = steps.find(item => item.key === step.value) || steps[0]
  return st ? { ...st, n: steps.indexOf(st) + 1 } : null
})
const selectedAction = computed(() => actionForStep(selectedStep.value?.key))

watch(() => route.params.id, () => {
  tab.value = 'dados'
  step.value = info.value?.steps.find(st => !st.ok)?.key || 'decisao'
}, { immediate: true })

/* Mantém a etapa seleccionada coerente quando o processo muda sem mudar de rota. */
watch(() => info.value?.steps, () => {
  if (!info.value?.steps.some(st => st.key === step.value)) step.value = info.value?.steps[0]?.key || 'identificacao'
})

function actionForStep(key) {
  const c = client.value
  if (!c || !c.active) return null
  const i = info.value
  if (key === 'identificacao') return { label: 'Editar dados', icon: 'i-lucide-pencil', run: () => openClientForm(s, x, c.type, c) }
  if (key === 'documentos') return { label: 'Anexar documento', icon: 'i-lucide-paperclip', run: () => docFlow(s, KC, c.id) }
  if (key === 'beneficiarios') return c.type === 'Colectiva' ? { label: 'Adicionar beneficiário', icon: 'i-lucide-user-plus', run: () => ownerFlow(s, KC, c.id, owners.value) } : null
  if (key === 'triagem') return { label: 'Consultar listas', icon: 'i-lucide-scan-search', run: () => searchFlow(s, x, c) }
  if (key === 'risco') return { label: 'Avaliar risco', icon: 'i-lucide-shield-alert', run: () => assessFlow(s, KC, c) }
  if (key === 'decisao') {
    if (i.canApprove) return { label: 'Aprovar KYC', icon: 'i-lucide-badge-check', run: () => approveKycFlow(s, KC, c) }
    if (i.rejected) return { label: 'Nova avaliação de risco', icon: 'i-lucide-shield-alert', run: () => assessFlow(s, KC, c) }
    if (!i.latestAssess) return { label: 'Avaliar risco', icon: 'i-lucide-shield-alert', run: () => assessFlow(s, KC, c) }
  }
  return null
}

const nextAction = computed(() => {
  const pending = info.value?.steps.find(st => !st.ok)
  return pending ? actionForStep(pending.key) : null
})

const stepperUi = {
  header: 'gap-2',
  trigger: 'size-8 bg-transparent text-default group-data-[state=active]:bg-transparent group-data-[state=completed]:bg-transparent group-data-[state=active]:text-default group-data-[state=completed]:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  indicator: 'size-8',
  separator: 'bg-gray-200 group-data-[state=completed]:bg-gray-200',
  title: 'text-xs text-gray-500 sm:text-sm group-data-[state=active]:text-highlighted',
  description: 'text-xs text-muted'
}

/* Cabeçalho: acções */
const headerMenu = computed(() => {
  const c = client.value
  const i = info.value
  if (!c) return []
  const items = [
    { label: 'Editar dados', icon: 'i-lucide-pencil', onSelect: () => openClientForm(s, x, c.type, c) }
  ]
  if (c.active) {
    items.push(
      { label: 'Anexar documento', icon: 'i-lucide-paperclip', onSelect: () => docFlow(s, KC, c.id) },
      { label: 'Adicionar beneficiário', icon: 'i-lucide-user-plus', onSelect: () => ownerFlow(s, KC, c.id, owners.value) },
      { label: 'Consultar listas', icon: 'i-lucide-scan-search', onSelect: () => searchFlow(s, x, c) },
      { label: 'Avaliar risco', icon: 'i-lucide-shield-alert', onSelect: () => assessFlow(s, KC, c) }
    )
    if (i.canApprove) items.push({ label: 'Aprovar KYC', icon: 'i-lucide-badge-check', onSelect: () => approveKycFlow(s, KC, c) })
    items.push(
      { type: 'separator' },
      { label: 'Desactivar cliente', icon: 'i-lucide-user-x', color: 'error', onSelect: () => deactivateClientFlow(s, KC, c) }
    )
  }
  return items
})

/* Documentos */
const docRows = computed(() => (info.value?.docs || []).map(d => ({
  id: d.id,
  type: d.type,
  number: d.number,
  expiry: d.expiry ? formatDate(d.expiry) : 'Sem validade',
  expiryTs: d.expiry ? new Date(d.expiry + 'T12:00:00').getTime() : 0,
  state: KC.kyc.docState(d),
  verified: !!d.verified,
  expired: KC.kyc.docExpired(d),
  raw: d
})))
const docColumns = [
  { accessorKey: 'type', header: 'Tipo' },
  { accessorKey: 'number', header: 'Número' },
  { id: 'expiry', accessorKey: 'expiryTs', header: 'Validade' },
  { id: 'state', accessorKey: 'state', header: 'Estado' },
  { id: 'actions', header: '' }
]
function docMenu(row) {
  if (row.verified) {
    return [{ label: 'Anular verificação', icon: 'i-lucide-undo-2', onSelect: () => toggleDoc(row) }]
  }
  return [{
    label: row.expired ? 'Documento expirado' : 'Verificar documento',
    icon: 'i-lucide-badge-check',
    disabled: row.expired,
    onSelect: () => toggleDoc(row)
  }]
}
function toggleDoc(row) {
  s.run(() => KC.services.verifyDoc(row.id), row.verified ? 'Verificação anulada.' : 'Documento verificado.')
}

/* Beneficiários efectivos */
const owners = computed(() => (client.value ? KC.mine('owners').filter(o => o.c === client.value.id) : []))
function flattenOwners(parent = '', depth = 0, mult = 100) {
  const out = []
  owners.value.filter(o => (o.parent || '') === parent).forEach(o => {
    const effective = +(mult * (+o.pct || 0) / 100).toFixed(2)
    const parentOwner = parent ? owners.value.find(x => x.id === parent) : null
    out.push({
      id: o.id, name: o.name, kind: o.kind, pct: +o.pct || 0, effective, depth,
      parentName: parentOwner?.name || 'O próprio cliente'
    })
    out.push(...flattenOwners(o.id, depth + 1, effective))
  })
  return out
}
const ownerRows = computed(() => flattenOwners())
const ownerColumns = [
  { id: 'name', accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'kind', header: 'Relação' },
  { accessorKey: 'pct', header: 'Percentagem' },
  { accessorKey: 'effective', header: 'Efectiva' },
  { accessorKey: 'parentName', header: 'Detém em' }
]

/* Consultas */
const checks = computed(() => {
  if (!client.value) return []
  return KC.mine('checks').filter(k => k.client === client.value.id).slice().sort((a, b) => b.date - a.date)
})
const checkRows = computed(() => checks.value.map(k => ({
  id: k.id, ts: k.date, date: formatDate(k.date), name: k.name, who: k.who, hitsCount: k.hits.length
})))
const checkColumns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { accessorKey: 'name', header: 'Pesquisa' },
  { accessorKey: 'who', header: 'Utilizador' },
  { id: 'hitsCount', accessorKey: 'hitsCount', header: 'Resultados' },
  { id: 'actions', header: '' }
]
const checkMenu = row => [
  { label: 'Ver comprovativo', icon: 'i-lucide-file-text', onSelect: () => router.push('/consultas/' + row.id) }
]

/* Avaliações */
const assessRows = computed(() => {
  if (!client.value) return []
  return KC.mine('assess').filter(a => a.client === client.value.id).slice().sort((a, b) => b.date - a.date)
    .map(a => ({ id: a.id, ts: a.date, date: formatDate(a.date), level: a.level, points: a.points, decision: a.decision, who: a.who }))
})
const assessColumns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { id: 'level', accessorKey: 'level', header: 'Nível' },
  { accessorKey: 'points', header: 'Pontos' },
  { accessorKey: 'decision', header: 'Decisão' },
  { accessorKey: 'who', header: 'Por' },
  { id: 'actions', header: '' }
]
const assessMenu = row => [
  { label: 'Abrir relatório', icon: 'i-lucide-file-text', onSelect: () => router.push('/relatorios/' + row.id) }
]

/* Histórico */
const historyRows = computed(() => {
  const c = client.value
  if (!c) return []
  return KC.mine('audit').filter(a => String(a.obj || '').includes(c.name)).slice().sort((a, b) => b.date - a.date)
    .map((a, idx) => ({ id: idx + '-' + a.date, ts: a.date, when: formatDateTime(a.date), who: a.who, op: a.op, obj: a.obj, res: a.res }))
})
const historyColumns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { accessorKey: 'who', header: 'Quem' },
  { accessorKey: 'op', header: 'Operação' },
  { accessorKey: 'obj', header: 'Detalhe' },
  { accessorKey: 'res', header: 'Resultado' }
]

const tabItems = computed(() => {
  const i = info.value
  return [
    { label: 'Dados', value: 'dados', icon: 'i-lucide-id-card', slot: 'dados' },
    { label: 'Documentos', value: 'documentos', icon: 'i-lucide-paperclip', badge: i.docs.length, slot: 'documentos' },
    { label: 'Beneficiários', value: 'beneficiarios', icon: 'i-lucide-users-round', badge: owners.value.length, slot: 'beneficiarios' },
    { label: 'Consultas', value: 'consultas', icon: 'i-lucide-scan-search', badge: checks.value.length, slot: 'consultas' },
    { label: 'Avaliações', value: 'avaliacoes', icon: 'i-lucide-shield-alert', badge: assessRows.value.length, slot: 'avaliacoes' },
    { label: 'Histórico', value: 'historico', icon: 'i-lucide-history', slot: 'historico' }
  ]
})
const tabsUi = { root: 'mt-5 gap-4', list: 'w-full overflow-x-auto', trigger: 'shrink-0' }
</script>

<template>
  <div v-if="!client" class="py-10">
    <UEmpty
      icon="i-lucide-file-question"
      title="Cliente não encontrado"
      description="O cliente indicado não existe nesta organização ou o endereço está incorrecto."
      :actions="[{ label: 'Voltar aos clientes', to: '/clientes', color: 'neutral', variant: 'outline' }]"
    />
  </div>

  <div v-else class="space-y-5">
    <UBreadcrumb :items="[{ label: 'Clientes', icon: 'i-lucide-users', to: '/clientes' }, { label: client.name }]" />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl">{{ client.name }}</h1>
          <StatusBadge kind="kyc" :value="info.status" />
          <StatusBadge kind="client" :value="client.active ? 'Activo' : 'Desactivado'" />
          <UBadge v-if="info.overdue" color="error" variant="subtle" label="Reavaliação em atraso" />
        </div>
        <p class="mt-1.5 text-sm text-muted">
          {{ client.type }} · NIF {{ client.nif }} · {{ info.done }}/{{ info.total }} etapas KYC concluídas
        </p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton v-if="nextAction" :icon="nextAction.icon" @click="nextAction.run">{{ nextAction.label }}</UButton>
        <UDropdownMenu :items="headerMenu" :content="{ align: 'end' }">
          <UButton color="neutral" variant="outline" trailing-icon="i-lucide-chevron-down">Acções</UButton>
        </UDropdownMenu>
      </div>
    </div>

    <div v-if="!client.active" class="space-y-2">
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-user-x"
        title="Cliente desactivado"
        description="Os registos são conservados para auditoria. O cliente deixa de aparecer nas novas consultas e não pode ser editado nem avaliado."
      />
    </div>

    <div v-if="info.alerts.length" class="space-y-2">
      <UAlert
        v-for="(a, idx) in info.alerts"
        :key="idx"
        :color="a.type === 'erro' ? 'error' : 'warning'"
        variant="subtle"
        :icon="a.type === 'erro' ? 'i-lucide-circle-alert' : 'i-lucide-triangle-alert'"
        :title="a.text"
      />
    </div>

    <UCard :ui="{ header: 'flex flex-wrap items-center justify-between gap-2', body: 'p-4 sm:p-5' }">
      <template #header>
        <div class="min-w-0">
          <h2 class="text-sm font-semibold text-highlighted">Processo KYC &amp; AML</h2>
          <p class="mt-0.5 text-xs text-muted">Seleccione uma etapa para ver o detalhe e a acção seguinte.</p>
        </div>
        <UBadge color="neutral" variant="soft" :label="`${info.done}/${info.total} etapas`" />
      </template>

      <UStepper
        v-model="step"
        :items="stepItems"
        :orientation="isMobile ? 'vertical' : 'horizontal'"
        :linear="false"
        size="sm"
        color="neutral"
        :ui="stepperUi"
      >
        <template #indicator="{ item }">
          <span
            class="flex size-7 items-center justify-center rounded-full text-xs font-semibold"
            :class="item.ok
              ? 'bg-gray-100 text-gray-700 ring-1 ring-gray-300'
              : item.value === step
                ? 'bg-gray-900 text-white'
                : 'bg-white text-gray-400 ring-1 ring-gray-200'"
          >
            <UIcon v-if="item.ok" name="i-lucide-check" class="size-4" />
            <template v-else>{{ item.n }}</template>
          </span>
        </template>
      </UStepper>

      <div v-if="selectedStep" class="mt-5 flex flex-col gap-3 rounded-lg border border-default bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex min-w-0 items-start gap-3">
          <UIcon
            :name="selectedStep.ok ? 'i-lucide-circle-check' : 'i-lucide-circle-dashed'"
            class="mt-0.5 size-5 shrink-0"
            :class="selectedStep.ok ? 'text-gray-700' : 'text-gray-400'"
          />
          <div class="min-w-0">
            <p class="text-sm font-medium text-highlighted">{{ selectedStep.n }}. {{ selectedStep.label }}</p>
            <p class="mt-0.5 text-sm text-gray-600">{{ selectedStep.detail }}</p>
          </div>
        </div>
        <UButton
          v-if="selectedAction"
          color="neutral"
          variant="outline"
          size="sm"
          :icon="selectedAction.icon"
          class="shrink-0 self-start sm:self-auto"
          @click="selectedAction.run"
        >
          {{ selectedAction.label }}
        </UButton>
      </div>

      <div v-if="info.rejected" class="mt-4">
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-ban"
          title="Relação recusada"
          description="O processo fica encerrado e registado para auditoria. Para uma nova relação, avalie novamente com outra decisão ou registe um novo cliente."
        />
      </div>
      <div v-else-if="info.approved && client.kyc" class="mt-4">
        <UAlert
          color="success"
          variant="subtle"
          icon="i-lucide-badge-check"
          title="KYC aprovado e em monitorização"
          :description="`Aprovado por ${client.kyc.approvedBy} em ${formatDate(client.kyc.approvedAt)}. Próxima reavaliação: ${formatDate(client.kyc.nextReview)} (risco ${info.latestAssess?.level}: ${matrix.reviewMonths[info.latestAssess?.level]} meses).`"
        />
      </div>
    </UCard>

    <UTabs v-model="tab" :items="tabItems" color="neutral" :ui="tabsUi">
      <template #dados>
        <div class="grid gap-4 lg:grid-cols-3">
          <UCard class="lg:col-span-2" :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-4 sm:p-5' }">
            <template #header>
              <h2 class="text-sm font-semibold text-highlighted">Identificação</h2>
              <UButton v-if="client.active" color="neutral" variant="ghost" size="xs" icon="i-lucide-pencil" @click="openClientForm(s, x, client.type, client)">Editar</UButton>
            </template>
            <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div v-for="item in detailItems" :key="item.label" :class="item.full ? 'sm:col-span-2' : ''">
                <dt class="text-xs font-medium uppercase tracking-wide text-muted">{{ item.label }}</dt>
                <dd class="mt-1 break-words text-sm text-highlighted">{{ item.value }}</dd>
              </div>
            </dl>
            <div v-if="customFields.length" class="mt-5 border-t border-default pt-5">
              <h3 class="text-sm font-semibold text-highlighted">Campos adicionais</h3>
              <dl class="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div v-for="item in customFields" :key="item.label">
                  <dt class="text-xs font-medium uppercase tracking-wide text-muted">{{ item.label }}</dt>
                  <dd class="mt-1 break-words text-sm text-highlighted">{{ item.value }}</dd>
                </div>
              </dl>
            </div>
          </UCard>

          <div class="space-y-4">
            <UCard :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-4 sm:p-5' }">
              <template #header>
                <h2 class="text-sm font-semibold text-highlighted">Estado do processo</h2>
                <StatusBadge kind="kyc" :value="info.status" />
              </template>
              <dl class="space-y-3 text-sm">
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Etapas concluídas</dt>
                  <dd class="font-medium text-highlighted">{{ info.done }} de {{ info.total }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Última avaliação</dt>
                  <dd class="font-medium text-highlighted">{{ info.latestAssess ? formatDate(info.latestAssess.date) : '—' }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Nível de risco</dt>
                  <dd>
                    <StatusBadge v-if="info.latestAssess" kind="risk" :value="info.latestAssess.level" />
                    <span v-else class="text-muted">—</span>
                  </dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Próxima reavaliação</dt>
                  <dd class="font-medium text-highlighted">{{ client.kyc?.nextReview ? formatDate(client.kyc.nextReview) : '—' }}</dd>
                </div>
              </dl>
            </UCard>

            <UCard :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-4 sm:p-5' }">
              <template #header>
                <h2 class="text-sm font-semibold text-highlighted">Matriz de risco aplicável</h2>
                <UBadge v-if="matrix.hasOverride" color="warning" variant="subtle" label="Personalizada" />
              </template>
              <dl class="space-y-3 text-sm">
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Versão</dt>
                  <dd class="font-medium text-highlighted">v{{ matrix.matrixVersion }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Critérios aplicáveis</dt>
                  <dd class="font-medium text-highlighted">{{ matrix.criteria.length }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Limiares médio / alto</dt>
                  <dd class="font-medium text-highlighted">{{ matrix.thresholds.medium }} / {{ matrix.thresholds.high }} pts</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">Reavaliação B/M/A</dt>
                  <dd class="font-medium text-highlighted">{{ matrix.reviewMonths.Baixo }}/{{ matrix.reviewMonths.Médio }}/{{ matrix.reviewMonths.Alto }} meses</dd>
                </div>
              </dl>
            </UCard>
          </div>
        </div>
      </template>

      <template #documentos>
        <div class="space-y-4">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">Documentos comprovativos anexados ao processo. Os documentos ficam «Por verificar» até validação.</p>
            <UButton
              v-if="client.active"
              color="neutral"
              variant="outline"
              icon="i-lucide-paperclip"
              class="shrink-0 self-start sm:self-auto"
              @click="docFlow(s, KC, client.id)"
            >
              Anexar documento
            </UButton>
          </div>
          <DataTable
            :rows="docRows"
            :columns="docColumns"
            search-placeholder="Pesquisar por tipo, número ou estado…"
            :search-keys="['type', 'number', 'state']"
            initial-sort="type"
            empty="Nenhum documento anexado no processo KYC."
          >
            <template #expiry-cell="{ row }">{{ row.original.expiry }}</template>
            <template #state-cell="{ row }">
              <StatusBadge kind="doc" :value="row.original.state" />
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="docMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do documento" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #beneficiarios>
        <div class="space-y-4">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">Beneficiários efectivos e relações de controlo do cliente.</p>
            <UButton
              v-if="client.active"
              color="neutral"
              variant="outline"
              icon="i-lucide-user-plus"
              class="shrink-0 self-start sm:self-auto"
              @click="ownerFlow(s, KC, client.id, owners)"
            >
              Adicionar beneficiário
            </UButton>
          </div>
          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            title="Sem limite mínimo de 25%"
            description="Registe também quem controla a pessoa colectiva por outros meios. A percentagem efectiva é calculada ao longo da cadeia de participação."
          />
          <DataTable
            :rows="ownerRows"
            :columns="ownerColumns"
            search-placeholder="Pesquisar beneficiário…"
            :search-keys="['name', 'kind', 'parentName']"
            initial-sort="name"
            empty="Nenhum beneficiário efectivo registado."
          >
            <template #name-cell="{ row }">
              <div class="flex items-center gap-1.5" :style="{ paddingLeft: row.original.depth * 16 + 'px' }">
                <UIcon v-if="row.original.depth" name="i-lucide-corner-down-right" class="size-4 shrink-0 text-gray-400" />
                <span class="font-medium text-highlighted">{{ row.original.name }}</span>
              </div>
            </template>
            <template #pct-cell="{ row }">{{ row.original.pct }}%</template>
            <template #effective-cell="{ row }">{{ row.original.effective }}%</template>
          </DataTable>
        </div>
      </template>

      <template #consultas>
        <div class="space-y-4">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">Consultas a listas de sanções e PEP associadas a este cliente.</p>
            <UButton
              v-if="client.active"
              color="neutral"
              variant="outline"
              icon="i-lucide-scan-search"
              class="shrink-0 self-start sm:self-auto"
              @click="searchFlow(s, x, client)"
            >
              Nova consulta
            </UButton>
          </div>
          <DataTable
            :rows="checkRows"
            :columns="checkColumns"
            :search-keys="['name', 'who']"
            search-placeholder="Pesquisar consulta…"
            initial-sort="ts"
            initial-sort-desc
            empty="Sem consultas registadas para este cliente."
          >
            <template #ts-cell="{ row }">{{ row.original.date }}</template>
            <template #hitsCount-cell="{ row }">
              <UBadge color="neutral" variant="soft" :label="`${row.original.hitsCount} resultado(s)`" />
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="checkMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da consulta" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #avaliacoes>
        <div class="space-y-4">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">
              Avaliações de risco registadas com a matriz v{{ matrix.matrixVersion }}{{ matrix.hasOverride ? ' (personalizada para este cliente)' : '' }}.
            </p>
            <UButton
              v-if="client.active"
              color="neutral"
              variant="outline"
              icon="i-lucide-shield-alert"
              class="shrink-0 self-start sm:self-auto"
              @click="assessFlow(s, KC, client)"
            >
              Avaliar risco
            </UButton>
          </div>
          <DataTable
            :rows="assessRows"
            :columns="assessColumns"
            :search-keys="['decision', 'who', 'level']"
            search-placeholder="Pesquisar avaliação…"
            initial-sort="ts"
            initial-sort-desc
            empty="Sem avaliações registadas para este cliente."
          >
            <template #ts-cell="{ row }">{{ row.original.date }}</template>
            <template #level-cell="{ row }">
              <StatusBadge kind="risk" :value="row.original.level" />
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="assessMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da avaliação" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #historico>
        <div class="space-y-4">
          <p class="text-sm text-muted">Registo de auditoria das operações associadas a este cliente.</p>
          <DataTable
            :rows="historyRows"
            :columns="historyColumns"
            :search-keys="['who', 'op', 'obj', 'res']"
            search-placeholder="Pesquisar no histórico…"
            initial-sort="ts"
            initial-sort-desc
            empty="Sem registos de auditoria para este cliente."
          >
            <template #ts-cell="{ row }">{{ row.original.when }}</template>
            <template #res-cell="{ row }">
              <StatusBadge kind="result" :value="row.original.res" />
            </template>
          </DataTable>
        </div>
      </template>
    </UTabs>
  </div>
</template>
