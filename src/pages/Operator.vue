<script setup>
import { computed, ref } from 'vue'
import { useApp } from '../stores/app.js'
import {
  editTenantFlow, operatorNewTenantFlow, operatorToggleTenantFlow, operatorRefFlow,
  operatorNewPlanFlow, operatorEditPlanFlow, operatorUpdateListsFlow, operatorPublishMatrixFlow
} from '../lib/flows.js'
import { formatDate, kz } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Painel do operador')

const tab = ref('organizacoes')
const tenantState = t => KC.state(t)
const isBlocked = t => ['Suspenso', 'Em tolerância'].includes(tenantState(t))

const cards = computed(() => {
  const suspended = s.db.tenants.filter(t => tenantState(t) === 'Suspenso').length
  const revenue = s.db.pays.filter(p => p.state === 'Pago').reduce((sum, p) => sum + p.value, 0)
  return [
    { label: 'Organizações', value: s.db.tenants.length, icon: 'i-lucide-building-2' },
    { label: 'Suspensas', value: suspended, icon: 'i-lucide-ban' },
    { label: 'Receita simulada', value: kz(revenue), icon: 'i-lucide-banknote' },
    { label: 'Listas de', value: formatDate(s.db.listDate), icon: 'i-lucide-calendar-sync' },
    { label: 'Matriz global', value: 'v' + s.db.matrix, icon: 'i-lucide-layers' },
    { label: 'Armazenamento', value: KC.storage(), icon: 'i-lucide-database', small: true }
  ]
})

const alerts = computed(() => s.db.tenants
  .filter(t => ['Suspenso', 'Em tolerância'].includes(tenantState(t)))
  .map(t => ({
    id: t.id,
    name: t.name,
    state: tenantState(t),
    color: tenantState(t) === 'Suspenso' ? 'error' : 'warning',
    text: tenantState(t) === 'Suspenso'
      ? 'Conta suspensa: apenas leitura e exportação.'
      : 'Subscrição em tolerância: regularize o pagamento para evitar a suspensão.'
  })))

/* Organizações */
const orgRows = computed(() => s.db.tenants.map(t => {
  const st = tenantState(t)
  return {
    id: t.id, name: t.name, category: t.category || '—', plan: t.plan,
    state: st, due: t.due ? formatDate(t.due) : '—', dueTs: t.due || 0,
    blocked: isBlocked(t), raw: t
  }
}))
const orgColumns = [
  { accessorKey: 'name', header: 'Organização' },
  { accessorKey: 'category', header: 'Categoria' },
  { accessorKey: 'plan', header: 'Plano' },
  { id: 'state', accessorKey: 'state', header: 'Estado' },
  { id: 'due', accessorKey: 'dueTs', header: 'Vencimento' },
  { id: 'actions', header: '' }
]
const orgMenu = row => {
  const items = [
    { label: 'Editar organização', icon: 'i-lucide-pencil', onSelect: () => editTenantFlow(s, KC, row.raw) }
  ]
  if (row.blocked) {
    items.push({ label: 'Reactivar organização', icon: 'i-lucide-play', onSelect: () => operatorToggleTenantFlow(s, KC, row.raw) })
  } else {
    items.push({ label: 'Suspender organização', icon: 'i-lucide-ban', color: 'error', onSelect: () => operatorToggleTenantFlow(s, KC, row.raw) })
  }
  items.push({ label: 'Gerar referência', icon: 'i-lucide-file-plus', onSelect: () => operatorRefFlow(s, KC, row.raw) })
  return items
}

/* Pagamentos */
const payRows = computed(() => s.db.pays.slice().reverse().map(p => {
  const st = p.state === 'Pendente' && KC.now() > p.expires ? 'Expirado' : p.state
  const t = s.db.tenants.find(x => x.id === p.t)
  return {
    id: p.id, ref: p.ref, org: t?.name || '—', plan: p.plan,
    value: kz(p.value), valueText: String(p.value), expires: formatDate(p.expires),
    state: st, canPay: st === 'Pendente', raw: p
  }
}))
const payColumns = [
  { accessorKey: 'ref', header: 'Referência' },
  { accessorKey: 'org', header: 'Organização' },
  { accessorKey: 'plan', header: 'Plano' },
  { id: 'value', accessorKey: 'valueText', header: 'Valor' },
  { id: 'expires', header: 'Validade' },
  { id: 'state', accessorKey: 'state', header: 'Estado' },
  { id: 'actions', header: '' }
]
const payMenu = row => (row.canPay
  ? [{ label: 'Confirmar pagamento', icon: 'i-lucide-credit-card', onSelect: () => confirmPayment(row) }]
  : [])
function confirmPayment(row) {
  s.run(() => { KC.services.pay(row.id) }, 'Pagamento confirmado. Subscrição activa por mais 30 dias.')
}

/* Planos */
const planRows = computed(() => Object.entries(s.db.plans).map(([name, p]) => ({
  id: name, name, users: p.users, price: kz(p.price), priceText: String(p.price), features: p.features || '—'
})))
const planColumns = [
  { accessorKey: 'name', header: 'Plano' },
  { accessorKey: 'users', header: 'Utilizadores' },
  { id: 'price', accessorKey: 'priceText', header: 'Preço mensal' },
  { accessorKey: 'features', header: 'Inclui' },
  { id: 'actions', header: '' }
]
const planMenu = row => [
  { label: 'Editar plano', icon: 'i-lucide-pencil', onSelect: () => operatorEditPlanFlow(s, KC, row.name) }
]

const tabs = computed(() => [
  { label: 'Organizações', value: 'organizacoes', icon: 'i-lucide-building-2', badge: s.db.tenants.length, slot: 'organizacoes' },
  { label: 'Pagamentos', value: 'pagamentos', icon: 'i-lucide-credit-card', badge: s.db.pays.length, slot: 'pagamentos' },
  { label: 'Planos & Listas', value: 'gestao', icon: 'i-lucide-package', slot: 'gestao' }
])
const tabsUi = { root: 'my-0 gap-4', list: 'w-full overflow-x-auto', trigger: 'shrink-0' }
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-shield"
      title="Área do operador KeepComply"
      description="O operador gere organizações, subscrições, pagamentos, planos, listas e matriz global — nunca clientes, consultas ou avaliações das organizações."
    />

    <div v-if="alerts.length" class="space-y-2">
      <UAlert
        v-for="a in alerts"
        :key="a.id"
        :color="a.color"
        variant="subtle"
        :icon="a.color === 'error' ? 'i-lucide-ban' : 'i-lucide-clock'"
        :title="`Alerta: ${a.name} — ${a.state}`"
        :description="a.text"
      />
    </div>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <UCard v-for="c in cards" :key="c.label" :ui="{ body: 'p-4' }">
        <div class="flex items-start gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
          <div class="min-w-0">
            <p class="text-xs text-muted">{{ c.label }}</p>
            <p
              class="mt-1 font-semibold text-highlighted"
              :class="c.small ? 'break-words text-xs leading-snug' : 'text-lg'"
            >
              {{ c.value }}
            </p>
          </div>
        </div>
      </UCard>
    </div>

    <UTabs v-model="tab" :items="tabs" color="neutral" :ui="tabsUi">
      <template #organizacoes>
        <div class="space-y-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">Organizações clientes, planos, vencimentos e estado das subscrições.</p>
            <UButton icon="i-lucide-plus" class="shrink-0 self-start sm:self-auto" @click="operatorNewTenantFlow(s, KC)">Nova organização</UButton>
          </div>

          <DataTable
            :rows="orgRows"
            :columns="orgColumns"
            :search-keys="['name', 'category', 'plan', 'state']"
            search-placeholder="Pesquisar organização, categoria, plano ou estado…"
            initial-sort="name"
            empty="Sem organizações registadas."
          >
            <template #name-cell="{ row }">
              <span class="block min-w-44 font-medium text-highlighted">{{ row.original.name }}</span>
            </template>
            <template #state-cell="{ row }">
              <StatusBadge kind="payment" :value="row.original.state" />
            </template>
            <template #due-cell="{ row }">
              <span class="whitespace-nowrap tabular-nums text-gray-600">{{ row.original.due }}</span>
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu :items="orgMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções da organização" />
                </UDropdownMenu>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #pagamentos>
        <div class="space-y-4">
          <p class="text-sm text-muted">Todas as referências e pagamentos das organizações. Confirme referências pendentes para activar ou renovar a subscrição.</p>

          <DataTable
            :rows="payRows"
            :columns="payColumns"
            :search-keys="['ref', 'org', 'plan', 'state', 'valueText']"
            search-placeholder="Pesquisar por referência, organização, plano ou estado…"
            empty="Sem pagamentos registados."
          >
            <template #ref-cell="{ row }">
              <span class="font-mono text-sm font-semibold tracking-wider text-highlighted">{{ row.original.ref }}</span>
            </template>
            <template #org-cell="{ row }">
              <span class="block min-w-44 font-medium text-highlighted">{{ row.original.org }}</span>
            </template>
            <template #expires-cell="{ row }">
              <span class="whitespace-nowrap tabular-nums text-gray-600">{{ row.original.expires }}</span>
            </template>
            <template #state-cell="{ row }">
              <StatusBadge kind="payment" :value="row.original.state" />
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end">
                <UDropdownMenu v-if="payMenu(row.original).length" :items="payMenu(row.original)" :content="{ align: 'end' }">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do pagamento" />
                </UDropdownMenu>
                <span v-else class="px-2 text-xs text-muted">—</span>
              </div>
            </template>
          </DataTable>
        </div>
      </template>

      <template #gestao>
        <div class="space-y-5">
          <div class="flex flex-wrap items-center gap-2">
            <UButton icon="i-lucide-plus" @click="operatorNewPlanFlow(s, KC)">Novo plano</UButton>
            <UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" @click="operatorUpdateListsFlow(s, KC)">Actualizar listas</UButton>
            <UButton color="neutral" variant="outline" icon="i-lucide-layers" @click="operatorPublishMatrixFlow(s, KC)">Publicar nova versão da matriz</UButton>
          </div>

          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            :title="`Listas actualizadas em ${formatDate(s.db.listDate)} · matriz global v${s.db.matrix}`"
            description="As listas e a matriz base são globais; cada organização pode depois calibrar a sua própria matriz em Configurações."
          />

          <section class="space-y-3">
            <div>
              <h2 class="text-base font-semibold text-highlighted">Planos e preços</h2>
              <p class="mt-0.5 text-sm text-muted">Limites de utilizadores, preço mensal e descrição apresentada na página pública.</p>
            </div>
            <DataTable
              :rows="planRows"
              :columns="planColumns"
              :search-keys="['name', 'features', 'priceText']"
              search-placeholder="Pesquisar plano…"
              initial-sort="priceText"
              empty="Sem planos configurados."
            >
              <template #name-cell="{ row }"><span class="font-medium text-highlighted">{{ row.original.name }}</span></template>
              <template #price-cell="{ row }"><span class="whitespace-nowrap font-medium text-highlighted">{{ row.original.price }}</span></template>
              <template #features-cell="{ row }"><span class="block min-w-56 text-sm text-gray-600">{{ row.original.features }}</span></template>
              <template #actions-cell="{ row }">
                <div class="flex justify-end">
                  <UDropdownMenu :items="planMenu(row.original)" :content="{ align: 'end' }">
                    <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do plano" />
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
