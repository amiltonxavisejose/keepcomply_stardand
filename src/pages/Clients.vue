<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import { openClientForm, searchFlow, assessFlow, deactivateClientFlow, docFlow, approveKycFlow } from '../lib/flows.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const router = useRouter()
const KC = window.KC
const x = { s, KC, go: p => router.push(p) }
usePageTitle('Clientes')

const rows = computed(() => KC.mine('clients').map(c => {
  const i = KC.kyc.info(c)
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    nif: c.nif,
    kyc: c.active ? i.status : 'Desactivado',
    done: i.done,
    total: i.total,
    state: c.active ? 'Activo' : 'Desactivado',
    active: c.active
  }
}))

const activeCount = computed(() => rows.value.filter(r => r.active).length)

const columns = [
  { id: 'name', accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'type', header: 'Tipo' },
  { accessorKey: 'nif', header: 'NIF' },
  { id: 'kyc', accessorKey: 'kyc', header: 'KYC' },
  { id: 'state', accessorKey: 'state', header: 'Estado' },
  { id: 'actions', header: '' }
]

const newClientItems = [
  { label: 'Pessoa singular', icon: 'i-lucide-user-round', onSelect: () => openClientForm(s, x, 'Singular') },
  { label: 'Pessoa colectiva', icon: 'i-lucide-building-2', onSelect: () => openClientForm(s, x, 'Colectiva') }
]

function menuItems(row) {
  const c = KC.mine('clients').find(item => item.id === row.id)
  if (!c) return []
  const info = KC.kyc.info(c)
  const items = [
    { type: 'label', label: c.name },
    { label: 'Abrir ficha', icon: 'i-lucide-folder-open', onSelect: () => router.push('/clientes/' + c.id) },
    { label: 'Editar cliente', icon: 'i-lucide-pencil', onSelect: () => openClientForm(s, x, c.type, c) }
  ]
  if (c.active) {
    items.push(
      { label: 'Anexar documento', icon: 'i-lucide-paperclip', onSelect: () => docFlow(s, KC, c.id) },
      { label: 'Consultar listas', icon: 'i-lucide-scan-search', onSelect: () => searchFlow(s, x, c) },
      { label: 'Avaliar risco', icon: 'i-lucide-shield-alert', onSelect: () => assessFlow(s, KC, c) }
    )
    if (info.canApprove) items.push({ label: 'Aprovar KYC', icon: 'i-lucide-badge-check', onSelect: () => approveKycFlow(s, KC, c) })
    items.push(
      { type: 'separator' },
      { label: 'Desactivar cliente', icon: 'i-lucide-user-x', color: 'error', onSelect: () => deactivateClientFlow(s, KC, c) }
    )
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
      title="Ordem sugerida do processo"
      description="Registar cliente → anexar documentos → beneficiários efectivos → consultar listas → avaliar risco → aprovar KYC."
    />

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">{{ rows.length }} cliente(s) · {{ activeCount }} activo(s)</p>
      <UDropdownMenu :items="newClientItems" :content="{ align: 'end' }">
        <UButton icon="i-lucide-plus" trailing-icon="i-lucide-chevron-down">Novo cliente</UButton>
      </UDropdownMenu>
    </div>

    <DataTable
      :rows="rows"
      :columns="columns"
      :search-keys="['name', 'type', 'nif', 'kyc', 'state']"
      search-placeholder="Pesquisar por nome, NIF, tipo ou estado…"
      initial-sort="name"
      empty="Sem clientes registados. Use «Novo cliente» para iniciar o processo KYC."
    >
      <template #name-cell="{ row }">
        <RouterLink :to="'/clientes/' + row.original.id" class="font-medium text-highlighted hover:underline underline-offset-4">
          {{ row.original.name }}
        </RouterLink>
      </template>
      <template #kyc-cell="{ row }">
        <div class="flex items-center gap-2">
          <StatusBadge :kind="row.original.active ? 'kyc' : 'client'" :value="row.original.kyc" />
          <span v-if="row.original.active" class="whitespace-nowrap text-xs text-muted">{{ row.original.done }}/{{ row.original.total }}</span>
        </div>
      </template>
      <template #state-cell="{ row }">
        <StatusBadge kind="client" :value="row.original.state" />
      </template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end">
          <UDropdownMenu :items="menuItems(row.original)" :content="{ align: 'end' }">
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do cliente" />
          </UDropdownMenu>
        </div>
      </template>
    </DataTable>
  </div>
</template>
