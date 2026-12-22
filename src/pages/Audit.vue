<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'
import { formatDateTime } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Auditoria')

const OP_OPS = [
  'Subscrição criada', 'Referência gerada', 'Pagamento confirmado', 'Plano editado', 'Plano criado',
  'Organização editada', 'Organização suspensa', 'Organização reactivada', 'Organização criada',
  'Listas actualizadas', 'Matriz publicada'
]

const rows = computed(() => {
  const source = s.operator
    ? s.db.audit.filter(a => !a.t || OP_OPS.includes(a.op))
    : KC.mine('audit')
  return source.slice().sort((a, b) => b.date - a.date).map((a, idx) => ({
    id: idx + '-' + a.date,
    ts: a.date,
    when: formatDateTime(a.date),
    who: a.who || 'Sistema',
    op: a.op,
    obj: a.obj || '—',
    res: a.res || 'Sucesso'
  }))
})

const columns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { accessorKey: 'who', header: 'Quem' },
  { accessorKey: 'op', header: 'Operação' },
  { accessorKey: 'obj', header: 'Entidade' },
  { id: 'res', accessorKey: 'res', header: 'Resultado' }
]

function print() {
  window.print()
}
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-scroll-text"
      title="Registo só de acréscimo"
      :description="s.operator
        ? 'O operador vê apenas as operações de subscrição, pagamentos, organizações, planos, listas e matriz global. Não tem acesso a clientes, consultas ou avaliações das organizações.'
        : 'As operações da organização são registadas cronologicamente e não se editam nem apagam. A hora é apresentada apenas neste registo de auditoria.'"
    />

    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">{{ rows.length }} registo(s) de auditoria</p>
      <UButton color="neutral" variant="outline" icon="i-lucide-printer" class="self-start sm:self-auto" @click="print">Exportar PDF</UButton>
    </div>

    <DataTable
      :rows="rows"
      :columns="columns"
      :search-keys="['when', 'who', 'op', 'obj', 'res']"
      search-placeholder="Filtrar por utilizador, operação, entidade ou resultado…"
      initial-sort="ts"
      initial-sort-desc
      :page-size="12"
      empty="Sem registos de auditoria."
    >
      <template #ts-cell="{ row }">
        <span class="whitespace-nowrap tabular-nums">{{ row.original.when }}</span>
      </template>
      <template #who-cell="{ row }"><span class="whitespace-nowrap">{{ row.original.who }}</span></template>
      <template #op-cell="{ row }"><span class="font-medium text-highlighted">{{ row.original.op }}</span></template>
      <template #obj-cell="{ row }"><span class="block min-w-44 text-gray-600">{{ row.original.obj }}</span></template>
      <template #res-cell="{ row }">
        <StatusBadge kind="result" :value="row.original.res" />
      </template>
    </DataTable>
  </div>
</template>
