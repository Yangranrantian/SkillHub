import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Home from '../Home.vue'
import { skillApi } from '@/api/skill'
import { authApi } from '@/api/auth'

const push = vi.fn()

vi.mock('@/api/skill', () => ({
  skillApi: {
    getSkills: vi.fn(),
    deleteSkill: vi.fn(),
  },
}))

vi.mock('@/api/auth', () => ({
  authApi: {
    getPublicProjects: vi.fn(),
    getPublicOrganizationUnits: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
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

const ElSelectStub = {
  props: ['modelValue', 'placeholder', 'clearable'],
  emits: ['update:modelValue', 'change'],
  template: '<div class="el-select-stub"><slot /></div>',
}

const ElOptionStub = {
  props: ['label', 'value'],
  template: '<option class="el-option-stub"><slot>{{ label }}</slot></option>',
}

const ElInputStub = {
  props: ['modelValue', 'placeholder', 'clearable'],
  emits: ['update:modelValue'],
  template: '<input class="el-input-stub" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
}

function badgeTextsFor(wrapper, title) {
  const card = getCardByTitle(wrapper, title)
  return card.findAll('.badge').map((badge) => badge.text())
}

function badgeFor(wrapper, title, badgeText) {
  const card = getCardByTitle(wrapper, title)
  return card.findAll('.badge').find((badge) => badge.text() === badgeText)
}

function getCardByTitle(wrapper, title) {
  const cards = wrapper.findAll('.skill-card')
  return cards.find((item) => item.find('h3').text() === title)
}

async function mountHome() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(Home, {
    global: {
      plugins: [pinia],
      stubs: {
        ElSelect: ElSelectStub,
        ElOption: ElOptionStub,
        ElInput: ElInputStub,
      },
      directives: {
        loading: () => {},
      },
    },
  })

  await flushPromises()
  return wrapper
}

async function toggleBadges(wrapper) {
  const toggleButton = wrapper.find('.tag-toggle-btn')
  expect(toggleButton.exists()).toBe(true)
  await toggleButton.trigger('click')
  await flushPromises()
  return toggleButton
}

describe('Home market card badges', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authApi.getPublicProjects.mockResolvedValue({ organizations: ['浙江移动', '字节跳动'] })
    authApi.getPublicOrganizationUnits.mockResolvedValue({ organization_units: ['算力下路', '算力上路'] })
    skillApi.getSkills.mockResolvedValue({
      skills: [
        {
          id: 1,
          title: 'Public Skill',
          description: 'Public description',
          ownership: 'public',
          business_type: '办公协同',
          environment: 'production',
        },
        {
          id: 2,
          title: 'Project Skill',
          description: 'Project description',
          organization_name: '算力集群交付',
          project_name: '字节跳动',
          uploader_id: 'momo11',
          ownership: 'personal',
          business_type: '迁移调优',
          verification_status: 'unverified',
          registration_status: 'unregistered',
          environment: 'production',
        },
        {
          id: 3,
          title: 'Org Pending Skill',
          description: 'Pending description',
          ownership: 'organization',
          business_type: '集群集成交付',
          verification_status: 'unverified',
          registration_status: 'unregistered',
          environment: 'sandbox',
        },
        {
          id: 4,
          title: 'Org Failed Skill',
          description: 'Failed description',
          ownership: 'organization',
          business_type: '迁移调优',
          verification_status: 'failed',
          registration_status: 'unregistered',
          environment: 'sandbox',
        },
        {
          id: 5,
          title: 'Org Unregistered Skill',
          description: 'Verified description',
          ownership: 'organization',
          business_type: '办公协同',
          verification_status: 'verified',
          registration_status: 'unregistered',
          environment: 'sandbox',
        },
        {
          id: 6,
          title: 'Org Registered Skill',
          description: 'Registered description',
          ownership: 'organization',
          business_type: '集群集成交付',
          verification_status: 'verified',
          registration_status: 'registered',
          environment: 'production',
        },
        {
          id: 7,
          title: 'Project Registered Skill',
          description: 'Project registered description',
          ownership: 'project',
          organization_name: '算力集群交付',
          project_name: '浙江移动',
          business_type: '迁移调优',
          verification_status: 'verified',
          registration_status: 'registered',
          environment: 'production',
        },
      ],
    })
  })

  it('hides badges by default and toggles to show ownership/lifecycle/business badges', async () => {
    const wrapper = await mountHome()
    expect(wrapper.findAll('.badge')).toHaveLength(0)

    const toggleButton = await toggleBadges(wrapper)
    expect(toggleButton.text()).toContain('隐藏标签')
    expect(badgeTextsFor(wrapper, 'Public Skill')).toEqual(['公共', '办公协同'])
    expect(badgeTextsFor(wrapper, 'Project Skill')).toEqual(['算力集群交付', '字节跳动', '未验证', '迁移调优'])
    expect(badgeTextsFor(wrapper, 'Org Pending Skill')).toEqual(['组织', '未验证', '集群集成交付'])
    expect(badgeTextsFor(wrapper, 'Org Failed Skill')).toEqual(['组织', '未通过', '迁移调优'])
    expect(badgeTextsFor(wrapper, 'Org Unregistered Skill')).toEqual(['组织', '未注册', '办公协同'])
    expect(badgeTextsFor(wrapper, 'Org Registered Skill')).toEqual(['组织', '已注册', '集群集成交付'])
    expect(badgeTextsFor(wrapper, 'Project Registered Skill')).toEqual(['算力集群交付', '浙江移动', '已注册', '迁移调优'])

    expect(badgeFor(wrapper, 'Public Skill', '办公协同').classes()).toContain('badge--business-pill')
    expect(badgeFor(wrapper, 'Org Registered Skill', '集群集成交付').classes()).toContain('badge--business-pill')
  })

  it('loads organization options when ownership filter switches to organization', async () => {
    const wrapper = await mountHome()
    expect(authApi.getPublicProjects).toHaveBeenCalled()

    const ownershipSelect = wrapper.findAllComponents(ElSelectStub)[0]
    ownershipSelect.vm.$emit('update:modelValue', 'organization')
    ownershipSelect.vm.$emit('change', 'organization')
    await flushPromises()

    expect(authApi.getPublicOrganizationUnits).toHaveBeenCalled()
  })

  it('does not render project subtitle or environment text on skill cards', async () => {
    const wrapper = await mountHome()

    expect(wrapper.findAll('.project-line')).toHaveLength(0)
    expect(wrapper.findAll('.environment-pill')).toHaveLength(0)
  })

  it('passes detail prefill when opening skill detail', async () => {
    const wrapper = await mountHome()
    const projectCard = getCardByTitle(wrapper, 'Project Skill')
    await projectCard.trigger('click')

    expect(push).toHaveBeenCalledWith({
      path: '/skill/2',
      state: {
        detailPrefill: {
          organization_name: '算力集群交付',
          project_name: '字节跳动',
          ownership: 'personal',
          business_type: '迁移调优',
          verification_status: 'unverified',
          registration_status: 'unregistered',
        },
      },
    })
  })
})
