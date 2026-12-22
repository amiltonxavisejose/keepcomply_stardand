<script setup>
import { reactive, watch } from 'vue'
import { useApp } from '../stores/app.js'
import StatusBadge from './StatusBadge.vue'

const s = useApp()
const v = reactive({})
const formId = 'kc-form-modal'

const close = () => { s.form = null }
const optValue = o => (o && typeof o === 'object' ? o.value : o)
const opts = list => (list || []).map(o => (o && typeof o === 'object' ? o : { label: String(o), value: o }))

watch(() => s.form, f => {
  for (const k of Object.keys(v)) delete v[k]
  if (!f) return
  for (const x of f.fields) {
    if (x.value !== undefined) v[x.k] = Array.isArray(x.value) ? [...x.value] : x.value
    else if (x.type === 'checkbox') v[x.k] = false
    else if (x.options?.length) v[x.k] = x.multiple ? [] : optValue(x.options[0])
    else v[x.k] = ''
  }
}, { immediate: true })

const isEmpty = (x, val) => x.type === 'checkbox' ? !val : Array.isArray(val) ? !val.length : !String(val ?? '').trim()

function validate(state) {
  const f = s.form
  if (!f) return []
  const errors = []
  for (const x of f.fields) {
    const val = state[x.k]
    if (isEmpty(x, val)) {
      if (!x.optional) errors.push({ name: x.k, message: x.type === 'checkbox' ? 'É necessário assinalar esta opção.' : 'Campo obrigatório.' })
      continue
    }
    if (x.type === 'email' && !/^\S+@\S+\.\S+$/.test(String(val).trim())) {
      errors.push({ name: x.k, message: 'Indique um endereço de e-mail válido.' })
      continue
    }
    if (x.validate) {
      const r = x.validate(val, state)
      if (typeof r === 'string' && r) errors.push({ name: x.k, message: r })
    }
  }
  const extra = typeof f.validate === 'function' ? f.validate(state) : []
  if (Array.isArray(extra)) errors.push(...extra)
  return errors
}

function submit() {
  const f = s.form
  if (!f) return
  const current = f
  const data = { ...v }
  if (s.run(() => f.ok(data)) && s.form === current) s.form = null
}
</script>

<template>
  <UModal
    :open="!!s.form"
    :title="s.form?.title"
    :description="s.form?.help || undefined"
    :ui="{ content: s.form?.wide ? 'sm:max-w-3xl' : 'sm:max-w-xl' }"
    @update:open="o => { if (!o) close() }"
  >
    <template #body>
      <div v-if="s.form" class="space-y-5">
        <div v-if="s.form.details?.length" class="grid gap-3 rounded-lg border border-default bg-gray-50 p-4 sm:grid-cols-2">
          <div v-for="d in s.form.details" :key="d.label" :class="d.full ? 'sm:col-span-2' : ''">
            <p class="text-xs text-muted">{{ d.label }}</p>
            <div class="mt-0.5 text-sm text-highlighted">
              <StatusBadge v-if="d.badge" :kind="d.badge.kind" :value="d.badge.value" />
              <span v-else :class="d.mono ? 'font-mono text-base tracking-wider font-semibold' : 'font-medium'">{{ d.value }}</span>
            </div>
          </div>
        </div>

        <UForm :id="formId" :state="v" :validate="validate" :validate-on="['input', 'change']" :validate-on-input-delay="0" class="space-y-4" @submit="submit">
          <div class="grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <template v-for="x in s.form.fields" :key="x.k">
              <UFormField v-if="x.type === 'checkbox'" :name="x.k" eager-validation class="sm:col-span-2">
                <UCheckbox v-model="v[x.k]" :label="x.label" />
              </UFormField>
              <UFormField
                v-else
                :name="x.k"
                :label="x.label"
                :help="x.help"
                :required="!x.optional"
                eager-validation
                :class="x.half ? '' : 'sm:col-span-2'"
              >
                <USelect
                  v-if="x.options?.length"
                  v-model="v[x.k]"
                  :items="opts(x.options)"
                  :multiple="x.multiple"
                  :placeholder="x.multiple ? 'Seleccione uma ou mais opções' : 'Seleccione uma opção'"
                  class="w-full"
                />
                <UTextarea
                  v-else-if="x.type === 'textarea'"
                  v-model="v[x.k]"
                  :rows="x.rows || 3"
                  :placeholder="x.placeholder"
                  class="w-full"
                />
                <UInput
                  v-else
                  v-model="v[x.k]"
                  :type="x.type || 'text'"
                  :placeholder="x.placeholder"
                  :min="x.min"
                  :max="x.max"
                  :inputmode="x.inputmode"
                  :maxlength="x.maxlength"
                  :autocomplete="x.autocomplete"
                  class="w-full"
                />
              </UFormField>
            </template>
          </div>
        </UForm>
      </div>
    </template>

    <template #footer>
      <div v-if="s.form" class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <UButton color="neutral" variant="outline" @click="close">Cancelar</UButton>
        <UButton type="submit" :form="formId">{{ s.form.submitLabel || 'Confirmar' }}</UButton>
      </div>
    </template>
  </UModal>
</template>
