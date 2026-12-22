<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import { formatDate } from '../lib/format.js'
import { usePageTitle } from '../lib/page.js'
import StatusBadge from '../components/StatusBadge.vue'
import DataTable from '../components/DataTable.vue'

const route = useRoute()
const router = useRouter()
const KC = window.KC
usePageTitle('Relatório de risco')

const record = computed(() => {
  try {
    return KC.own('assess', String(route.params.id))
  } catch {
    return null
  }
})

const client = computed(() => {
  if (!record.value?.client) return null
  return KC.mine('clients').find(c => c.id === record.value.client) || null
})

const breadcrumb = computed(() => {
  const a = record.value
  if (!a) return [{ label: 'Clientes', to: '/clientes' }, { label: 'Relatório de risco' }]
  return [
    { label: 'Clientes', to: '/clientes' },
    { label: a.name, to: '/clientes/' + a.client },
    { label: 'Relatório de risco' }
  ]
})

const factorRows = computed(() => (record.value?.factors || []).map((f, idx) => ({
  id: idx, criterion: f[0], answer: f[1], points: f[2]
})))
const factorColumns = [
  { accessorKey: 'criterion', header: 'Critério' },
  { accessorKey: 'answer', header: 'Resposta' },
  { accessorKey: 'points', header: 'Pontos' }
]

function print() {
  window.print()
}
</script>

<template>
  <div v-if="!record" class="py-10">
    <UEmpty
      icon="i-lucide-file-question"
      title="Relatório não encontrado"
      description="A avaliação de risco indicada não existe nesta organização ou o endereço está incorrecto."
      :actions="[{ label: 'Voltar aos clientes', to: '/clientes', color: 'neutral', variant: 'outline' }]"
    />
  </div>

  <div v-else class="space-y-5">
    <UBreadcrumb :items="breadcrumb" />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl">Relatório de avaliação de risco</h1>
          <StatusBadge kind="risk" :value="record.level" />
        </div>
        <p class="mt-1.5 text-sm text-muted">Avaliação concluída · {{ record.name }} · {{ formatDate(record.date) }}</p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton icon="i-lucide-printer" @click="print">Exportar PDF</UButton>
        <UButton
          v-if="client"
          color="neutral"
          variant="outline"
          icon="i-lucide-folder-open"
          :to="'/clientes/' + record.client"
        >
          Abrir processo KYC
        </UButton>
      </div>
    </div>

    <UCard :ui="{ body: 'p-5 sm:p-6' }">
      <div class="flex flex-col gap-4 border-b border-default pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-wider text-muted">Organização</p>
          <p class="mt-1 text-base font-semibold text-highlighted">{{ KC.ten().name }}</p>
          <p class="mt-0.5 text-sm text-muted">Cliente: <span class="font-medium text-highlighted">{{ record.name }}</span></p>
        </div>
        <dl class="grid shrink-0 grid-cols-2 gap-x-6 gap-y-2 text-sm sm:text-right">
          <div>
            <dt class="text-xs text-muted">Data</dt>
            <dd class="font-medium text-highlighted">{{ formatDate(record.date) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted">Matriz</dt>
            <dd class="font-medium text-highlighted">v{{ record.matrix }}</dd>
          </div>
          <div class="col-span-2">
            <dt class="text-xs text-muted">Avaliado por</dt>
            <dd class="font-medium text-highlighted">{{ record.who }}</dd>
          </div>
        </dl>
      </div>

      <div class="grid gap-4 border-b border-default py-5 sm:grid-cols-3">
        <div class="rounded-lg border border-default bg-gray-50 p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-muted">Nível de risco</p>
          <div class="mt-2"><StatusBadge kind="risk" :value="record.level" /></div>
        </div>
        <div class="rounded-lg border border-default bg-gray-50 p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-muted">Pontuação</p>
          <p class="mt-1.5 text-2xl font-semibold tracking-tight text-highlighted">{{ record.points }} <span class="text-sm font-normal text-muted">pontos</span></p>
        </div>
        <div class="rounded-lg border border-default bg-gray-50 p-4">
          <p class="text-xs font-medium uppercase tracking-wide text-muted">Decisão</p>
          <UBadge color="neutral" variant="soft" :label="record.decision" class="mt-2" />
        </div>
      </div>

      <div class="py-5">
        <h2 class="text-sm font-semibold text-highlighted">Factores avaliados</h2>
        <p class="mt-0.5 text-xs text-muted">Pontuação de cada critério da matriz aplicada ao cliente.</p>
        <div class="mt-4">
          <DataTable
            :rows="factorRows"
            :columns="factorColumns"
            hide-search
            :page-size="20"
            empty="Sem factores registados."
          >
            <template #points-cell="{ row }">
              <span class="font-medium text-highlighted">+{{ row.original.points }}</span>
            </template>
          </DataTable>
        </div>
      </div>

      <div class="space-y-5 border-t border-default pt-5">
        <UAlert
          v-if="record.flags.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="Alertas que agravaram a avaliação"
          :description="record.flags.join('; ')"
        />
        <div v-else class="flex items-center gap-2 text-sm text-muted">
          <UIcon name="i-lucide-shield-check" class="size-4" />
          <span>Alertas: nenhum. A avaliação resulta apenas da pontuação da matriz.</span>
        </div>

        <dl class="grid gap-5 sm:grid-cols-2">
          <div>
            <dt class="text-xs font-medium uppercase tracking-wide text-muted">Justificação</dt>
            <dd class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-gray-700">{{ record.why || '—' }}</dd>
          </div>
          <div>
            <dt class="text-xs font-medium uppercase tracking-wide text-muted">Diligência reforçada</dt>
            <dd class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-gray-700">{{ record.measures || '—' }}</dd>
          </div>
        </dl>
      </div>
    </UCard>

    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Documento não editável"
      description="Avaliação concluída: não é editável. Para corrigir, faça uma nova avaliação no cliente. Ferramenta de apoio, não é aconselhamento jurídico."
    />
  </div>
</template>
