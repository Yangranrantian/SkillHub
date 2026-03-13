import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import SelfEvolution from '../SelfEvolution.vue'
import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

const push = vi.fn()

vi.mock('@/api/skill', () => ({
  skillApi: {
    getEvolutionLogStream: vi.fn(),
    getEvolutionInsights: vi.fn(),
    getSkillByAction: vi.fn(),
    getEvolutionActionDetail: vi.fn(),
    generateFromEvolution: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: vi.fn(),
  },
}))

const ElButtonStub = {
  props: ['type', 'loading', 'disabled'],
  emits: ['click'],
  template: `
    <button
      class="el-button-stub"
      :class="$attrs.class"
      :disabled="disabled || loading"
      @click="$emit('click')"
    >
      <slot />
    </button>
  `,
}

const ElDialogStub = {
  props: ['modelValue'],
  template: '<div v-if="modelValue" class="el-dialog-stub"><slot /><slot name="footer" /></div>',
}

const ElDatePickerStub = {
  props: ['modelValue', 'placeholder'],
  emits: ['update:modelValue'],
  template: `
    <input
      class="el-date-picker-stub"
      :data-placeholder="placeholder"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  `,
}

async function mountSelfEvolution() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(SelfEvolution, {
    global: {
      plugins: [pinia],
      stubs: {
        ElButton: ElButtonStub,
        ElDialog: ElDialogStub,
        ElDatePicker: ElDatePickerStub,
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

describe('SelfEvolution date-window controls', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-09T10:00:00Z'))
    vi.clearAllMocks()
    
    skillApi.getEvolutionLogStream.mockResolvedValue({
      daily_insights: [
        {
          date: '2026-03-03',
          display_date: '03月03日',
          has_actions: true,
          actions: [
            {
              action: '工勘评审',
              domain: '工勘管理',
              target: '工勘单-0303-01',
              hit_count: 12,
              date: '2026-03-03',
              confidence: 0.85,
            },
          ],
        },
        {
          date: '2026-03-04',
          display_date: '03月04日',
          has_actions: false,
          actions: [],
        },
      ],
      total_triggers: 12,
      window: { start_date: '2026-03-03', end_date: '2026-03-09' },
    })
    
    skillApi.getEvolutionInsights.mockResolvedValue({
      daily_insights: [
        {
          date: '2026-03-03',
          display_date: '03月03日',
          has_actions: true,
          actions: [
            {
              action: '工勘评审',
              domain: '工勘管理',
              target: '工勘单-0303-01',
              hit_count: 12,
              date: '2026-03-03',
              confidence: 0.85,
            },
          ],
        },
      ],
      total_actions: 1,
      total_triggers: 12,
      window: { start_date: '2026-03-03', end_date: '2026-03-09' },
      candidate_skill: {
        title: '等待选择高频操作',
        description: '请在左侧生产日志流面板中选择某天的高频业务操作',
        tags: ['自我演进'],
        top_action: '等待检测',
        hit_count: 0,
        confidence: 0,
        source_date: null,
      },
    })
    
    skillApi.getSkillByAction.mockResolvedValue({
      success: true,
      candidate_skill: {
        title: '自我演进候选 Skill - 工勘评审助手',
        description: '根据 2026-03-03 的高频操作记录，自动沉淀为组织级 工勘评审 Skill。',
        tags: ['自我演进', '工勘评审', '高频操作'],
        top_action: '工勘评审',
        hit_count: 12,
        confidence: 0.85,
        source_date: '2026-03-03',
      },
    })
    skillApi.getEvolutionActionDetail.mockResolvedValue({
      success: true,
      detail: {
        date: '2026-03-03',
        action: '工勘评审',
        business_topic: '工勘评审全链路协同',
        timeline: [],
      },
    })
    
    skillApi.generateFromEvolution.mockResolvedValue({
      success: true,
      skill: {
        id: 801,
        title: '自我演进候选 Skill - 工勘评审助手',
      },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('supports a custom date range and the recent 7 days shortcut', async () => {
    const wrapper = await mountSelfEvolution()

    const placeholders = wrapper.findAll('.el-date-picker-stub').map((node) => node.attributes('data-placeholder'))
    expect(placeholders).toEqual(['开始日期', '结束日期'])
    expect(wrapper.findAll('.el-button-stub').map((node) => node.text())).toContain('近 7 天')

    await wrapper.find('button.recent-seven-trigger').trigger('click')
    await flushPromises()

    expect(skillApi.getEvolutionInsights).toHaveBeenLastCalledWith({
      start_date: '2026-03-03',
      end_date: '2026-03-09',
    })
    expect(skillApi.getEvolutionLogStream).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('03月03日')
    expect(wrapper.text()).toContain('工勘评审')
  })

  it('prevents concurrent refresh requests while loading', async () => {
    let resolveInsights
    const pendingInsights = new Promise((resolve) => {
      resolveInsights = resolve
    })
    skillApi.getEvolutionInsights.mockReset()
    skillApi.getEvolutionInsights.mockReturnValueOnce(pendingInsights)

    const wrapper = await mountSelfEvolution()

    const refreshButtons = wrapper
      .findAll('.el-button-stub')
      .filter((node) => node.text() === '刷新洞察')

    await refreshButtons[0].trigger('click')
    await refreshButtons[1].trigger('click')

    expect(skillApi.getEvolutionInsights).toHaveBeenCalledTimes(1)

    resolveInsights({
      daily_insights: [],
      total_actions: 0,
      total_triggers: 0,
      candidate_skill: null,
    })
    await flushPromises()
  })

  it('shows daily grouped high-frequency actions', async () => {
    const wrapper = await mountSelfEvolution()
    
    expect(wrapper.text()).toContain('03月03日')
    expect(wrapper.text()).toContain('1 个高频操作')
    expect(wrapper.text()).toContain('工勘评审')
    expect(wrapper.text()).toContain('12 次')
  })

  it('updates twin topology when selecting an action', async () => {
    const wrapper = await mountSelfEvolution()
    
    // 初始状态
    expect(wrapper.text()).toContain('等待选择高频操作')
    
    // 点击操作
    const actionItem = wrapper.find('.action-item')
    await actionItem.trigger('click')
    await flushPromises()
    
    // 验证 API 调用
    expect(skillApi.getSkillByAction).toHaveBeenCalledWith('工勘评审', '2026-03-03')
    
    // 验证更新后的内容
    expect(wrapper.text()).toContain('工勘评审助手')
    expect(wrapper.text()).toContain('触发次数')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('来源日期')
  })

  it('shows the follow-up path to sandbox verification after generation', async () => {
    const wrapper = await mountSelfEvolution()
    
    // 先选择一个操作
    const actionItem = wrapper.find('.action-item')
    await actionItem.trigger('click')
    await flushPromises()

    await wrapper.find('button.generate-btn').trigger('click')
    await flushPromises()
    vi.advanceTimersByTime(400)
    await flushPromises()

    expect(wrapper.find('.el-dialog-stub').exists()).toBe(true)
    expect(wrapper.text()).toContain('1. 进入沙箱验证，确认 Skill 可用')
    expect(wrapper.text()).toContain('2. 验证通过后，再进入注册回流')
    expect(wrapper.findAll('.el-button-stub').map((node) => node.text())).toContain('前往沙箱验证')
  })
})
