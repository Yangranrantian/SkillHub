<template>
  <div
    v-if="variant === 'cards'"
    class="table-skeleton table-skeleton--cards"
    :style="cardShellStyle"
    aria-live="polite"
  >
    <div v-for="row in rows" :key="`card-${row}`" class="card-skeleton">
      <div class="card-skeleton__head">
        <span class="skeleton card-skeleton__icon"></span>
        <span class="skeleton card-skeleton__chip"></span>
      </div>
      <div class="card-skeleton__title">
        <span class="skeleton skeleton--line-lg"></span>
        <span class="skeleton skeleton--line-md"></span>
      </div>
      <div class="card-skeleton__body">
        <span class="skeleton skeleton--line-xl"></span>
        <span class="skeleton skeleton--line-xl"></span>
        <span class="skeleton skeleton--line-lg"></span>
      </div>
      <div class="card-skeleton__footer">
        <span class="skeleton skeleton--btn"></span>
        <span class="skeleton skeleton--btn"></span>
        <span class="skeleton skeleton--btn"></span>
      </div>
    </div>
  </div>
  <div v-else class="table-skeleton" :style="shellStyle" aria-live="polite">
    <div class="table-skeleton__head" :style="gridStyle">
      <span
        v-for="(column, index) in normalizedColumns"
        :key="`head-${index}`"
        class="skeleton skeleton--head"
        :class="{ 'skeleton--checkbox': index === 0 }"
      ></span>
    </div>
    <div
      v-for="row in rows"
      :key="`row-${row}`"
      class="table-skeleton__row"
      :style="gridStyle"
    >
      <span
        v-for="(column, index) in normalizedColumns"
        :key="`row-${row}-col-${index}`"
        class="skeleton"
        :class="cellClass(index)"
      ></span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'table',
  },
  columns: {
    type: Array,
    default: () => ['48px', '140px', '140px', '140px', '220px', '260px', '220px', '320px'],
  },
  rows: {
    type: Number,
    default: 5,
  },
  minWidth: {
    type: Number,
    default: 0,
  },
  cardMinWidth: {
    type: Number,
    default: 280,
  },
})

const normalizedColumns = computed(() => props.columns.filter((col) => Boolean(col)))
const gridStyle = computed(() => ({ gridTemplateColumns: normalizedColumns.value.join(' ') }))
const shellStyle = computed(() => (props.minWidth ? { minWidth: `${props.minWidth}px` } : {}))
const cardShellStyle = computed(() => ({
  '--card-min-width': `${props.cardMinWidth}px`,
}))

function cellClass(index) {
  if (index === 0) return 'skeleton--checkbox'
  if (index === normalizedColumns.value.length - 1) return 'skeleton--cell-xl'
  if (index >= 4 && index <= 5) return 'skeleton--cell-lg'
  if (index % 3 === 0) return 'skeleton--cell-sm'
  return 'skeleton--cell'
}
</script>

<style scoped>
.table-skeleton {
  display: grid;
  gap: 10px;
  padding: 10px 12px;
}

.table-skeleton--cards {
  gap: 14px;
  padding: 0;
  grid-template-columns: repeat(auto-fill, minmax(var(--card-min-width), 1fr));
  align-items: stretch;
  grid-column: 1 / -1;
  min-width: 0;
}

.table-skeleton__head,
.table-skeleton__row {
  display: grid;
  gap: 12px;
  align-items: center;
}

.table-skeleton__head {
  padding: 0 6px 8px;
  border-bottom: 1px solid var(--color-border);
}

.table-skeleton__row {
  padding: 10px 6px;
  border-bottom: 1px solid var(--color-border);
}

.table-skeleton__row:last-child {
  border-bottom: none;
}

.skeleton {
  display: block;
  width: 100%;
  border-radius: 8px;
  background: linear-gradient(
    90deg,
    var(--color-panel-strong) 0%,
    rgba(148, 163, 184, 0.28) 50%,
    var(--color-panel-strong) 100%
  );
  background-size: 220% 100%;
  animation: tableSkeletonShimmer 1.4s ease-in-out infinite;
}

.skeleton--head,
.skeleton--cell,
.skeleton--cell-sm,
.skeleton--cell-lg,
.skeleton--cell-xl {
  height: 14px;
}

.skeleton--checkbox {
  width: 18px;
  height: 18px;
  border-radius: 5px;
}

.skeleton--cell-sm {
  width: 72%;
}

.skeleton--cell-lg {
  width: 88%;
}

.skeleton--cell-xl {
  width: 94%;
}

.card-skeleton {
  display: grid;
  grid-template-rows: auto auto auto auto;
  gap: 10px;
  padding: 12px;
  min-height: 240px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-panel);
  min-width: 0;
}

.card-skeleton__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.card-skeleton__icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
}

.card-skeleton__chip {
  width: 92px;
  height: 28px;
  border-radius: 10px;
}

.card-skeleton__title {
  display: grid;
  gap: 8px;
}

.card-skeleton__body {
  display: grid;
  gap: 8px;
  align-content: start;
  min-height: 0;
}

.card-skeleton__footer {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 6px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}

.skeleton--line-md {
  width: 62%;
  height: 14px;
}

.skeleton--line-lg {
  width: 78%;
  height: 14px;
}

.skeleton--line-xl {
  width: 94%;
  height: 14px;
}

.skeleton--btn {
  height: 34px;
  border-radius: 10px;
}

@keyframes tableSkeletonShimmer {
  0% {
    background-position: 100% 0;
  }

  100% {
    background-position: -100% 0;
  }
}
</style>
