<template>
  <div class="evolution-page">
    <section class="hero-shell">
      <div class="hero-copy">
        <p class="eyebrow">Digital Twin Evolution</p>
        <h2>自我演进</h2>
        <p class="hero-description">
          按时间窗口动态捕获生产环境中的高频操作日志，识别工勘评审、生成工勘报告等业务模式，
          并把值得沉淀的能力自动生成组织级候选 Skill，继续进入沙箱验证与注册回流。
        </p>
        <div class="window-toolbar">
          <el-date-picker
            v-model="startDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="开始日期"
            class="window-picker"
          />
          <el-date-picker
            v-model="endDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="结束日期"
            class="window-picker"
          />
          <el-button class="recent-seven-trigger" :type="activePreset === 'recent7' ? 'primary' : 'default'" @click="applyRecentSevenDays">
            近 7 天
          </el-button>
          <el-button :loading="loading" @click="loadEvolutionData">刷新洞察</el-button>
        </div>
        <p class="window-caption">当前观察窗口：{{ startDate }} 至 {{ endDate }}</p>
      </div>
      <div class="hero-metrics">
        <div class="metric-card metric-card--wave metric-card--summary" :class="{ active: hasSelectedAction }">
          <div class="metric-summary">
            <div class="metric-summary-item">
              <span>日期范围</span>
              <strong>{{ dailyInsights.length }} 天</strong>
              <div class="metric-wave metric-wave--compact" aria-hidden="true">
                <span
                  v-for="bar in waveBars"
                  :key="`hero-days-${bar}`"
                  class="wave-bar"
                  :style="{ animationDelay: `${bar * 0.12}s` }"
                ></span>
              </div>
            </div>
            <div class="metric-summary-item">
              <span>高频操作</span>
              <strong>{{ totalActions }}</strong>
              <div class="metric-wave metric-wave--compact" aria-hidden="true">
                <span
                  v-for="bar in waveBars"
                  :key="`hero-actions-${bar}`"
                  class="wave-bar"
                  :style="{ animationDelay: `${0.08 + bar * 0.14}s` }"
                ></span>
              </div>
            </div>
            <div class="metric-summary-item">
              <span>总触发次数</span>
              <strong>{{ totalTriggers }}</strong>
              <div class="metric-wave metric-wave--compact" aria-hidden="true">
                <span
                  v-for="bar in waveBars"
                  :key="`hero-triggers-${bar}`"
                  class="wave-bar"
                  :style="{ animationDelay: `${0.16 + bar * 0.1}s` }"
                ></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="console-grid">
      <!-- 左侧：生产日志流面板（按天展示高频操作） -->
      <article class="panel log-panel">
        <div class="panel-header">
          <div>
            <p class="eyebrow subtle">Production Feed</p>
            <h3>生产日志流</h3>
          </div>
          <span class="live-pill"><span class="live-dot"></span>按天聚合</span>
        </div>
        <div class="daily-insights-list" v-loading="loading">
          <div
            v-for="day in dailyInsights"
            :key="day.date"
            class="day-group"
            :class="{ 'has-actions': day.has_actions, 'no-actions': !day.has_actions }"
          >
            <div class="day-header">
              <span class="day-date">{{ day.display_date }}</span>
              <span class="day-count" v-if="day.has_actions">{{ day.actions.length }} 个高频操作</span>
              <span class="day-empty" v-else>无高频操作</span>
            </div>
            <div v-if="day.has_actions" class="day-actions">
              <div
                v-for="action in day.actions"
                :key="action.action"
                class="action-item"
                :class="{ 
                  active: selectedAction?.action === action.action && selectedAction?.date === day.date,
                  clickable: true 
                }"
                @click="selectAction(action, day.date)"
              >
                <div class="action-info">
                  <strong>{{ action.action }}</strong>
                  <span class="action-target">{{ action.target }}</span>
                </div>
                <div class="action-meta">
                  <span class="action-count">{{ action.hit_count }} 次</span>
                  <span class="action-confidence">置信度 {{ Math.round(action.confidence * 100) }}%</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="!loading && dailyInsights.length === 0" class="empty-state">
            当前时间窗口内没有数据。
          </div>
        </div>
      </article>

      <!-- 中间：数字孪生拓扑 -->
      <article class="panel twin-panel">
        <div class="panel-header">
          <div>
            <p class="eyebrow subtle">Twin Topology</p>
            <h3>数字孪生拓扑</h3>
          </div>
          <el-button :loading="loading" @click="loadEvolutionData">刷新洞察</el-button>
        </div>

        <div class="twin-stage" :class="{ pulsing: hasSelectedAction, flowing: flowAnimation }">
          <div class="twin-grid"></div>
          <div class="scan-beam"></div>
          <div class="scan-ring scan-ring--a"></div>
          <div class="scan-ring scan-ring--b"></div>
          
          <!-- 流向动画：候选 -> 资源池 -->
          <div class="flow-path flow-path--candidate-to-pool" :class="{ active: flowAnimation }">
            <div class="flow-line"></div>
            <div class="flow-arrow"></div>
            <div class="flow-particles">
              <span v-for="i in 4" :key="`pool-${i}`" class="flow-particle" :style="{ animationDelay: `${i * 0.3}s` }"></span>
            </div>
          </div>

          <div class="particle-field">
            <span v-for="particle in particles" :key="particle.id" class="particle" :style="particle.style"></span>
          </div>

          <!-- 节点布局调整：候选 Skill -> 资源池 -->
          <div class="twin-node twin-node--skill" :class="{ active: hasSelectedAction }">
            <span class="node-label">候选 Skill</span>
            <strong>{{ candidateSkill?.title || '等待选择' }}</strong>
          </div>
          
          <div class="twin-node twin-node--action main" :class="{ active: hasSelectedAction }">
            <span class="node-label">高频操作</span>
            <strong>{{ selectedAction?.action || '等待检测' }}</strong>
          </div>
          
          <div class="twin-node twin-node--resource" :class="{ active: hasSelectedAction && flowAnimation }">
            <span class="node-label">资源池</span>
            <strong>Skill 资产池</strong>
          </div>
        </div>

        <div class="insight-grid">
          <div class="insight-card insight-card--wave" :class="{ active: hasSelectedAction }">
            <span>触发次数</span>
            <strong>{{ candidateSkill?.hit_count || 0 }}</strong>
            <div class="metric-wave metric-wave--compact" aria-hidden="true">
              <span
                v-for="bar in miniWaveBars"
                :key="`insight-count-${bar}`"
                class="wave-bar"
                :style="{ animationDelay: `${bar * 0.1}s` }"
              ></span>
            </div>
          </div>
          <div class="insight-card insight-card--wave" :class="{ active: hasSelectedAction }">
            <span>置信度</span>
            <strong>{{ candidateSkill ? `${Math.round((candidateSkill.confidence || 0) * 100)}%` : '--' }}</strong>
            <div class="metric-wave metric-wave--compact" aria-hidden="true">
              <span
                v-for="bar in miniWaveBars"
                :key="`insight-confidence-${bar}`"
                class="wave-bar"
                :style="{ animationDelay: `${0.05 + bar * 0.13}s` }"
              ></span>
            </div>
          </div>
          <div class="insight-card insight-card--wave" :class="{ active: hasSelectedAction }">
            <span>来源日期</span>
            <strong class="source-date">{{ candidateSkill?.source_date ? formatShortDate(candidateSkill.source_date) : '--' }}</strong>
            <div class="metric-wave metric-wave--compact" aria-hidden="true">
              <span
                v-for="bar in miniWaveBars"
                :key="`insight-source-${bar}`"
                class="wave-bar"
                :style="{ animationDelay: `${0.12 + bar * 0.11}s` }"
              ></span>
            </div>
          </div>
        </div>
      </article>

      <!-- 右侧：候选 Skill 生成舱 -->
      <aside class="panel bay-panel">
        <div class="panel-header">
          <div>
            <p class="eyebrow subtle">Evolution Bay</p>
            <h3>候选 Skill 生成舱</h3>
          </div>
        </div>

        <div class="candidate-shell" :class="{ ready: hasSelectedAction, blasting: generationFlash, linked: hasSelectedAction }">
          <div class="candidate-grid"></div>
          <div class="candidate-beam"></div>
          <div class="candidate-orb"></div>
          <h4>{{ candidateSkill?.title || '等待选择高频操作' }}</h4>
          <p>{{ candidateSkill?.description || '请在左侧生产日志流面板中选择某天的高频业务操作，系统将自动分析并生成对应的候选 Skill。' }}</p>
          <div class="candidate-meta" v-if="hasSelectedAction">
            <div class="meta-row">
              <span>推荐沉淀</span>
              <strong>{{ candidateSkill?.top_action || '--' }}</strong>
            </div>
            <div class="meta-row">
              <span>触发次数</span>
              <strong>{{ candidateSkill?.hit_count || '--' }}</strong>
            </div>
            <div class="meta-row">
              <span>来源日期</span>
              <strong>{{ candidateSkill?.source_date || '--' }}</strong>
            </div>
          </div>
          <div class="tag-row" v-if="candidateSkill?.tags?.length">
            <span v-for="tag in candidateSkill.tags" :key="tag" class="tag-chip">{{ tag }}</span>
          </div>
          <el-button
            type="primary"
            size="large"
            class="generate-btn"
            :disabled="!hasSelectedAction"
            :loading="generating"
            @click="generateSkill"
          >
            一键生成 Skill
          </el-button>
        </div>
      </aside>
    </section>

    <el-dialog v-model="showActionDetail" title="高频操作详情" width="760px">
      <div v-if="actionDetailLoading" class="detail-loading">正在加载多智能体协同日志...</div>
      <div v-else-if="actionDetail" class="action-detail-shell">
        <div class="action-detail-meta">
          <div class="meta-row">
            <span>日期</span>
            <strong>{{ actionDetail.date }}</strong>
          </div>
          <div class="meta-row">
            <span>高频操作</span>
            <strong>{{ actionDetail.action }}</strong>
          </div>
          <div class="meta-row">
            <span>业务主题</span>
            <strong>{{ actionDetail.business_topic }}</strong>
          </div>
        </div>

        <div class="timeline-shell">
          <div
            v-for="(item, index) in actionDetail.timeline || []"
            :key="`${item.timestamp}-${index}`"
            class="timeline-item"
          >
            <div class="timeline-time">{{ item.timestamp }}</div>
            <div class="timeline-content">
              <div class="timeline-agent">{{ item.agent }} · {{ item.role === 'user' ? '业务人员' : '子智能体' }}</div>
              <p>{{ item.content }}</p>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showActionDetail = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showSuccessDialog" title="已生成沙箱候选 Skill" width="500px" :close-on-click-modal="false">
      <div class="success-dialog">
        <div class="success-orb"></div>
        <h3>{{ generatedSkill?.title }}</h3>
        <p>该 Skill 来源于高频操作日志检测，已放入沙箱环境。</p>
        <div class="status-row">
          <span class="badge badge--evolution">自我演进</span>
          <span class="badge badge--sandbox">沙箱环境</span>
          <span class="badge badge--unverified">未验证</span>
          <span class="badge badge--unregistered">未注册</span>
        </div>
        <div class="handoff-path">
          <div class="handoff-step">
            <strong>1. 进入沙箱验证，确认 Skill 可用</strong>
          </div>
          <div class="handoff-link"></div>
          <div class="handoff-step">
            <strong>2. 验证通过后，再进入注册回流</strong>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showSuccessDialog = false">稍后再看</el-button>
        <el-button type="primary" @click="goToSandbox">前往沙箱验证</el-button>
      </template>
    </el-dialog>

    <transition name="screen-pulse">
      <div v-if="screenPulseActive" class="screen-pulse-overlay" aria-hidden="true">
        <div class="screen-pulse-grid"></div>
        <div class="screen-pulse-core"></div>
        <div class="screen-pulse-ring screen-pulse-ring--inner"></div>
        <div class="screen-pulse-ring screen-pulse-ring--outer"></div>
        <div class="screen-pulse-copy">
          <span>Evolution Commit</span>
          <strong>Skill pattern crystallized</strong>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const generating = ref(false)
const startDate = ref('')
const endDate = ref('')
const activePreset = ref('recent7')
const dailyInsights = ref([])
const totalActions = ref(0)
const totalTriggers = ref(0)
const candidateSkill = ref(null)
const selectedAction = ref(null)
const flowAnimation = ref(false)
const generatedSkill = ref(null)
const showSuccessDialog = ref(false)
const generationFlash = ref(false)
const screenPulseActive = ref(false)
const showActionDetail = ref(false)
const actionDetail = ref(null)
const actionDetailLoading = ref(false)

const hasSelectedAction = computed(() => !!selectedAction.value)
const particles = Array.from({ length: 18 }, (_, index) => ({
  id: index,
  style: {
    left: `${8 + ((index * 17) % 82)}%`,
    top: `${10 + ((index * 23) % 74)}%`,
    animationDelay: `${(index % 7) * 0.55}s`,
    animationDuration: `${4.8 + (index % 5) * 1.1}s`,
  },
}))
const waveBars = Array.from({ length: 9 }, (_, index) => index)
const miniWaveBars = Array.from({ length: 7 }, (_, index) => index)

function formatDateForQuery(value) {
  return value.toISOString().slice(0, 10)
}

function formatShortDate(dateStr) {
  if (!dateStr) return '--'
  const date = new Date(dateStr)
  return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')}`
}

function getRecentSevenDayWindow() {
  const end = new Date()
  const start = new Date(end)
  start.setDate(end.getDate() - 6)
  return {
    startDate: formatDateForQuery(start),
    endDate: formatDateForQuery(end),
  }
}

function ensureDateWindow() {
  if (!startDate.value || !endDate.value) {
    const recentWindow = getRecentSevenDayWindow()
    startDate.value = recentWindow.startDate
    endDate.value = recentWindow.endDate
  }
}

async function loadEvolutionData() {
  if (loading.value) return
  ensureDateWindow()
  if (!startDate.value || !endDate.value) {
    ElMessage.error('请选择开始日期和结束日期')
    return
  }
  if (startDate.value > endDate.value) {
    ElMessage.error('开始日期不能晚于结束日期')
    return
  }

  loading.value = true
  try {
    const params = {
      start_date: startDate.value,
      end_date: endDate.value,
    }
    const insightResponse = await skillApi.getEvolutionInsights(params)
    
    dailyInsights.value = insightResponse.daily_insights || []
    totalActions.value = insightResponse.total_actions || 0
    totalTriggers.value = insightResponse.total_triggers || 0
    
    // 重置选择状态
    selectedAction.value = null
    candidateSkill.value = insightResponse.candidate_skill
    flowAnimation.value = false
  } catch (error) {
    ElMessage.error(error.message || '加载自我演进数据失败')
  } finally {
    loading.value = false
  }
}

async function selectAction(action, date) {
  selectedAction.value = { ...action, date }
  flowAnimation.value = false
  actionDetailLoading.value = true
  
  try {
    const [candidateResponse, detailResponse] = await Promise.all([
      skillApi.getSkillByAction(action.action, date),
      skillApi.getEvolutionActionDetail(action.action, date),
    ])
    candidateSkill.value = candidateResponse.candidate_skill
    actionDetail.value = detailResponse.detail || null
    showActionDetail.value = true
    
    // 触发流向动画
    setTimeout(() => {
      flowAnimation.value = true
    }, 100)
  } catch (error) {
    actionDetail.value = null
    ElMessage.error(error.message || '加载 Skill 信息失败')
  } finally {
    actionDetailLoading.value = false
  }
}

function applyRecentSevenDays() {
  const recentWindow = getRecentSevenDayWindow()
  startDate.value = recentWindow.startDate
  endDate.value = recentWindow.endDate
  activePreset.value = 'recent7'
  loadEvolutionData()
}

function triggerScreenPulse() {
  screenPulseActive.value = true
  setTimeout(() => {
    screenPulseActive.value = false
  }, 860)
}

async function generateSkill() {
  if (!candidateSkill.value) return
  generating.value = true
  generationFlash.value = true
  try {
    const response = await skillApi.generateFromEvolution({
      title: candidateSkill.value.title,
      description: candidateSkill.value.description,
      tags: candidateSkill.value.tags,
      top_action: candidateSkill.value.top_action,
      hit_count: candidateSkill.value.hit_count,
      confidence: candidateSkill.value.confidence,
      source_log_ids: candidateSkill.value.source_log_ids || [],
      uploader_id: userStore.userId,
    })
    generatedSkill.value = response.skill
    triggerScreenPulse()
    setTimeout(() => {
      showSuccessDialog.value = true
    }, 380)
  } catch (error) {
    ElMessage.error(error.message || '生成自我演进 Skill 失败')
  } finally {
    setTimeout(() => {
      generationFlash.value = false
      generating.value = false
    }, 720)
  }
}

function goToSandbox() {
  if (!generatedSkill.value?.id) return
  showSuccessDialog.value = false
  router.push({ path: '/sandbox-verify', query: { skillId: String(generatedSkill.value.id) } })
}

onMounted(loadEvolutionData)
</script>

<style scoped>
.evolution-page,
.console-grid,
.hero-metrics,
.insight-grid,
.candidate-meta { display: grid; gap: 22px; }

.hero-shell,
.panel,
.metric-card,
.insight-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.hero-shell {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding: 26px 28px;
  overflow: hidden;
  position: relative;
}

.hero-copy {
  display: grid;
  gap: 20px;
  max-width: 700px;
}

.hero-shell::after {
  content: '';
  position: absolute;
  inset: auto -20% -40% auto;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(61, 231, 218, 0.24), transparent 65%);
  pointer-events: none;
}

.eyebrow {
  margin: 0 0 10px;
  color: var(--color-accent);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 12px;
}

.eyebrow.subtle { margin-bottom: 8px; font-size: 11px; opacity: 0.82; }

.hero-shell h2 { margin: 0; font-size: 34px; }
.hero-description {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.8;
  max-width: 700px;
}

.window-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
  align-items: center;
}

.window-picker {
  min-width: 160px;
}

.window-caption {
  margin-top: 4px;
  font-size: 13px;
}

.hero-metrics {
  grid-template-columns: minmax(0, 1fr);
  min-width: 420px;
  min-height: 100%;
  align-items: stretch;
}

.metric-card,
.insight-card {
  position: relative;
  padding: 18px;
  overflow: hidden;
  background: var(--color-panel-strong);
}

.metric-card span,
.insight-card span,
.node-label,
.meta-row span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
  margin-bottom: 10px;
}

.metric-card strong { font-size: 28px; }

.metric-card--summary {
  padding: 12px;
  height: 100%;
  display: flex;
}

.metric-summary {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  min-height: 100%;
}

.metric-summary-item {
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
}

.metric-summary-item .metric-wave {
  display: none;
}

.metric-summary-item span {
  margin-bottom: 0;
  font-size: clamp(15px, 1.2vw, 26px);
  font-weight: 100;
  color: var(--color-text-main);
  line-height: 1.2;
}

.metric-summary-item strong {
  font-size: clamp(30px, 2.8vw, 68px);
  line-height: 1;
  font-weight: 520;
}

.metric-card--wave.active,
.insight-card--wave.active {
  border-color: rgba(61, 231, 218, 0.34);
  box-shadow: 0 0 28px rgba(61, 231, 218, 0.14);
}

.metric-card--wave::after,
.insight-card--wave::after {
  content: '';
  position: absolute;
  inset: auto -10% -55% -10%;
  height: 92px;
  background: radial-gradient(circle, rgba(61, 231, 218, 0.18), transparent 68%);
  opacity: 0;
  transition: opacity 0.35s ease;
}

.metric-card--wave.active::after,
.insight-card--wave.active::after {
  opacity: 1;
}

.metric-wave {
  display: flex;
  align-items: end;
  gap: 6px;
  height: 42px;
  margin-top: 14px;
}

.metric-wave--compact {
  height: 28px;
  margin-top: 10px;
  gap: 5px;
}

.wave-bar {
  flex: 1;
  min-width: 0;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(61, 231, 218, 0.95), rgba(81, 162, 255, 0.24));
  box-shadow: 0 0 12px rgba(61, 231, 218, 0.2);
  animation: equalizer 1.8s ease-in-out infinite;
  transform-origin: bottom center;
  opacity: 0.9;
}

.metric-wave--compact .wave-bar {
  animation-duration: 1.45s;
}

.console-grid {
  grid-template-columns: 0.92fr 1.18fr 0.9fr;
  align-items: start;
}

.panel {
  padding: 20px;
  min-height: 700px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin-bottom: 18px;
}

.panel-header h3 { margin: 0; font-size: 22px; }

.live-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(63, 215, 156, 0.12);
  color: var(--color-success);
  font-size: 12px;
}

.live-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 16px currentColor;
  animation: pulse 1.4s infinite ease-in-out;
}

/* 新的按天展示样式 */
.daily-insights-list {
  position: relative;
  display: grid;
  gap: 16px;
  max-height: 620px;
  overflow: auto;
  padding: 6px 4px;
}

.day-group {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-panel-strong);
  overflow: hidden;
}

.day-group.has-actions {
  border-color: rgba(61, 231, 218, 0.2);
}

.day-group.no-actions {
  opacity: 0.7;
}

.day-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid var(--color-border);
}

.day-date {
  font-weight: 600;
  font-size: 14px;
  color: var(--color-text-main);
}

.day-count {
  font-size: 12px;
  color: var(--color-accent);
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(61, 231, 218, 0.12);
}

.day-empty {
  font-size: 12px;
  color: var(--color-text-sub);
  font-style: italic;
}

.day-actions {
  padding: 8px;
  display: grid;
  gap: 8px;
}

.action-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  cursor: pointer;
  transition: all 0.2s ease;
}

.action-item:hover {
  border-color: rgba(61, 231, 218, 0.4);
  transform: translateX(4px);
}

.action-item.active {
  border-color: rgba(61, 231, 218, 0.6);
  background: linear-gradient(90deg, rgba(61, 231, 218, 0.1), transparent);
  box-shadow: 0 0 20px rgba(61, 231, 218, 0.15);
}

.action-info {
  display: grid;
  gap: 4px;
}

.action-info strong {
  font-size: 14px;
  color: var(--color-text-main);
}

.action-target {
  font-size: 12px;
  color: var(--color-text-sub);
}

.action-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.action-count {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-accent);
}

.action-confidence {
  font-size: 11px;
  color: var(--color-text-sub);
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: var(--color-text-sub);
}

.twin-panel { position: relative; overflow: hidden; }

.twin-stage {
  position: relative;
  min-height: 360px;
  border-radius: calc(var(--radius-lg) - 8px);
  border: 1px solid var(--color-border);
  background:
    radial-gradient(circle at 50% 50%, rgba(81, 162, 255, 0.12), transparent 28%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    var(--color-panel-strong);
  background-size: auto, 34px 34px, 34px 34px, auto;
  overflow: hidden;
}

.twin-stage.pulsing::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgba(61, 231, 218, 0.12), transparent 42%);
  animation: stagePulse 1.6s ease-in-out infinite;
}

.twin-grid {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 52%, rgba(61, 231, 218, 0.12), transparent 20%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
  background-size: auto, 28px 28px, 28px 28px;
  opacity: 0.9;
}

.scan-beam {
  position: absolute;
  left: -20%;
  right: -20%;
  height: 82px;
  top: -82px;
  background: linear-gradient(180deg, transparent, rgba(61, 231, 218, 0.12), rgba(81, 162, 255, 0.28), rgba(61, 231, 218, 0.08), transparent);
  filter: blur(6px);
  animation: beamScan 6.8s linear infinite;
}

.scan-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(81, 162, 255, 0.2);
  animation: spin 14s linear infinite;
}

.scan-ring--a {
  width: 220px;
  height: 220px;
  top: 72px;
  left: calc(50% - 110px);
}

.scan-ring--b {
  width: 300px;
  height: 300px;
  top: 32px;
  left: calc(50% - 150px);
  animation-direction: reverse;
}

.particle-field {
  position: absolute;
  inset: 0;
}

.particle {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(61, 231, 218, 1), rgba(81, 162, 255, 0.2));
  box-shadow: 0 0 14px rgba(61, 231, 218, 0.35);
  animation: particleFloat infinite ease-in-out;
}

/* 流向动画：候选 -> 资源池 */
.flow-path {
  position: absolute;
  opacity: 0;
  transition: opacity 0.5s ease;
}

.flow-path.active {
  opacity: 1;
}

.flow-path--candidate-to-pool {
  bottom: 80px;
  left: 50%;
  width: 120px;
  height: 60px;
  transform: translateX(-50%);
}

.flow-line {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 2px;
  height: 100%;
  background: linear-gradient(180deg, rgba(61, 231, 218, 0.8), rgba(81, 162, 255, 0.4));
  transform: translateX(-50%);
}

.flow-arrow {
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-top: 8px solid rgba(81, 162, 255, 0.8);
}

.flow-particles {
  position: absolute;
  inset: 0;
}

.flow-particle {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(61, 231, 218, 1), rgba(81, 162, 255, 0.3));
  box-shadow: 0 0 12px rgba(61, 231, 218, 0.6);
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  opacity: 0;
}

.flow-path.active .flow-particle {
  animation: flowDown 1.5s ease-in-out infinite;
}

@keyframes flowDown {
  0% { top: 0; opacity: 0; transform: translateX(-50%) scale(0.5); }
  20% { opacity: 1; transform: translateX(-50%) scale(1); }
  80% { opacity: 1; }
  100% { top: 100%; opacity: 0; transform: translateX(-50%) scale(0.8); }
}

.twin-node {
  position: absolute;
  width: 148px;
  min-height: 74px;
  padding: 14px;
  border-radius: 22px;
  border: 1px solid var(--color-border-strong);
  background: rgba(6, 22, 40, 0.76);
  box-shadow: 0 0 24px rgba(81, 162, 255, 0.14);
  display: grid;
  align-content: center;
  justify-items: center;
  text-align: center;
  overflow: hidden;
}

:root:not([data-theme='dark']) .twin-node {
  background: rgba(255, 255, 255, 0.9);
}

.twin-node::after {
  content: '';
  position: absolute;
  inset: auto -12% -55% -12%;
  height: 64px;
  background: radial-gradient(circle, rgba(61, 231, 218, 0.2), transparent 70%);
}

.twin-node strong { line-height: 1.5; font-size: 13px; }
.twin-node.main {
  width: 180px;
  min-height: 80px;
  box-shadow: 0 0 28px rgba(61, 231, 218, 0.18);
  animation: corePulse 2.4s infinite ease-in-out;
}

.twin-node.active {
  border-color: rgba(61, 231, 218, 0.45);
  box-shadow: 0 0 30px rgba(61, 231, 218, 0.22);
}

/* 节点新布局：候选 Skill 上方，高频操作中间，资源池下方 */
.twin-node--skill { top: 40px; left: calc(50% - 74px); }
.twin-node--action { top: 140px; left: calc(50% - 90px); width: 180px; }
.twin-node--resource { bottom: 40px; left: calc(50% - 74px); }

.insight-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 18px;
}

.source-date {
  font-size: 14px;
}

.candidate-shell {
  position: relative;
  min-height: 620px;
  border-radius: calc(var(--radius-lg) - 8px);
  border: 1px solid var(--color-border);
  background:
    linear-gradient(180deg, rgba(61, 231, 218, 0.08), transparent 30%),
    var(--color-panel-strong);
  padding: 24px;
  display: grid;
  align-content: start;
  gap: 18px;
  overflow: hidden;
}

.candidate-shell.ready {
  box-shadow: inset 0 0 0 1px rgba(81, 162, 255, 0.12);
}

.candidate-grid,
.candidate-beam {
  position: absolute;
  pointer-events: none;
}

.candidate-grid {
  inset: 0;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
  background-size: 24px 24px, 24px 24px;
  opacity: 0.75;
}

.candidate-beam {
  inset: -40% -10%;
  background: radial-gradient(circle at 50% 10%, rgba(61, 231, 218, 0.18), transparent 30%);
  opacity: 0.65;
}

.candidate-orb,
.success-orb {
  position: relative;
  width: 88px;
  height: 88px;
  margin: 0 auto 4px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(61, 231, 218, 0.95), rgba(81, 162, 255, 0.25));
  box-shadow: 0 0 40px rgba(81, 162, 255, 0.28);
  animation: orbPulse 2.8s infinite ease-in-out;
}

.candidate-orb::after {
  content: '';
  position: absolute;
  inset: -18px;
  border-radius: 50%;
  border: 1px solid rgba(81, 162, 255, 0.22);
  animation: spin 10s linear infinite;
}

.candidate-shell h4,
.success-dialog h3 {
  margin: 0;
  text-align: center;
  font-size: 20px;
}

.candidate-shell > p,
.success-dialog p {
  margin: 0;
  color: var(--color-text-sub);
  line-height: 1.8;
  text-align: center;
  font-size: 13px;
}

.candidate-meta { gap: 12px; }

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-panel);
}

.tag-row,
.status-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.tag-chip,
.badge {
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.tag-chip {
  background: rgba(127, 152, 186, 0.12);
  color: var(--color-text-sub);
}

.badge--evolution {
  background: rgba(81, 162, 255, 0.14);
  color: var(--color-primary);
}

.badge--sandbox,
.badge--unverified,
.badge--unregistered {
  background: rgba(255, 191, 77, 0.14);
  color: var(--color-warning);
}

.generate-btn { margin-top: auto; }

.action-detail-shell {
  display: grid;
  gap: 16px;
}

.detail-loading {
  color: var(--color-text-sub);
  padding: 12px 0;
}

.action-detail-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.timeline-shell {
  display: grid;
  gap: 10px;
  max-height: 360px;
  overflow-y: auto;
}

.timeline-item {
  display: grid;
  grid-template-columns: 170px 1fr;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-panel-strong);
}

.timeline-time {
  font-size: 12px;
  color: var(--color-text-sub);
}

.timeline-agent {
  font-size: 12px;
  color: var(--color-accent);
  margin-bottom: 6px;
}

.timeline-content p {
  margin: 0;
  line-height: 1.7;
  color: var(--color-text-main);
}

.candidate-shell.blasting {
  box-shadow:
    inset 0 0 0 1px rgba(61, 231, 218, 0.22),
    0 0 0 1px rgba(61, 231, 218, 0.08),
    0 0 34px rgba(61, 231, 218, 0.18);
}

.candidate-shell.linked {
  border-color: rgba(61, 231, 218, 0.3);
  box-shadow:
    inset 0 0 0 1px rgba(61, 231, 218, 0.12),
    0 0 26px rgba(61, 231, 218, 0.12);
}

.candidate-shell.blasting .candidate-beam {
  animation: bayBlast 0.85s ease-out 1;
}

.success-dialog { text-align: center; padding: 10px 0 4px; }

.handoff-path {
  display: grid;
  gap: 10px;
  margin-top: 18px;
}

.handoff-step {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-panel);
}

.handoff-step strong {
  display: block;
  font-size: 14px;
  line-height: 1.7;
}

.handoff-link {
  width: 1px;
  height: 20px;
  margin: 0 auto;
  background: linear-gradient(180deg, rgba(61, 231, 218, 0.18), rgba(81, 162, 255, 0.76));
}

.screen-pulse-overlay {
  position: fixed;
  inset: 0;
  z-index: 2200;
  pointer-events: none;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 50%, rgba(61, 231, 218, 0.16), rgba(7, 20, 36, 0.04) 34%, rgba(2, 8, 18, 0.52) 72%, rgba(2, 8, 18, 0.78) 100%);
  backdrop-filter: blur(4px);
}

.screen-pulse-grid,
.screen-pulse-core,
.screen-pulse-ring {
  position: absolute;
  inset: 0;
}

.screen-pulse-grid {
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
  background-size: 42px 42px;
  opacity: 0.55;
  animation: pulseGrid 0.86s ease-out 1;
}

.screen-pulse-core {
  inset: 18% 26%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(61, 231, 218, 0.95), rgba(81, 162, 255, 0.28) 38%, transparent 68%);
  filter: blur(14px);
  animation: overlayFlash 0.86s ease-out 1;
}

.screen-pulse-ring {
  inset: 50%;
  width: 180px;
  height: 180px;
  margin: -90px 0 0 -90px;
  border-radius: 50%;
  border: 1px solid rgba(61, 231, 218, 0.42);
  box-shadow: 0 0 24px rgba(61, 231, 218, 0.18);
}

.screen-pulse-ring--inner {
  animation: overlayRing 0.86s ease-out 1;
}

.screen-pulse-ring--outer {
  border-color: rgba(81, 162, 255, 0.34);
  animation: overlayRingOuter 0.86s ease-out 1;
}

.screen-pulse-copy {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  display: grid;
  gap: 10px;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.18em;
}

.screen-pulse-copy span {
  color: rgba(226, 241, 255, 0.78);
  font-size: 12px;
}

.screen-pulse-copy strong {
  font-size: 24px;
  color: rgba(255, 255, 255, 0.96);
  text-shadow: 0 0 20px rgba(61, 231, 218, 0.32);
}

.screen-pulse-enter-active,
.screen-pulse-leave-active {
  transition: opacity 0.18s ease;
}

.screen-pulse-enter-from,
.screen-pulse-leave-to {
  opacity: 0;
}

@keyframes pulse {
  0%, 100% { opacity: 0.45; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.08); }
}

@keyframes beamScan {
  0% { transform: translateY(0); opacity: 0; }
  18% { opacity: 1; }
  100% { transform: translateY(460px); opacity: 0; }
}

@keyframes stagePulse {
  0%, 100% { opacity: 0.28; }
  50% { opacity: 0.9; }
}

@keyframes particleFloat {
  0%, 100% { transform: translateY(0) scale(0.9); opacity: 0.3; }
  50% { transform: translateY(-12px) scale(1.15); opacity: 1; }
}

@keyframes corePulse {
  0%, 100% { transform: scale(1); box-shadow: 0 0 28px rgba(61, 231, 218, 0.18); }
  50% { transform: scale(1.03); box-shadow: 0 0 42px rgba(61, 231, 218, 0.28); }
}

@keyframes orbPulse {
  0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(81, 162, 255, 0.28); }
  50% { transform: scale(1.06); box-shadow: 0 0 56px rgba(61, 231, 218, 0.34); }
}

@keyframes bayBlast {
  0% { transform: scale(0.4); opacity: 0.15; }
  45% { transform: scale(1); opacity: 0.95; }
  100% { transform: scale(1.2); opacity: 0; }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes equalizer {
  0%, 100% { transform: scaleY(0.24); opacity: 0.42; }
  18% { transform: scaleY(0.68); opacity: 0.82; }
  42% { transform: scaleY(1); opacity: 1; }
  64% { transform: scaleY(0.52); opacity: 0.7; }
  82% { transform: scaleY(0.84); opacity: 0.92; }
}

@keyframes pulseGrid {
  0% { transform: scale(1.08); opacity: 0; }
  35% { opacity: 0.6; }
  100% { transform: scale(1); opacity: 0.12; }
}

@keyframes overlayFlash {
  0% { transform: scale(0.18); opacity: 0; }
  34% { transform: scale(0.86); opacity: 1; }
  100% { transform: scale(1.36); opacity: 0; }
}

@keyframes overlayRing {
  0% { transform: scale(0.18); opacity: 0; }
  40% { opacity: 1; }
  100% { transform: scale(7.2); opacity: 0; }
}

@keyframes overlayRingOuter {
  0% { transform: scale(0.22); opacity: 0; }
  45% { opacity: 0.9; }
  100% { transform: scale(10); opacity: 0; }
}

@media (max-width: 1260px) {
  .console-grid,
  .hero-shell { grid-template-columns: 1fr; display: grid; }
  .hero-metrics { min-width: 0; }
}

@media (max-width: 760px) {
  .metric-summary {
    grid-template-columns: 1fr;
  }
  .metric-summary-item span {
    font-size: 18px;
  }
  .metric-summary-item strong {
    font-size: 42px;
  }
  .hero-metrics,
  .insight-grid { grid-template-columns: 1fr; }
  .window-toolbar { flex-direction: column; align-items: stretch; }
  .twin-stage { min-height: 460px; }
  .twin-node--skill { top: 30px; }
  .twin-node--action { top: 130px; }
  .twin-node--resource { bottom: 30px; }
  .action-detail-meta,
  .timeline-item {
    grid-template-columns: 1fr;
  }
}

/* Template refresh */
.hero-shell,
.panel,
.metric-card,
.insight-card,
.day-group,
.candidate-shell,
.handoff-step,
.timeline-item,
.action-detail-card {
  border-radius: 14px;
}

.hero-shell::after {
  display: none;
}

.hero-shell,
.panel,
.metric-card,
.insight-card,
.day-group,
.candidate-shell,
.handoff-step,
.timeline-item,
.action-detail-card {
  background: var(--color-panel);
}

.day-header,
.window-toolbar,
.day-group,
.metric-card,
.insight-card,
.timeline-item {
  background: #f8fafc;
}

:root[data-theme='dark'] .day-header,
:root[data-theme='dark'] .window-toolbar,
:root[data-theme='dark'] .day-group,
:root[data-theme='dark'] .metric-card,
:root[data-theme='dark'] .insight-card,
:root[data-theme='dark'] .timeline-item {
  background: var(--color-panel-strong);
}

.eyebrow,
.eyebrow.subtle {
  color: var(--color-text-muted);
}

.handoff-link {
  width: 2px;
  background: var(--color-border);
}
</style>
