import { onMounted, onUnmounted, ref } from 'vue'

export function useMedia(query) {
  const matches = ref(false)
  let mq = null
  const update = () => { matches.value = mq.matches }
  onMounted(() => {
    mq = window.matchMedia(query)
    update()
    mq.addEventListener('change', update)
  })
  onUnmounted(() => mq?.removeEventListener('change', update))
  return matches
}
