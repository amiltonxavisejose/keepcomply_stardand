<script setup>
import { computed } from 'vue'
import { useApp } from '../stores/app.js'

const s = useApp()
const box = computed(() => s.confirmBox)

function confirm() {
  const b = s.confirmBox
  if (!b) return
  s.run(() => b.onConfirm(), b.success)
  s.closeConfirm()
}
</script>

<template>
  <UModal
    :open="!!box"
    :title="box?.title"
    :description="box?.message"
    :ui="{ content: 'sm:max-w-md' }"
    @update:open="o => { if (!o) s.closeConfirm() }"
  >
    <template #body>
      <div class="flex items-start gap-3 rounded-lg border border-default bg-gray-50 p-3">
        <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-white border border-default">
          <UIcon name="i-lucide-triangle-alert" class="size-4 text-gray-500" />
        </span>
        <p class="text-sm text-gray-600">Esta acção fica registada na auditoria. Confirme apenas se pretende continuar.</p>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <UButton color="neutral" variant="outline" @click="s.closeConfirm()">Cancelar</UButton>
        <UButton :color="box?.color || 'error'" @click="confirm">{{ box?.confirmLabel || 'Confirmar' }}</UButton>
      </div>
    </template>
  </UModal>
</template>
