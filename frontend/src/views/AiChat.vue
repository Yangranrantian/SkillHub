<template>
  <div class="aichat-layout">
    <!-- 左侧会话列表 -->
    <aside class="session-sidebar" :class="{ 'mobile-open': showSidebar }">
      <ChatSessionList
        :sessions="sessions"
        :active-key="activeSession"
        :is-loading="isLoading"
        :is-creating="isCreating"
        :is-connected="isConnected"
        :connection-error="connectionError"
        @select="handleSessionSelect"
        @create="handleCreateSession"
        @delete="handleDeleteSession"
        @rename="handleRenameSession"
      />
    </aside>

    <!-- 遮罩层（移动端） -->
    <div 
      v-if="showSidebar" 
      class="sidebar-overlay"
      @click="showSidebar = false"
    ></div>

    <!-- 右侧聊天区域 -->
    <main class="chat-main">
      <!-- 移动端头部 -->
      <div class="mobile-header">
        <button class="btn-menu" @click="showSidebar = true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
        <div class="mobile-title">
          <span v-if="activeSessionLabel">{{ activeSessionLabel }}</span>
          <span v-else>AI 助手</span>
        </div>
        <button 
          class="btn-clear-mobile" 
          @click="clearChat" 
          :disabled="messages.length === 0"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>

      <!-- 桌面端头部 -->
      <div class="chat-header desktop-only">
        <div class="header-left">
          <h1 class="page-title">
            <span v-if="activeSessionLabel">{{ activeSessionLabel }}</span>
            <span v-else>AI 助手</span>
          </h1>
          <p class="page-subtitle">
            <span v-if="isConnected" class="status-connected">● 已连接</span>
            <span v-else-if="isConnecting" class="status-connecting">● {{ connectionDetails || '连接中...' }}</span>
            <span v-else-if="connectionError" class="status-error" :title="connectionError">● 连接失败 ({{ connectionError.substring(0, 20) }}...)</span>
            <span v-else class="status-disconnected">● 未连接</span>
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-log" @click="showSystemLog = !showSystemLog">
            <span>{{ showSystemLog ? '隐藏日志' : '系统日志' }}</span>
          </button>
          <button class="btn-clear" @click="clearChat" :disabled="messages.length === 0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
            <span>清空对话</span>
          </button>
        </div>
      </div>

      <div class="chat-body" ref="chatBodyRef">
        <!-- 空状态：未选择会话 -->
        <div v-if="!activeSession" class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <h3>开始对话</h3>
          <p>选择左侧会话或创建新会话开始聊天</p>
          <button class="btn-start-chat" @click="handleCreateSession">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>新建会话</span>
          </button>
        </div>

        <!-- 空状态：有会话但无消息 -->
        <div v-else-if="messages.length === 0" class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <h3>开始对话</h3>
          <p>向 AI 助手提出任何问题，获取智能回复</p>
          <div class="suggestion-list">
            <button
              v-for="(s, i) in suggestions"
              :key="i"
              class="suggestion-chip"
              @click="useSuggestion(s)"
            >{{ s }}</button>
          </div>
        </div>

        <!-- 消息列表 -->
        <div v-else class="message-list">
          <ChatMessageItem
            v-for="(msg, idx) in messages"
            :key="idx"
            :message="msg"
            :user-label="userStore.userName || '我'"
            :is-generating="isGenerating && idx === messages.length - 1"
          />

          <!-- 流式响应中 -->
          <div v-if="isGenerating" class="message-row assistant">
            <div class="message-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/>
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              </svg>
            </div>
            <div class="message-content">
              <div class="message-role">AI 助手</div>
              <div class="typing-indicator">
                <span></span><span></span><span></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="chat-footer">
        <div v-if="errorMsg" class="error-banner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>{{ errorMsg }}</span>
          <button @click="errorMsg = ''">×</button>
        </div>
        <div class="input-area">
          <textarea
            ref="inputRef"
            v-model="inputText"
            :placeholder="inputPlaceholder"
            rows="1"
            @keydown="handleKeydown"
            @input="autoResize"
            :disabled="isGenerating || !isConnected || !activeSession"
          ></textarea>
          <button
            class="btn-send"
            @click="sendMessage"
            :disabled="!inputText.trim() || isGenerating || !isConnected || !activeSession"
          >
            <svg v-if="!isGenerating" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <rect x="6" y="6" width="12" height="12" rx="2"/>
            </svg>
          </button>
        </div>
        <div class="footer-hint">
          <span v-if="!isConnected && activeSession">网关未连接，当前可查看本地会话历史</span>
          <span v-else-if="!isConnected">正在连接 OpenClaw Gateway...</span>
          <span v-else-if="!activeSession">请先选择或创建一个会话</span>
          <span v-else>AI 回复仅供参考，请以实际情况为准</span>
        </div>
      </div>
      <div v-if="showSystemLog" class="system-log-panel">
        <div class="system-log-header">
          <span>系统日志</span>
          <button class="btn-log-clear" @click="clearSystemLogs">清空</button>
        </div>
        <div class="system-log-body">
          <div v-if="systemLogs.length === 0" class="system-log-empty">暂无日志</div>
          <div
            v-for="log in systemLogs"
            :key="log.id"
            class="system-log-line"
            :class="log.level"
          >
            <span class="system-log-time">{{ log.time }}</span>
            <span>{{ log.message }}</span>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted, onUnmounted, computed } from 'vue'
import { useUserStore } from '../stores/user'
import { useOpenClaw } from '../composables/useOpenClaw'
import { fetchOpenClawConfig } from '../config/openclaw'
import ChatSessionList from '../components/ChatSessionList.vue'
import ChatMessageItem from '../components/ChatMessageItem.vue'

const userStore = useUserStore()

// OpenClaw 状态和方法
const {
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
  systemLogs,
  connect,
  disconnect,
  loadSessions,
  switchSession,
  createSession,
  deleteSession,
  renameSession,
  sendMessage: sendOpenClawMessage,
  clearSystemLogs
} = useOpenClaw()

// 本地状态
const inputText = ref('')
const errorMsg = ref('')
const chatBodyRef = ref(null)
const inputRef = ref(null)
const showSidebar = ref(false)
const isCreating = ref(false)
const showSystemLog = ref(false)

const suggestions = [
  '查询下我有哪些skills可以使用',
  '你能帮助我什么',
  '查询当前系统运行状态',
]

const inputPlaceholder = computed(() => {
  if (!isConnected.value && activeSession.value) return '当前仅可查看本地历史，连接网关后才能发送'
  if (!isConnected.value) return '正在连接...'
  if (!activeSession.value) return '请先选择或创建一个会话'
  return '输入消息...（Shift+Enter 换行，Enter 发送）'
})

function scrollToBottom() {
  nextTick(() => {
    if (chatBodyRef.value) {
      chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight
    }
  })
}

function autoResize() {
  const el = inputRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 160) + 'px'
}

function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

function clearChat() {
  // 清空当前会话的本地消息
  messages.value = []
}

function useSuggestion(text) {
  inputText.value = text
  nextTick(() => {
    autoResize()
    sendMessage()
  })
}

// 处理会话选择
async function handleSessionSelect(sessionKey) {
  showSidebar.value = false
  errorMsg.value = ''
  try {
    await switchSession(sessionKey)
    scrollToBottom()
  } catch (err) {
    errorMsg.value = err.message || '切换会话失败'
  }
}

// 处理创建新会话
async function handleCreateSession() {
  if (isCreating.value) return
  
  isCreating.value = true
  errorMsg.value = ''
  
  try {
    const session = await createSession('新会话')
    if (session) {
      showSidebar.value = false
      scrollToBottom()
    }
  } catch (err) {
    errorMsg.value = err.message || '创建会话失败'
  } finally {
    isCreating.value = false
  }
}

// 处理删除会话
async function handleDeleteSession(sessionKey) {
  if (!confirm('确定要删除这个会话吗？')) return
  
  try {
    await deleteSession(sessionKey)
  } catch (err) {
    errorMsg.value = err.message || '删除会话失败'
  }
}

async function handleRenameSession(payload) {
  try {
    await renameSession(payload.sessionKey, payload.label)
  } catch (err) {
    errorMsg.value = err.message || '更新备注失败'
  }
}

// 发送消息
async function sendMessage() {
  const text = inputText.value.trim()
  if (!text || isGenerating.value || !isConnected.value || !activeSession.value) return

  errorMsg.value = ''
  inputText.value = ''
  
  nextTick(() => {
    if (inputRef.value) {
      inputRef.value.style.height = 'auto'
    }
  })
  
  scrollToBottom()

  try {
    await sendOpenClawMessage(text)
    scrollToBottom()
  } catch (err) {
    errorMsg.value = err.message || '发送消息失败'
  }
}

// 组件挂载时连接 Gateway
onMounted(async () => {
  let loadError = null
  try {
    const config = await fetchOpenClawConfig()
    console.log('[AiChat] OpenClaw Config:', {
      gatewayUrl: config.gatewayUrl,
      hasToken: !!config.authToken,
      tokenPreview: config.authToken ? config.authToken.substring(0, 10) + '...' : 'empty',
      authMode: config.authMode
    })
    await loadSessions()

    if (sessions.value.length > 0) {
      try {
        await switchSession(sessions.value[0].key)
      } catch (err) {
        console.warn('[AiChat] Failed to load first local session:', err)
      }
    }

    console.log('[AiChat] Connecting to OpenClaw Gateway:', config.gatewayUrl)
    try {
      await connect(config.gatewayUrl, config.authToken, config.authMode)
    } catch (err) {
      loadError = err
    }

    if (isConnected.value && sessions.value.length === 0) {
      await handleCreateSession()
    } else if (!activeSession.value && sessions.value.length > 0) {
      await switchSession(sessions.value[0].key)
    }
  } catch (err) {
    console.error('[AiChat] Failed to load OpenClaw state:', err)
    errorMsg.value = err.message || '加载 OpenClaw 会话失败'
  }

  if (loadError) {
    console.error('[AiChat] Failed to connect gateway:', loadError)
    errorMsg.value = loadError.message || '连接 OpenClaw Gateway 失败'
  }
  
  nextTick(() => inputRef.value?.focus())
})

// 组件卸载时断开连接
onUnmounted(() => {
  disconnect()
})
</script>

<style scoped>
/* 布局 */
.aichat-layout {
  display: flex;
  height: calc(100vh - 64px);
  overflow: hidden;
}

/* 左侧会话列表 */
.session-sidebar {
  width: 280px;
  flex-shrink: 0;
  background: var(--color-bg-elevated);
  border-right: 1px solid var(--color-border);
  overflow: hidden;
}

/* 右侧聊天区域 */
.chat-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--color-bg-base);
}

/* 移动端头部 */
.mobile-header {
  display: none;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
}

.btn-menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: var(--color-text-main);
  cursor: pointer;
}

.btn-menu:hover {
  background: var(--color-bg-sub);
}

.mobile-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
}

.btn-clear-mobile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: var(--color-text-sub);
  cursor: pointer;
}

.btn-clear-mobile:hover:not(:disabled) {
  color: var(--color-text-main);
  background: var(--color-bg-sub);
}

.btn-clear-mobile:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 桌面端头部 */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.header-actions {
  display: flex;
  gap: 8px;
}

.btn-log {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-base);
  color: var(--color-text-sub);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-log:hover {
  color: var(--color-text-main);
  border-color: var(--color-text-sub);
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-main);
  margin: 0;
}

.page-subtitle {
  font-size: 13px;
  color: var(--color-text-sub);
  margin: 0;
}

.status-connected {
  color: #10b981;
}

.status-connecting {
  color: #f59e0b;
}

.status-disconnected {
  color: #ef4444;
}

.status-error {
  color: #ef4444;
  cursor: help;
}

.btn-clear {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-base);
  color: var(--color-text-sub);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-clear:hover:not(:disabled) {
  color: var(--color-text-main);
  border-color: var(--color-text-sub);
}

.btn-clear:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 聊天主体 */
.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  color: var(--color-text-sub);
}

.empty-icon {
  margin-bottom: 16px;
  opacity: 0.4;
}

.empty-state h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text-main);
  margin-bottom: 8px;
}

.empty-state p {
  font-size: 14px;
  margin-bottom: 24px;
}

.btn-start-chat {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: var(--radius-base);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-start-chat:hover {
  opacity: 0.9;
}

.suggestion-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  max-width: 500px;
}

.suggestion-chip {
  padding: 8px 16px;
  background: var(--color-bg-sub);
  border: 1px solid var(--color-border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--color-text-sub);
  cursor: pointer;
  transition: all 0.2s;
}

.suggestion-chip:hover {
  color: var(--color-text-main);
  border-color: var(--color-primary);
  background: transparent;
}

/* 消息列表 */
.message-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.message-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.message-row.user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 36px;
  height: 36px;
  min-width: 36px;
  border-radius: var(--radius-base);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
  flex-shrink: 0;
}

.message-row.user .message-avatar {
  background: var(--color-primary);
  color: #fff;
}

.message-row.assistant .message-avatar {
  background: var(--color-bg-sub);
  border: 1px solid var(--color-border);
  color: var(--color-text-sub);
}

.message-content {
  max-width: 70%;
  min-width: 0;
}

.message-role {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-sub);
  margin-bottom: 4px;
}

.message-row.user .message-role {
  text-align: right;
}

.message-text {
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
}

.message-row.user .message-text {
  background: var(--color-primary);
  color: #fff;
  border-top-right-radius: 4px;
}

.message-row.assistant .message-text {
  background: var(--color-bg-sub);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-top-left-radius: 4px;
}

/* Markdown 样式 */
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) {
  margin: 16px 0 8px;
  font-weight: 600;
  color: var(--color-text-main);
}

.markdown-body :deep(h1) { font-size: 1.3em; }
.markdown-body :deep(h2) { font-size: 1.15em; }
.markdown-body :deep(h3) { font-size: 1.05em; }

.markdown-body :deep(p) {
  margin: 8px 0;
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  padding-left: 20px;
  margin: 8px 0;
}

.markdown-body :deep(li) {
  margin: 4px 0;
}

.markdown-body :deep(code) {
  background: rgba(125, 125, 125, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 0.9em;
}

.markdown-body :deep(pre) {
  background: rgba(0, 0, 0, 0.05);
  padding: 12px 16px;
  border-radius: 8px;
  overflow-x: auto;
  margin: 12px 0;
}

:root[data-theme="dark"] .markdown-body :deep(pre) {
  background: rgba(255, 255, 255, 0.05);
}

.markdown-body :deep(pre code) {
  background: none;
  padding: 0;
}

.markdown-body :deep(blockquote) {
  border-left: 3px solid var(--color-primary);
  padding-left: 12px;
  margin: 12px 0;
  color: var(--color-text-sub);
}

.markdown-body :deep(table) {
  border-collapse: collapse;
  margin: 12px 0;
  width: 100%;
}

.markdown-body :deep(th),
.markdown-body :deep(td) {
  border: 1px solid var(--color-border);
  padding: 8px 12px;
  text-align: left;
}

.markdown-body :deep(th) {
  background: var(--color-bg-sub);
  font-weight: 600;
}

.markdown-body :deep(a) {
  color: var(--color-primary);
  text-decoration: none;
}

.markdown-body :deep(a:hover) {
  text-decoration: underline;
}

/* 输入指示器 */
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 12px 0;
}

.typing-indicator span {
  width: 8px;
  height: 8px;
  background: var(--color-text-light);
  border-radius: 50%;
  animation: typing-bounce 1.4s infinite ease-in-out;
}

.typing-indicator span:nth-child(1) { animation-delay: 0s; }
.typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

@keyframes typing-bounce {
  0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
  40% { transform: scale(1); opacity: 1; }
}

/* 底部 */
.chat-footer {
  flex-shrink: 0;
  padding: 16px 24px 24px;
  border-top: 1px solid var(--color-border);
  background: var(--color-bg-base);
}

.error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: var(--radius-base);
  color: #ef4444;
  font-size: 13px;
}

.error-banner button {
  margin-left: auto;
  background: none;
  border: none;
  color: inherit;
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  padding: 0 4px;
}

.input-area {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--color-bg-sub);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 10px 10px 10px 16px;
  transition: border-color 0.2s;
}

.input-area:focus-within {
  border-color: var(--color-primary);
}

.input-area textarea {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  resize: none;
  font-size: 14px;
  font-family: var(--font-sans);
  line-height: 1.5;
  color: var(--color-text-main);
  max-height: 160px;
  padding: 6px 0;
}

.input-area textarea::placeholder {
  color: var(--color-text-light);
}

.input-area textarea:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-send {
  width: 36px;
  height: 36px;
  min-width: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-send:hover:not(:disabled) {
  opacity: 0.85;
  transform: scale(1.05);
}

.btn-send:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.footer-hint {
  text-align: center;
  font-size: 12px;
  color: var(--color-text-light);
  margin-top: 10px;
}

.system-log-panel {
  position: fixed;
  right: 20px;
  bottom: 20px;
  width: 420px;
  max-height: 280px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-bg-elevated);
  display: flex;
  flex-direction: column;
  z-index: 120;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.system-log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
  color: var(--color-text-main);
}

.btn-log-clear {
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-sub);
  border-radius: 6px;
  padding: 2px 10px;
  font-size: 12px;
  cursor: pointer;
}

.system-log-body {
  padding: 8px 10px;
  overflow-y: auto;
  font-size: 12px;
  line-height: 1.5;
}

.system-log-empty {
  color: var(--color-text-light);
  text-align: center;
  padding: 12px 0;
}

.system-log-line {
  display: flex;
  gap: 8px;
  padding: 3px 0;
  color: var(--color-text-sub);
}

.system-log-time {
  flex-shrink: 0;
  color: var(--color-text-light);
}

.system-log-line.error {
  color: #ef4444;
}

.system-log-line.success {
  color: #10b981;
}

.system-log-line.warn {
  color: #f59e0b;
}

/* Template unified skin */
.aichat-layout {
  border: 1px solid var(--color-border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.session-sidebar,
.chat-main,
.mobile-header,
.chat-header,
.chat-footer,
.system-log-panel {
  background: var(--color-panel);
}

.chat-header,
.mobile-header,
.chat-footer,
.session-list-header,
.session-count,
.system-log-header {
  border-color: var(--color-border);
}

.btn-menu,
.btn-clear-mobile,
.btn-log,
.btn-clear,
.btn-log-clear {
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: #f8fafc;
  color: var(--color-primary);
}

.btn-log:hover,
.btn-clear:hover:not(:disabled),
.btn-menu:hover,
.btn-clear-mobile:hover:not(:disabled) {
  border-color: var(--color-border-strong);
  background: #f1f5f9;
}

.status-connected {
  color: var(--color-success);
}

.status-connecting {
  color: var(--color-warning);
}

.status-disconnected,
.status-error {
  color: var(--color-danger);
}

.btn-start-chat {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  color: #1d4ed8;
  font-weight: 700;
}

.btn-start-chat:hover {
  background: #dbeafe;
}

.suggestion-chip {
  background: #f8fafc;
  border-radius: 999px;
}

.suggestion-chip:hover {
  border-color: var(--color-border-strong);
  background: #f1f5f9;
}

.message-avatar {
  border-radius: 10px;
}

.message-row.user .message-avatar {
  background: #e0ecff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}

.message-row.assistant .message-avatar {
  background: #f8fafc;
}

.message-text {
  border-radius: 10px;
}

.message-row.user .message-text {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  border-top-right-radius: 10px;
}

.message-row.assistant .message-text {
  background: #f8fafc;
  border-top-left-radius: 10px;
}

.input-area {
  background: #fff;
  border-radius: 12px;
}

.input-area:focus-within {
  border-color: #93c5fd;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.18);
}

.btn-send {
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}

.btn-send:hover:not(:disabled) {
  background: #dbeafe;
  transform: translateY(-1px);
}

.btn-send:disabled {
  opacity: 0.55;
}

.system-log-panel {
  border-radius: 12px;
}

/* 遮罩层 */
.sidebar-overlay {
  display: none;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 90;
}

/* 响应式 */
@media (max-width: 768px) {
  .aichat-layout {
    height: calc(100vh - 56px);
  }

  .desktop-only {
    display: none !important;
  }

  .mobile-header {
    display: flex;
  }

  .session-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 100;
    transform: translateX(-100%);
    transition: transform 0.3s ease;
  }

  .session-sidebar.mobile-open {
    transform: translateX(0);
  }

  .sidebar-overlay {
    display: block;
  }

  .chat-body {
    padding: 16px;
  }

  .chat-footer {
    padding: 12px 16px 16px;
  }

  .system-log-panel {
    right: 12px;
    left: 12px;
    width: auto;
    bottom: 12px;
  }

  .message-content {
    max-width: 85%;
  }

  .message-text {
    padding: 10px 14px;
    font-size: 15px;
  }
}

@media (max-width: 480px) {
  .message-content {
    max-width: 90%;
  }
}
</style>
