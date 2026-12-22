<script setup>
import { computed, ref, watch } from 'vue'
import { getPaginationRowModel } from '@tanstack/vue-table'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  searchPlaceholder: { type: String, default: 'Pesquisar…' },
  searchKeys: { type: Array, default: null },
  empty: { type: String, default: 'Sem registos.' },
  pageSize: { type: Number, default: 8 },
  initialSort: { type: String, default: '' },
  initialSortDesc: { type: Boolean, default: false },
  hideSearch: { type: Boolean, default: false }
})

const q = ref('')
const sorting = ref(props.initialSort ? [{ id: props.initialSort, desc: props.initialSortDesc }] : [])
const pagination = ref({ pageIndex: 0, pageSize: props.pageSize })
const paginationOptions = { getPaginationRowModel: getPaginationRowModel() }

/* Todas as colunas de dados são ordenáveis; a coluna de acções fica de fora. */
const tableColumns = computed(() => props.columns.map(col => {
  const id = col.id || col.accessorKey
  const sortable = col.enableSorting ?? (!!col.accessorKey && id !== 'actions')
  return { ...col, enableSorting: sortable }
}))
const sortableIds = computed(() => tableColumns.value.filter(c => c.enableSorting).map(c => c.id || c.accessorKey))

const filtered = computed(() => {
  const term = q.value.trim().toLowerCase()
  if (!term) return props.rows
  return props.rows.filter(row => {
    const keys = props.searchKeys?.length ? props.searchKeys : Object.keys(row)
    return keys.some(k => {
      const v = row[k]
      return v !== null && typeof v !== 'object' && typeof v !== 'function' && String(v).toLowerCase().includes(term)
    })
  })
})

watch(q, () => { pagination.value = { ...pagination.value, pageIndex: 0 } })
watch(() => props.rows.length, () => { pagination.value = { ...pagination.value, pageIndex: 0 } })

const page = computed({
  get: () => pagination.value.pageIndex + 1,
  set: p => { pagination.value = { ...pagination.value, pageIndex: p - 1 } }
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / props.pageSize)))
const tableUi = {
  thead: 'bg-gray-50',
  th: 'text-gray-500 text-xs font-semibold uppercase tracking-wide whitespace-nowrap',
  td: 'align-middle'
}
</script>

<template>
  <div class="space-y-3">
    <div v-if="!hideSearch || $slots.toolbar" class="flex flex-wrap items-center gap-2">
      <UInput v-if="!hideSearch" v-model="q" :placeholder="searchPlaceholder" icon="i-lucide-search" class="w-full sm:w-80" />
      <slot name="toolbar" />
      <span v-if="rows.length && !hideSearch" class="hidden text-xs text-muted sm:inline ms-auto">{{ filtered.length }} registo(s)</span>
    </div>

    <div class="overflow-x-auto rounded-lg border border-default bg-white">
      <UTable
        :data="filtered"
        :columns="tableColumns"
        v-model:sorting="sorting"
        v-model:pagination="pagination"
        :pagination-options="paginationOptions"
        :empty="empty"
        :ui="tableUi"
      >
        <template v-for="id in sortableIds" :key="id" #[`${id}-header`]="{ column }">
          <button
            type="button"
            class="-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 uppercase tracking-wide transition-colors hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            @click="column.getToggleSortingHandler()($event)"
          >
            <span><slot :name="`${id}-label`">{{ typeof column.columnDef.header === 'string' ? column.columnDef.header : id }}</slot></span>
            <UIcon
              :name="column.getIsSorted() === 'asc' ? 'i-lucide-arrow-up' : column.getIsSorted() === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-chevrons-up-down'"
              class="size-3.5 shrink-0"
              :class="column.getIsSorted() ? 'text-gray-700' : 'text-gray-300'"
            />
          </button>
        </template>

        <template v-for="(_, name) in $slots" :key="name" #[name]="slotData">
          <slot v-if="name !== 'toolbar'" :name="name" v-bind="slotData" />
        </template>
      </UTable>
    </div>

    <div v-if="filtered.length > pageSize" class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-muted">Página {{ page }} de {{ pageCount }} · {{ filtered.length }} registo(s)</p>
      <UPagination v-model:page="page" :total="filtered.length" :items-per-page="pageSize" size="sm" />
    </div>
  </div>
</template>
