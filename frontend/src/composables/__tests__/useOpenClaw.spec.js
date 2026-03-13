import { beforeEach, describe, expect, it, vi } from 'vitest'

let gatewayClientInstance = null
const {
  listLocalSessions,
  getLocalSessionHistory,
} = vi.hoisted(() => ({
  listLocalSessions: vi.fn(async () => ({ sessions: [] })),
  getLocalSessionHistory: vi.fn(async () => ({ messages: [] })),
}))

vi.mock('../../services/openclaw', () => {
  const DeviceIdentity = {
    checkSupport: vi.fn(async () => ({ supported: true })),
    getOrCreate: vi.fn(async () => ({
      id: 'device-test',
      keyPair: { privateKey: {} },
      publicKeyRaw: 'public-key',
    })),
  }

  class GatewayClient {
    constructor() {
      gatewayClientInstance = this
      this.statusHandler = null
      this.eventHandler = null
      this.connected = false
    }

    setDeviceIdentity() {}

    onStatus(handler) {
      this.statusHandler = handler
    }

    onEvent(handler) {
      this.eventHandler = handler
      return () => {}
    }

    async connect() {
      this.connected = true
      this.statusHandler?.('connected')
    }

    disconnect() {
      this.connected = false
      this.statusHandler?.('disconnected')
    }

    async listSessions() {
      return []
    }

    async createSession(label = '') {
      return { key: 'session-1', label: label || '新会话' }
    }

    async deleteSession() {
      return true
    }

    async getHistory() {
      return []
    }

    async sendMessage() {
      return true
    }

    emitChat(payload) {
      this.eventHandler?.('chat', payload)
    }
  }

  return { DeviceIdentity, GatewayClient }
})

vi.mock('../../api/openclaw', () => ({
  listLocalSessions,
  getLocalSessionHistory,
}))

import { useOpenClaw } from '../useOpenClaw'

describe('useOpenClaw streaming merge', () => {
  beforeEach(() => {
    gatewayClientInstance = null
    localStorage.clear()
    listLocalSessions.mockReset()
    getLocalSessionHistory.mockReset()
    listLocalSessions.mockResolvedValue({
      sessions: [
        {
          key: 'local-session-1',
          label: '本地会话',
          updatedAt: '2026-03-13T08:00:00Z',
        },
      ],
    })
    getLocalSessionHistory.mockResolvedValue({
      messages: [
        {
          role: 'assistant',
          content: '本地历史消息',
          thinking: '本地思考',
          toolCalls: [],
          blocks: [
            { type: 'thinking', content: '本地思考' },
            { type: 'text', content: '本地历史消息' },
          ],
        },
      ],
    })
  })

  it('replaces assistant content when gateway delta already contains full accumulated text', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')
    await openclaw.createSession('测试会话')

    await openclaw.sendMessage('你有什么skills')
    const currentSession = openclaw.activeSession.value

    gatewayClientInstance.emitChat({
      state: 'delta',
      sessionKey: currentSession,
      message: {
        content: [{ type: 'text', text: '我有这些技能可用：' }],
      },
    })
    gatewayClientInstance.emitChat({
      state: 'delta',
      sessionKey: currentSession,
      message: {
        content: [{ type: 'text', text: '我有这些技能可用：\n\n🔧 coding-agent' }],
      },
    })

    const assistantMessages = openclaw.messages.value.filter((m) => m.role === 'assistant')
    expect(assistantMessages).toHaveLength(1)
    expect(assistantMessages[0].content).toBe('我有这些技能可用：\n\n🔧 coding-agent')
  })

  it('appends text when gateway delta is true incremental chunk', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')
    await openclaw.createSession('测试会话')
    const currentSession = openclaw.activeSession.value

    gatewayClientInstance.emitChat({
      state: 'delta',
      sessionKey: currentSession,
      message: {
        content: [{ type: 'text', text: '你好' }],
      },
    })
    gatewayClientInstance.emitChat({
      state: 'delta',
      sessionKey: currentSession,
      message: {
        content: [{ type: 'text', text: '，世界' }],
      },
    })

    const assistant = openclaw.messages.value.find((m) => m.role === 'assistant')
    expect(assistant?.content).toBe('你好，世界')
  })

  it('streams thinking, tool calls, and tool results before final history reconciliation', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')
    await openclaw.createSession('测试会话')
    const currentSession = openclaw.activeSession.value

    gatewayClientInstance.emitChat({
      state: 'delta',
      sessionKey: currentSession,
      message: {
        thinking: '先读取这个 skill 的说明',
        toolCalls: [{ id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } }],
        blocks: [
          { type: 'thinking', thinking: '先读取这个 skill 的说明' },
          { type: 'tool_use', id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } },
          { type: 'tool_result', name: 'read', content: 'name: secure-automation-agent' },
          { type: 'text', text: '让我先读取这个 skill 的详细信息。' },
        ],
      },
    })

    const assistantBeforeFinal = openclaw.messages.value.find((m) => m.role === 'assistant')
    expect(assistantBeforeFinal?.thinking).toBe('先读取这个 skill 的说明')
    expect(assistantBeforeFinal?.toolCalls).toEqual([
      { id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } },
    ])
    expect(assistantBeforeFinal?.blocks).toEqual([
      { type: 'thinking', thinking: '先读取这个 skill 的说明' },
      { type: 'tool_use', id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } },
      { type: 'tool_result', name: 'read', content: 'name: secure-automation-agent', toolUseId: undefined },
      { type: 'text', text: '让我先读取这个 skill 的详细信息。' },
    ])

    getLocalSessionHistory.mockResolvedValue({
      messages: [
        {
          role: 'assistant',
          content: '让我先读取这个 skill 的详细信息。',
          thinking: '先读取这个 skill 的说明',
          blocks: [
            { type: 'thinking', content: '先读取这个 skill 的说明' },
            { type: 'tool_use', id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } },
            { type: 'tool_result', name: 'read', content: 'name: secure-automation-agent' },
            { type: 'text', content: '让我先读取这个 skill 的详细信息。' },
          ],
        },
      ],
    })

    gatewayClientInstance.emitChat({
      state: 'final',
      sessionKey: currentSession,
    })

    await vi.waitFor(() => {
      const assistantAfterFinal = openclaw.messages.value.find((m) => m.role === 'assistant')
      expect(assistantAfterFinal?.blocks).toEqual([
        { type: 'thinking', thinking: '先读取这个 skill 的说明' },
        { type: 'tool_use', id: 'tool-1', name: 'read', input: { path: 'SKILL.md' } },
        { type: 'tool_result', name: 'read', content: 'name: secure-automation-agent', toolUseId: undefined },
        { type: 'text', text: '让我先读取这个 skill 的详细信息。' },
      ])
    })
  })

  it('loads sessions from local history api instead of gateway list', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')

    gatewayClientInstance.listSessions = vi.fn(async () => [
      { key: 'remote-session-1', label: '远端会话' },
    ])

    await openclaw.loadSessions()

    expect(listLocalSessions).toHaveBeenCalledTimes(1)
    expect(gatewayClientInstance.listSessions).not.toHaveBeenCalled()
    expect(openclaw.sessions.value).toEqual([
      {
        key: 'local-session-1',
        label: '本地会话',
        updatedAt: '2026-03-13T08:00:00Z',
      },
    ])
  })

  it('loads history from local history api when switching sessions', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')
    await openclaw.loadSessions()

    await openclaw.switchSession('local-session-1')

    expect(getLocalSessionHistory).toHaveBeenCalledWith('local-session-1', 50)
    expect(openclaw.messages.value).toEqual([
      expect.objectContaining({
        role: 'assistant',
        content: '本地历史消息',
        thinking: '本地思考',
      }),
    ])
  })

  it('reloads local history after final event to reconcile disk state', async () => {
    const openclaw = useOpenClaw()
    await openclaw.connect('ws://localhost:18789', 'token', 'token')
    await openclaw.loadSessions()
    await openclaw.switchSession('local-session-1')

    getLocalSessionHistory.mockResolvedValue({
      messages: [
        {
          role: 'assistant',
          content: '磁盘最终结果',
          thinking: '最终思考',
          toolCalls: [{ name: 'read', input: { filePath: 'demo.txt' } }],
          blocks: [
            { type: 'thinking', content: '最终思考' },
            { type: 'text', content: '磁盘最终结果' },
          ],
        },
      ],
    })

    gatewayClientInstance.emitChat({
      state: 'final',
      sessionKey: 'local-session-1',
    })

    await vi.waitFor(() => {
      expect(getLocalSessionHistory).toHaveBeenCalledTimes(2)
      expect(getLocalSessionHistory).toHaveBeenLastCalledWith('local-session-1', 50)
      expect(openclaw.messages.value).toEqual([
        expect.objectContaining({
          role: 'assistant',
          content: '磁盘最终结果',
          thinking: '最终思考',
        }),
      ])
    })
  })
})
