import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SkillDetail from '../SkillDetail.vue'
import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

const push = vi.fn()

vi.mock('@/api/skill', () => ({
  skillApi: {
    getSkill: vi.fn(),
    updateSkill: vi.fn(),
    deleteSkill: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({
    params: { id: '301' },
    query: {},
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: vi.fn(),
    success: vi.fn(),
  },
  ElMessageBox: {
    confirm: vi.fn(),
  },
}))

const ElButtonStub = {
  props: ['type', 'plain', 'loading'],
  emits: ['click'],
  template: `
    <button
      class="el-button-stub"
      :class="$attrs.class"
      :data-type="type || ''"
      :disabled="loading"
      @click="$emit('click')"
    >
      <slot />
    </button>
  `,
}

const ElFormStub = {
  template: '<form class="el-form-stub"><slot /></form>',
}

const ElFormItemStub = {
  template: '<div class="el-form-item-stub"><slot /></div>',
}

const ElInputStub = {
  template: '<input class="el-input-stub" />',
}

const ElSelectStub = {
  template: '<div class="el-select-stub"><slot /></div>',
}

const ElOptionStub = {
  template: '<option class="el-option-stub"><slot /></option>',
}

async function mountSkillDetail() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(SkillDetail, {
    global: {
      plugins: [pinia],
      stubs: {
        ElButton: ElButtonStub,
        ElForm: ElFormStub,
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
        ElSelect: ElSelectStub,
        ElOption: ElOptionStub,
      },
      directives: {
        loading: () => {},
      },
    },
  })

  const userStore = useUserStore()
  userStore.userId = 'admin'
  userStore.userName = 'Admin'
  userStore.userRole = 'org_admin'
  userStore.token = 'test-token'

  await flushPromises()
  return wrapper
}

describe('SkillDetail hero alignment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '')
    skillApi.getSkill.mockResolvedValue({
      id: 301,
      title: '融合候选 Skill - ui-designer + codebase-reader',
      description: 'detail description',
      ownership: 'organization',
      organization_name: '算力下路',
      business_type: '集群集成交付',
      verification_status: 'unverified',
      registration_status: 'unregistered',
      generation_source: 'fusion',
      source_skill_ids: [101, 102],
      generation_context: { source_projects: ['项目A', '项目B'] },
      environment: 'sandbox',
      uploader_id: 'admin',
      tags: [],
      version: '1.0.0',
      skill_md_content: 'content',
    })
  })

  it('matches market card badges and aligns hero actions', async () => {
    const wrapper = await mountSkillDetail()

    const badges = wrapper.findAll('.badge-row .badge').map((badge) => badge.text())
    expect(badges).toEqual(['算力下路', '未验证', '集群集成交付'])

    const heroButtons = wrapper.findAll('.hero-actions .el-button-stub')
    expect(heroButtons.map((button) => button.text())).toEqual(['编辑', '删除', '下载资源'])
    heroButtons.forEach((button) => {
      expect(button.classes()).toContain('hero-action-btn')
    })
  })

  it('uses list prefill when detail payload misses organization name', async () => {
    window.history.replaceState({ detailPrefill: { organization_name: '算力下路' } }, '')
    skillApi.getSkill.mockResolvedValueOnce({
      skill: {
        id: 301,
        title: '融合候选 Skill - ui-designer + codebase-reader',
        description: 'detail description',
        ownership: 'organization',
        business_type: '集群集成交付',
        verification_status: 'unverified',
        registration_status: 'unregistered',
        uploader_id: 'admin',
        tags: [],
        version: '1.0.0',
        skill_md_content: 'content',
      },
    })

    const wrapper = await mountSkillDetail()
    const badges = wrapper.findAll('.badge-row .badge').map((badge) => badge.text())
    expect(badges).toEqual(['算力下路', '未验证', '集群集成交付'])
  })

  it('shows uploader and source projects in source tab', async () => {
    const wrapper = await mountSkillDetail()

    const sourceTab = wrapper.findAll('.tab-chip').find((node) => node.text() === '来源信息')
    await sourceTab.trigger('click')
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('上传人')
    expect(text).toContain('admin')
    expect(text).toContain('来源项目')
    expect(text).toContain('项目A')
    expect(text).toContain('项目B')
  })
})
