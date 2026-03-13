import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '@/App.vue'
import TechLoader from '@/components/common/TechLoader.vue'
import { useAppStore } from '@/stores/modules/app'
import { useUserStore } from '@/stores/user'

const push = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/' }),
  useRouter: () => ({ push }),
}))

const ElContainerStub = {
  template: '<div class="el-container-stub"><slot /></div>',
}

const ElAsideStub = {
  template: '<aside class="el-aside-stub"><slot /></aside>',
}

const ElHeaderStub = {
  template: '<header class="el-header-stub"><slot /></header>',
}

const ElMainStub = {
  template: '<main class="el-main-stub"><slot /></main>',
}

const ElMenuStub = {
  template: '<nav class="el-menu-stub"><slot /></nav>',
}

const ElMenuItemStub = {
  template: '<div class="el-menu-item-stub"><slot /></div>',
}

const RouterViewStub = {
  template: '<div class="router-view-stub"></div>',
}

async function mountAppForRole(userRole, { introSeen = true } = {}) {
  if (introSeen) {
    window.localStorage.setItem('skillhub_intro_seen_v1', 'true')
  } else {
    window.localStorage.removeItem('skillhub_intro_seen_v1')
  }

  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(App, {
    global: {
      plugins: [pinia],
      stubs: {
        ElContainer: ElContainerStub,
        ElAside: ElAsideStub,
        ElHeader: ElHeaderStub,
        ElMain: ElMainStub,
        ElMenu: ElMenuStub,
        ElMenuItem: ElMenuItemStub,
        RouterView: RouterViewStub,
      },
    },
  })

  const userStore = useUserStore()
  userStore.userId = 'u1001'
  userStore.userName = '超级管理员'
  userStore.userRole = userRole
  userStore.token = 'token'

  const appStore = useAppStore()
  appStore.theme = 'light'

  await flushPromises()
  return wrapper
}

describe('App topbar role avatar tone', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['super_admin', 'user-avatar--super-admin'],
    ['org_admin', 'user-avatar--org-admin'],
    ['normal', 'user-avatar--normal-user'],
  ])('applies the shared themed avatar class and role tone for %s', async (role, roleClass) => {
    const wrapper = await mountAppForRole(role)
    const avatar = wrapper.find('.user-avatar')

    expect(avatar.exists()).toBe(true)
    expect(avatar.classes()).toContain('user-avatar--themed')
    expect(avatar.classes()).toContain(roleClass)
  })

  it('shows TechLoader on the first visit and persists the seen flag after the timer completes', async () => {
    vi.useFakeTimers()

    const wrapper = await mountAppForRole('normal', { introSeen: false })

    expect(wrapper.findComponent(TechLoader).exists()).toBe(true)
    expect(wrapper.find('.app-shell').exists()).toBe(false)

    vi.advanceTimersByTime(2600)
    await flushPromises()

    expect(window.localStorage.getItem('skillhub_intro_seen_v1')).toBe('true')
    expect(wrapper.findComponent(TechLoader).exists()).toBe(false)
    expect(wrapper.find('.app-shell').exists()).toBe(true)
  })

  it('skips TechLoader when the seen flag already exists', async () => {
    const wrapper = await mountAppForRole('normal')

    expect(wrapper.findComponent(TechLoader).exists()).toBe(false)
  })

  it('fails open when localStorage access throws', async () => {
    vi.useFakeTimers()
    const originalGetItem = Storage.prototype.getItem
    const originalSetItem = Storage.prototype.setItem
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (key) {
      if (key === 'skillhub_intro_seen_v1') {
        throw new Error('storage disabled')
      }

      return originalGetItem.call(this, key)
    })
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key === 'skillhub_intro_seen_v1') {
        throw new Error('storage disabled')
      }

      return originalSetItem.call(this, key, value)
    })

    const wrapper = await mountAppForRole('normal', { introSeen: false })

    expect(wrapper.findComponent(TechLoader).exists()).toBe(true)

    vi.advanceTimersByTime(2600)
    await flushPromises()

    expect(wrapper.findComponent(TechLoader).exists()).toBe(false)

    getItemSpy.mockRestore()
    setItemSpy.mockRestore()
  })
})
