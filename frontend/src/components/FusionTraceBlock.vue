<template>
  <div class="fusion-trace-block" :class="variantClass">
    <button
      v-if="collapsible"
      class="fusion-trace-block__toggle"
      type="button"
      @click="isExpanded = !isExpanded"
    >
      <div class="fusion-trace-block__header">
        <span class="fusion-trace-block__badge">{{ badgeLabel }}</span>
        <strong class="fusion-trace-block__title">{{ block.title || fallbackTitle }}</strong>
      </div>
      <div class="fusion-trace-block__preview">{{ previewText }}</div>
      <span class="fusion-trace-block__arrow" :class="{ expanded: isExpanded }">⌄</span>
    </button>
    <div v-else class="fusion-trace-block__static">
      <div class="fusion-trace-block__header">
        <span class="fusion-trace-block__badge">{{ badgeLabel }}</span>
        <strong class="fusion-trace-block__title">{{ block.title || fallbackTitle }}</strong>
      </div>
      <div class="fusion-trace-block__content">{{ block.content }}</div>
    </div>
    <div v-if="collapsible && isExpanded" class="fusion-trace-block__content fusion-trace-block__content--expanded">
      {{ block.content }}
    </div>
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

const isExpanded = ref(props.block?.type !== 'thinking')

const collapsible = computed(() => ['thinking', 'result', 'error'].includes(props.block?.type))
const fallbackTitle = computed(() => {
  const labels = {
    status: '阶段状态',
    thinking: '模型思考',
    result: '最终结果',
    error: '错误信息',
  }
  return labels[props.block?.type] || '分析轨迹'
})
const badgeLabel = computed(() => {
  const labels = {
    status: '状态',
    thinking: '思考过程',
    result: '结果',
    error: '错误',
  }
  return labels[props.block?.type] || '轨迹'
})
const variantClass = computed(() => `fusion-trace-block--${props.block?.type || 'status'}`)
const previewText = computed(() => {
  const normalized = String(props.block?.content || '').replace(/\s+/g, ' ').trim()
  if (!normalized) return '展开查看详情'
  return normalized.length > 96 ? `${normalized.slice(0, 96)}...` : normalized
})
</script>

<style scoped>
.fusion-trace-block {
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 16px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.82);
}

.fusion-trace-block__toggle,
.fusion-trace-block__static {
  width: 100%;
  border: none;
  background: transparent;
  padding: 14px 16px;
  display: grid;
  gap: 8px;
  text-align: left;
}

.fusion-trace-block__toggle {
  cursor: pointer;
  position: relative;
}

.fusion-trace-block__header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.fusion-trace-block__badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.fusion-trace-block__title {
  color: var(--color-text);
  font-size: 14px;
}

.fusion-trace-block__preview,
.fusion-trace-block__content {
  color: var(--color-text-sub);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.fusion-trace-block__content--expanded {
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  padding: 0 16px 16px;
}

.fusion-trace-block__arrow {
  position: absolute;
  top: 18px;
  right: 16px;
  color: var(--color-text-sub);
  font-size: 18px;
  transition: transform 0.2s ease;
}

.fusion-trace-block__arrow.expanded {
  transform: rotate(180deg);
}

.fusion-trace-block--status {
  background: linear-gradient(135deg, rgba(224, 231, 255, 0.46), rgba(255, 255, 255, 0.9));
}

.fusion-trace-block--thinking {
  background: linear-gradient(135deg, rgba(219, 234, 254, 0.82), rgba(255, 255, 255, 0.92));
}

.fusion-trace-block--result {
  background: linear-gradient(135deg, rgba(220, 252, 231, 0.78), rgba(255, 255, 255, 0.92));
}

.fusion-trace-block--error {
  background: linear-gradient(135deg, rgba(254, 226, 226, 0.82), rgba(255, 255, 255, 0.92));
}

.fusion-trace-block--status .fusion-trace-block__badge {
  background: rgba(79, 70, 229, 0.12);
  color: #4338ca;
}

.fusion-trace-block--thinking .fusion-trace-block__badge {
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
}

.fusion-trace-block--result .fusion-trace-block__badge {
  background: rgba(5, 150, 105, 0.12);
  color: #047857;
}

.fusion-trace-block--error .fusion-trace-block__badge {
  background: rgba(220, 38, 38, 0.12);
  color: #b91c1c;
}

:root[data-theme='dark'] .fusion-trace-block {
  border-color: rgba(96, 165, 250, 0.18);
  background: rgba(15, 23, 42, 0.92);
}

:root[data-theme='dark'] .fusion-trace-block__title {
  color: #e2e8f0;
}

:root[data-theme='dark'] .fusion-trace-block__preview,
:root[data-theme='dark'] .fusion-trace-block__content,
:root[data-theme='dark'] .fusion-trace-block__arrow {
  color: rgba(226, 232, 240, 0.84);
}

:root[data-theme='dark'] .fusion-trace-block__content--expanded {
  border-top-color: rgba(96, 165, 250, 0.16);
}
</style>
