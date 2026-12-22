<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const s = useApp()
const KC = window.KC
usePageTitle('Diligências e níveis de risco')

const tenant = computed(() => KC.ten())
const cf = computed(() => KC.config.cfg(tenant.value))

const cards = computed(() => [
  { label: 'Limiar risco médio', value: cf.value.thresholds.medium + ' pts', icon: 'i-lucide-gauge' },
  { label: 'Limiar risco alto', value: cf.value.thresholds.high + ' pts', icon: 'i-lucide-shield-alert' },
  { label: 'Reavaliação B/M/A', value: `${cf.value.reviewMonths.Baixo}/${cf.value.reviewMonths.Médio}/${cf.value.reviewMonths.Alto} meses`, icon: 'i-lucide-calendar-clock' },
  { label: 'Versão da matriz', value: 'v' + cf.value.matrixVersion, icon: 'i-lucide-layers' }
])

const matrixRows = computed(() => KC.config.diligencesFor(tenant.value, null).map((d, idx) => ({
  id: idx, level: d.level, range: d.range, measures: d.measures
})))
const matrixColumns = [
  { id: 'level', accessorKey: 'level', header: 'Nível' },
  { accessorKey: 'range', header: 'Intervalo de pontuação' },
  { accessorKey: 'measures', header: 'Medidas de diligência' }
]

const special = computed(() => KC.mine('clients').map(c => ({ c, m: KC.config.matrixFor(c, tenant.value) }))
  .filter(({ m }) => m.hasOverride || m.criteria.length !== m.allCriteria.length))

const perClientRows = computed(() => special.value.flatMap(({ c }) => KC.config.diligencesFor(tenant.value, c).map((d, idx) => ({
  id: c.id + '-' + idx,
  clientId: c.id,
  clientName: c.name,
  level: d.level,
  range: d.range,
  measures: d.measures
}))))
const perClientColumns = [
  { id: 'clientName', accessorKey: 'clientName', header: 'Cliente' },
  { id: 'level', accessorKey: 'level', header: 'Nível' },
  { accessorKey: 'range', header: 'Intervalo' },
  { accessorKey: 'measures', header: 'Medidas de diligência' }
]
</script>

<template>
  <div class="space-y-5 sm:space-y-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Intervalos calculados a partir da matriz de risco"
      description="Os intervalos resultam da matriz da organização e das personalizações por cliente. As medidas são demonstrativas e não substituem validação de compliance."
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

    <section class="space-y-4">
      <div>
        <h2 class="text-base font-semibold text-highlighted">Matriz da organização</h2>
        <p class="mt-0.5 text-sm text-muted">Níveis de risco, intervalos de pontuação e medidas de diligência aplicáveis por defeito.</p>
      </div>
      <DataTable
        :rows="matrixRows"
        :columns="matrixColumns"
        hide-search
        :page-size="10"
        empty="Sem níveis de diligência configurados."
      >
        <template #level-cell="{ row }">
          <StatusBadge kind="risk" :value="row.original.level" />
        </template>
        <template #range-cell="{ row }"><span class="block min-w-36 font-medium text-highlighted">{{ row.original.range }}</span></template>
        <template #measures-cell="{ row }"><span class="block min-w-72 text-gray-600">{{ row.original.measures }}</span></template>
      </DataTable>
    </section>

    <section class="space-y-4">
      <div>
        <h2 class="text-base font-semibold text-highlighted">Matriz personalizada por cliente</h2>
        <p class="mt-0.5 text-sm text-muted">Clientes com pesos, limiares, prazos ou campos de risco específicos.</p>
      </div>

      <DataTable
        v-if="special.length"
        :rows="perClientRows"
        :columns="perClientColumns"
        :search-keys="['clientName', 'level', 'range', 'measures']"
        search-placeholder="Pesquisar por cliente ou nível…"
        initial-sort="clientName"
        :page-size="12"
        empty="Sem personalizações por cliente."
      >
        <template #clientName-cell="{ row }">
          <RouterLink :to="'/clientes/' + row.original.clientId" class="font-medium text-highlighted hover:underline underline-offset-4">
            {{ row.original.clientName }}
          </RouterLink>
        </template>
        <template #level-cell="{ row }">
          <StatusBadge kind="risk" :value="row.original.level" />
        </template>
        <template #range-cell="{ row }"><span class="block min-w-36 font-medium text-highlighted">{{ row.original.range }}</span></template>
        <template #measures-cell="{ row }"><span class="block min-w-72 text-gray-600">{{ row.original.measures }}</span></template>
      </DataTable>

      <UCard v-else :ui="{ body: 'p-0' }">
        <UEmpty
          icon="i-lucide-shield-check"
          title="Nenhum cliente tem matriz personalizada"
          description="O administrador pode personalizar pesos, limiares ou adicionar campos por cliente em Configurações."
          class="py-10"
        />
      </UCard>
    </section>
  </div>
</template>
