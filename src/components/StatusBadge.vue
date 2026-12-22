<script setup>
import { statusColor } from '../lib/format.js'

defineProps({
  kind: { type: String, default: '' },
  value: { type: [String, Number], default: '' },
  variant: { type: String, default: 'subtle' },
  icon: { type: String, default: undefined }
})
</script>

<template>
  <UBadge :color="statusColor(kind, value)" :variant="variant" :icon="icon" :label="String(value ?? '—')" class="whitespace-nowrap" />
</template>
