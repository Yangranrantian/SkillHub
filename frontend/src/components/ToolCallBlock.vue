<template>
  <div class="tool-block" :class="variantClass">
    <button class="tool-toggle" type="button" @click="isExpanded = !isExpanded">
      <div class="tool-toggle-main">
        <div class="tool-header">
          <span class="tool-badge">{{ badgeLabel }}</span>
          <strong class="tool-name">{{ block.name || fallbackName }}</strong>
        </div>
        <div class="tool-preview">{{ previewText }}</div>
      </div>
      <span class="tool-arrow" :class="{ expanded: isExpanded }">⌄</span>
    </button>
    <pre v-if="isExpanded && bodyText" class="tool-body">{{ bodyText }}</pre>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  block: {
    type: Object,
    required: true,
  },
})

const isExpanded = ref(false)
const fallbackName = computed(() => (props.block?.type === 'tool_result' ? '工具返回' : '工具'))
const variantClass = computed(() => (
  props.block?.type === 'tool_result' ? 'tool-result' : 'tool-use'
))
const badgeLabel = computed(() => (
  props.block?.type === 'tool_result' ? '工具结果' : '工具调用'
))
const bodyText = computed(() => {
  if (props.block?.type === 'tool_result') {
    return props.block?.content || ''
  }
  const input = props.block?.input
  if (input == null) {
    return ''
  }
  try {
    return JSON.stringify(input, null, 2)
  } catch {
    return String(input)
  }
})
const previewText = computed(() => {
  const normalized = (bodyText.value || '').replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return props.block?.type === 'tool_result' ? '展开查看工具返回内容' : '展开查看工具调用参数'
  }
  return normalized.length > 96 ? `${normalized.slice(0, 96)}...` : normalized
})
</script>

<style scoped>
.tool-block {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}

.tool-use {
  background: linear-gradient(135deg, rgba(239, 246, 255, 0.96), rgba(248, 250, 252, 0.96));
}

.tool-result {
  background: linear-gradient(135deg, rgba(240, 253, 244, 0.96), rgba(248, 250, 252, 0.96));
}

.tool-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tool-toggle {
  width: 100%;
  border: none;
  background: transparent;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  text-align: left;
}

.tool-toggle-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tool-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.tool-use .tool-badge {
  background: rgba(14, 165, 233, 0.12);
  color: #0369a1;
}

.tool-result .tool-badge {
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
}

.tool-name {
  color: #0f172a;
  font-size: 13px;
}

.tool-preview {
  color: #475569;
  font-size: 13px;
  line-height: 1.55;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tool-arrow {
  flex-shrink: 0;
  color: #64748b;
  font-size: 18px;
  transition: transform 0.2s ease;
}

.tool-arrow.expanded {
  transform: rotate(180deg);
}

.tool-body {
  margin: 0;
  padding: 0 14px 14px;
  border-radius: 10px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  white-space: pre-wrap;
  word-break: break-word;
  overflow-x: auto;
  max-width: 100%;
  color: #334155;
  font-size: 12px;
  line-height: 1.6;
  font-family: var(--font-mono);
}

.tool-body::before {
  content: '';
  display: block;
  height: 10px;
}

.tool-body {
  background: transparent;
}

:root[data-theme='dark'] .tool-block {
  border-color: rgba(96, 165, 250, 0.18);
  box-shadow: 0 16px 30px rgba(2, 6, 23, 0.2);
}

:root[data-theme='dark'] .tool-use {
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.94), rgba(30, 41, 59, 0.94));
}

:root[data-theme='dark'] .tool-result {
  background: linear-gradient(180deg, rgba(6, 78, 59, 0.22), rgba(15, 23, 42, 0.94));
}

:root[data-theme='dark'] .tool-use .tool-badge {
  background: rgba(14, 165, 233, 0.18);
  color: #7dd3fc;
}

:root[data-theme='dark'] .tool-result .tool-badge {
  background: rgba(16, 185, 129, 0.18);
  color: #86efac;
}

:root[data-theme='dark'] .tool-name {
  color: #e2e8f0;
}

:root[data-theme='dark'] .tool-preview {
  color: rgba(226, 232, 240, 0.88);
}

:root[data-theme='dark'] .tool-arrow {
  color: rgba(191, 219, 254, 0.78);
}

:root[data-theme='dark'] .tool-body {
  border-top-color: rgba(96, 165, 250, 0.16);
  color: #dbeafe;
}
</style>
