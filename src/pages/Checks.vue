<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import { searchFlow } from '../lib/flows.js'
import { formatDate } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const router = useRouter()
const KC = window.KC
const x = { s, KC, go: p => router.push(p) }
usePageTitle('Consultas')

const rows = computed(() => KC.mine('checks').slice().sort((a, b) => b.date - a.date).map(k => ({
  id: k.id,
  ts: k.date,
  date: formatDate(k.date),
  name: k.name,
  clientId: k.client || '',
  who: k.who,
  listDate: k.listDate,
  hitsCount: k.hits.length,
  pending: k.hits.filter(h => h.status === 'Em análise').length
})))

const columns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { accessorKey: 'name', header: 'Pesquisa' },
  { accessorKey: 'who', header: 'Utilizador' },
  { id: 'hitsCount', accessorKey: 'hitsCount', header: 'Resultados' },
  { id: 'actions', header: '' }
]

function menuItems(row) {
  const items = [
    { label: 'Ver comprovativo', icon: 'i-lucide-file-text', onSelect: () => router.push('/consultas/' + row.id) }
  ]
  if (row.clientId) {
    items.push({ label: 'Abrir cliente', icon: 'i-lucide-folder-open', onSelect: () => router.push('/clientes/' + row.clientId) })
  }
  return items
}
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Uma correspondência é apenas um indício"
      description="Experimente «Santos Joao», «Viktor Petrof», «Ngola Maria» ou «Petrova». Cada resultado deve ser confirmado ou excluído por um utilizador e fica arquivado no comprovativo."
    />

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">{{ rows.length }} consulta(s) registada(s)</p>
      <UButton icon="i-lucide-scan-search" @click="searchFlow(s, x)">Nova consulta</UButton>
    </div>

    <DataTable
      :rows="rows"
      :columns="columns"
      :search-keys="['name', 'who', 'date']"
      search-placeholder="Pesquisar por nome, utilizador ou data…"
      initial-sort="ts"
      initial-sort-desc
      empty="Sem consultas registadas. Use «Nova consulta» para pesquisar nas listas."
    >
      <template #ts-cell="{ row }">{{ row.original.date }}</template>
      <template #hitsCount-cell="{ row }">
        <div class="flex flex-wrap items-center gap-1.5">
          <UBadge color="neutral" variant="soft" :label="`${row.original.hitsCount} resultado(s)`" />
          <UBadge v-if="row.original.pending" color="warning" variant="subtle" :label="`${row.original.pending} em análise`" />
        </div>
      </template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end">
          <UDropdownMenu :items="menuItems(row.original)" :content="{ align: 'end' }">
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da consulta" />
          </UDropdownMenu>
        </div>
      </template>
    </DataTable>
  </div>
</template>
