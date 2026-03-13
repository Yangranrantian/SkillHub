<template>
  <div class="thinking-block" :class="{ expanded: isExpanded }">
    <button class="thinking-toggle" type="button" @click="isExpanded = !isExpanded">
      <div class="thinking-toggle-main">
        <span class="thinking-badge">{{ badgeLabel }}</span>
        <span class="thinking-preview">{{ previewText }}</span>
      </div>
      <span class="thinking-arrow" :class="{ expanded: isExpanded }">⌄</span>
    </button>
    <div v-if="isExpanded" class="thinking-panel">
      <pre>{{ text }}</pre>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  text: {
    type: String,
    default: '',
  },
  active: {
    type: Boolean,
    default: false,
  },
})

const isExpanded = ref(false)

watch(
  () => props.active,
  (active) => {
    if (active && !props.text) {
      isExpanded.value = false
    }
  }
)

const badgeLabel = computed(() => (props.active ? '思考中' : '思考过程'))
const previewText = computed(() => {
  const normalized = (props.text || '').replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return props.active ? 'AI 正在整理推理过程...' : '展开查看本轮推理细节'
  }
  return normalized.length > 72 ? `${normalized.slice(0, 72)}...` : normalized
})
</script>

<style scoped>
.thinking-block {
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 12px;
  background:
    linear-gradient(135deg, rgba(224, 231, 255, 0.72), rgba(248, 250, 252, 0.96));
  backdrop-filter: blur(8px);
  overflow: hidden;
}

.thinking-toggle {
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

.thinking-toggle-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.thinking-badge {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.thinking-preview {
  color: #475569;
  font-size: 13px;
  line-height: 1.55;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.thinking-arrow {
  flex-shrink: 0;
  color: #64748b;
  font-size: 18px;
  transition: transform 0.2s ease;
}

.thinking-arrow.expanded {
  transform: rotate(180deg);
}

.thinking-panel {
  border-top: 1px solid rgba(148, 163, 184, 0.24);
  padding: 0 14px 14px;
}

.thinking-panel pre {
  margin: 0;
  max-height: 220px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
  line-height: 1.65;
  color: #334155;
  font-family: var(--font-mono);
}

:root[data-theme='dark'] .thinking-block {
  border-color: rgba(96, 165, 250, 0.24);
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.94), rgba(15, 23, 42, 0.94));
  box-shadow: 0 16px 30px rgba(2, 6, 23, 0.22);
}

:root[data-theme='dark'] .thinking-badge {
  background: rgba(59, 130, 246, 0.18);
  color: #bfdbfe;
}

:root[data-theme='dark'] .thinking-preview {
  color: rgba(226, 232, 240, 0.9);
}

:root[data-theme='dark'] .thinking-arrow {
  color: rgba(191, 219, 254, 0.78);
}

:root[data-theme='dark'] .thinking-panel {
  border-top-color: rgba(96, 165, 250, 0.18);
}

:root[data-theme='dark'] .thinking-panel pre {
  color: #dbeafe;
}
</style>
