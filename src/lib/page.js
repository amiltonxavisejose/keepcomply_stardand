import { ref, watchEffect } from 'vue'

export const pageTitle = ref('')

/* O título da página alimenta o UHeader do layout autenticado. */
export function usePageTitle(source) {
  watchEffect(() => {
    pageTitle.value = typeof source === 'function' ? source() : source
  })
}
