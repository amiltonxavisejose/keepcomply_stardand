<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'
import { changePlanFlow } from '../lib/flows.js'
import { formatDate, kz } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Subscrição')

const tenant = computed(() => KC.ten())
const plan = computed(() => s.db.plans[tenant.value.plan])
const state = computed(() => KC.state(tenant.value))
const days = computed(() => (tenant.value?.due ? Math.ceil((tenant.value.due - KC.now()) / KC.DAY) : null))

const cards = computed(() => [
  { label: 'Plano', value: tenant.value.plan, icon: 'i-lucide-package' },
  { label: 'Valor (demo)', value: kz(plan.value.price), icon: 'i-lucide-banknote' },
  { label: 'Início', value: formatDate(tenant.value.start), icon: 'i-lucide-calendar' },
  { label: 'Vencimento', value: formatDate(tenant.value.due), icon: 'i-lucide-calendar-clock' },
  { label: 'Estado', badge: state.value, icon: 'i-lucide-activity' }
])

const rows = computed(() => KC.mine('pays').slice().reverse().map(p => {
  const st = p.state === 'Pendente' && KC.now() > p.expires ? 'Expirado' : p.state
  return {
    id: p.id,
    ref: p.ref,
    plan: p.plan,
    valueText: String(p.value),
    value: kz(p.value),
    expires: formatDate(p.expires),
    state: st,
    canPay: st === 'Pendente',
    raw: p
  }
}))

const columns = [
  { accessorKey: 'ref', header: 'Referência' },
  { accessorKey: 'plan', header: 'Plano' },
  { id: 'value', accessorKey: 'valueText', header: 'Valor' },
  { id: 'expires', header: 'Validade' },
  { id: 'state', accessorKey: 'state', header: 'Estado' },
  { id: 'actions', header: '' }
]

function generateRef() {
  s.run(() => { KC.services.reference() }, 'Referência disponível na tabela abaixo.')
}

function pay(row) {
  s.run(() => { KC.services.pay(row.id) }, 'Pagamento confirmado. Conta activa por mais 30 dias.')
}

function rowMenu(row) {
  return row.canPay
    ? [{ label: 'Simular pagamento', icon: 'i-lucide-credit-card', onSelect: () => pay(row) }]
    : []
}

function advanceDemo() {
  s.confirm({
    title: 'Avançar 10 dias (demonstração)',
    message: 'A data do sistema avança 10 dias para todas as organizações. Use para testar avisos de vencimento, tolerância e suspensão. Esta acção fica registada na auditoria.',
    confirmLabel: 'Avançar 10 dias',
    color: 'primary',
    success: 'Data avançada 10 dias (afecta todas as organizações).',
    onConfirm() {
      s.db.offset += 10
      KC.log('Demo: data avançada', '10 dias')
    }
  })
}
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      v-if="state === 'Suspenso'"
      color="error"
      variant="subtle"
      icon="i-lucide-lock"
      title="Conta suspensa"
      description="A conta está em modo só de leitura e não é possível gerar novas referências. Regularize o pagamento através de uma referência pendente ou contacte o operador KeepComply."
    />
    <UAlert
      v-else-if="state === 'Em tolerância'"
      color="warning"
      variant="subtle"
      icon="i-lucide-clock"
      title="Subscrição em tolerância"
      :description="`A subscrição venceu há ${Math.max(0, -days)} dia(s). Após a tolerância de ${KC.TOL} dias a conta fica só de leitura.`"
    />
    <UAlert
      v-else-if="state === 'Pago' && days <= 15"
      color="warning"
      variant="subtle"
      icon="i-lucide-calendar-clock"
      :title="days > 0 ? `A subscrição vence em ${days} dia(s)` : 'A subscrição vence hoje'"
      description="Gere uma referência e confirme o pagamento para renovar por mais 30 dias."
    />

    <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      <UCard
        v-for="(c, idx) in cards"
        :key="c.label"
        :ui="{ body: 'p-4' }"
        :class="idx === cards.length - 1 ? 'col-span-2 lg:col-span-1' : ''"
      >
        <div class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
          <div class="min-w-0">
            <p class="text-xs text-muted">{{ c.label }}</p>
            <div class="mt-0.5">
              <StatusBadge v-if="c.badge" kind="payment" :value="c.badge" />
              <p v-else class="truncate text-base font-semibold text-highlighted">{{ c.value }}</p>
            </div>
          </div>
        </div>
      </UCard>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <UButton icon="i-lucide-file-plus" :disabled="state === 'Suspenso'" @click="generateRef">Gerar referência</UButton>
      <UButton color="neutral" variant="outline" icon="i-lucide-repeat" @click="changePlanFlow(s, KC)">Mudar de plano</UButton>
      <UButton color="neutral" variant="outline" icon="i-lucide-fast-forward" @click="advanceDemo">Demo: avançar 10 dias</UButton>
    </div>

    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Pagamento por referência"
      :description="`O pagamento por referência não é débito automático. Tolerância de ${KC.TOL} dias após o vencimento; depois a conta fica só de leitura. Os dados nunca são apagados.`"
    />

    <section class="space-y-4">
      <div>
        <h2 class="text-base font-semibold text-highlighted">Referências e pagamentos</h2>
        <p class="mt-0.5 text-sm text-muted">Referências Multicaixa fictícias para simulação do pagamento.</p>
      </div>

      <DataTable
        :rows="rows"
        :columns="columns"
        :search-keys="['ref', 'plan', 'state', 'valueText']"
        search-placeholder="Pesquisar por referência, plano ou estado…"
        empty="Sem referências de pagamento. Use «Gerar referência» para criar uma."
      >
        <template #ref-cell="{ row }">
          <span class="font-mono text-sm font-semibold tracking-wider text-highlighted">{{ row.original.ref }}</span>
        </template>
        <template #value-cell="{ row }"><span class="whitespace-nowrap font-medium text-highlighted">{{ row.original.value }}</span></template>
        <template #expires-cell="{ row }"><span class="whitespace-nowrap text-gray-600">{{ row.original.expires }}</span></template>
        <template #state-cell="{ row }">
          <StatusBadge kind="payment" :value="row.original.state" />
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UDropdownMenu v-if="rowMenu(row.original).length" :items="rowMenu(row.original)" :content="{ align: 'end' }">
              <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" aria-label="Acções do pagamento" />
            </UDropdownMenu>
            <span v-else class="px-2 text-xs text-muted">—</span>
          </div>
        </template>
      </DataTable>
    </section>
  </div>
</template>
