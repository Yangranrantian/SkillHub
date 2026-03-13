import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SandboxVerify from '../SandboxVerify.vue'
import { skillApi } from '@/api/skill'
import { fetchOpenClawConfig } from '@/config/openclaw'
import { useOpenClaw } from '@/composables/useOpenClaw'
import { useUserStore } from '@/stores/user'

const push = vi.fn()
const connect = vi.fn()
const createSession = vi.fn()
const sendOpenClawMessage = vi.fn()
const loadOpenClawSessions = vi.fn()
const switchOpenClawSession = vi.fn()

const openClawState = {
  isConnected: ref(false),
  isConnecting: ref(false),
  connectionError: ref(''),
  connectionDetails: ref(''),
  sessions: ref([]),
  activeSession: ref(null),
  messages: ref([]),
  isLoading: ref(false),
  isGenerating: ref(false),
  currentThinking: ref(''),
  systemLogs: ref([]),
  hasSessions: ref(false),
}

vi.mock('@/api/skill', () => ({
  skillApi: {
    getSandboxSkills: vi.fn(),
    getVerificationRecords: vi.fn(),
    getVerificationRecord: vi.fn(),
    deleteVerificationRecord: vi.fn(),
    verifySkill: vi.fn(),
    getSkill: vi.fn(),
  },
}))

vi.mock('@/config/openclaw', () => ({
  fetchOpenClawConfig: vi.fn(),
}))

vi.mock('@/composables/useOpenClaw', () => ({
  useOpenClaw: vi.fn(() => ({
    ...openClawState,
    connect,
    disconnect: vi.fn(),
    loadSessions: loadOpenClawSessions,
    switchSession: switchOpenClawSession,
    loadHistory: vi.fn(),
    createSession,
    deleteSession: vi.fn(),
    renameSession: vi.fn(),
    sendMessage: sendOpenClawMessage,
    saveMessagesToCache: vi.fn(),
    clearSystemLogs: vi.fn(),
  })),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({
    query: {},
  }),
  onBeforeRouteLeave: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

const ElButtonStub = {
  props: ['type', 'disabled', 'loading'],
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
  emits: ['update:modelValue'],
  template: `
    <div v-if="modelValue" class="el-dialog-stub">
      <slot />
      <slot name="footer" />
    </div>
  `,
}

const ElSliderStub = {
  props: {
    modelValue: {
      type: Number,
      default: 0,
    },
    min: {
      type: Number,
      default: 0,
    },
    max: {
      type: Number,
      default: 100,
    },
    step: {
      type: Number,
      default: 1,
    },
    showInput: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue'],
  template: `
    <label class="el-slider-stub">
      <input
        class="el-slider-range"
        type="range"
        :min="min"
        :max="max"
        :step="step"
        :value="modelValue"
        @input="$emit('update:modelValue', Number($event.target.value))"
      />
      <input
        v-if="showInput"
        class="el-slider-input"
        type="number"
        :min="min"
        :max="max"
        :step="step"
        :value="modelValue"
        @input="$emit('update:modelValue', Number($event.target.value))"
      />
      <span class="el-slider-value">{{ modelValue }}</span>
    </label>
  `,
}

function createDeferred() {
  let resolve
  let reject

  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

async function mountSandboxVerify() {
  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(SandboxVerify, {
    global: {
      plugins: [pinia],
      stubs: {
        ElButton: ElButtonStub,
        ElDialog: ElDialogStub,
        ElSlider: ElSliderStub,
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

describe('SandboxVerify history view', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    openClawState.isConnected.value = false
    openClawState.isConnecting.value = false
    openClawState.connectionError.value = ''
    openClawState.connectionDetails.value = ''
    openClawState.sessions.value = []
    openClawState.activeSession.value = null
    openClawState.messages.value = []
    openClawState.isLoading.value = false
    openClawState.isGenerating.value = false
    openClawState.currentThinking.value = ''
    openClawState.systemLogs.value = []
    openClawState.hasSessions.value = false
    loadOpenClawSessions.mockResolvedValue()
    switchOpenClawSession.mockResolvedValue()
    connect.mockImplementation(async () => {
      openClawState.isConnected.value = true
    })
    createSession.mockImplementation(async (label) => {
      openClawState.activeSession.value = 'session-1'
      openClawState.hasSessions.value = true
      return { key: 'session-1', label }
    })
    sendOpenClawMessage.mockResolvedValue()
    fetchOpenClawConfig.mockResolvedValue({
      gatewayUrl: 'ws://localhost:18789',
      authToken: 'token-value',
      authMode: 'token',
    })
    skillApi.getSandboxSkills.mockResolvedValue({
      skills: [
        {
          id: 11,
          title: 'Fusion Skill',
          description: 'sandbox demo',
          verification_status: 'unverified',
          registration_status: 'unregistered',
          generation_source: 'fusion',
          source_skill_ids: [1, 2],
          source_skill_titles: ['SkillA', 'SkillB'],
          uploader_id: 'u1001',
        },
      ],
    })
    skillApi.getVerificationRecords.mockResolvedValue({
      records: [
        {
          id: 501,
          skill_id: 11,
          snapshot_title: 'Fusion Skill',
          weighted_score: 8.5,
          passed: true,
          created_at: '2026-03-09T18:30:00Z',
        },
      ],
    })
    skillApi.getVerificationRecord.mockResolvedValue({
      record: {
        id: 501,
        skill_id: 11,
        snapshot_title: 'Fusion Skill',
        snapshot_description: 'sandbox demo',
        snapshot_tags: ['tag-a', 'tag-b'],
        snapshot_skill_md: '# Fusion Skill',
        source_skill_ids: [1, 2],
        source_skill_titles: ['SkillA', 'SkillB'],
        generation_source: 'fusion',
        environment: 'sandbox',
        user_score: 8,
        ai_score: 9,
        weighted_score: 8.5,
        passed: true,
        verified_by: 'admin',
        verified_at: '2026-03-09T18:30:00Z',
        created_at: '2026-03-09T18:30:00Z',
        session_key: 'agent:main:history-demo',
        history_source: 'snapshot',
        local_session_messages: [],
        conversation_messages: [
          { role: 'user', content: '请演示一次验证流程', timestamp: '2026-03-09T18:20:00Z' },
          { role: 'assistant', content: '这是一次历史验证回答', timestamp: '2026-03-09T18:20:05Z' },
        ],
      },
    })
    skillApi.verifySkill.mockResolvedValue({ success: true })
    skillApi.getSkill.mockResolvedValue({
      id: 11,
      skill_md_content: '# Fusion Skill',
      tags: ['tag-a', 'tag-b'],
      source_skill_ids: [1, 2],
      source_skill_titles: ['SkillA', 'SkillB'],
      description: 'sandbox demo',
    })
  })

  it('opens verification history and renders the selected record detail', async () => {
    const wrapper = await mountSandboxVerify()
    expect(wrapper.text()).toContain('来源：SkillA + SkillB')

    const headerButtons = wrapper.findAll('.panel-header .el-button-stub').map((button) => button.text())
    expect(headerButtons).toEqual(['进入验证对话', '历史验证记录'])

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    expect(skillApi.getVerificationRecords).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('历史验证记录')

    const recordShell = wrapper.find('.history-record-shell')
    expect(recordShell.find('.history-record').exists()).toBe(true)
    const actions = recordShell.find('.history-record__actions')
    expect(actions.exists()).toBe(true)
    expect(actions.find('.badge').exists()).toBe(true)
    expect(actions.find('.history-delete').exists()).toBe(true)
    expect(actions.find('.history-delete').text()).toBe('删除')

    await wrapper.find('.history-record__button').trigger('click')
    await flushPromises()

    expect(skillApi.getVerificationRecord).toHaveBeenCalledWith(501)
    expect(wrapper.find('.history-detail__metrics').exists()).toBe(true)
    expect(wrapper.find('.history-detail__transcript').exists()).toBe(true)
    expect(wrapper.text()).toContain('来源 Skill：SkillA / SkillB')
    expect(wrapper.text()).toContain('8.5')
    expect(wrapper.text()).toContain('请演示一次验证流程')
    expect(wrapper.text()).toContain('这是一次历史验证回答')
  })

  it('shows the registration handoff path after a passing verification', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: true,
      weighted_score: 8.5,
      skill: {
        id: 11,
      },
    })

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    expect(skillApi.verifySkill).toHaveBeenCalledWith(
      11,
      expect.objectContaining({
        conversation_messages: expect.any(Array),
      }),
    )
    expect(wrapper.text()).toContain('1. 当前 Skill 已通过沙箱验证')
    expect(wrapper.text()).toContain('2. 下一步进入注册回流，完成生产沉淀')
    expect(wrapper.text()).toContain('去注册回流')
  })

  it('returns to the sandbox selection surface and avoids recreating a draft after closing the result dialog', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: true,
      weighted_score: 8.2,
      user_score: 7.8,
      ai_score: 8.6,
      skill: {
        id: 11,
      },
    })
    openClawState.messages.value = [
      { role: 'user', content: '请验证这个 skill', timestamp: '2026-03-13T11:00:00Z' },
      { role: 'assistant', content: '已经完成验证', timestamp: '2026-03-13T11:00:03Z' },
    ]

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    const closeButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '关闭')
    await closeButton.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('第 1 步：选择待验证 Skill')
    expect(wrapper.text()).not.toContain('第 2 步：交互验证台')
    expect(JSON.parse(localStorage.getItem('sandbox_verify_drafts_v1') || '{}')).toEqual({})

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const draftRecords = wrapper
      .findAll('.history-record-shell')
      .filter((shell) => shell.text().includes('草稿'))
    expect(draftRecords).toHaveLength(0)

    wrapper.unmount()

    expect(JSON.parse(localStorage.getItem('sandbox_verify_drafts_v1') || '{}')).toEqual({})
  })

  it('does not recreate a draft when late OpenClaw message updates arrive after successful verification', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: true,
      weighted_score: 8.2,
      user_score: 7.8,
      ai_score: 8.6,
      skill: {
        id: 11,
      },
    })
    openClawState.messages.value = [
      { role: 'user', content: '请验证这个 skill', timestamp: '2026-03-13T11:00:00Z' },
      { role: 'assistant', content: '已经完成验证', timestamp: '2026-03-13T11:00:03Z' },
    ]

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    openClawState.messages.value = [
      ...openClawState.messages.value,
      { role: 'assistant', content: '验证完成后的迟到回填', timestamp: '2026-03-13T11:00:05Z' },
    ]
    await flushPromises()

    expect(JSON.parse(localStorage.getItem('sandbox_verify_drafts_v1') || '{}')).toEqual({})
  })

  it('keeps the verification console visible and disables chat controls when OpenClaw connection fails', async () => {
    connect.mockRejectedValueOnce(new Error('连接 OpenClaw Gateway 失败'))
    openClawState.connectionError.value = '连接 OpenClaw Gateway 失败'

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    expect(useOpenClaw).toHaveBeenCalled()
    expect(fetchOpenClawConfig).toHaveBeenCalled()
    expect(connect).toHaveBeenCalledWith('ws://localhost:18789', 'token-value', 'token')
    expect(wrapper.text()).toContain('连接 OpenClaw Gateway 失败')
    expect(wrapper.find('textarea').attributes('disabled')).toBeDefined()
    expect(wrapper.find('button.send-btn').attributes('disabled')).toBeDefined()
  })

  it('creates a dedicated OpenClaw session for the selected sandbox skill', async () => {
    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    expect(connect).toHaveBeenCalledWith('ws://localhost:18789', 'token-value', 'token')
    expect(createSession).toHaveBeenCalledWith(expect.stringContaining('Fusion Skill'))
  })

  it('sends sandbox messages through OpenClaw instead of the local mock reply builder', async () => {
    sendOpenClawMessage.mockImplementationOnce(async (content) => {
      openClawState.messages.value = [
        { role: 'user', content, timestamp: '2026-03-09T18:40:00Z' },
        { role: 'assistant', content: '真实网关回复', timestamp: '2026-03-09T18:40:03Z' },
      ]
    })

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const textarea = wrapper.find('textarea')
    await textarea.setValue('请演示一次验证流程')
    await wrapper.find('button.send-btn').trigger('click')
    await flushPromises()

    expect(sendOpenClawMessage).toHaveBeenCalledWith('请演示一次验证流程')
    expect(wrapper.text()).toContain('真实网关回复')
    expect(wrapper.text()).not.toContain('如果把你的输入作为一次真实任务')
  })

  it('renders interactive OpenClaw messages with thinking and tool blocks like history detail', async () => {
    openClawState.messages.value = [
      {
        role: 'user',
        content: 'gemini这个技能有什么用',
        timestamp: '2026-03-13T11:00:00Z',
      },
      {
        role: 'assistant',
        content: '',
        blocks: [
          { type: 'thinking', thinking: '我先读取这个技能的说明，再整理核心用途。' },
          { type: 'tool_use', name: 'read', input: { path: 'C:\\skills\\gemini\\SKILL.md' } },
          { type: 'tool_result', name: 'read', content: 'name: gemini\n用于调用 Gemini AI。' },
          { type: 'text', text: 'Gemini 技能用于调用 Google Gemini AI。' },
        ],
        timestamp: '2026-03-13T11:00:03Z',
      },
    ]

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('思考过程')
    expect(wrapper.text()).toContain('工具调用')
    expect(wrapper.text()).toContain('工具结果')
    expect(wrapper.text()).toContain('Gemini 技能用于调用 Google Gemini AI。')
  })

  it('submits verification with conversation_messages sourced from the OpenClaw session', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: false,
      weighted_score: 6.5,
      skill: {
        id: 11,
      },
    })
    openClawState.messages.value = [
      { role: 'user', content: '请演示一次验证流程', timestamp: '2026-03-09T18:50:00Z' },
      { role: 'assistant', content: '真实网关回复', timestamp: '2026-03-09T18:50:03Z' },
    ]

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    expect(skillApi.verifySkill).toHaveBeenCalledWith(
      11,
      expect.objectContaining({
        session_key: 'session-1',
        conversation_messages: [
          expect.objectContaining({
            role: 'user',
            content: '请演示一次验证流程',
            timestamp: '2026-03-09T18:50:00Z',
          }),
          expect.objectContaining({
            role: 'assistant',
            content: '真实网关回复',
            timestamp: '2026-03-09T18:50:03Z',
          }),
        ],
      }),
    )
  })

  it('shows verified record list time using the verification timestamp instead of raw created_at fallback', async () => {
    skillApi.getVerificationRecords.mockResolvedValueOnce({
      records: [
        {
          id: 777,
          skill_id: 11,
          snapshot_title: 'Fusion Skill',
          weighted_score: 8.5,
          passed: true,
          verified_at: '2026-03-13T09:48:33Z',
          created_at: '2026-03-13T01:48:33',
        },
      ],
    })

    const wrapper = await mountSandboxVerify()
    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('2026/3/13 17:48:33')
    expect(wrapper.text()).not.toContain('2026/3/13 09:48:33')
  })

  it('serializes numeric OpenClaw timestamps before submitting verification', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: false,
      weighted_score: 6.8,
      skill: {
        id: 11,
      },
    })
    openClawState.messages.value = [
      { role: 'user', content: '请执行验证', timestamp: 1741863000000 },
      { role: 'assistant', content: '已执行验证', timestamp: 1741863003200 },
    ]

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    expect(skillApi.verifySkill).toHaveBeenCalledWith(
      11,
      expect.objectContaining({
        conversation_messages: [
          expect.objectContaining({
            timestamp: '2025-03-13T10:50:00.000Z',
          }),
          expect.objectContaining({
            timestamp: '2025-03-13T10:50:03.200Z',
          }),
        ],
      }),
    )
  })

  it('shows local OpenClaw transcript in history detail when the verification record includes session history', async () => {
    skillApi.getVerificationRecord.mockResolvedValueOnce({
      record: {
        id: 501,
        skill_id: 11,
        snapshot_title: 'Fusion Skill',
        snapshot_description: 'sandbox demo',
        snapshot_tags: ['tag-a', 'tag-b'],
        snapshot_skill_md: '# Fusion Skill',
        source_skill_ids: [1, 2],
        source_skill_titles: ['SkillA', 'SkillB'],
        generation_source: 'fusion',
        environment: 'sandbox',
        user_score: 8,
        ai_score: 9,
        weighted_score: 8.5,
        passed: true,
        verified_by: 'admin',
        verified_at: '2026-03-09T18:30:00Z',
        created_at: '2026-03-09T18:30:00Z',
        session_key: 'agent:main:history-demo',
        history_source: 'openclaw_local',
        local_session_messages: [
          { role: 'user', content: '本地会话提问', timestamp: '2026-03-09T18:20:00Z' },
          { role: 'assistant', content: '本地会话回答', timestamp: '2026-03-09T18:20:05Z' },
        ],
        conversation_messages: [
          { role: 'assistant', content: '旧快照消息', timestamp: '2026-03-09T18:20:05Z' },
        ],
      },
    })

    const wrapper = await mountSandboxVerify()

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()
    await wrapper.find('.history-record__button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('本地会话提问')
    expect(wrapper.text()).toContain('本地会话回答')
    expect(wrapper.text()).not.toContain('旧快照消息')
  })

  it('shows draft records in history and resumes conversation from draft', async () => {
    localStorage.setItem(
      'sandbox_verify_drafts_v1',
      JSON.stringify({
        '11': {
          id: 'draft-11',
          skill_id: 11,
          snapshot_title: 'Fusion Skill',
          snapshot_description: 'sandbox demo',
          generation_source: 'fusion',
          source_skill_ids: [1, 2],
          session_key: 'session-keep',
          conversation_messages: [
            { role: 'user', content: '草稿问题', timestamp: '2026-03-09T18:55:00Z' },
            { role: 'assistant', content: '草稿回答', timestamp: '2026-03-09T18:55:03Z' },
          ],
          input_message: '继续验证',
          created_at: '2026-03-09T18:50:00Z',
          updated_at: '2026-03-09T18:56:00Z',
        },
      }),
    )
    openClawState.sessions.value = [{ key: 'session-keep', label: '沙箱验证 - Fusion Skill' }]
    openClawState.messages.value = []

    const wrapper = await mountSandboxVerify()

    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('草稿')

    const draftShell = wrapper
      .findAll('.history-record-shell')
      .find((shell) => shell.text().includes('Fusion Skill') && shell.text().includes('草稿'))
    expect(draftShell).toBeTruthy()
    const draftRecord = draftShell.find('.history-record__button')
    await draftRecord.trigger('click')
    await flushPromises()

    expect(switchOpenClawSession).toHaveBeenCalledWith('session-keep')
    expect(createSession).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('第 2 步：交互验证台')
    expect(wrapper.find('textarea').element.value).toBe('继续验证')
  })

  it('deletes a draft record directly from history', async () => {
    localStorage.setItem(
      'sandbox_verify_drafts_v1',
      JSON.stringify({
        '11': {
          id: 'draft-11',
          skill_id: 11,
          snapshot_title: 'Draft Fusion Skill',
          snapshot_description: 'sandbox demo',
          generation_source: 'fusion',
          source_skill_ids: [1, 2],
          session_key: 'session-keep',
          conversation_messages: [
            { role: 'user', content: '草稿问题', timestamp: '2026-03-09T18:55:00Z' },
          ],
          input_message: '继续验证',
          created_at: '2026-03-09T18:50:00Z',
          updated_at: '2026-03-09T18:56:00Z',
        },
      }),
    )

    const wrapper = await mountSandboxVerify()
    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const draftShell = wrapper
      .findAll('.history-record-shell')
      .find((shell) => shell.text().includes('Draft Fusion Skill'))
    expect(draftShell).toBeTruthy()
    const deleteButton = draftShell.find('.history-delete')
    expect(deleteButton.exists()).toBe(true)
    await deleteButton.trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Draft Fusion Skill')
    expect(JSON.parse(localStorage.getItem('sandbox_verify_drafts_v1') || '{}')).toEqual({})
  })

  it('deletes a persisted verification record from history', async () => {
    skillApi.deleteVerificationRecord.mockResolvedValue({ success: true })
    skillApi.getVerificationRecords.mockResolvedValueOnce({
      records: [
        {
          id: 501,
          skill_id: 11,
          snapshot_title: 'Persisted Fusion Skill',
          weighted_score: 8.5,
          passed: true,
          verified_at: '2026-03-09T18:30:00Z',
          created_at: '2026-03-09T18:30:00Z',
        },
      ],
    })

    const wrapper = await mountSandboxVerify()
    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const recordShell = wrapper
      .findAll('.history-record-shell')
      .find((shell) => shell.text().includes('Persisted Fusion Skill'))
    expect(recordShell).toBeTruthy()
    const deleteButton = recordShell.find('.history-delete')
    await deleteButton.trigger('click')
    await flushPromises()

    expect(skillApi.deleteVerificationRecord).toHaveBeenCalledWith(501)
    expect(wrapper.text()).not.toContain('Persisted Fusion Skill')
  })

  it('guards against duplicate delete requests for the same verification record', async () => {
    const deferred = createDeferred()
    skillApi.deleteVerificationRecord.mockReturnValue(deferred.promise)

    const wrapper = await mountSandboxVerify()
    await wrapper.find('button.history-trigger').trigger('click')
    await flushPromises()

    const record = wrapper.vm.historyItems.find((item) => item.id === 501)
    expect(record).toBeTruthy()

    const firstDelete = wrapper.vm.deleteHistoryRecord(record)
    const secondDelete = wrapper.vm.deleteHistoryRecord(record)

    expect(skillApi.deleteVerificationRecord).toHaveBeenCalledTimes(1)

    deferred.resolve({ success: true })
    await firstDelete
    await secondDelete
    await flushPromises()
  })

  it('allows manual decimal scoring from the slider and submits the selected user_score', async () => {
    skillApi.verifySkill.mockResolvedValue({
      passed: true,
      weighted_score: 7.9,
      user_score: 7.3,
      ai_score: 8.5,
      skill: {
        id: 11,
      },
    })

    const wrapper = await mountSandboxVerify()

    await wrapper.find('.skill-tile').trigger('click')
    await flushPromises()

    const enterChatButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '进入验证对话')
    await enterChatButton.trigger('click')
    await flushPromises()

    const scoreButton = wrapper
      .findAll('.panel-header .el-button-stub')
      .find((button) => button.text() === '打分评判')
    await scoreButton.trigger('click')
    await flushPromises()

    const sliderInput = wrapper.find('.el-slider-range')
    expect(sliderInput.exists()).toBe(true)
    await sliderInput.setValue('7.3')
    await flushPromises()

    expect(wrapper.text()).toContain('7.3 / 10')

    const submitButton = wrapper
      .findAll('.el-dialog-stub .el-button-stub')
      .find((button) => button.text() === '提交验证')
    await submitButton.trigger('click')
    await flushPromises()

    expect(skillApi.verifySkill).toHaveBeenCalledWith(
      11,
      expect.objectContaining({
        user_score: 7.3,
      }),
    )
  })
})
