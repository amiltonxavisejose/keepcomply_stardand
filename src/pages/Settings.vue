<script setup>
import { computed, ref } from 'vue'
import { useApp } from '../stores/app.js'
import {
  editMatrixFlow, editCriterionFlow, addCriterionFlow, deleteCriterionFlow,
  overrideFlow, clearOverrideFlow, addFieldFlow, deleteFieldFlow
} from '../lib/flows.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
const M = window.KC_MOCKS
usePageTitle('Configurações de risco e campos')

const tab = ref('matriz')
const tenant = computed(() => KC.ten())
const cf = computed(() => KC.config.cfg(tenant.value))
const clients = computed(() => KC.mine('clients'))

const typeLabels = { text: 'Texto', date: 'Data', number: 'Número', select: 'Lista' }
const scopeLabel = ids => (ids?.length ? ids.map(id => clients.value.find(c => c.id === id)?.name || id).join(', ') : 'Todos os clientes')

const cards = computed(() => [
  { label: 'Versão da matriz', value: 'v' + cf.value.matrixVersion, icon: 'i-lucide-layers' },
  { label: 'Limiar risco médio', value: cf.value.thresholds.medium + ' pts', icon: 'i-lucide-gauge' },
  { label: 'Limiar risco alto', value: cf.value.thresholds.high + ' pts', icon: 'i-lucide-shield-alert' },
  { label: 'Reavaliação B/M/A', value: `${cf.value.reviewMonths.Baixo}/${cf.value.reviewMonths.Médio}/${cf.value.reviewMonths.Alto} meses`, icon: 'i-lucide-calendar-clock' }
])

/* Matriz da organização */
const criteriaRows = computed(() => cf.value.criteria.map(cr => ({
  id: cr.key,
  key: cr.key,
  label: cr.label,
  legal: !!cr.legal,
  typeLabel: cr.legal ? 'Exigido por lei' : 'Personalizado',
  weight: cr.weight ?? 1,
  options: cr.options.map(o => ({ label: o.label, points: o.points })),
  optionsText: cr.options.map(o => `${o.label} ${o.points}`).join('; '),
  scopeText: scopeLabel(cr.clients),
  clients: cr.clients || []
})))
const criteriaColumns = [
  { accessorKey: 'label', header: 'Critério' },
  { accessorKey: 'weight', header: 'Peso' },
  { id: 'options', accessorKey: 'optionsText', header: 'Opções (pontos)' },
  { accessorKey: 'scopeText', header: 'Âmbito' },
  { id: 'actions', header: '' }
]
const criteriaMenu = row => {
  const items = [
    { label: 'Editar critério', icon: 'i-lucide-pencil', onSelect: () => editCriterionFlow(s, KC, row.key) }
  ]
  if (!row.legal) {
    items.push({ type: 'separator' }, { label: 'Remover critério', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => deleteCriterionFlow(s, KC, row.key) })
  }
  return items
}

/* Matriz por cliente */
const clientRows = computed(() => clients.value.map(c => {
  const m = KC.config.matrixFor(c, tenant.value)
  const scoped = m.criteria.length !== m.allCriteria.length
  return {
    id: c.id,
    name: c.name,
    criteria: m.criteria.length,
    matrixKind: m.hasOverride ? 'Personalizada' : (scoped ? 'Campos específicos' : 'Matriz da organização'),
    thresholds: `médio ≥ ${m.thresholds.medium} · alto ≥ ${m.thresholds.high}`,
    review: `${m.reviewMonths.Baixo}/${m.reviewMonths.Médio}/${m.reviewMonths.Alto} meses`,
    hasOverride: m.hasOverride
  }
}))
const clientColumns = [
  { accessorKey: 'name', header: 'Cliente' },
  { accessorKey: 'criteria', header: 'Critérios' },
  { id: 'matrixKind', accessorKey: 'matrixKind', header: 'Matriz' },
  { id: 'thresholds', accessorKey: 'thresholds', header: 'Limiares' },
  { accessorKey: 'review', header: 'Prazos' },
  { id: 'actions', header: '' }
]
const clientMenu = row => {
  const items = [
    { label: 'Personalizar matriz', icon: 'i-lucide-sliders-horizontal', onSelect: () => overrideFlow(s, KC, row.id) },
    { label: 'Adicionar campo de risco', icon: 'i-lucide-list-plus', onSelect: () => addCriterionFlow(s, KC, row.id) }
  ]
  if (row.hasOverride) {
    items.push({ type: 'separator' }, { label: 'Remover personalização', icon: 'i-lucide-rotate-ccw', color: 'error', onSelect: () => clearOverrideFlow(s, KC, row.id) })
  }
  return items
}

/* Campos do cliente */
const legalRows = M.legalFields.map((f, idx) => ({ id: idx, label: f.label, key: f.key }))
const legalColumns = [
  { accessorKey: 'label', header: 'Campo' },
  { id: 'key', accessorKey: 'key', header: 'Chave' },
  { id: 'state', header: 'Estado' }
]
const customRows = computed(() => (cf.value.customFields || []).map(fd => ({
  id: fd.key,
  key: fd.key,
  label: fd.label,
  typeLabel: typeLabels[fd.type] || fd.type,
  options: fd.options || '—',
  scopeText: scopeLabel(fd.clients)
})))
const customColumns = [
  { accessorKey: 'label', header: 'Campo' },
  { accessorKey: 'typeLabel', header: 'Tipo' },
  { accessorKey: 'options', header: 'Opções' },
  { accessorKey: 'scopeText', header: 'Âmbito' },
  { id: 'actions', header: '' }
]
const customMenu = row => [
  { label: 'Remover campo', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => deleteFieldFlow(s, KC, row.key) }
]

const tabs = computed(() => [
  { label: 'Matriz da organização', value: 'matriz', icon: 'i-lucide-layers', slot: 'matriz' },
  { label: 'Por cliente', value: 'clientes', icon: 'i-lucide-users', badge: clients.value.length, slot: 'clientes' },
  { label: 'Campos do cliente', value: 'campos', icon: 'i-lucide-list-plus', badge: (cf.value.customFields || []).length, slot: 'campos' }
])
const tabsUi = { root: 'my-0 gap-4', list: 'w-full overflow-x-auto', trigger: 'shrink-0' }
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-settings"
      title="Área do administrador da organização"
      description="Cada organização gere a sua própria matriz de risco e os seus campos. Os dados ficam isolados por organização."
    />

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UCard v-for="c in cards" :key="c.label" :ui="{ body: 'p-4' }">
        <div class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
          <div class="min-w-0">
            <p class="text-xs text-muted">{{ c.label }}</p>
            <p class="truncate text-base font-semibold text-highlighted sm:text-lg">{{ c.value }}</p>
          </div>
        </div>
      </UCard>
    </div>

    <UTabs v-model="tab" :items="tabs" color="neutral" :ui="tabsUi">
      <template #matriz>
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-2">
            <UButton icon="i-lucide-plus" @click="addCriterionFlow(s, KC)">Adicionar campo de risco</UButton>
            <UButton color="neutral" variant="outline" icon="i-lucide-sliders-horizontal" @click="editMatrixFlow(s, KC)">Editar limiares e prazos</UButton>
            <UButton color="neutral" variant="outline" icon="i-lucide-shield-check" to="/diligencias">Ver diligências e intervalos</UButton>
          </div>

          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            title="Matriz para todos os clientes da organização"
            description="Pode calibrar pesos, pontuações, limiares e prazos. Os critérios exigidos por lei não podem ser removidos nem ter os textos alterados."
          />

          <DataTable
            :rows="criteriaRows"
            :columns="criteriaColumns"
            :search-keys="['label', 'typeLabel', 'optionsText', 'scopeText']"
            search-placeholder="Pesquisar critério, opção ou âmbito…"
            empty="Sem critérios configurados."
          >
            <template #label-cell="{ row }">
              <div class="min-w-44">
                <p class="font-medium text-highlighted">{{ row.original.label }}</p>
                <UBadge
                  class="mt-1"
                  color="neutral"
                  :variant="row.original.legal ? 'soft' : 'outline'"
                  :icon="row.original.legal ? 'i-lucide-lock' : 'i-lucide-sliders-horizontal'"
                  :label="row.original.typeLabel"
                />
              </div>
            </template>
            <template #weight-cell="{ row }">
              <span class="font-medium text-highlighted">×{{ row.original.weight }}</span>
            </template>
            <template #options-cell="{ row }">
              <ul class="min-w-56 space-y-1">
                <li v-for="o in row.original.options" :key="o.label" class="flex items-baseline justify-between gap-3 text-sm">
                  <span class="text-gray-600">{{ o.label }}</span>
                  <span class="shrink-0 font-semibold text-highlighted">{{ o.points }}</span>
                </li>
              </ul>
            </template>
            <template #scopeText-cell="{ row }">
              <span class="block min-w-36 text-sm text-gray-600">{{ row.original.scopeText }}</span>
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="criteriaMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do critério" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #clientes>
        <div class="space-y-4">
          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            title="Personalização por cliente"
            description="Personalize a matriz para um único cliente (pesos, limiares e prazos) ou adicione campos de risco aplicáveis a um ou vários clientes."
          />

          <DataTable
            :rows="clientRows"
            :columns="clientColumns"
            :search-keys="['name', 'matrixKind', 'thresholds', 'review']"
            search-placeholder="Pesquisar cliente ou tipo de matriz…"
            initial-sort="name"
            empty="Sem clientes registados."
          >
            <template #name-cell="{ row }">
              <RouterLink :to="'/clientes/' + row.original.id" class="font-medium text-highlighted hover:underline underline-offset-4">
                {{ row.original.name }}
              </RouterLink>
            </template>
            <template #matrixKind-cell="{ row }">
              <StatusBadge kind="matrix" :value="row.original.matrixKind" />
            </template>
            <template #thresholds-cell="{ row }">
              <span class="block min-w-40 whitespace-nowrap text-sm text-gray-600">{{ row.original.thresholds }}</span>
            </template>
            <template #review-cell="{ row }">
              <span class="whitespace-nowrap text-sm text-gray-600">{{ row.original.review }}</span>
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="clientMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da matriz do cliente" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #campos>
        <div class="space-y-5">
          <div class="flex flex-wrap items-center gap-2">
            <UButton icon="i-lucide-plus" @click="addFieldFlow(s, KC)">Adicionar campo ao cliente</UButton>
          </div>

          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-lock"
            title="Campos exigidos por lei são obrigatórios e bloqueados"
            description="Não podem ser editados nem removidos. Pode acrescentar campos personalizados para todos os clientes, para um único cliente ou para vários."
          />

          <section class="space-y-3">
            <div>
              <h2 class="text-base font-semibold text-highlighted">Campos exigidos por lei (bloqueados)</h2>
              <p class="mt-0.5 text-sm text-muted">Estrutura mínima de identificação do cliente.</p>
            </div>
            <DataTable :rows="legalRows" :columns="legalColumns" hide-search :page-size="10" empty="Sem campos legais.">
              <template #key-cell="{ row }">
                <code class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700">{{ row.original.key }}</code>
              </template>
              <template #state-cell="{ row }">
                <UBadge color="neutral" variant="soft" icon="i-lucide-lock" label="Exigido por lei — não editável" class="whitespace-normal" />
              </template>
            </DataTable>
          </section>

          <section class="space-y-3">
            <div>
              <h2 class="text-base font-semibold text-highlighted">Campos personalizados</h2>
              <p class="mt-0.5 text-sm text-muted">Campos adicionais incluídos nos formulários de cliente.</p>
            </div>
            <DataTable
              :rows="customRows"
              :columns="customColumns"
              :search-keys="['label', 'typeLabel', 'options', 'scopeText']"
              search-placeholder="Pesquisar campo personalizado…"
              empty="Nenhum campo personalizado. Use «Adicionar campo ao cliente»."
            >
              <template #options-cell="{ row }">
                <span class="block min-w-36 text-sm text-gray-600">{{ row.original.options }}</span>
              </template>
              <template #scopeText-cell="{ row }">
                <span class="block min-w-36 text-sm text-gray-600">{{ row.original.scopeText }}</span>
              </template>
              <template #actions-cell="{ row }">
                <div class="flex justify-end">
                  <UDropdownMenu :items="customMenu(row.original)" :content="{ align: 'end' }">
                    <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do campo" />
                  </UDropdownMenu>
                </div>
              </template>
            </DataTable>
          </section>
        </div>
      </template>
    </UTabs>
  </div>
</template>
