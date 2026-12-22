<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'
import { createUserFlow, editUserFlow, toggleUserFlow } from '../lib/flows.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Utilizadores')

const me = computed(() => KC.me())
const tenant = computed(() => KC.ten())
const users = computed(() => KC.mine('users'))
const activeCount = computed(() => users.value.filter(u => u.active).length)
const limit = computed(() => KC.limit(tenant.value))

const rows = computed(() => users.value.map(u => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  status: u.active ? 'Activo' : 'Inactivo',
  active: !!u.active,
  isMe: u.id === me.value?.id,
  raw: u
})))

const columns = [
  { accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'email', header: 'E-mail' },
  { accessorKey: 'role', header: 'Perfil' },
  { id: 'status', accessorKey: 'status', header: 'Estado' },
  { id: 'actions', header: '' }
]

function menuItems(row) {
  const items = [
    { label: 'Editar utilizador', icon: 'i-lucide-pencil', onSelect: () => editUserFlow(s, KC, row.raw, me.value) }
  ]
  if (!row.isMe) {
    items.push(
      { type: 'separator' },
      row.active
        ? { label: 'Desactivar utilizador', icon: 'i-lucide-user-x', color: 'error', onSelect: () => toggleUserFlow(s, KC, row.raw, me.value) }
        : { label: 'Reactivar utilizador', icon: 'i-lucide-user-check', onSelect: () => toggleUserFlow(s, KC, row.raw, me.value) }
    )
  }
  return items
}
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      :color="activeCount >= limit ? 'warning' : 'neutral'"
      variant="subtle"
      :icon="activeCount >= limit ? 'i-lucide-triangle-alert' : 'i-lucide-users'"
      :title="`Plano ${tenant.plan}: ${activeCount} de ${limit} utilizadores activos`"
      description="Novos utilizadores recebem convite simulado e entram com a palavra-passe de demonstração demo123. Desactive utilizadores antes de reduzir o plano."
    />

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">{{ users.length }} utilizador(es) · {{ users.length - activeCount }} inactivo(s)</p>
      <UButton icon="i-lucide-user-plus" @click="createUserFlow(s, KC)">Criar utilizador</UButton>
    </div>

    <DataTable
      :rows="rows"
      :columns="columns"
      :search-keys="['name', 'email', 'role', 'status']"
      search-placeholder="Pesquisar por nome, e-mail, perfil ou estado…"
      initial-sort="name"
      empty="Sem utilizadores registados."
    >
      <template #name-cell="{ row }">
        <div class="flex min-w-36 flex-wrap items-center gap-1.5">
          <span class="font-medium text-highlighted">{{ row.original.name }}</span>
          <UBadge v-if="row.original.isMe" color="neutral" variant="soft" label="Sessão actual" />
        </div>
      </template>
      <template #email-cell="{ row }"><span class="text-gray-600">{{ row.original.email }}</span></template>
      <template #role-cell="{ row }">
        <UBadge color="neutral" variant="soft" :label="row.original.role" />
      </template>
      <template #status-cell="{ row }">
        <StatusBadge kind="user" :value="row.original.status" />
      </template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end">
          <UDropdownMenu :items="menuItems(row.original)" :content="{ align: 'end' }">
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do utilizador" />
          </UDropdownMenu>
        </div>
      </template>
    </DataTable>
  </div>
</template>
