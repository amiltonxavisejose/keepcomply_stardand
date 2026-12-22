<script setup>
import { computed, ref } from 'vue'
import { useApp } from '../stores/app.js'
import { operatorUpdateListsFlow, operatorPublishMatrixFlow } from '../lib/flows.js'
import { formatDate } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
const M = window.KC_MOCKS
usePageTitle('Listas de sanções e PEP')

const tab = ref('pep')
const peps = M.peps
const sanctions = M.sanctions

const pepRows = computed(() => peps.map(p => ({
  id: p.id,
  name: p.name,
  aliases: (p.aliases || []).join(', '),
  position: p.position || '—',
  country: p.country || '—',
  nationality: p.nationality || '—',
  dob: p.dob ? formatDate(p.dob) : '—',
  dobTs: p.dob ? new Date(p.dob + 'T12:00:00').getTime() : 0,
  source: p.source || '—',
  search: [p.name, ...(p.aliases || []), p.position, p.country, p.nationality, p.source].join(' ')
})))

const sanctionRows = computed(() => sanctions.map(p => ({
  id: p.id,
  name: p.name,
  aliases: (p.aliases || []).join(', '),
  program: p.program || '—',
  country: p.country || '—',
  nationality: p.nationality || '—',
  dob: p.dob ? formatDate(p.dob) : '—',
  dobTs: p.dob ? new Date(p.dob + 'T12:00:00').getTime() : 0,
  source: p.source || '—',
  search: [p.name, ...(p.aliases || []), p.program, p.country, p.nationality, p.source].join(' ')
})))

const pepColumns = [
  { accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'position', header: 'Cargo / função' },
  { accessorKey: 'country', header: 'País' },
  { accessorKey: 'nationality', header: 'Nacionalidade' },
  { id: 'dob', accessorKey: 'dobTs', header: 'Nascimento' },
  { accessorKey: 'source', header: 'Fonte' }
]

const sanctionColumns = [
  { accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'program', header: 'Programa' },
  { accessorKey: 'country', header: 'País' },
  { accessorKey: 'nationality', header: 'Nacionalidade' },
  { id: 'dob', accessorKey: 'dobTs', header: 'Nascimento' },
  { accessorKey: 'source', header: 'Fonte' }
]

const tabItems = computed(() => [
  { label: 'Pessoas politicamente expostas (PEP)', value: 'pep', icon: 'i-lucide-user-round-search', badge: peps.length, slot: 'pep' },
  { label: 'Sanções internacionais', value: 'sancoes', icon: 'i-lucide-ban', badge: sanctions.length, slot: 'sancoes' }
])
const tabsUi = { root: 'my-0 gap-4', list: 'w-full overflow-x-auto', trigger: 'shrink-0' }

const cards = computed(() => [
  { label: 'Entradas PEP', value: peps.length, icon: 'i-lucide-user-round-search' },
  { label: 'Entradas de sanções', value: sanctions.length, icon: 'i-lucide-ban' },
  { label: 'Actualização (demo)', value: formatDate(s.db.listDate), icon: 'i-lucide-calendar-sync' },
  { label: 'Matriz global', value: 'v' + s.db.matrix, icon: 'i-lucide-layers' }
])
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Listas fictícias de demonstração"
      description="Em produção seriam carregadas automaticamente de fontes licenciadas, com versão e data de actualização."
    />

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">
        {{ peps.length + sanctions.length }} entradas fictícias · listas actualizadas em {{ formatDate(s.db.listDate) }} · matriz global v{{ s.db.matrix }}
      </p>
      <div v-if="s.operator" class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton icon="i-lucide-refresh-cw" @click="operatorUpdateListsFlow(s, KC)">Actualizar listas</UButton>
        <UButton color="neutral" variant="outline" icon="i-lucide-layers" @click="operatorPublishMatrixFlow(s, KC)">Publicar nova versão da matriz</UButton>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UCard v-for="c in cards" :key="c.label" :ui="{ body: 'p-4' }">
        <div class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
          <div class="min-w-0">
            <p class="text-xs text-muted">{{ c.label }}</p>
            <p class="truncate text-lg font-semibold text-highlighted">{{ c.value }}</p>
          </div>
        </div>
      </UCard>
    </div>

    <UTabs v-model="tab" :items="tabItems" color="neutral" :ui="tabsUi">
      <template #pep>
        <DataTable
          :rows="pepRows"
          :columns="pepColumns"
          :search-keys="['search']"
          search-placeholder="Filtrar por nome, país, cargo ou fonte…"
          initial-sort="name"
          empty="Sem entradas PEP."
        >
          <template #name-cell="{ row }">
            <div class="min-w-44">
              <p class="font-medium text-highlighted">{{ row.original.name }}</p>
              <p v-if="row.original.aliases" class="mt-0.5 text-xs text-muted">{{ row.original.aliases }}</p>
            </div>
          </template>
          <template #position-cell="{ row }"><span class="block min-w-40">{{ row.original.position }}</span></template>
          <template #dob-cell="{ row }"><span class="whitespace-nowrap">{{ row.original.dob }}</span></template>
          <template #source-cell="{ row }"><span class="block min-w-40 text-xs text-gray-600">{{ row.original.source }}</span></template>
        </DataTable>
      </template>

      <template #sancoes>
        <DataTable
          :rows="sanctionRows"
          :columns="sanctionColumns"
          :search-keys="['search']"
          search-placeholder="Filtrar por nome, país, programa ou fonte…"
          initial-sort="name"
          empty="Sem entradas de sanções."
        >
          <template #name-cell="{ row }">
            <div class="min-w-44">
              <p class="font-medium text-highlighted">{{ row.original.name }}</p>
              <p v-if="row.original.aliases" class="mt-0.5 text-xs text-muted">{{ row.original.aliases }}</p>
            </div>
          </template>
          <template #program-cell="{ row }"><span class="block min-w-48">{{ row.original.program }}</span></template>
          <template #dob-cell="{ row }"><span class="whitespace-nowrap">{{ row.original.dob }}</span></template>
          <template #source-cell="{ row }"><span class="block min-w-40 text-xs text-gray-600">{{ row.original.source }}</span></template>
        </DataTable>
      </template>
    </UTabs>
  </div>
</template>
