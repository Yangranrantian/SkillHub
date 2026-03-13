import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useLoader } from '@/composables/useLoader'

const LoaderHarness = defineComponent({
  props: {
    duration: {
      type: Number,
      default: 3000,
    },
  },
  setup(props) {
    return useLoader(props.duration)
  },
  template: '<div></div>',
})

describe('useLoader', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts visible and auto-finishes after the configured duration', async () => {
    vi.useFakeTimers()

    const wrapper = mount(LoaderHarness, {
      props: {
        duration: 2600,
      },
    })

    expect(wrapper.vm.isLoading).toBe(true)

    vi.advanceTimersByTime(2600)
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.isLoading).toBe(false)
  })

  it('can be finished and started manually', async () => {
    const wrapper = mount(LoaderHarness, {
      props: {
        duration: 0,
      },
    })

    wrapper.vm.finish()
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.isLoading).toBe(false)

    wrapper.vm.start()
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.isLoading).toBe(true)
  })
})
