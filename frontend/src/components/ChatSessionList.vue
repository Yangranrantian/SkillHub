<template>
  <div class="session-list-container">
    <!-- 头部 -->
    <div class="session-list-header">
      <div class="header-title">
        <h3>会话列表</h3>
        <span v-if="isLoading" class="loading-indicator">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spinner">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
          </svg>
        </span>
      </div>
      <button 
        class="btn-new-session" 
        @click="$emit('create')"
        :disabled="isCreating || !isConnected"
        title="新建会话"
      >
        <svg v-if="!isCreating" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" class="spinner">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
        </svg>
        <span>新建会话</span>
      </button>
    </div>

    <!-- 连接状态 -->
    <div v-if="connectionError" class="connection-error">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <span>{{ connectionError }}</span>
    </div>

    <!-- 会话列表 -->
    <div class="session-list" v-if="sessions.length > 0">
      <div
        v-for="session in sessions"
        :key="session.key"
        :class="['session-item', { active: activeKey === session.key }]"
        @click="$emit('select', session.key)"
      >
        <div class="session-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <div class="session-info">
          <span class="session-label" :title="session.label">
            {{ truncateLabel(session.label) }}
          </span>
        </div>
        <button
          class="btn-rename"
          @click.stop="handleRename(session)"
          title="编辑备注"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M12 20h9"/>
            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/>
          </svg>
        </button>
        <button 
          v-if="activeKey === session.key"
          class="btn-delete"
          @click.stop="$emit('delete', session.key)"
          title="删除会话"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty-state">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <p>暂无会话</p>
      <span>点击上方按钮创建新会话</span>
    </div>

    <!-- 会话数量 -->
    <div v-if="sessions.length > 0" class="session-count">
      共 {{ sessions.length }} 个会话
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  sessions: {
    type: Array,
    default: () => []
  },
  activeKey: {
    type: String,
    default: ''
  },
  isLoading: {
    type: Boolean,
    default: false
  },
  isCreating: {
    type: Boolean,
    default: false
  },
  isConnected: {
    type: Boolean,
    default: false
  },
  connectionError: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['select', 'create', 'delete', 'rename'])

function handleRename(session) {
  const currentLabel = session?.label || ''
  const input = window.prompt('请输入会话备注', currentLabel)
  if (input === null) return
  const label = input.trim()
  if (!label) return
  emit('rename', { sessionKey: session.key, label })
}

// 截断过长的会话标签
function truncateLabel(label, maxLength = 20) {
  if (!label) return '未命名会话'
  if (label.length <= maxLength) return label
  return label.substring(0, maxLength) + '...'
}
</script>

<style scoped>
.session-list-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-bg-elevated);
  border-right: 1px solid var(--color-border);
}

.session-list-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid var(--color-border);
}

.header-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-title h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-main);
}

.loading-indicator {
  display: flex;
  align-items: center;
}

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.btn-new-session {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: var(--radius-base);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-new-session:hover:not(:disabled) {
  background: var(--color-primary-hover, #2c7a4c);
}

.btn-new-session:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.connection-error {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
  font-size: 12px;
  border-bottom: 1px solid var(--color-border);
}

.connection-error svg {
  flex-shrink: 0;
}

.session-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.session-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-base);
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 4px;
}

.session-item:hover {
  background: var(--color-bg-sub);
}

.session-item.active {
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.session-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--color-bg-sub);
  border-radius: 8px;
  color: var(--color-text-sub);
  flex-shrink: 0;
}

.session-item.active .session-icon {
  background: rgba(16, 185, 129, 0.2);
  color: var(--color-primary);
}

.session-info {
  flex: 1;
  min-width: 0;
}

.session-label {
  display: block;
  font-size: 13px;
  color: var(--color-text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-item.active .session-label {
  color: var(--color-primary);
  font-weight: 500;
}

.btn-delete {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--color-text-sub);
  cursor: pointer;
  opacity: 0;
  transition: all 0.2s;
}

.btn-rename {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--color-text-sub);
  cursor: pointer;
  opacity: 0;
  transition: all 0.2s;
}

.session-item:hover .btn-delete {
  opacity: 1;
}

.session-item:hover .btn-rename {
  opacity: 1;
}

.session-item.active .btn-rename {
  opacity: 1;
}

.btn-rename:hover {
  background: rgba(16, 185, 129, 0.1);
  color: var(--color-primary);
}

.btn-delete:hover {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  padding: 40px 20px;
  color: var(--color-text-sub);
  text-align: center;
}

.empty-state svg {
  margin-bottom: 12px;
  opacity: 0.4;
}

.empty-state p {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-main);
}

.empty-state span {
  font-size: 12px;
}

.session-count {
  padding: 10px 16px;
  border-top: 1px solid var(--color-border);
  font-size: 12px;
  color: var(--color-text-sub);
  text-align: center;
}

/* Template unified skin */
.session-list-container {
  background: var(--color-panel);
}

.session-list-header {
  background: var(--color-panel);
}

.header-title h3 {
  font-family: var(--font-display);
  font-weight: 700;
  color: var(--color-primary);
}

.btn-new-session {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  font-weight: 700;
}

.btn-new-session:hover:not(:disabled) {
  background: #dbeafe;
}

.connection-error {
  background: #fef2f2;
  border-bottom: 1px solid #fecaca;
  color: #b91c1c;
}

.session-item {
  border-radius: 10px;
}

.session-item:hover {
  background: #f8fafc;
}

.session-item.active {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
}

.session-icon {
  background: #f8fafc;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.session-item.active .session-icon {
  background: #dbeafe;
  color: #1d4ed8;
}

.session-item.active .session-label {
  color: #1d4ed8;
  font-weight: 700;
}

.btn-delete,
.btn-rename {
  border: 1px solid transparent;
}

.btn-rename:hover {
  background: #ecfeff;
  border-color: #99f6e4;
  color: #0f766e;
}

.btn-delete:hover {
  background: #fef2f2;
  border-color: #fecaca;
  color: #b91c1c;
}

:root[data-theme='dark'] .session-item:hover {
  background: var(--color-panel-strong);
}

/* 响应式 */
@media (max-width: 768px) {
  .session-list-container {
    border-right: none;
    border-bottom: 1px solid var(--color-border);
  }
  
  .session-list {
    max-height: 200px;
  }
  
  .btn-delete {
    opacity: 1;
  }

  .btn-rename {
    opacity: 1;
  }
}
</style>
