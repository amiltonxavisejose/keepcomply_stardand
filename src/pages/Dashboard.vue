<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'
import { formatDate, formatDateTime } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Painel')

const data = computed(() => {
  const t = KC.ten()
  if (!t) return null
  const clients = KC.mine('clients').filter(c => c.active)
  const infos = clients.map(c => ({ c, i: KC.kyc.info(c) }))
  const last = infos.map(x => x.i.latestAssess).filter(Boolean)
  const checks = KC.mine('checks')
  const hits = checks.flatMap(k => k.hits).filter(h => h.status !== 'Falso positivo')
  const alerts = infos.flatMap(({ c, i }) => i.alerts.map(a => ({ ...a, client: c })))
  const inCourse = infos.filter(({ i }) => ['Em onboarding', 'Em análise', 'Em revisão', 'Pronto para decisão'].includes(i.status)).length
  const state = KC.state(t)
  const days = Math.ceil((t.due - KC.now()) / KC.DAY)
  return {
    t, clients, infos, last, checks, hits, alerts, inCourse, state, days,
    approved: infos.filter(({ i }) => i.status === 'Aprovado').length,
    overdue: infos.filter(({ i }) => i.overdue).length,
    high: last.filter(a => a.level === 'Alto').length,
    peps: hits.filter(h => h.type === 'PEP').length,
    sanctions: hits.filter(h => h.type === 'Sanção').length
  }
})

const mainCards = computed(() => data.value ? [
  { label: 'Clientes activos', value: data.value.clients.length, icon: 'i-lucide-users', hint: 'Em acompanhamento' },
  { label: 'KYC aprovados', value: data.value.approved, icon: 'i-lucide-badge-check', hint: 'Processos concluídos' },
  { label: 'KYC em curso', value: data.value.inCourse, icon: 'i-lucide-loader-circle', hint: 'Onboarding, análise e revisão' },
  { label: 'Reavaliações em atraso', value: data.value.overdue, icon: 'i-lucide-calendar-clock', hint: 'Requerem atenção', alert: data.value.overdue > 0 }
] : [])

const secondaryCards = computed(() => data.value ? [
  { label: 'Consultas a listas', value: data.value.checks.length, icon: 'i-lucide-scan-search' },
  { label: 'Possíveis PEP', value: data.value.peps, icon: 'i-lucide-user-round-search' },
  { label: 'Possíveis sanções', value: data.value.sanctions, icon: 'i-lucide-ban' },
  { label: 'Risco alto', value: data.value.high, icon: 'i-lucide-shield-alert' }
] : [])

const activityRows = computed(() => KC.mine('audit').slice(-10).reverse().map((a, i) => ({
  id: i, ts: a.date, when: formatDateTime(a.date), who: a.who, op: a.op, obj: a.obj
})))

const activityColumns = [
  { id: 'ts', accessorKey: 'ts', header: 'Data' },
  { accessorKey: 'who', header: 'Quem' },
  { accessorKey: 'op', header: 'Operação' },
  { accessorKey: 'obj', header: 'Entidade' }
]
</script>

<template>
  <div v-if="data" class="space-y-5 sm:space-y-6">
    <UAlert
      v-if="data.state === 'Suspenso'"
      color="error"
      variant="subtle"
      icon="i-lucide-lock"
      orientation="horizontal"
      title="Conta suspensa"
      description="A conta está em modo só de leitura. Regularize o pagamento para retomar clientes, consultas e avaliações."
    >
      <template #actions>
        <UButton
          v-if="s.user?.role === 'Administrador'"
          color="error"
          variant="outline"
          size="sm"
          to="/subscricao"
          label="Regularizar"
        />
      </template>
    </UAlert>
    <UAlert
      v-else-if="data.state === 'Em tolerância'"
      color="warning"
      variant="subtle"
      icon="i-lucide-clock"
      orientation="horizontal"
      title="Subscrição em tolerância"
      :description="`A subscrição venceu há ${Math.max(0, -data.days)} dia(s). Após a tolerância de ${KC.TOL} dias a conta fica só de leitura.`"
    >
      <template #actions>
        <UButton
          v-if="s.user?.role === 'Administrador'"
          color="warning"
          variant="outline"
          size="sm"
          to="/subscricao"
          label="Regularizar"
        />
      </template>
    </UAlert>
    <UAlert
      v-else-if="data.days > 0 && data.days <= 15"
      color="warning"
      variant="subtle"
      icon="i-lucide-calendar-clock"
      orientation="horizontal"
      :title="`A subscrição vence em ${data.days} dia(s)`"
      description="Gere uma referência e confirme o pagamento para renovar por mais 30 dias."
    >
      <template #actions>
        <UButton
          v-if="s.user?.role === 'Administrador'"
          color="warning"
          variant="outline"
          size="sm"
          to="/subscricao"
          label="Ver subscrição"
        />
      </template>
    </UAlert>

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UCard v-for="c in mainCards" :key="c.label" :ui="{ body: 'p-4 sm:p-5' }">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs font-medium text-muted sm:text-sm">{{ c.label }}</p>
            <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">{{ c.value }}</p>
          </div>
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
        </div>
        <div class="mt-3 flex items-center gap-2">
          <UBadge v-if="c.alert" color="error" variant="subtle" label="Requer atenção" />
          <p class="truncate text-xs text-muted">{{ c.hint }}</p>
        </div>
      </UCard>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UCard v-for="c in secondaryCards" :key="c.label" :ui="{ body: 'p-4' }">
        <div class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100">
            <UIcon :name="c.icon" class="size-5 text-gray-500" />
          </span>
          <div class="min-w-0">
            <p class="text-xs text-muted">{{ c.label }}</p>
            <p class="text-lg font-semibold text-highlighted">{{ c.value }}</p>
          </div>
        </div>
      </UCard>
    </div>

    <div class="grid gap-5 lg:grid-cols-5">
      <UCard class="lg:col-span-3" :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center gap-2">
            <h2 class="text-sm font-semibold text-highlighted">Alertas KYC &amp; AML</h2>
            <UBadge v-if="data.alerts.length" color="warning" variant="subtle" :label="String(data.alerts.length)" />
          </div>
          <span class="text-xs text-muted">Clientes activos</span>
        </template>
        <div v-if="data.alerts.length" class="divide-y divide-default">
          <div v-for="(a, i) in data.alerts" :key="a.client.id + '-' + i" class="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div class="flex min-w-0 items-start gap-2.5">
              <UBadge :color="a.type === 'erro' ? 'error' : 'warning'" variant="subtle" :label="a.type === 'erro' ? 'Erro' : 'Aviso'" class="mt-0.5" />
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-highlighted">{{ a.client.name }}</p>
                <p class="text-xs text-gray-600">{{ a.text }}</p>
              </div>
            </div>
            <UButton
              color="neutral"
              variant="outline"
              size="xs"
              trailing-icon="i-lucide-arrow-right"
              :to="'/clientes/' + a.client.id"
              label="Abrir processo"
              class="self-start sm:self-auto shrink-0"
            />
          </div>
        </div>
        <UEmpty
          v-else
          icon="i-lucide-check-circle"
          title="Sem alertas KYC & AML"
          description="Os clientes activos não têm alertas pendentes."
          class="py-8"
        />
      </UCard>

      <UCard class="lg:col-span-2" :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-4 sm:p-5' }">
        <template #header>
          <h2 class="text-sm font-semibold text-highlighted">Subscrição</h2>
          <StatusBadge kind="payment" :value="data.state" />
        </template>
        <dl class="space-y-3 text-sm">
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted">Plano</dt>
            <dd class="font-medium text-highlighted">{{ data.t.plan }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted">Vencimento</dt>
            <dd class="font-medium text-highlighted">{{ formatDate(data.t.due) }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted">Estado</dt>
            <dd><StatusBadge kind="payment" :value="data.state" /></dd>
          </div>
        </dl>
        <UButton
          v-if="s.user?.role === 'Administrador'"
          color="neutral"
          variant="outline"
          block
          class="mt-4"
          to="/subscricao"
          trailing-icon="i-lucide-arrow-right"
          label="Gerir subscrição"
        />
      </UCard>
    </div>

    <UCard :ui="{ header: 'flex items-center justify-between gap-2', body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="text-sm font-semibold text-highlighted">Actividade recente</h2>
        <UButton color="neutral" variant="ghost" size="xs" to="/auditoria" trailing-icon="i-lucide-arrow-right" label="Ver auditoria" />
      </template>
      <div class="p-4 sm:p-5">
        <DataTable
          :rows="activityRows"
          :columns="activityColumns"
          hide-search
          :page-size="5"
          initial-sort="ts"
          initial-sort-desc
          empty="Sem actividade registada."
        >
          <template #ts-cell="{ row }">{{ row.original.when }}</template>
        </DataTable>
      </div>
    </UCard>
  </div>
</template>
