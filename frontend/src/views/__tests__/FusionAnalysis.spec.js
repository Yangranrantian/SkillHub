import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FusionAnalysis from '../FusionAnalysis.vue'
import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

vi.mock('@/api/skill', () => ({
  skillApi: {
    getSkills: vi.fn(),
    fusionAnalysis: vi.fn(),
    getFusionHistory: vi.fn(),
    getFusionHistoryDetail: vi.fn(),
    deleteFusionHistory: vi.fn(),
    generateFromFusion: vi.fn(),
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

const ElInputStub = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: `
    <input
      class="el-input-stub"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  `,
}

const ElButtonStub = {
  props: ['disabled', 'loading'],
  emits: ['click'],
  template: `
    <button
      class="el-button-stub"
      :disabled="disabled || loading"
      @click="$emit('click')"
    >
      <slot />
    </button>
  `,
}

const ElDialogStub = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: `
    <div v-if="modelValue" class="el-dialog-stub">
      <slot />
      <slot name="footer" />
    </div>
  `,
}

const ElSelectStub = {
  template: '<div class="el-select-stub"><slot /></div>',
}

const ElOptionStub = {
  template: '<option class="el-option-stub"><slot /></option>',
}

const HostApp = defineComponent({
  template: '<router-view />',
})

function createDeferred() {
  let resolve
  let reject

  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

async function mountFusionPage() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/fusion', component: FusionAnalysis },
      { path: '/upload', component: { template: '<div class="upload-page">upload</div>' } },
    ],
  })

  await router.push('/fusion')
  await router.isReady()

  const wrapper = mount(HostApp, {
    global: {
      plugins: [pinia, router],
      stubs: {
        ElInput: ElInputStub,
        ElButton: ElButtonStub,
        ElDialog: ElDialogStub,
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

  return { wrapper, router }
}

describe('FusionAnalysis route persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the in-progress fusion state after leaving and returning to the route', async () => {
    const skills = [
      { id: 1, title: 'Skill Alpha', description: 'First', tags: ['alpha'] },
      { id: 2, title: 'Skill Beta', description: 'Second', tags: ['beta'] },
    ]
    const pendingRequest = createDeferred()

    skillApi.getSkills.mockResolvedValue({ skills })
    skillApi.fusionAnalysis.mockReturnValue(pendingRequest.promise)
    vi.stubGlobal('fetch', vi.fn(() => pendingRequest.promise))

    const { wrapper, router } = await mountFusionPage()

    const sourceButtons = wrapper.findAll('button.skill-option')
    expect(sourceButtons).toHaveLength(2)

    await sourceButtons[0].trigger('click')
    await sourceButtons[1].trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.selected-tags span')).toHaveLength(2)

    await wrapper.find('button.el-button-stub').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.selected-tags span')).toHaveLength(2)

    expect(wrapper.find('.center-state').exists()).toBe(true)
    expect(wrapper.findAll('.selected-tags span')).toHaveLength(2)

    await router.push('/upload')
    await flushPromises()
    expect(wrapper.find('.upload-page').exists()).toBe(true)

    await router.push('/fusion')
    await flushPromises()

    expect(wrapper.find('.center-state').exists()).toBe(true)
    expect(wrapper.findAll('.selected-tags span')).toHaveLength(2)
  })

  it('opens fusion history and shows the selected history details', async () => {
    const histories = [
      {
        id: 501,
        created_by: 'u1001',
        source_skill_titles: ['Skill Alpha', 'Skill Beta'],
        analysis_status: 'completed',
        analysis_result: 'Merged history result',
        analysis_trace: [{ id: 'trace-1', type: 'thinking', title: '模型分析', content: '历史思考轨迹' }],
        generated_skill_title: 'Fusion Skill One',
        updated_at: '2026-03-09T14:00:00',
      },
    ]

    skillApi.getSkills.mockResolvedValue({ skills: [] })
    skillApi.getFusionHistory.mockResolvedValue({ histories })

    const { wrapper } = await mountFusionPage()

    const actionButtons = wrapper.findAll('button.el-button-stub').map((button) => button.text())
    expect(actionButtons).toContain('开始融合分析')
    expect(actionButtons).toContain('历史记录')

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    expect(skillApi.getFusionHistory).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.el-dialog-stub').exists()).toBe(true)

    await wrapper.find('.history-record__button').trigger('click')
    await flushPromises()

    expect(wrapper.find('.history-detail').text()).toContain('Merged history result')
    expect(wrapper.find('.history-detail').text()).toContain('Fusion Skill One')
    expect(wrapper.find('.history-detail').text()).toContain('历史思考轨迹')
  })

  it('deletes a fusion history record without affecting the remaining history detail flow', async () => {
    const histories = [
      {
        id: 501,
        created_by: 'u1001',
        source_skill_titles: ['Skill Alpha', 'Skill Beta'],
        analysis_status: 'completed',
        analysis_result: 'Merged history result',
        generated_skill_title: 'Fusion Skill One',
      },
      {
        id: 502,
        created_by: 'u1002',
        source_skill_titles: ['Skill Gamma', 'Skill Delta'],
        analysis_status: 'generated',
        analysis_result: 'Another history result',
        generated_skill_title: 'Fusion Skill Two',
      },
    ]

    skillApi.getSkills.mockResolvedValue({ skills: [] })
    skillApi.getFusionHistory.mockResolvedValue({ histories })
    skillApi.deleteFusionHistory.mockResolvedValue({ success: true })

    const { wrapper } = await mountFusionPage()

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const firstRecord = wrapper.findAll('.history-record-shell')[0]
    expect(firstRecord.exists()).toBe(true)
    await firstRecord.find('.history-record__button').trigger('click')
    await flushPromises()

    expect(wrapper.find('.history-detail').text()).toContain('Merged history result')

    await firstRecord.find('button.history-delete').trigger('click')
    await flushPromises()

    expect(skillApi.deleteFusionHistory).toHaveBeenCalledWith(501)
    expect(wrapper.text()).not.toContain('Skill Alpha + Skill Beta')
    expect(wrapper.find('.history-detail').text()).not.toContain('Merged history result')
  })

  it('guards against duplicate delete requests for the same fusion history record', async () => {
    const histories = [
      {
        id: 501,
        created_by: 'u1001',
        source_skill_titles: ['Skill Alpha', 'Skill Beta'],
        analysis_status: 'completed',
        analysis_result: 'Merged history result',
        generated_skill_title: 'Fusion Skill One',
      },
    ]
    const pendingDelete = createDeferred()

    skillApi.getSkills.mockResolvedValue({ skills: [] })
    skillApi.getFusionHistory.mockResolvedValue({ histories })
    skillApi.deleteFusionHistory.mockReturnValue(pendingDelete.promise)

    const { wrapper } = await mountFusionPage()

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const recordShell = wrapper.findAll('.history-record-shell')[0]
    expect(recordShell.exists()).toBe(true)
    const deleteButton = recordShell.find('button.history-delete')

    await deleteButton.trigger('click')
    await deleteButton.trigger('click')

    expect(skillApi.deleteFusionHistory).toHaveBeenCalledTimes(1)

    pendingDelete.resolve({ success: true })
    await flushPromises()
  })

  it('prefills generate dialog title and description from fusion analysis frontmatter', async () => {
    const skills = [
      { id: 1, title: 'Skill Alpha', description: 'First', tags: ['alpha'] },
      { id: 2, title: 'Skill Beta', description: 'Second', tags: ['beta'] },
    ]
    const frontmatterDescription =
      '结合百度搜索的精准检索能力与无头浏览器的深度交互能力，实现从信息发现、页面导航到动态内容提取的全流程自动化。'
    const analysisResult = `---
name: web-search-navigate
description: ${frontmatterDescription}
---

## 场景
融合场景描述
`

    skillApi.getSkills.mockResolvedValue({ skills })
    skillApi.fusionAnalysis.mockResolvedValue({ result: analysisResult, history_id: 777 })

    const { wrapper } = await mountFusionPage()

    const sourceButtons = wrapper.findAll('button.skill-option')
    await sourceButtons[0].trigger('click')
    await sourceButtons[1].trigger('click')
    await flushPromises()

    const startButton = wrapper
      .findAll('button.el-button-stub')
      .find((button) => button.text().includes('开始融合分析'))
    expect(startButton).toBeTruthy()
    await startButton.trigger('click')
    await flushPromises()

    const generateButton = wrapper
      .findAll('button.el-button-stub')
      .find((button) => button.text().includes('一键生成 Skill'))
    expect(generateButton).toBeTruthy()
    await generateButton.trigger('click')
    await flushPromises()

    const dialog = wrapper.find('.el-dialog-stub')
    expect(dialog.exists()).toBe(true)
    const dialogInputs = dialog.findAll('input.el-input-stub')
    expect(dialogInputs.length).toBeGreaterThanOrEqual(2)
    expect(dialogInputs[0].element.value).toBe('web-search-navigate')
    expect(dialogInputs[1].element.value).toBe(frontmatterDescription)
  })

  it('renders live fusion trace blocks while analysis is running', async () => {
    const skills = [
      { id: 1, title: 'Skill Alpha', description: 'First', tags: ['alpha'] },
      { id: 2, title: 'Skill Beta', description: 'Second', tags: ['beta'] },
    ]

    skillApi.getSkills.mockResolvedValue({ skills })
    skillApi.fusionAnalysis.mockResolvedValue({
      success: true,
      status: 'analyzing',
      history_id: 777,
      result: null,
    })
    skillApi.getFusionHistoryDetail.mockResolvedValue({
      history: {
        id: 777,
        analysis_status: 'analyzing',
        analysis_trace: [
          { id: 'trace-1', type: 'status', title: '任务已创建', content: '已创建融合任务。' },
          { id: 'trace-2', type: 'thinking', title: '模型分析', content: '正在归并两个 Skill 的方法差异。' },
        ],
        analysis_result: null,
        error_message: null,
      },
    })

    const { wrapper } = await mountFusionPage()

    const sourceButtons = wrapper.findAll('button.skill-option')
    await sourceButtons[0].trigger('click')
    await sourceButtons[1].trigger('click')
    await flushPromises()

    const startButton = wrapper
      .findAll('button.el-button-stub')
      .find((button) => button.text().includes('开始融合分析'))
    expect(startButton).toBeTruthy()
    await startButton.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('已创建融合任务。')
    expect(wrapper.text()).toContain('正在归并两个 Skill 的方法差异。')
  })
})
