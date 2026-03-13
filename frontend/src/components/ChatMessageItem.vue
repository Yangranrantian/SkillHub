<template>
  <div class="message-row" :class="message.role">
    <div class="message-avatar">
      <span v-if="message.role === 'user'">{{ userInitial }}</span>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
        <path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/>
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      </svg>
    </div>
    <div class="message-content" :class="`message-content--${message.role}`">
      <div class="message-role">{{ roleLabel }}</div>
      <div v-if="message.role === 'assistant'" class="assistant-blocks">
        <ThinkingBlock
          v-for="(block, index) in thinkingBlocks"
          :key="`thinking-${index}`"
          :text="block.thinking"
          :active="isGenerating && index === thinkingBlocks.length - 1"
        />
        <ToolCallBlock
          v-for="(block, index) in toolBlocks"
          :key="`tool-${index}`"
          :block="block"
        />
        <div
          v-for="(block, index) in textBlocks"
          :key="`text-${index}`"
          class="message-text markdown-body message-text--assistant"
          v-html="renderMarkdown(block.text)"
        ></div>
      </div>
      <div v-else class="message-text user-text message-text--user">{{ message.content }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { marked } from 'marked'

import ThinkingBlock from './ThinkingBlock.vue'
import ToolCallBlock from './ToolCallBlock.vue'
import { getInternalBlocks, getTextBlocks } from '../utils/openclawMessages'

const props = defineProps({
  message: {
    type: Object,
    required: true,
  },
  userLabel: {
    type: String,
    default: '我',
  },
  assistantLabel: {
    type: String,
    default: 'AI 助手',
  },
  isGenerating: {
    type: Boolean,
    default: false,
  },
})

marked.setOptions({
  breaks: true,
  gfm: true,
})

const userInitial = computed(() => props.userLabel?.charAt(0) || 'U')
const roleLabel = computed(() => (props.message.role === 'user' ? props.userLabel : props.assistantLabel))
const internalBlocks = computed(() => getInternalBlocks(props.message))
const thinkingBlocks = computed(() => internalBlocks.value.filter(block => block.type === 'thinking'))
const toolBlocks = computed(() => internalBlocks.value.filter(block => block.type === 'tool_use' || block.type === 'tool_result'))
const textBlocks = computed(() => {
  const blocks = getTextBlocks(props.message)
  if (blocks.length > 0) return blocks
  if (props.message.role === 'assistant' && props.message.content) {
    return [{ type: 'text', text: props.message.content }]
  }
  return []
})

function renderMarkdown(text) {
  if (!text) return ''
  return marked.parse(text)
}
</script>

<style scoped>
.message-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  min-width: 0;
}

.message-row.user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 36px;
  height: 36px;
  min-width: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
  flex-shrink: 0;
}

.message-row.user .message-avatar {
  background: #e0ecff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}

.message-row.assistant .message-avatar {
  background: #f8fafc;
  border: 1px solid var(--color-border);
  color: var(--color-text-sub);
}

.message-content {
  flex: 1 1 auto;
  width: min(100%, 760px);
  max-width: min(760px, 100%);
  min-width: 0;
}

.message-role {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-sub);
  margin-bottom: 6px;
}

.message-row.user .message-role {
  text-align: right;
}

.assistant-blocks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.message-text {
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
  overflow-wrap: anywhere;
  max-width: 100%;
  min-width: 0;
}

.user-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message-row.user .message-content {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.message-row.user .message-text {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}

.message-row.assistant .message-text {
  background: #f8fafc;
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
}

:root[data-theme='dark'] .message-row.user .message-avatar {
  background: linear-gradient(135deg, rgba(226, 238, 255, 0.96), rgba(205, 224, 255, 0.9));
  border-color: rgba(147, 197, 253, 0.55);
  color: #2563eb;
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.2);
}

:root[data-theme='dark'] .message-row.assistant .message-avatar {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(30, 41, 59, 0.9));
  border-color: rgba(100, 116, 139, 0.45);
  color: #dbeafe;
}

:root[data-theme='dark'] .message-role {
  color: rgba(226, 232, 240, 0.78);
}

:root[data-theme='dark'] .message-text--user {
  background: linear-gradient(135deg, rgba(241, 245, 249, 0.98), rgba(219, 234, 254, 0.96));
  border-color: rgba(147, 197, 253, 0.65);
  color: #1d4ed8;
  box-shadow: 0 18px 34px rgba(15, 23, 42, 0.18);
}

:root[data-theme='dark'] .message-text--assistant {
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.94), rgba(30, 41, 59, 0.94));
  border-color: rgba(96, 165, 250, 0.22);
  color: #e2e8f0;
  box-shadow: 0 18px 32px rgba(2, 6, 23, 0.28);
}

:root[data-theme='dark'] .message-text--assistant :deep(h1),
:root[data-theme='dark'] .message-text--assistant :deep(h2),
:root[data-theme='dark'] .message-text--assistant :deep(h3),
:root[data-theme='dark'] .message-text--assistant :deep(h4),
:root[data-theme='dark'] .message-text--assistant :deep(p),
:root[data-theme='dark'] .message-text--assistant :deep(li),
:root[data-theme='dark'] .message-text--assistant :deep(td),
:root[data-theme='dark'] .message-text--assistant :deep(th) {
  color: #e2e8f0;
}

:root[data-theme='dark'] .message-text--assistant :deep(code) {
  background: rgba(59, 130, 246, 0.18);
  color: #dbeafe;
}

:root[data-theme='dark'] .message-text--assistant :deep(pre) {
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(96, 165, 250, 0.14);
}

:root[data-theme='dark'] .message-text--assistant :deep(blockquote) {
  color: rgba(191, 219, 254, 0.88);
  border-left-color: rgba(96, 165, 250, 0.72);
}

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
  background: rgba(15, 23, 42, 0.06);
  padding: 12px 16px;
  border-radius: 8px;
  overflow-x: auto;
  max-width: 100%;
  margin: 12px 0;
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
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
  margin: 12px 0;
  width: 100%;
  max-width: 100%;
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

@media (max-width: 768px) {
  .message-content {
    width: min(100%, 85%);
    max-width: 85%;
  }

  .message-text {
    padding: 10px 14px;
    font-size: 15px;
  }
}

@media (max-width: 480px) {
  .message-content {
    width: min(100%, 90%);
    max-width: 90%;
  }
}
</style>
