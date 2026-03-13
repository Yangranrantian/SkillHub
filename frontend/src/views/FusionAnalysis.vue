<template>
  <div class="fusion-page">
    <section class="hero-shell">
      <div class="hero-copy">
        <p class="eyebrow">Fusion Foundry</p>
        <h2>融合分析</h2>
        <p>
          从项目级 Skill 中选择两个来源能力，运行融合分析并生成新的组织级候选 Skill。
          历史记录支持单独查看，不会覆盖当前会话的分析结果或已选来源。
        </p>

        <div class="hero-metrics">
          <div class="hero-metric">
            <span>当前来源槽位</span>
            <strong>{{ selectedSkills.length }}/3</strong>
          </div>
          <div class="hero-metric">
            <span>候选总数</span>
            <strong>{{ personalSkills.length }}</strong>
          </div>
          <div class="hero-metric">
            <span>融合状态</span>
            <strong>{{ chamberStatus }}</strong>
          </div>
        </div>
      </div>

      <div class="hero-track">
          <div class="track-node active">项目 Skill</div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ active: selectedSkills.length === 2, accent: analyzing || analysisResult }">
          融合分析
        </div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ success: !!generatedSkill }">候选 Skill</div>
      </div>
    </section>

    <section class="workspace-grid">
      <article class="panel">
        <div class="panel-header">
          <div>
            <p class="panel-kicker">Source Bay</p>
            <h3>来源 Skill</h3>
            <p>请选择 2 到 3 个项目级 Skill 作为融合来源。</p>
          </div>
          <span class="counter">{{ selectedSkills.length }}/3 已选</span>
        </div>

        <div class="source-meter">
          <span>来源占用</span>
          <div class="source-meter__track">
            <div class="source-meter__fill" :style="{ width: `${selectionPercent}%` }"></div>
          </div>
        </div>

                <el-input v-model="searchText" placeholder="搜索项目级 Skill" clearable />

        <div class="skill-list" v-loading="loadingSkills">
          <button
            v-for="skill in filteredSkills"
            :key="skill.id"
            class="skill-option"
            :class="{ selected: isSelected(skill.id), disabled: !isSelected(skill.id) && selectedSkills.length >= MAX_SOURCE_SKILLS }"
            @click="toggleSkill(skill)"
          >
            <div class="skill-option__content">
              <div class="skill-option__title-row">
                <div class="skill-option__title">{{ skill.title }}</div>
                <span v-if="isSelected(skill.id)" class="slot-badge">已接入</span>
              </div>
              <div class="skill-option__desc">{{ skill.description || '暂无描述' }}</div>
              <div class="skill-option__tags">
                <span v-for="tag in (skill.tags || []).slice(0, 3)" :key="tag">{{ tag }}</span>
              </div>
            </div>
            <div class="signal-dot"></div>
          </button>
                <div v-if="!loadingSkills && filteredSkills.length === 0" class="empty-hint">没有匹配的项目级 Skill。</div>
        </div>
      </article>

      <article class="panel">
        <div class="panel-header align-start">
          <div>
            <p class="panel-kicker">Fusion Chamber</p>
            <h3>融合输出</h3>
            <p>当前会话的分析结果、生成入口和历史记录入口都集中在这里。</p>
          </div>

          <div class="panel-actions">
            <el-button
              class="panel-action"
              type="primary"
              :disabled="selectedSkills.length < 2 || selectedSkills.length > MAX_SOURCE_SKILLS"
              :loading="analyzing"
              @click="startAnalysis"
            >
              {{ analyzing ? '分析中...' : '开始融合分析' }}
            </el-button>
            <el-button class="history-trigger" @click="openHistoryDialog">历史记录</el-button>
          </div>
        </div>

        <div class="chamber-shell">
          <div v-if="selectedSkills.length" class="selected-bar">
            <span class="selected-bar__label">已接入来源能力</span>
            <div class="selected-tags">
              <span v-for="skill in selectedSkills" :key="skill.id">{{ skill.title }}</span>
            </div>
          </div>

          <div v-if="analyzing" class="state-card center-state">
            <div class="trace-live-header">
              <div class="spinner-shell">
                <div class="spinner-ring"></div>
                <div class="spinner-core"></div>
              </div>
              <div>
                <h4>融合引擎运行中</h4>
                <p>正在汇总来源 Skill、构造提示词，并持续写入分析轨迹。</p>
              </div>
            </div>
            <div class="trace-live-list">
              <FusionTraceBlock
                v-for="block in analysisTrace"
                :key="block.id || `${block.type}-${block.content}`"
                :block="block"
              />
              <p v-if="!analysisTrace.length" class="timeout-hint">分析可能需要 1-2 分钟，正在等待第一条轨迹。</p>
            </div>
          </div>

          <div v-else-if="analysisResult" class="result-stack">
            <div v-if="analysisTrace.length" class="trace-live-list trace-live-list--completed">
              <FusionTraceBlock
                v-for="block in analysisTrace"
                :key="block.id || `${block.type}-${block.content}`"
                :block="block"
              />
            </div>

            <div class="state-card success-card">
              <div class="state-chip">分析完成</div>
              <div class="result-content" v-html="renderedResult"></div>
            </div>

            <div class="generate-card">
              <div class="generate-card__copy">
                <h4>一键生成 Skill</h4>
                <p>生成动作只基于当前会话结果，浏览历史记录不会改写当前结果。</p>
              </div>
              <div class="launch-column">
                <div class="launch-pill">当前结果可直接生成新的组织级候选 Skill</div>
                <el-button type="primary" size="large" @click="prepareGeneratedSkill">一键生成 Skill</el-button>
              </div>
            </div>
          </div>

          <div v-else-if="analysisError" class="state-card error-card">
            <h4>分析失败</h4>
            <p>{{ analysisError }}</p>
            <el-button @click="startAnalysis">重试</el-button>
          </div>

          <div v-else class="state-card empty-card">
            <div class="placeholder-grid">
                  <div class="placeholder-tile">接入多个项目级 Skill</div>
              <div class="placeholder-tile">运行融合分析</div>
              <div class="placeholder-tile">生成组织级候选 Skill</div>
            </div>
            <h4>等待开始</h4>
            <p>选择两个来源 Skill 后开始分析，系统会保留当前会话状态，供你继续生成候选 Skill。</p>
          </div>
        </div>
      </article>
    </section>

    <el-dialog v-model="showGenerateDialog" title="生成组织级 Skill" width="560px">
      <div class="dialog-grid">
        <div>
          <label>Skill 名称</label>
          <el-input v-model="generateForm.title" placeholder="例如：沙箱化运维融合 Skill" />
        </div>
        <div>
          <label>描述</label>
          <el-input v-model="generateForm.description" type="textarea" :rows="4" placeholder="补充新 Skill 的定位和价值" />
        </div>
        <div>
          <label>标签</label>
          <el-select
            v-model="generateForm.tags"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="输入标签后回车确认"
            style="width: 100%"
          />
        </div>
        <div>
          <label>业务类型</label>
          <el-select v-model="generateForm.businessType" placeholder="请选择业务类型" style="width: 100%">
            <el-option
              v-for="type in BUSINESS_TYPE_OPTIONS"
              :key="type"
              :label="type"
              :value="type"
            />
          </el-select>
        </div>
      </div>
      <template #footer>
        <el-button @click="showGenerateDialog = false">取消</el-button>
        <el-button type="primary" :loading="generating" :disabled="!generateForm.title.trim()" @click="generateSkill">
          确认生成
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showSuccessDialog" title="已生成沙箱候选 Skill" width="500px" :close-on-click-modal="false">
      <div class="success-dialog">
        <div class="success-orb"></div>
        <h3>{{ generatedSkill?.title }}</h3>
        <p>新 Skill 已经进入沙箱环境，当前状态如下：</p>
        <div class="status-row">
          <span class="badge badge--sandbox">沙箱环境</span>
          <span class="badge badge--unverified">未验证</span>
          <span class="badge badge--unregistered">未注册</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="showSuccessDialog = false">稍后再看</el-button>
        <el-button type="primary" @click="goToSandbox">前往沙箱验证</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showHistoryDialog" title="融合历史记录" width="960px">
      <div class="history-shell">
        <div class="history-table">
          <div v-if="historyError" class="history-state history-state--error">{{ historyError }}</div>
          <div v-else-if="!histories.length" class="history-state">暂无融合历史记录</div>

          <div
            v-for="history in histories"
            :key="history.id"
            class="history-record-shell"
          >
            <div
              class="history-record"
              :class="{ active: selectedHistory?.id === history.id }"
            >
              <div class="history-record__layout">
                <button
                  class="history-record__button"
                  type="button"
                  @click="selectHistory(history)"
                >
                  <div class="history-record__head">
                    <strong>#{{ history.id }}</strong>
                  </div>
                  <div class="history-record__skills">
                    {{ (history.source_skill_titles || []).join(' + ') || '未命名来源 Skill' }}
                  </div>
                  <div class="history-record__meta">
                    <span>创建人：{{ history.created_by }}</span>
                    <span class="history-record__link">查看结果</span>
                  </div>
                </button>
                <div class="history-record__actions">
                  <span class="history-badge" :class="historyStatusClass(history.analysis_status)">
                    {{ historyStatusLabel(history.analysis_status) }}
                  </span>
                  <button
                    class="history-delete"
                    type="button"
                    :disabled="isHistoryDeleting(history.id)"
                    :aria-label="`删除融合历史 #${history.id}`"
                    @click.stop.prevent="deleteHistory(history)"
                  >删除</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="history-detail">
          <template v-if="selectedHistory">
            <div class="history-detail__header">
              <div>
                <p class="panel-kicker">History Detail</p>
                <h4>{{ (selectedHistory.source_skill_titles || []).join(' + ') || `记录 #${selectedHistory.id}` }}</h4>
              </div>
              <span class="history-badge" :class="historyStatusClass(selectedHistory.analysis_status)">
                {{ historyStatusLabel(selectedHistory.analysis_status) }}
              </span>
            </div>

            <div class="history-detail__meta">
              <span>创建人：{{ selectedHistory.created_by }}</span>
              <span>生成 Skill：{{ selectedHistory.generated_skill_title || '未生成' }}</span>
            </div>

            <div v-if="selectedHistory.analysis_trace?.length" class="history-detail__section">
              <label>分析轨迹</label>
              <div class="history-trace-list">
                <FusionTraceBlock
                  v-for="block in selectedHistory.analysis_trace"
                  :key="block.id || `${block.type}-${block.content}`"
                  :block="block"
                />
              </div>
            </div>

            <div class="history-detail__section">
              <label>分析结果</label>
              <div class="history-result">{{ selectedHistory.analysis_result || '暂无分析结果' }}</div>
            </div>

            <div v-if="selectedHistory.error_message" class="history-detail__section">
              <label>错误信息</label>
              <div class="history-error">{{ selectedHistory.error_message }}</div>
            </div>
          </template>
          <div v-else class="history-state">请选择左侧历史记录查看详情</div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import FusionTraceBlock from '@/components/FusionTraceBlock.vue'
import { useFusionStore } from '@/stores/modules/fusion'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()
const fusionStore = useFusionStore()

const generating = ref(false)
const searchText = ref('')
const showGenerateDialog = ref(false)
const showSuccessDialog = ref(false)
const showHistoryDialog = ref(false)
const deletingHistoryIds = ref([])
const MIN_SOURCE_SKILLS = 2
const MAX_SOURCE_SKILLS = 3
const generateForm = ref({
  title: '',
  description: '',
  tags: [],
  businessType: '集群集成交付',
})

const BUSINESS_TYPE_OPTIONS = ['集群集成交付', '迁移调优']

const {
  loadingSkills,
  analyzing,
  personalSkills,
  selectedSkills,
  analysisResult,
  analysisError,
  analysisTrace,
  generatedSkill,
  histories,
  historyError,
  selectedHistory,
} = storeToRefs(fusionStore)

const filteredSkills = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return personalSkills.value.filter((skill) => {
    if (!keyword) return true
    return (
      skill.title.toLowerCase().includes(keyword) ||
      (skill.description || '').toLowerCase().includes(keyword) ||
      (skill.tags || []).some((tag) => tag.toLowerCase().includes(keyword))
    )
  })
})

const selectionPercent = computed(() => (selectedSkills.value.length / MAX_SOURCE_SKILLS) * 100)

const chamberStatus = computed(() => {
  if (generatedSkill.value) return '已生成'
  if (analysisResult.value) return '已完成'
  if (analyzing.value) return '分析中'
  if (selectedSkills.value.length >= MIN_SOURCE_SKILLS) return '待触发'
  return '待接入'
})

const renderedResult = computed(() => {
  return (analysisResult.value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^###\s+(.+)$/gm, '<h4>$1</h4>')
    .replace(/^##\s+(.+)$/gm, '<h3>$1</h3>')
    .replace(/^#\s+(.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>')
})

function isSelected(id) {
  return fusionStore.isSelected(id)
}

function toggleSkill(skill) {
  fusionStore.toggleSkill(skill, MAX_SOURCE_SKILLS)
}

async function selectHistory(history) {
  try {
    await fusionStore.selectHistory(history)
  } catch (error) {
    ElMessage.error(error.message || '加载融合历史详情失败')
  }
}

function isHistoryDeleting(historyId) {
  return deletingHistoryIds.value.includes(historyId)
}

async function deleteHistory(history) {
  if (!history?.id || isHistoryDeleting(history.id)) return
  deletingHistoryIds.value = [...deletingHistoryIds.value, history.id]
  try {
    await fusionStore.deleteHistory(history.id)
  } catch (error) {
    ElMessage.error(error.message || '删除融合历史失败')
  } finally {
    deletingHistoryIds.value = deletingHistoryIds.value.filter((id) => id !== history.id)
  }
}

function historyStatusLabel(status) {
  return fusionStore.getHistoryStatusLabel(status)
}

function historyStatusClass(status) {
  return `history-badge--${status || 'unknown'}`
}

function stripYamlScalarQuotes(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1).trim()
  }
  return text
}

function parseFusionFrontmatter(markdownText) {
  const source = String(markdownText || '').trim()
  if (!source) {
    return { title: '', description: '' }
  }

  const frontmatterMatch = source.match(/---\s*\r?\n([\s\S]*?)\r?\n---/)
  const scope = frontmatterMatch?.[1] || source
  const nameMatch = scope.match(/^\s*name\s*[:：]\s*(.+)\s*$/im)
  const descriptionMatch = scope.match(/^\s*description\s*[:：]\s*(.+)\s*$/im)

  return {
    title: stripYamlScalarQuotes(nameMatch?.[1]),
    description: stripYamlScalarQuotes(descriptionMatch?.[1]),
  }
}

async function loadPersonalSkills() {
  try {
    await fusionStore.loadPersonalSkills()
    if (fusionStore.currentHistoryId && fusionStore.analyzing) {
      await fusionStore.refreshHistoryDetail(fusionStore.currentHistoryId)
      fusionStore.startHistoryPolling(fusionStore.currentHistoryId)
    }
  } catch (error) {
    ElMessage.error(error.message || '加载项目 Skill 失败')
  }
}

async function startAnalysis() {
  if (selectedSkills.value.length < MIN_SOURCE_SKILLS || selectedSkills.value.length > MAX_SOURCE_SKILLS) {
    ElMessage.warning('请选择 2 到 3 个项目级 Skill')
    return
  }

  try {
    await fusionStore.startAnalysis(MIN_SOURCE_SKILLS, MAX_SOURCE_SKILLS)
  } catch (error) {
    // The store already tracks the page-facing error state.
  }
}

async function openHistoryDialog() {
  showHistoryDialog.value = true
  historyError.value = ''

  try {
    await fusionStore.loadHistories()
  } catch (error) {
    historyError.value = error.message || '加载历史记录失败'
    ElMessage.error(error.message || '加载融合历史失败')
  }
}

function prepareGeneratedSkill() {
  const fallbackTitle = `融合候选 Skill - ${selectedSkills.value.map((skill) => skill.title).join(' + ')}`
  const fallbackDescription =
    selectedSkills.value.map((skill) => skill.description).filter(Boolean).join('；') ||
    '由融合分析自动生成的组织级候选 Skill。'
  const parsed = parseFusionFrontmatter(analysisResult.value)

  generateForm.value = {
    title: parsed.title || fallbackTitle,
    description: parsed.description || fallbackDescription,
    tags: [...new Set(selectedSkills.value.flatMap((skill) => skill.tags || []))].slice(0, 6),
    businessType: '集群集成交付',
  }
  showGenerateDialog.value = true
}

async function generateSkill() {
  generating.value = true
  try {
    await fusionStore.generateSkill({
      title: generateForm.value.title,
      description: generateForm.value.description,
      tags: generateForm.value.tags,
      skill_ids: selectedSkills.value.map((skill) => skill.id),
      uploader_id: userStore.userId,
      business_type: generateForm.value.businessType,
    })
    showGenerateDialog.value = false
    showSuccessDialog.value = true
  } catch (error) {
    ElMessage.error(error.message || '生成 Skill 失败')
  } finally {
    generating.value = false
  }
}

function goToSandbox() {
  if (!generatedSkill.value?.id) return
  router.push({ path: '/sandbox-verify', query: { skillId: String(generatedSkill.value.id) } })
  showSuccessDialog.value = false
}

onMounted(loadPersonalSkills)
onUnmounted(() => {
  fusionStore.stopHistoryPolling()
})
</script>

<style scoped>
.fusion-page {
  display: grid;
  gap: 22px;
}

.hero-shell,
.panel,
.state-card,
.generate-card,
.history-detail {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent), var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.hero-shell {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 20px;
  padding: 26px 28px;
}

.hero-shell::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(125, 107, 255, 0.08), transparent 38%);
  pointer-events: none;
}

.hero-copy {
  display: grid;
  gap: 20px;
}

.eyebrow {
  margin: 0 0 10px;
  color: var(--color-accent);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 12px;
}

.hero-shell h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 34px;
}

.hero-shell p {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.8;
  max-width: 700px;
}

.hero-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.hero-metric {
  padding: 16px;
  border-radius: 20px;
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.03);
}

.hero-metric span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
}

.hero-metric strong {
  display: block;
  margin-top: 10px;
  font-family: var(--font-display);
  font-size: 28px;
}

.hero-track {
  display: grid;
  align-content: center;
  gap: 12px;
}

.track-node {
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  color: var(--color-text-sub);
  text-align: center;
}

.track-node.active {
  color: var(--color-primary);
  box-shadow: inset 0 0 0 1px rgba(77, 141, 255, 0.14);
}

.track-node.accent {
  color: #7d6bff;
  box-shadow: inset 0 0 0 1px rgba(125, 107, 255, 0.14);
}

.track-node.success {
  color: var(--color-success);
  box-shadow: inset 0 0 0 1px rgba(48, 212, 154, 0.16);
}

.track-link {
  height: 28px;
  width: 1px;
  margin: 0 auto;
  background: linear-gradient(180deg, rgba(125, 107, 255, 0.14), rgba(50, 230, 255, 0.72));
}

.workspace-grid {
  display: grid;
  grid-template-columns: 420px 1fr;
  gap: 20px;
}

.panel {
  padding: 20px;
  display: grid;
  gap: 16px;
  min-height: 680px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.panel-header.align-start {
  align-items: flex-start;
}

.panel-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: nowrap;
  flex: 0 0 auto;
  white-space: nowrap;
}

.panel-action {
  min-width: 136px;
  height: 44px;
  padding: 0 20px;
}

.history-trigger {
  min-width: 136px;
  height: 44px;
  padding: 0 20px;
}

.panel-kicker {
  margin: 0 0 8px;
  color: var(--color-accent);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 11px;
}

.panel-header h3 {
  margin: 0;
  font-size: 24px;
}

.panel-header p {
  margin: 6px 0 0;
  color: var(--color-text-sub);
  line-height: 1.6;
}

.counter {
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(125, 107, 255, 0.12);
  color: #7d6bff;
  font-size: 12px;
}

.source-meter {
  display: grid;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.03);
}

.source-meter span {
  font-size: 12px;
  color: var(--color-text-sub);
}

.source-meter__track {
  height: 10px;
  border-radius: 999px;
  background: rgba(127, 152, 186, 0.12);
  overflow: hidden;
}

.source-meter__fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #7d6bff, var(--color-accent));
  transition: width 0.25s ease;
}

.skill-list {
  display: grid;
  gap: 12px;
  align-content: start;
  overflow: auto;
}

.skill-option {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 20px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  color: inherit;
  cursor: pointer;
  text-align: left;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.skill-option:hover,
.history-record:hover {
  transform: translateY(-2px);
}

.skill-option.selected,
.history-record.active {
  border-color: #7d6bff;
  box-shadow: 0 0 0 1px rgba(125, 107, 255, 0.12);
}

.skill-option.disabled {
  opacity: 0.45;
}

.skill-option__content {
  min-width: 0;
}

.skill-option__title-row {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.skill-option__title {
  font-weight: 600;
  font-size: 16px;
}

.slot-badge,
.state-chip,
.history-badge,
.badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.slot-badge,
.state-chip,
.history-badge--generated {
  background: rgba(125, 107, 255, 0.14);
  color: #7d6bff;
}

.skill-option__desc,
.empty-hint,
.history-record__meta,
.history-detail__meta,
.dialog-grid label,
.history-detail__section label {
  color: var(--color-text-sub);
  font-size: 13px;
}

.skill-option__desc {
  line-height: 1.6;
  margin-top: 6px;
}

.skill-option__tags,
.selected-tags,
.status-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.skill-option__tags {
  margin-top: 10px;
}

.skill-option__tags span,
.selected-tags span {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(127, 152, 186, 0.12);
}

.selected-tags span {
  background: rgba(125, 107, 255, 0.12);
  color: #7d6bff;
}

.signal-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7d6bff, var(--color-accent));
  box-shadow: 0 0 14px rgba(125, 107, 255, 0.42);
  flex-shrink: 0;
}

.chamber-shell,
.result-stack,
.dialog-grid,
.launch-column,
.history-table,
.history-detail__section {
  display: grid;
  gap: 16px;
  align-content: start;
}

.selected-bar,
.generate-card,
.history-record__head,
.history-detail__header,
.history-detail__meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.selected-bar {
  border: 1px solid var(--color-border);
  border-radius: 20px;
  padding: 16px;
  background: var(--color-panel-strong);
}

.selected-bar__label {
  color: var(--color-text-sub);
}

.center-state,
.empty-card {
  min-height: 380px;
  display: grid;
  text-align: left;
}

.empty-card {
  place-items: center;
  place-content: center;
  text-align: center;
}

.trace-live-header {
  display: flex;
  align-items: center;
  gap: 18px;
}

.trace-live-header h4 {
  margin: 0 0 6px;
}

.trace-live-header p {
  margin: 0;
  color: var(--color-text-sub);
}

.trace-live-list,
.history-trace-list {
  display: grid;
  gap: 12px;
}

.trace-live-list--completed {
  margin-bottom: 4px;
}

.timeout-hint {
  margin-top: 12px;
  font-size: 12px;
  color: var(--color-text-sub);
  opacity: 0.8;
}

.spinner-shell {
  position: relative;
  width: 92px;
  height: 92px;
  margin-bottom: 8px;
}

.spinner-ring,
.spinner-core {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.spinner-ring {
  border: 3px solid rgba(125, 107, 255, 0.18);
  border-top-color: #7d6bff;
  animation: spin 1s linear infinite;
}

.spinner-core {
  inset: 22px;
  background: radial-gradient(circle, rgba(50, 230, 255, 0.92), rgba(125, 107, 255, 0.18));
  box-shadow: 0 0 30px rgba(50, 230, 255, 0.3);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.state-card {
  padding: 28px;
}

.state-card h4,
.generate-card__copy h4,
.history-detail h4 {
  margin: 0;
  font-size: 22px;
}

.state-card p,
.generate-card__copy p,
.success-dialog p {
  margin: 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.success-card {
  background: linear-gradient(180deg, rgba(125, 107, 255, 0.08), transparent 38%), var(--color-panel);
}

.error-card {
  background: linear-gradient(180deg, rgba(217, 79, 112, 0.08), transparent 38%), var(--color-panel);
}

.result-content :deep(h2),
.result-content :deep(h3),
.result-content :deep(h4) {
  margin: 18px 0 10px;
}

.result-content :deep(code) {
  background: rgba(127, 152, 186, 0.12);
  padding: 2px 6px;
  border-radius: 6px;
}

.generate-card {
  padding: 22px 24px;
}

.launch-pill {
  padding: 10px 14px;
  border-radius: 999px;
  border: 1px solid rgba(50, 230, 255, 0.2);
  background: rgba(50, 230, 255, 0.08);
  color: var(--color-accent);
  font-size: 12px;
  text-align: center;
}

.placeholder-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

.placeholder-tile {
  padding: 14px;
  border-radius: 16px;
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--color-text-sub);
  font-size: 13px;
}

.history-shell {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 16px;
  min-height: 420px;
}

.history-record-shell {
  display: block;
}

.history-record {
  display: grid;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: 18px;
  background: var(--color-panel-strong);
  color: inherit;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.history-record__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: start;
}

.history-record__button {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.history-record__actions {
  display: grid;
  justify-items: end;
  gap: 10px;
  align-content: start;
}

.history-delete {
  min-width: 72px;
  height: 34px;
  padding: 0 14px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-panel);
  color: var(--color-text-sub);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease, background 0.2s ease;
  font-size: 13px;
  font-weight: 600;
}

.history-delete:hover {
  color: #d94f70;
  border-color: rgba(217, 79, 112, 0.32);
  background: rgba(217, 79, 112, 0.08);
  transform: translateY(-1px);
}

.history-delete:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.history-record__skills {
  font-weight: 600;
  line-height: 1.5;
}

.history-record__link {
  color: var(--color-accent);
}

.history-detail {
  padding: 20px;
  background: linear-gradient(180deg, rgba(125, 107, 255, 0.06), transparent 48%), var(--color-panel);
}

.history-result,
.history-error,
.history-state {
  border-radius: 16px;
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.03);
  padding: 14px 16px;
  color: var(--color-text-sub);
  line-height: 1.7;
  white-space: pre-wrap;
}

.history-state--error,
.history-error {
  border-color: rgba(217, 79, 112, 0.26);
  color: #d94f70;
}

.history-badge {
  background: rgba(127, 152, 186, 0.12);
  color: var(--color-text-sub);
}

.history-badge--analyzing {
  background: rgba(77, 141, 255, 0.14);
  color: var(--color-primary);
}

.history-badge--failed {
  background: rgba(217, 79, 112, 0.14);
  color: #d94f70;
}

.history-badge--completed {
  background: rgba(48, 212, 154, 0.14);
  color: var(--color-success);
}

.success-dialog {
  text-align: center;
  padding: 10px 0 4px;
}

.success-orb {
  width: 84px;
  height: 84px;
  margin: 0 auto 18px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(125, 107, 255, 0.95), rgba(50, 230, 255, 0.2));
  box-shadow: 0 0 36px rgba(125, 107, 255, 0.28);
}

.success-dialog h3 {
  margin: 0 0 10px;
  font-size: 24px;
}

.badge--sandbox,
.badge--unverified,
.badge--unregistered {
  background: rgba(255, 191, 77, 0.14);
  color: var(--color-warning);
}

@media (max-width: 1180px) {
  .hero-shell,
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .hero-metrics,
  .placeholder-grid,
  .history-shell {
    grid-template-columns: 1fr;
  }

  .history-record__layout {
    grid-template-columns: 1fr;
  }

  .history-record__actions {
    grid-auto-flow: column;
    justify-content: start;
    justify-items: start;
  }

  .generate-card,
  .selected-bar,
  .panel-header {
    flex-direction: column;
  }
}

/* Template refresh */
.hero-shell,
.panel,
.state-card,
.generate-card,
.history-detail,
.history-record,
.history-result,
.history-error,
.history-state,
.placeholder-tile {
  border-radius: 14px;
}

.hero-shell::before {
  display: none;
}

.hero-shell,
.panel,
.state-card,
.generate-card,
.history-detail {
  background: var(--color-panel);
}

.track-node,
.hero-metric,
.source-meter,
.history-record,
.history-result,
.history-error,
.history-state,
.placeholder-tile {
  background: #f8fafc;
}

:root[data-theme='dark'] .track-node,
:root[data-theme='dark'] .hero-metric,
:root[data-theme='dark'] .source-meter,
:root[data-theme='dark'] .history-record,
:root[data-theme='dark'] .history-result,
:root[data-theme='dark'] .history-error,
:root[data-theme='dark'] .history-state,
:root[data-theme='dark'] .placeholder-tile {
  background: var(--color-panel-strong);
}

.panel-kicker,
.eyebrow {
  color: var(--color-text-muted);
}

.track-link {
  width: 2px;
  background: var(--color-border);
}
</style>
