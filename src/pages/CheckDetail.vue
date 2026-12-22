<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import { classifyFlow } from '../lib/flows.js'
import { formatDate } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const route = useRoute()
const router = useRouter()
const KC = window.KC

const check = computed(() => {
  try {
    return KC.own('checks', String(route.params.id))
  } catch {
    return null
  }
})
usePageTitle('Comprovativo de consulta')

const client = computed(() => {
  if (!check.value?.client) return null
  return KC.mine('clients').find(c => c.id === check.value.client) || null
})

const pending = computed(() => (check.value?.hits || []).filter(h => h.status === 'Em análise').length)

const rows = computed(() => (check.value?.hits || []).map((h, index) => ({
  id: index,
  idx: index,
  name: h.name,
  aliases: (h.aliases || []).join(', '),
  type: h.type,
  source: h.source || '—',
  program: h.program || '',
  position: h.position || '',
  country: h.country || '',
  nationality: h.nationality || '',
  dob: h.dob ? formatDate(h.dob) : '—',
  score: h.score,
  status: h.status,
  why: h.why || '',
  search: [h.name, ...(h.aliases || []), h.type, h.source, h.program, h.position, h.country, h.nationality, h.status, h.why].join(' ')
})))

const columns = [
  { accessorKey: 'name', header: 'Nome encontrado' },
  { id: 'type', accessorKey: 'type', header: 'Lista / fonte' },
  { id: 'candidate', header: 'Dados do candidato' },
  { accessorKey: 'score', header: 'Semelhança' },
  { id: 'status', accessorKey: 'status', header: 'Classificação' },
  { id: 'actions', header: '' }
]

function menuItems(row) {
  return [{
    label: 'Classificar resultado',
    icon: 'i-lucide-tags',
    onSelect: () => classifyFlow(s, KC, check.value.id, row.idx, check.value.hits[row.idx])
  }]
}

function print() {
  window.print()
}
</script>

<template>
  <div v-if="!check" class="py-10">
    <UEmpty
      icon="i-lucide-file-question"
      title="Consulta não encontrada"
      description="O comprovativo indicado não existe nesta organização ou o endereço está incorrecto."
      :actions="[{ label: 'Voltar às consultas', to: '/consultas', color: 'neutral', variant: 'outline' }]"
    />
  </div>

  <div v-else class="space-y-5">
    <UBreadcrumb :items="[{ label: 'Consultas', icon: 'i-lucide-scan-search', to: '/consultas' }, { label: check.name }]" />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl">Comprovativo de consulta</h1>
          <UBadge color="neutral" variant="soft" :label="`${check.hits.length} resultado(s)`" />
          <UBadge v-if="pending" color="warning" variant="subtle" :label="`${pending} em análise`" />
        </div>
        <p class="mt-1.5 text-sm text-muted">Pesquisa aproximada nas listas de sanções e PEP · {{ check.name }}</p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton icon="i-lucide-printer" @click="print">Exportar PDF</UButton>
        <UButton color="neutral" variant="outline" icon="i-lucide-arrow-left" @click="router.push('/consultas')">Voltar às consultas</UButton>
        <UButton v-if="client" color="neutral" variant="outline" icon="i-lucide-folder-open" :to="'/clientes/' + client.id">Abrir cliente</UButton>
      </div>
    </div>

    <UCard :ui="{ body: 'p-4 sm:p-5' }">
      <dl class="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Organização</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ KC.ten().name }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Data da consulta</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ formatDate(check.date) }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Utilizador</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ check.who }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Listas de</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ formatDate(check.listDate) }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Cliente associado</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">
            <RouterLink v-if="client" :to="'/clientes/' + client.id" class="hover:underline underline-offset-4">{{ client.name }}</RouterLink>
            <span v-else class="text-muted">Nenhum</span>
          </dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Nome pesquisado</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ check.name }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Data de nascimento</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ check.dob ? formatDate(check.dob) : '—' }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-muted">Nacionalidade</dt>
          <dd class="mt-1 text-sm font-medium text-highlighted">{{ check.nation || '—' }}</dd>
        </div>
      </dl>
    </UCard>

    <div v-if="rows.length" class="space-y-4">
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        title="Classificação humana obrigatória"
        description="Uma correspondência é apenas um indício. Confirme ou exclua cada resultado com justificação antes de concluir a triagem."
      />
      <DataTable
        :rows="rows"
        :columns="columns"
        :search-keys="['search']"
        search-placeholder="Pesquisar correspondência…"
        initial-sort="score"
        initial-sort-desc
        empty="Sem correspondências."
      >
        <template #name-cell="{ row }">
          <div class="min-w-40">
            <p class="font-medium text-highlighted">{{ row.original.name }}</p>
            <p v-if="row.original.aliases" class="mt-0.5 text-xs text-muted">Aliases: {{ row.original.aliases }}</p>
          </div>
        </template>
        <template #type-cell="{ row }">
          <div class="space-y-1">
            <StatusBadge kind="list" :value="row.original.type" />
            <p class="text-xs text-gray-600">{{ row.original.source }}</p>
            <p class="text-xs text-muted">Listas de {{ formatDate(check.listDate) }}</p>
          </div>
        </template>
        <template #candidate-cell="{ row }">
          <dl class="min-w-48 space-y-1 text-xs">
            <div class="flex gap-1.5"><dt class="text-muted">Nascimento:</dt><dd class="text-gray-700">{{ row.original.dob }}</dd></div>
            <div class="flex gap-1.5"><dt class="text-muted">Nacionalidade:</dt><dd class="text-gray-700">{{ row.original.nationality || '—' }}</dd></div>
            <div class="flex gap-1.5"><dt class="text-muted">País:</dt><dd class="text-gray-700">{{ row.original.country || '—' }}</dd></div>
            <div v-if="row.original.position" class="flex gap-1.5"><dt class="text-muted">Cargo:</dt><dd class="text-gray-700">{{ row.original.position }}</dd></div>
            <div v-if="row.original.program" class="flex gap-1.5"><dt class="text-muted">Programa:</dt><dd class="text-gray-700">{{ row.original.program }}</dd></div>
          </dl>
        </template>
        <template #score-cell="{ row }">
          <div class="whitespace-nowrap">
            <p class="text-sm font-semibold text-highlighted">{{ row.original.score }}%</p>
            <p class="text-xs text-muted">{{ row.original.score === 100 ? 'Exacta' : 'Aproximada' }}</p>
          </div>
        </template>
        <template #status-cell="{ row }">
          <div class="min-w-40 space-y-1">
            <StatusBadge kind="match" :value="row.original.status" />
            <p v-if="row.original.why" class="w-52 max-w-full whitespace-normal text-xs leading-relaxed text-gray-600">{{ row.original.why }}</p>
          </div>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UDropdownMenu :items="menuItems(row.original)" :content="{ align: 'end' }">
              <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da correspondência" />
            </UDropdownMenu>
          </div>
        </template>
      </DataTable>
    </div>

    <UCard v-else :ui="{ body: 'p-0' }">
      <UEmpty
        icon="i-lucide-check-circle"
        title="Sem correspondências"
        description="A consulta ficou registada e não foram encontradas correspondências nas listas de sanções e PEP."
        class="py-10"
      />
    </UCard>
  </div>
</template>
