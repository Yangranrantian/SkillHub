import { onMounted, ref } from 'vue'

export function useLoader(duration = 3000) {
  const isLoading = ref(true)

  const finish = () => {
    isLoading.value = false
  }

  const start = () => {
    isLoading.value = true
  }

  onMounted(() => {
    if (duration > 0) {
      window.setTimeout(() => {
        finish()
      }, duration)
    }
  })

  return {
    isLoading,
    finish,
    start,
  }
}

export default useLoader
