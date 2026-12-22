<script setup>
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { useToast } from '@nuxt/ui/composables'
import { useApp } from './stores/app.js'
import AppLayout from './components/AppLayout.vue'
import FormModal from './components/FormModal.vue'
import ConfirmModal from './components/ConfirmModal.vue'

const s = useApp()
const route = useRoute()
const toast = useToast()

watch(() => s.msg, m => {
  if (!m) return
  toast.add(m)
  s.msg = null
})
</script>

<template>
  <UApp :toaster="{ position: 'top-right' }">
    <div v-if="!s.ready" class="flex h-screen items-center justify-center bg-white">
      <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
    </div>
    <template v-else>
      <AppLayout v-if="!route.meta.public && (s.user || s.operator)">
        <RouterView />
      </AppLayout>
      <RouterView v-else />
    </template>
    <FormModal />
    <ConfirmModal />
  </UApp>
</template>
