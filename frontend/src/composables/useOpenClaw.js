/**
 * OpenClaw Vue Composable
 * 将 GatewayClient 封装为 Vue 响应式 API
 */

import { ref, computed } from 'vue'
import { DeviceIdentity, GatewayClient } from '../services/openclaw'
import { getLocalSessionHistory, listLocalSessions } from '../api/openclaw'
import {
  buildBlocksFromMessageState,
  buildBlocksFromFields,
  normalizeBlocks,
  normalizeHistoryMessage,
} from '../utils/openclawMessages'

const HIDDEN_SESSIONS_STORAGE_KEY = 'openclaw_hidden_sessions'
const REMOVED_SESSIONS_STORAGE_KEY = 'openclaw_removed_sessions'
const CHAT_STATE_STORAGE_KEY = 'openclaw_chat_state'

export function useOpenClaw() {
  const persistedState = loadPersistedChatState()
  // 状态
  const isConnected = ref(false)
  const isConnecting = ref(false)
  const connectionError = ref('')
  const connectionDetails = ref('') // 详细的连接诊断信息
  const sessions = ref(persistedState.sessions)
  const activeSession = ref(persistedState.activeSession)
  const messages = ref(persistedState.messages)
  const messagesCache = ref(persistedState.messagesCache) // 会话消息缓存
  const isLoading = ref(false)
  const isGenerating = ref(false)
  const currentThinking = ref('')
  const systemLogs = ref([])

  // 客户端实例
  let client = null
  let reconnectTimer = null
  let currentConfig = null
  const maxSystemLogs = 200
  const hiddenBrokenSessionKeys = ref(loadHiddenBrokenSessionKeys())
  const removedSessionKeys = ref(loadRemovedSessionKeys())

  sessions.value = sessions.value.filter(
    s => !isInvalidSessionKey(s.key) && !hiddenBrokenSessionKeys.value.has(s.key) && !removedSessionKeys.value.has(s.key)
  )
  if (activeSession.value && !sessions.value.some(s => s.key === activeSession.value)) {
    activeSession.value = null
    messages.value = []
  }

  // 计算属性
  const activeSessionLabel = computed(() => {
    if (!activeSession.value) return ''
    const session = sessions.value.find(s => s.key === activeSession.value)
    return session?.label || activeSession.value
  })

  const hasSessions = computed(() => sessions.value.length > 0)

  function addSystemLog(level, message) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      level,
      message,
      time: new Date().toLocaleTimeString()
    }
    systemLogs.value.push(entry)
    if (systemLogs.value.length > maxSystemLogs) {
      systemLogs.value = systemLogs.value.slice(-maxSystemLogs)
    }
  }

  function clearSystemLogs() {
    systemLogs.value = []
  }

  function isInvalidSessionKey(sessionKey) {
    if (!sessionKey || typeof sessionKey !== 'string') return true
    return sessionKey.startsWith('agent-main-webchat-') || sessionKey.startsWith('agent/main/webchat/')
  }

  function loadHiddenBrokenSessionKeys() {
    try {
      const raw = localStorage.getItem(HIDDEN_SESSIONS_STORAGE_KEY)
      if (!raw) return new Set()
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return new Set()
      return new Set(parsed.filter(v => typeof v === 'string' && v))
    } catch {
      return new Set()
    }
  }

  function loadPersistedChatState() {
    try {
      const raw = localStorage.getItem(CHAT_STATE_STORAGE_KEY)
      if (!raw) {
        return { sessions: [], activeSession: null, messages: [], messagesCache: new Map() }
      }
      const parsed = JSON.parse(raw)
      const parsedSessions = Array.isArray(parsed?.sessions) ? parsed.sessions : []
      const sessions = parsedSessions.filter(s => s && typeof s.key === 'string' && s.key).map(s => ({
        key: s.key,
        label: s.label || s.key,
        updatedAt: s.updatedAt || null,
        messageCount: Number.isFinite(s.messageCount) ? s.messageCount : undefined,
        lastMessagePreview: s.lastMessagePreview || '',
      }))
      const cacheObject = parsed?.messagesBySession && typeof parsed.messagesBySession === 'object'
        ? parsed.messagesBySession
        : {}
      const cacheEntries = Object.entries(cacheObject).filter(([k, v]) => typeof k === 'string' && Array.isArray(v))
      const messagesCache = new Map(cacheEntries)
      const activeSession = typeof parsed?.activeSession === 'string' ? parsed.activeSession : null
      const messages = activeSession && messagesCache.has(activeSession) ? [...messagesCache.get(activeSession)] : []
      return { sessions, activeSession, messages, messagesCache }
    } catch {
      return { sessions: [], activeSession: null, messages: [], messagesCache: new Map() }
    }
  }

  function loadRemovedSessionKeys() {
    try {
      const raw = localStorage.getItem(REMOVED_SESSIONS_STORAGE_KEY)
      if (!raw) return new Set()
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return new Set()
      return new Set(parsed.filter(v => typeof v === 'string' && v))
    } catch {
      return new Set()
    }
  }

  function persistChatState() {
    try {
      const messagesBySession = {}
      messagesCache.value.forEach((value, key) => {
        if (Array.isArray(value)) {
          messagesBySession[key] = value
        }
      })
      localStorage.setItem(
        CHAT_STATE_STORAGE_KEY,
        JSON.stringify({
          sessions: sessions.value,
          activeSession: activeSession.value,
          messagesBySession
        })
      )
    } catch {
      return
    }
  }

  function persistHiddenBrokenSessionKeys() {
    try {
      localStorage.setItem(
        HIDDEN_SESSIONS_STORAGE_KEY,
        JSON.stringify(Array.from(hiddenBrokenSessionKeys.value))
      )
    } catch {
      return
    }
  }

  function persistRemovedSessionKeys() {
    try {
      localStorage.setItem(
        REMOVED_SESSIONS_STORAGE_KEY,
        JSON.stringify(Array.from(removedSessionKeys.value))
      )
    } catch {
      return
    }
  }

  function isSessionPathError(err) {
    const msg = err?.message || String(err || '')
    return msg.includes('Session file path must be within sessions directory')
  }

  function hideBrokenSession(sessionKey) {
    if (!sessionKey) return
    hiddenBrokenSessionKeys.value = new Set(hiddenBrokenSessionKeys.value)
    hiddenBrokenSessionKeys.value.add(sessionKey)
    persistHiddenBrokenSessionKeys()
    sessions.value = sessions.value.filter(s => s.key !== sessionKey)
    messagesCache.value.delete(sessionKey)
    if (activeSession.value === sessionKey) {
      activeSession.value = null
      messages.value = []
    }
    persistChatState()
  }

  /**
   * 连接到 OpenClaw Gateway
   */
  async function connect(wsUrl, authToken, authMode = 'token') {
    if (isConnecting.value) {
      console.log('[useOpenClaw] Already connecting, skip')
      addSystemLog('warn', '重复连接请求已忽略')
      return
    }

    // 保存配置用于重连
    currentConfig = { wsUrl, authToken, authMode }

    isConnecting.value = true
    connectionError.value = ''
    connectionDetails.value = '正在检查浏览器支持...'

    try {
      // 检查浏览器支持
      const support = await DeviceIdentity.checkSupport()
      if (!support.supported) {
        throw new Error(support.reason)
      }
      console.log('[useOpenClaw] Browser supports Ed25519')
      addSystemLog('info', '浏览器支持 Ed25519')

      // 创建设备身份
      connectionDetails.value = '正在创建设备身份...'
      console.log('[useOpenClaw] Creating device identity...')
      const deviceIdentity = await DeviceIdentity.getOrCreate()
      console.log('[useOpenClaw] Device identity:', deviceIdentity.id)
      addSystemLog('info', `设备身份已就绪: ${deviceIdentity.id.slice(0, 12)}...`)

      // 创建客户端
      connectionDetails.value = '正在连接到 Gateway...'
      client = new GatewayClient(wsUrl, authToken, authMode)
      client.setDeviceIdentity(deviceIdentity)

      // 监听状态变化
      client.onStatus((status, error) => {
        console.log('[useOpenClaw] Status:', status, error || '')
        addSystemLog(status === 'error' ? 'error' : 'info', `连接状态: ${status}${error ? ` (${error})` : ''}`)
        isConnected.value = status === 'connected'
        
        if (status === 'error') {
          connectionError.value = error || '连接错误'
          connectionDetails.value = error || '连接过程中发生错误'
          isConnecting.value = false
        } else if (status === 'connected') {
          connectionError.value = ''
          connectionDetails.value = '连接成功'
          isConnecting.value = false
        } else if (status === 'disconnected') {
          isConnected.value = false
          isConnecting.value = false
        }
      })

      // 监听聊天事件
      client.onEvent((event, payload) => {
        if (event === 'chat') {
          handleChatEvent(payload)
        } else if (event === 'sessions') {
          // 会话变更事件，刷新列表
          loadSessions()
        }
      })

      // 连接
      console.log('[useOpenClaw] Connecting to gateway:', wsUrl)
      connectionDetails.value = `正在连接 ${wsUrl}...`
      await client.connect()
      console.log('[useOpenClaw] Connected successfully')
      addSystemLog('success', `已连接网关: ${wsUrl}`)

    } catch (err) {
      console.error('[useOpenClaw] Connection failed:', err)
      addSystemLog('error', `连接失败: ${err.message || '未知错误'}`)
      connectionError.value = err.message || '连接失败'
      connectionDetails.value = `连接失败: ${err.message}`
      isConnected.value = false
      
      // 3秒后自动重连
      scheduleReconnect()
      
      throw err
    } finally {
      isConnecting.value = false
    }
  }

  /**
   * 安排重连
   */
  function scheduleReconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
    }
    
    if (!currentConfig) return
    
    console.log('[useOpenClaw] Will retry connection in 3 seconds...')
    addSystemLog('warn', '3秒后自动重连')
    connectionDetails.value = '3秒后自动重连...'
    
    reconnectTimer = setTimeout(() => {
      if (!isConnected.value && currentConfig) {
        console.log('[useOpenClaw] Retrying connection...')
        addSystemLog('info', '开始自动重连')
        connect(currentConfig.wsUrl, currentConfig.authToken, currentConfig.authMode)
          .then(() => {
            // 重连成功后重新加载会话
            return loadSessions()
          })
          .then(() => {
            // 如果有活跃会话，恢复它
            if (activeSession.value) {
              return switchSession(activeSession.value)
            }
          })
          .catch(err => {
            console.error('[useOpenClaw] Reconnect failed:', err)
            addSystemLog('error', `自动重连失败: ${err.message || '未知错误'}`)
          })
      }
    }, 3000)
  }

  /**
   * 断开连接
   */
  function disconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    
    if (client) {
      client.disconnect()
      client = null
    }
    
    isConnected.value = false
    isConnecting.value = false
    connectionError.value = ''
    connectionDetails.value = ''
    sessions.value = []
    activeSession.value = null
    messages.value = []
    currentConfig = null
    addSystemLog('info', '连接已断开')
  }

  /**
   * 加载会话列表
   */
  async function loadSessions() {
    isLoading.value = true
    try {
      console.log('[useOpenClaw] Loading sessions...')
      const response = await listLocalSessions()
      const loaded = Array.isArray(response?.sessions) ? response.sessions : []
      const localSessions = loaded.filter(
        s => !isInvalidSessionKey(s.key) && !hiddenBrokenSessionKeys.value.has(s.key) && !removedSessionKeys.value.has(s.key)
      )
      const persistedSessions = sessions.value.filter(
        s => !isInvalidSessionKey(s.key) && !hiddenBrokenSessionKeys.value.has(s.key) && !removedSessionKeys.value.has(s.key)
      )
      const persistedMap = new Map(persistedSessions.map(s => [s.key, s]))
      const mergedSessions = localSessions.map(s => {
        const persisted = persistedMap.get(s.key)
        if (persisted && persisted.label && persisted.label !== s.key) {
          return { ...s, label: persisted.label }
        }
        return s
      })
      for (const persisted of persistedSessions) {
        if (!mergedSessions.some(s => s.key === persisted.key)) {
          mergedSessions.push(persisted)
        }
      }
      sessions.value = mergedSessions
      if (loaded.length !== localSessions.length) {
        addSystemLog('warn', '已过滤历史无效会话键')
      }
      if (activeSession.value && isInvalidSessionKey(activeSession.value)) {
        activeSession.value = null
      }
      console.log('[useOpenClaw] Sessions loaded:', sessions.value.length)
      addSystemLog('info', `会话列表已加载: ${sessions.value.length}`)
      persistChatState()
    } catch (err) {
      console.error('[useOpenClaw] Failed to load sessions:', err)
      addSystemLog('error', `加载会话失败: ${err.message || '未知错误'}`)
      // 如果加载失败，不重置会话列表，保留缓存
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 切换会话
   */
  async function switchSession(sessionKey) {
    // 先保存当前会话的消息到缓存
    if (activeSession.value && messages.value.length > 0) {
      messagesCache.value.set(activeSession.value, [...messages.value])
    }

    activeSession.value = sessionKey
    currentThinking.value = ''
    addSystemLog('info', `切换会话: ${sessionKey}`)

    // 先尝试从缓存加载
    const cached = messagesCache.value.get(sessionKey)
    if (cached && cached.length > 0) {
      messages.value = [...cached]
    } else {
      messages.value = []
    }

    // 然后从服务器加载历史（合并到缓存）
    try {
      await loadHistory(sessionKey)
    } catch (err) {
      if (isSessionPathError(err)) {
        hideBrokenSession(sessionKey)
        addSystemLog('error', `会话已失效并隐藏: ${sessionKey}`)
        throw new Error('该历史会话已失效，请新建会话')
      }
      throw err
    }
    persistChatState()
  }

  /**
   * 加载会话历史
   */
  async function loadHistory(sessionKey, limit = 50, options = {}) {
    const { mergeWithCache = true } = options
    isLoading.value = true
    try {
      console.log('[useOpenClaw] Loading history for session:', sessionKey)
      const response = await getLocalSessionHistory(sessionKey, limit)
      const history = Array.isArray(response?.messages) ? response.messages : []
      const historyMessages = history.map(normalizeHistoryMessage)

      const cached = mergeWithCache ? (messagesCache.value.get(sessionKey) || []) : []
      const merged = mergeWithCache ? mergeMessages(historyMessages, cached) : historyMessages

      messages.value = merged
      messagesCache.value.set(sessionKey, [...merged])

      console.log('[useOpenClaw] History loaded:', historyMessages.length, 'cached:', cached.length)
      addSystemLog('info', `历史消息已加载: ${historyMessages.length}`)
      persistChatState()
    } catch (err) {
      if (isSessionPathError(err)) {
        throw err
      }
      console.warn('[useOpenClaw] Failed to load history from server, using cache:', err)
      addSystemLog('warn', `历史消息加载失败，使用缓存: ${err.message || '未知错误'}`)
      // 如果服务器加载失败，保留缓存的消息
      const cached = messagesCache.value.get(sessionKey)
      if (cached && cached.length > 0) {
        messages.value = [...cached]
      }
      persistChatState()
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 合并消息列表（避免重复）
   */
  function mergeMessages(serverMessages, localMessages) {
    if (!localMessages || localMessages.length === 0) return serverMessages
    if (!serverMessages || serverMessages.length === 0) return localMessages

    // 使用 content 和 role 作为唯一键
    const seen = new Set()
    const merged = []

    for (const msg of [...serverMessages, ...localMessages]) {
      const key = `${msg.id || ''}:${msg.role}:${msg.content?.substring(0, 50)}:${msg.timestamp || ''}`
      if (!seen.has(key)) {
        seen.add(key)
        merged.push(msg)
      }
    }

    return merged
  }

  /**
   * 创建新会话
   */
  async function createSession(label = '') {
    if (!client || !isConnected.value) {
      throw new Error('未连接到 Gateway')
    }

    try {
      console.log('[useOpenClaw] Creating new session...')
      const session = await client.createSession(label)
      if (session && session.key && removedSessionKeys.value.has(session.key)) {
        removedSessionKeys.value = new Set(removedSessionKeys.value)
        removedSessionKeys.value.delete(session.key)
        persistRemovedSessionKeys()
      }
      await loadSessions()
      
      // 自动切换到新会话
      if (session && session.key) {
        if (isInvalidSessionKey(session.key)) {
          throw new Error('创建到无效会话键，请刷新后重试')
        }
        if (!sessions.value.some(s => s.key === session.key)) {
          sessions.value.unshift({
            key: session.key,
            label: session.label || label || session.key
          })
        }
        activeSession.value = session.key
        messages.value = []
        messagesCache.value.set(session.key, [])
        addSystemLog('success', `新会话已创建: ${session.key}`)
      }
      persistChatState()
      
      return session
    } catch (err) {
      console.error('[useOpenClaw] Failed to create session:', err)
      addSystemLog('error', `创建会话失败: ${err.message || '未知错误'}`)
      throw err
    }
  }

  /**
   * 删除会话
   */
  async function deleteSession(sessionKey) {
    if (!client || !isConnected.value) {
      throw new Error('未连接到 Gateway')
    }

    try {
      console.log('[useOpenClaw] Deleting session:', sessionKey)
      await client.deleteSession(sessionKey)

      removedSessionKeys.value = new Set(removedSessionKeys.value)
      removedSessionKeys.value.add(sessionKey)
      persistRemovedSessionKeys()
      sessions.value = sessions.value.filter(s => s.key !== sessionKey)
      messagesCache.value.delete(sessionKey)
      
      if (activeSession.value === sessionKey) {
        activeSession.value = null
        messages.value = []
      }
      
      addSystemLog('success', `会话已删除: ${sessionKey}`)
      persistChatState()
    } catch (err) {
      console.error('[useOpenClaw] Failed to delete session:', err)
      addSystemLog('error', `删除会话失败: ${err.message || '未知错误'}`)
      throw err
    }
  }

  async function renameSession(sessionKey, label) {
    const nextLabel = (label || '').trim()
    if (!nextLabel) {
      throw new Error('备注不能为空')
    }
    sessions.value = sessions.value.map(s => {
      if (s.key !== sessionKey) return s
      return { ...s, label: nextLabel }
    })
    persistChatState()
    addSystemLog('success', `会话备注已更新: ${sessionKey}`)
    return true
  }

  /**
   * 保存消息到缓存
   */
  function saveMessagesToCache() {
    if (activeSession.value && messages.value.length > 0) {
      messagesCache.value.set(activeSession.value, [...messages.value])
      persistChatState()
    }
  }

  function mergeStreamingText(currentText, incomingText) {
    const current = typeof currentText === 'string' ? currentText : ''
    const incoming = typeof incomingText === 'string' ? incomingText : ''
    if (!incoming) return current
    if (!current) return incoming
    if (incoming === current) return current

    // Gateway 常见行为：delta 中返回“到当前为止的完整文本”
    if (incoming.startsWith(current)) {
      return incoming
    }

    // 避免旧片段倒灌（当前已更长时保留当前）
    if (current.startsWith(incoming)) {
      return current
    }

    // 回退策略：按增量片段拼接
    return current + incoming
  }

  function mergeToolCalls(existingCalls, incomingCalls) {
    const existing = Array.isArray(existingCalls) ? existingCalls : []
    const incoming = Array.isArray(incomingCalls) ? incomingCalls : []
    if (!incoming.length) return existing

    const seen = new Set()
    const merged = []
    for (const item of [...existing, ...incoming]) {
      const key = `${item?.name || ''}:${JSON.stringify(item?.input || null)}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
    return merged
  }

  function mergeToolResultBlocks(existingBlocks, incomingBlocks) {
    const existing = normalizeBlocks(existingBlocks)
      .filter(block => block.type === 'tool_result')
    const incoming = normalizeBlocks(incomingBlocks)
      .filter(block => block.type === 'tool_result')

    const seen = new Set()
    const merged = []
    for (const block of [...existing, ...incoming]) {
      const key = `${block?.name || ''}:${block?.toolUseId || ''}:${block?.content || ''}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(block)
    }
    return merged
  }

  function mergeAssistantBlocks(currentMessage, incomingMessage) {
    const blocks = []

    if (currentMessage.thinking) {
      blocks.push({ type: 'thinking', thinking: currentMessage.thinking })
    }

    for (const toolCall of currentMessage.toolCalls || []) {
      blocks.push({
        type: 'tool_use',
        id: toolCall?.id,
        name: toolCall?.name || '',
        input: toolCall?.input || {},
      })
    }

    blocks.push(...mergeToolResultBlocks(currentMessage.blocks, incomingMessage.blocks))

    if (currentMessage.content) {
      blocks.push({ type: 'text', text: currentMessage.content })
    }

    return blocks
  }

  function mergeAssistantMessageState(currentMessage, incomingMessage) {
    currentMessage.content = mergeStreamingText(currentMessage.content, incomingMessage.content)
    currentMessage.thinking = mergeStreamingText(currentMessage.thinking, incomingMessage.thinking)
    currentMessage.toolCalls = mergeToolCalls(currentMessage.toolCalls, incomingMessage.toolCalls)
    currentMessage.blocks = mergeAssistantBlocks(currentMessage, incomingMessage)
  }

  /**
   * 发送消息
   */
  async function sendMessage(content) {
    if (!client || !isConnected.value || !activeSession.value) {
      throw new Error('未连接或未选择会话')
    }
    if (isInvalidSessionKey(activeSession.value)) {
      throw new Error('当前会话键无效，请新建会话后重试')
    }

    // 添加用户消息到本地
    messages.value.push({
      role: 'user',
      content: content,
      thinking: '',
      toolCalls: [],
      blocks: buildBlocksFromFields(content),
    })

    // 保存到缓存
    saveMessagesToCache()

    isGenerating.value = true
    currentThinking.value = ''

    try {
      console.log('[useOpenClaw] Sending message...')
      await client.sendMessage(activeSession.value, content)
      addSystemLog('info', `消息已发送到会话: ${activeSession.value}`)
    } catch (err) {
      console.error('[useOpenClaw] Failed to send message:', err)
      if (isSessionPathError(err)) {
        const brokenKey = activeSession.value
        hideBrokenSession(brokenKey)
        addSystemLog('error', `会话已失效并隐藏: ${brokenKey}`)
        err = new Error('当前会话已失效，请新建会话后再发送')
      }
      addSystemLog('error', `发送失败: ${err.message || '未知错误'}`)
      isGenerating.value = false
      throw err
    }
  }

  /**
   * 处理聊天事件
   */
  function handleChatEvent(payload) {
    const { state, message, errorMessage, sessionKey } = payload

    // 只处理当前活跃会话的消息
    if (sessionKey !== activeSession.value) return

    if (state === 'delta') {
      // 流式消息增量
      isGenerating.value = true

      if (message) {
        const incomingMessage = normalizeHistoryMessage({
          role: 'assistant',
          ...message,
        })

        if (incomingMessage.thinking) {
          currentThinking.value = mergeStreamingText(currentThinking.value, incomingMessage.thinking)
          incomingMessage.thinking = currentThinking.value
        }

        // 查找或创建 AI 消息
        const lastMsg = messages.value[messages.value.length - 1]
        let assistantMessage = null
        if (lastMsg && lastMsg.role === 'assistant') {
          assistantMessage = lastMsg
        } else {
          assistantMessage = {
            role: 'assistant',
            content: '',
            thinking: currentThinking.value,
            toolCalls: [],
            blocks: []
          }
          messages.value.push(assistantMessage)
        }

        mergeAssistantMessageState(assistantMessage, incomingMessage)
      }
    } else if (state === 'final') {
      // 消息完成
      isGenerating.value = false
      currentThinking.value = ''
      // 保存到缓存
      saveMessagesToCache()
      addSystemLog('success', `消息生成完成: ${sessionKey}`)
      if (sessionKey) {
        loadHistory(sessionKey, 50, { mergeWithCache: false }).catch(err => {
          console.warn('[useOpenClaw] Failed to reload local history after final:', err)
          addSystemLog('warn', `本地历史回填失败: ${err.message || '未知错误'}`)
        })
      }
    } else if (state === 'error') {
      // 错误
      isGenerating.value = false
      currentThinking.value = ''
      // 移除空白的助手消息（如果有）
      const lastMsg = messages.value[messages.value.length - 1]
      if (lastMsg && lastMsg.role === 'assistant' && !lastMsg.content.trim()) {
        messages.value.pop()
      }
      messages.value.push({
        role: 'assistant',
        content: `错误: ${errorMessage || '未知错误'}`,
        thinking: '',
        toolCalls: [],
        blocks: [{ type: 'text', text: `错误: ${errorMessage || '未知错误'}` }],
      })
      if (isSessionPathError({ message: errorMessage })) {
        const brokenKey = sessionKey || activeSession.value
        hideBrokenSession(brokenKey)
      }
      addSystemLog('error', `网关返回错误: ${errorMessage || '未知错误'}`)
      // 保存到缓存
      saveMessagesToCache()
    }
  }

  /**
   * 提取文本内容
   */
  return {
    // 状态
    isConnected,
    isConnecting,
    connectionError,
    connectionDetails,
    sessions,
    activeSession,
    activeSessionLabel,
    messages,
    isLoading,
    isGenerating,
    currentThinking,
    systemLogs,
    hasSessions,

    // 方法
    connect,
    disconnect,
    loadSessions,
    switchSession,
    loadHistory,
    createSession,
    deleteSession,
    renameSession,
    sendMessage,
    saveMessagesToCache,
    clearSystemLogs
  }
}

export default useOpenClaw
