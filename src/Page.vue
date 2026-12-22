<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from './stores/app.js'
import { views } from './views.js'
const s = useApp(), route = useRoute(), router = useRouter(), q = ref('')
watch(() => route.path, () => q.value = '')
const view = computed(() => {
  try { return views[route.meta.view]({ s, KC: window.KC, id: route.params.id, go: p => router.push(p) }) }
  catch (e) { return { title: e.message } }
})
const columns = t => [...t.cols.map((header, i) => ({ accessorKey: 'c' + i, header })), { id: 'act', header: '' }]
const rows = t => t.rows.map(r => ({ ...Object.fromEntries(r.cells.map((c, i) => ['c' + i, c])), act: r.actions })).filter(r => JSON.stringify(r).toLowerCase().includes(q.value.toLowerCase()))
</script>
<template>
  <div class="space-y-4">
    <h2 class="text-2xl font-bold">{{ view.title }}</h2>
    <UAlert v-if="view.note" :title="view.note" variant="subtle" />
    <div v-if="view.cards" class="grid gap-3 grid-cols-2 lg:grid-cols-4"><UCard v-for="[l, x] in view.cards" :key="l"><p class="text-sm text-muted">{{ l }}</p><b class="text-xl">{{ x }}</b></UCard></div>
    <div v-if="view.actions" class="flex flex-wrap gap-2"><UButton v-for="[l, fn] in view.actions" :key="l" @click="s.run(fn)">{{ l }}</UButton></div>
    <UInput v-if="view.tables" v-model="q" placeholder="Filtrar…" icon="i-lucide-search" />
    <section v-for="t in view.tables" :key="t.title">
      <h3 class="font-semibold mt-3">{{ t.title }}</h3>
      <UTable :data="rows(t)" :columns="columns(t)" empty="Sem registos.">
        <template #act-cell="{ row }"><div class="flex gap-1"><UButton v-for="[l, fn] in row.original.act" :key="l" size="xs" variant="outline" @click="s.run(fn)">{{ l }}</UButton></div></template>
      </UTable>
    </section>
  </div>
</template>
