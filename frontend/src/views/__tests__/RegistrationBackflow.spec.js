import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import RegistrationBackflow from '../RegistrationBackflow.vue'
import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

const push = vi.fn()

vi.mock('@/api/skill', () => ({
  skillApi: {
    getSkills: vi.fn(),
    registerBackflow: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ query: {} }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
  },
  ElMessageBox: {
    confirm: vi.fn(),
  },
}))

const ElButtonStub = {
  props: ['type', 'size', 'loading'],
  emits: ['click'],
  template: `
    <button class="el-button-stub" :disabled="loading" @click="$emit('click')">
      <slot />
    </button>
  `,
}

async function mountRegistrationBackflow() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(RegistrationBackflow, {
    global: {
      plugins: [pinia],
      stubs: {
        ElButton: ElButtonStub,
      },
      directives: {
        loading: () => {},
      },
    },
  })

  const userStore = useUserStore()
  userStore.userId = 'admin'
  userStore.userName = 'admin'
  userStore.userRole = 'super_admin'
  userStore.token = 'token'

  await flushPromises()
  return wrapper
}

describe('RegistrationBackflow queue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    skillApi.getSkills.mockResolvedValue({
      skills: [
        {
          id: 11,
          title: 'Project Verified Skill',
          ownership: 'project',
          verification_status: 'verified',
          registration_status: 'unregistered',
          environment: 'sandbox',
          description: 'project level',
        },
        {
          id: 12,
          title: 'Org Verified Skill',
          ownership: 'organization',
          verification_status: 'verified',
          registration_status: 'unregistered',
          environment: 'sandbox',
          description: 'organization level',
        },
        {
          id: 13,
          title: 'Already Registered',
          ownership: 'project',
          verification_status: 'verified',
          registration_status: 'registered',
          environment: 'sandbox',
        },
        {
          id: 14,
          title: 'Not In Sandbox',
          ownership: 'project',
          verification_status: 'verified',
          registration_status: 'unregistered',
          environment: 'production',
        },
      ],
    })
  })

  it('includes any verified sandbox skill regardless of ownership', async () => {
    const wrapper = await mountRegistrationBackflow()

    expect(skillApi.getSkills).toHaveBeenCalledWith()
    expect(wrapper.text()).toContain('Project Verified Skill')
    expect(wrapper.text()).toContain('Org Verified Skill')
    expect(wrapper.text()).not.toContain('Already Registered')
    expect(wrapper.text()).not.toContain('Not In Sandbox')
  })
})
