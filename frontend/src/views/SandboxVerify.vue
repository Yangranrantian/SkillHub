<template>
  <div class="sandbox-page">
    <section class="hero-shell">
      <div class="hero-copy">
        <p class="eyebrow">Sandbox Validation</p>
        <h2>沙箱验证</h2>
        <p>所有“未验证”的 Skill（含直接上传与融合/演进生成）都会先进入沙箱环境。请选择一个待验证 Skill，进入交互验证台完成对话测试、评分判定与通过决策。</p>

        <div class="hero-metrics">
          <div class="hero-metric">
            <span>待验证</span>
            <strong>{{ pendingCount }}</strong>
          </div>
          <div class="hero-metric">
            <span>已验证</span>
            <strong>{{ verifiedCount }}</strong>
          </div>
          <div class="hero-metric">
            <span>未通过</span>
            <strong>{{ failedCount }}</strong>
          </div>
        </div>
      </div>

      <div class="hero-track">
        <div class="track-node active">选择 Skill</div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ accent: currentStep === 'chat' }">交互验证</div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ success: verifyResult?.passed, warning: verifyResult && !verifyResult.passed }">判定结果</div>
      </div>
    </section>

    <section v-if="currentStep === 'select'" class="select-layout panel">
      <div class="panel-header">
        <div>
          <p class="panel-kicker">Validation Queue</p>
          <h3>第 1 步：选择待验证 Skill</h3>
          <p>你需要先选中一个沙箱 Skill，系统才会打开交互验证台。</p>
        </div>
        <div class="header-actions">
          <el-button type="primary" :disabled="!selectedSkill" @click="enterChat">进入验证对话</el-button>
          <el-button class="history-trigger" @click="openHistory">历史验证记录</el-button>
        </div>
      </div>

      <div class="queue-summary">
        <div class="queue-tile">
          <span>沙箱候选总数</span>
          <strong>{{ sandboxSkills.length }}</strong>
        </div>
        <div class="queue-tile">
          <span>当前选中</span>
          <strong>{{ selectedSkill?.title || '未选择' }}</strong>
        </div>
      </div>

      <div class="skill-grid">
        <TableSkeleton
          v-if="loadingSkills"
          variant="cards"
          :rows="4"
          :card-min-width="280"
        />
        <template v-else>
          <button
            v-for="skill in sandboxSkills"
            :key="skill.id"
            class="skill-tile"
            :class="{ selected: selectedSkill?.id === skill.id }"
            @click="selectSkill(skill)"
          >
            <div class="skill-tile__trace"></div>
            <div class="tile-head">
              <div>
                <h4>{{ skill.title }}</h4>
                <p>{{ skill.description || '暂无描述' }}</p>
              </div>
              <div class="badge-row">
                <span class="badge badge--sandbox">沙箱</span>
                <span class="badge" :class="verificationClass(skill.verification_status)">{{ verificationLabel(skill.verification_status) }}</span>
                <span class="badge" :class="registrationClass(skill.registration_status)">{{ registrationLabel(skill.registration_status) }}</span>
              </div>
            </div>
            <div class="tile-meta">
              <span>来源：{{ displaySource(skill) }}</span>
              <span>上传人：{{ skill.uploader_id }}</span>
            </div>
          </button>

          <div v-if="sandboxSkills.length === 0" class="empty-card">
            <div class="empty-orb"></div>
            <h4>当前没有沙箱 Skill</h4>
            <p>请先去融合分析页生成一个候选 Skill。</p>
            <el-button type="primary" @click="router.push('/fusion')">前往融合分析</el-button>
          </div>
        </template>
      </div>
    </section>

    <section v-else-if="currentStep === 'history'" class="history-layout panel">
      <div class="panel-header">
        <div>
          <p class="panel-kicker">Verification History</p>
          <h3>历史验证记录</h3>
          <p>查看已提交快照与自动保存的“草稿”会话。点击草稿可直接恢复到交互验证台继续对话。</p>
        </div>
        <div class="header-actions">
          <el-button @click="currentStep = 'select'">返回选择</el-button>
        </div>
      </div>

      <div class="history-shell">
        <div class="history-list">
          <div v-if="historyError" class="empty-card history-empty">
            <h4>历史加载失败</h4>
            <p>{{ historyError }}</p>
          </div>
          <div v-else-if="historyLoading" class="empty-card history-empty">
            <h4>正在加载历史记录</h4>
            <p>请稍候，系统正在获取最近的验证快照。</p>
          </div>
          <div v-else-if="historyItems.length === 0" class="empty-card history-empty">
            <h4>暂无历史验证记录</h4>
            <p>完成一次沙箱验证提交后，这里会显示对应的历史快照。</p>
          </div>
          <template v-else>
            <div
              v-for="record in historyItems"
              :key="record.id"
              class="history-record-shell"
            >
              <div
                class="history-record"
                :class="{ selected: selectedRecord?.id === record.id }"
              >
                <div class="history-record__layout">
                  <button
                    class="history-record__button"
                    type="button"
                    @click="onHistoryItemClick(record)"
                  >
                    <div class="history-record__top">
                      <strong>{{ record.snapshot_title }}</strong>
                    </div>
                    <div class="history-record__meta">
                      <span>{{ record.record_type === 'draft' ? `会话消息 ${record.conversation_messages?.length || 0} 条` : `加权分 ${Number(record.weighted_score || 0).toFixed(1)}` }}</span>
                      <span>{{ formatTimestamp(getRecordDisplayTimestamp(record)) }}</span>
                    </div>
                  </button>
                  <div class="history-record__actions">
                    <span class="badge" :class="record.record_type === 'draft' ? 'badge--draft' : (record.passed ? 'badge--verified' : 'badge--failed')">
                      {{ record.record_type === 'draft' ? '草稿' : (record.passed ? '验证通过' : '验证未通过') }}
                    </span>
                    <button
                      class="history-delete"
                      type="button"
                      :disabled="isHistoryDeleting(record.id)"
                      :data-record-id="record.id"
                      :aria-label="`删除${record.snapshot_title}`"
                      @click.stop.prevent="deleteHistoryRecord(record)"
                    >删除</button>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>

        <div class="history-detail">
          <template v-if="selectedRecord">
            <div class="history-detail__header">
              <div>
                <p class="panel-kicker">Snapshot Detail</p>
                <h3>{{ selectedRecord.snapshot_title }}</h3>
                <p>{{ selectedRecord.snapshot_description || '该快照没有额外描述。' }}</p>
              </div>
              <div class="badge-row">
                <span class="badge badge--sandbox">{{ selectedRecord.environment || 'sandbox' }}</span>
                <span class="badge" :class="selectedRecord.passed ? 'badge--verified' : 'badge--failed'">
                  {{ selectedRecord.passed ? '验证通过' : '验证未通过' }}
                </span>
              </div>
            </div>

            <div class="history-score-grid history-detail__metrics">
              <div class="decision-item">
                <span>用户评分</span>
                <strong>{{ Number(selectedRecord.user_score || 0).toFixed(1) }}</strong>
              </div>
              <div class="decision-item">
                <span>模型评分</span>
                <strong>{{ Number(selectedRecord.ai_score || 0).toFixed(1) }}</strong>
              </div>
              <div class="decision-item">
                <span>加权分</span>
                <strong>{{ Number(selectedRecord.weighted_score || 0).toFixed(1) }}</strong>
              </div>
              <div class="decision-item">
                <span>验证人</span>
                <strong>{{ selectedRecord.verified_by }}</strong>
              </div>
            </div>

            <div class="context-ribbon">
              <span class="badge badge--sandbox">来源 {{ selectedRecord.generation_source || 'system' }}</span>
              <span class="ribbon-text">
                来源 Skill：{{ displaySource(selectedRecord, ' / ') }}
              </span>
              <span class="ribbon-text">验证时间：{{ formatTimestamp(selectedRecord.verified_at) }}</span>
              <span v-if="selectedRecord.session_key" class="ribbon-text">
                会话来源：{{ selectedRecord.history_source === 'openclaw_local' ? 'OpenClaw 本地记录' : '验证快照回退' }}
              </span>
            </div>

            <div class="message-board-shell history-detail__transcript">
              <div class="board-corners"></div>
              <div class="message-board history-message-board">
                <ChatMessageItem
                  v-for="(message, index) in selectedRecordMessages"
                  :key="`history-${index}`"
                  :message="message"
                  user-label="历史用户"
                  assistant-label="OpenClaw 会话"
                />
              </div>
            </div>
          </template>

          <div v-else class="empty-card history-empty">
            <h4>选择一条历史记录</h4>
            <p>左侧列表会显示每次提交的验证快照。点击后可查看当时的得分和完整对话。</p>
          </div>
        </div>
      </div>
    </section>

    <section v-else class="verify-layout">
      <article class="panel dialogue-panel">
        <div class="panel-header compact">
          <div>
            <p class="panel-kicker">Interactive Validation Console</p>
            <h3>第 2 步：交互验证台</h3>
            <p>当前 Skill：{{ selectedSkill?.title }}</p>
          </div>
          <div class="header-actions">
            <el-button @click="currentStep = 'select'">重新选择</el-button>
            <el-button type="primary" :disabled="verifying" @click="openScoringDialog">打分评判</el-button>
          </div>
        </div>

        <div class="context-ribbon">
          <span class="badge badge--sandbox">沙箱环境</span>
          <span class="badge" :class="verificationClass(selectedSkill?.verification_status)">{{ verificationLabel(selectedSkill?.verification_status) }}</span>
          <span class="badge" :class="registrationClass(selectedSkill?.registration_status)">{{ registrationLabel(selectedSkill?.registration_status) }}</span>
          <span class="ribbon-text">来源：{{ displaySource(selectedSkill, ' / ') }}</span>
        </div>

        <div class="message-board-shell">
          <div class="board-corners"></div>
          <div ref="messageScroller" class="message-board">
            <ChatMessageItem
              v-for="(message, index) in messages"
              :key="message.id || `${message.role}-${index}`"
              :message="message"
              :user-label="userStore.userName || '当前用户'"
              assistant-label="沙箱验证助手"
              :is-generating="isGenerating && isLatestAssistantMessage(index)"
            />
            <div v-if="shouldShowTypingIndicator" class="message-row assistant">
              <div class="avatar avatar--assistant">AI</div>
              <div class="bubble typing">
                <span></span><span></span><span></span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="openClawError" class="chat-error-banner">
          {{ openClawError }}
        </div>

        <div class="composer">
          <textarea v-model="inputMessage" :disabled="isChatInputDisabled" rows="3" placeholder="输入一段验证指令、一个实际场景，或者询问这个 Skill 能否完成某个任务。" @keydown.enter.exact.prevent="sendMessage"></textarea>
          <button class="send-btn" :disabled="!inputMessage.trim() || isChatInputDisabled" @click="sendMessage">发送</button>
        </div>
      </article>

      <aside class="panel scoring-side">
        <div class="panel-header compact">
          <div>
            <p class="panel-kicker">Decision Gate</p>
            <h3>评分预览</h3>
            <p>用户评分 50%，模型评分 50%，加权分达到 7 分才算通过。</p>
          </div>
        </div>
        <div v-if="!verifyResult && !verifying" class="score-card status-card">
          <div class="score-line">
            <span>当前状态</span>
            <strong>待验证</strong>
          </div>
          <p>请先完成对话，然后点击“打分评判”提交用户评分。模型评分会在提交后自动计算。</p>
        </div>

        <div v-else-if="verifying" class="score-card status-card">
          <div class="score-line">
            <span>当前状态</span>
            <strong>模型评分计算中</strong>
          </div>
          <p class="status-loading"><span class="status-dot"></span>正在计算模型评分，请稍候...</p>
        </div>

        <div v-else class="score-card">
          <div class="score-line">
            <span class="score-label">
              <i class="score-icon score-icon--user" aria-hidden="true"></i>
              人工评分
            </span>
            <strong>{{ Number(verifyResult?.user_score || 0).toFixed(1) }}</strong>
          </div>
          <div class="score-line">
            <span class="score-label">
              <i class="score-icon score-icon--model" aria-hidden="true"></i>
              模型评分
            </span>
            <strong>{{ Number(verifyResult?.ai_score || 0).toFixed(1) }}</strong>
          </div>
          <div class="score-line">
            <span class="score-label">
              <i class="score-icon score-icon--total" aria-hidden="true"></i>
              综合评分
            </span>
            <strong>{{ Number(verifyResult?.weighted_score || 0).toFixed(1) }}</strong>
          </div>
          <div class="score-line">
            <span class="score-label">
              <i class="score-icon score-icon--judge" aria-hidden="true"></i>
              判定结果
            </span>
            <strong>{{ verifyResult?.passed ? '通过' : '未通过' }}</strong>
          </div>
          <p class="score-rule">
            <i class="score-icon score-icon--rule" aria-hidden="true"></i>
            <span>评分规则：人工 50% + 模型 50%，综合分达到 7.0 为通过。</span>
          </p>
        </div>

        <div class="decision-grid">
          <div class="decision-item">
            <span>交互轮次</span>
            <strong>{{ interactionCount }}</strong>
          </div>
          <div class="decision-item">
            <span>模型状态</span>
            <strong>{{ verifyResult?.model_scoring_status === 'computed' ? '后端自动生成' : (verifyResult ? '已返回' : '未生成') }}</strong>
          </div>
        </div>
      </aside>
    </section>

    <el-dialog v-model="showScoring" title="提交验证结果" width="520px">
      <div class="submit-grid">
        <div class="score-slider-shell">
          <div class="slider-head">
            <span>用户交互评分</span>
            <strong>{{ userScore.toFixed(1) }} / 10</strong>
          </div>
          <el-slider v-model="userScore" :min="0" :max="10" :step="0.1" :show-input="true" />
          <p class="slider-hint">拖动进度条设置评分（0-10，支持小数）。</p>
        </div>
        <div class="submit-item highlight">
          <span>说明</span>
          <strong>提交后自动计算模型评分</strong>
        </div>
      </div>
      <template #footer>
        <el-button @click="showScoring = false">取消</el-button>
        <el-button type="primary" :loading="verifying" @click="submitVerification">提交验证</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showResult" title="验证结果" width="520px" :close-on-click-modal="false" @close="closeVerificationResult">
      <div class="result-shell" :class="verifyResult?.passed ? 'pass' : 'fail'">
        <div class="result-orb"></div>
        <h3>{{ verifyResult?.passed ? '验证通过' : '验证未通过' }}</h3>
        <p>加权得分：{{ verifyResult?.weighted_score?.toFixed(1) }}</p>
        <p>人工评分：{{ Number(verifyResult?.user_score || 0).toFixed(1) }}，模型评分：{{ Number(verifyResult?.ai_score || 0).toFixed(1) }}</p>
        <p>{{ verifyResult?.passed ? '这个 Skill 已更新为“已验证”，接下来可以按既定链路进入注册回流。' : '这个 Skill 会继续留在资源市场中，并更新为“验证未通过”。' }}</p>
        <div v-if="verifyResult?.passed" class="handoff-path">
          <div class="handoff-step">
            <strong>1. 当前 Skill 已通过沙箱验证</strong>
          </div>
          <div class="handoff-link"></div>
          <div class="handoff-step">
            <strong>2. 下一步进入注册回流，完成生产沉淀</strong>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="closeVerificationResult">关闭</el-button>
        <el-button v-if="verifyResult?.passed" type="primary" @click="goToRegistration">去注册回流</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { skillApi } from '@/api/skill'
import { fetchOpenClawConfig } from '@/config/openclaw'
import { useOpenClaw } from '@/composables/useOpenClaw'
import { useUserStore } from '@/stores/user'
import { normalizeHistoryMessage } from '@/utils/openclawMessages'
import ChatMessageItem from '@/components/ChatMessageItem.vue'
import TableSkeleton from '@/components/common/TableSkeleton.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const {
  isConnected,
  activeSession: openClawActiveSession,
  connect,
  createSession,
  sessions: openClawSessions,
  messages: openClawMessages,
  isGenerating: openClawGenerating,
  loadSessions: loadOpenClawSessions,
  sendMessage: sendOpenClawMessage,
  switchSession: switchOpenClawSession,
} = useOpenClaw()

const currentStep = ref('select')
const loadingSkills = ref(false)
const sandboxSkills = ref([])
const selectedSkill = ref(null)
const historyRecords = ref([])
const historyLoading = ref(false)
const historyError = ref('')
const selectedRecord = ref(null)
const inputMessage = ref('')
const messageScroller = ref(null)
const userScore = ref(5.0)
const showScoring = ref(false)
const showResult = ref(false)
const verifyResult = ref(null)
const verifying = ref(false)
const openClawReady = ref(false)
const openClawError = ref('')
const messageTimestamps = new WeakMap()
const DRAFT_STORAGE_KEY = 'sandbox_verify_drafts_v1'
const draftRecords = ref([])
const deletingHistoryIds = ref([])
const draftPersistenceEnabled = ref(true)

const pendingCount = computed(() => sandboxSkills.value.filter((item) => item.verification_status === 'unverified').length)
const verifiedCount = computed(() => sandboxSkills.value.filter((item) => item.verification_status === 'verified').length)
const failedCount = computed(() => sandboxSkills.value.filter((item) => item.verification_status === 'failed').length)
const messages = computed(() => openClawMessages.value.map((message) => {
  const normalized = normalizeHistoryMessage(message)
  return {
    ...normalized,
    timestamp: normalized.timestamp || getMessageTimestamp(message),
  }
}))
const conversationMessages = computed(() => messages.value.map((message) => ({
  role: message.role,
  content: message.content,
  timestamp: normalizeVerificationTimestamp(message.timestamp),
})))
const isGenerating = computed(() => openClawGenerating.value)
const interactionCount = computed(() => conversationMessages.value.filter((item) => item.role === 'user').length)
const isChatInputDisabled = computed(() => !openClawReady.value || isGenerating.value)
const latestAssistantMessageIndex = computed(() => {
  for (let index = messages.value.length - 1; index >= 0; index -= 1) {
    if (messages.value[index]?.role === 'assistant') {
      return index
    }
  }
  return -1
})
const shouldShowTypingIndicator = computed(() => isGenerating.value && latestAssistantMessageIndex.value === -1)
const selectedRecordMessages = computed(() => {
  const record = selectedRecord.value
  if (!record) return []
  if (record.history_source === 'openclaw_local' && Array.isArray(record.local_session_messages) && record.local_session_messages.length > 0) {
    return record.local_session_messages
  }
  return Array.isArray(record.conversation_messages) ? record.conversation_messages : []
})
const historyItems = computed(() => {
  const normalizedDrafts = draftRecords.value.map((draft) => ({
    ...draft,
    id: draft.id || `draft-${draft.skill_id}`,
    record_type: 'draft',
  }))
  const normalizedRecords = historyRecords.value.map((record) => ({
    ...record,
    record_type: 'verified',
  }))
  return [...normalizedDrafts, ...normalizedRecords].sort((a, b) => {
    const aTime = new Date(a.updated_at || a.created_at || 0).getTime()
    const bTime = new Date(b.updated_at || b.created_at || 0).getTime()
    return bTime - aTime
  })
})

function verificationLabel(value) {
  if (value === 'verified') return '已验证'
  if (value === 'failed') return '验证未通过'
  return '未验证'
}
function registrationLabel(value) {
  return value === 'registered' ? '已注册' : '未注册'
}
function verificationClass(value) {
  return value === 'verified' ? 'badge--verified' : value === 'failed' ? 'badge--failed' : 'badge--unverified'
}
function registrationClass(value) {
  return value === 'registered' ? 'badge--registered' : 'badge--unregistered'
}

function displaySource(skill, joiner = ' + ') {
  if (!skill) return '直接上传'
  if (skill.generation_source === 'evolution') return '自我演进检测'
  const sourceTitles = skill.source_skill_titles || []
  if (sourceTitles.length > 0) return sourceTitles.join(joiner)
  const sources = skill.source_skill_ids || []
  if (sources.length > 0) return sources.join(joiner)
  return '直接上传'
}

function loadDraftRecords() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    const drafts = Object.values(parsed || {}).filter((item) => item && item.skill_id)
    draftRecords.value = drafts
  } catch {
    draftRecords.value = []
  }
}

function persistDraftRecords(records) {
  const nextMap = {}
  for (const record of records) {
    if (!record || !record.skill_id) continue
    nextMap[String(record.skill_id)] = record
  }
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(nextMap))
  draftRecords.value = Object.values(nextMap)
}

function upsertDraftRecord() {
  if (!draftPersistenceEnabled.value) return
  if (currentStep.value !== 'chat' || !selectedSkill.value?.id) return
  const hasConversation = conversationMessages.value.length > 0
  const hasInputDraft = Boolean(inputMessage.value.trim())
  if (!hasConversation && !hasInputDraft) return

  const now = new Date().toISOString()
  const skillId = selectedSkill.value.id
  const record = {
    id: `draft-${skillId}`,
    skill_id: skillId,
    snapshot_title: selectedSkill.value.title,
    snapshot_description: selectedSkill.value.description || '',
    source_skill_ids: selectedSkill.value.source_skill_ids || [],
    source_skill_titles: selectedSkill.value.source_skill_titles || [],
    generation_source: selectedSkill.value.generation_source || 'manual',
    environment: 'sandbox',
    passed: false,
    session_key: openClawActiveSession.value || null,
    conversation_messages: conversationMessages.value,
    input_message: inputMessage.value,
    updated_at: now,
    created_at: now,
  }

  const existing = draftRecords.value.find((item) => item.skill_id === skillId)
  if (existing?.created_at) {
    record.created_at = existing.created_at
  }

  const merged = draftRecords.value.filter((item) => item.skill_id !== skillId)
  merged.push(record)
  persistDraftRecords(merged)
}

function removeDraftRecord(skillId) {
  const remain = draftRecords.value.filter((item) => item.skill_id !== skillId)
  persistDraftRecords(remain)
}

function isHistoryDeleting(recordId) {
  return deletingHistoryIds.value.includes(recordId)
}

async function deleteHistoryRecord(record) {
  if (!record || isHistoryDeleting(record.id)) return
  deletingHistoryIds.value = [...deletingHistoryIds.value, record.id]
  try {
    if (record.record_type === 'draft') {
      removeDraftRecord(record.skill_id)
    } else {
      await skillApi.deleteVerificationRecord(record.id)
      historyRecords.value = historyRecords.value.filter((item) => item.id !== record.id)
    }

    if (selectedRecord.value?.id === record.id) {
      selectedRecord.value = null
    }
  } catch (error) {
    ElMessage.error(error.message || '删除历史记录失败')
  } finally {
    deletingHistoryIds.value = deletingHistoryIds.value.filter((id) => id !== record.id)
  }
}

function renderMarkdown(text) {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>')
}

function getMessageTimestamp(message) {
  if (message?.timestamp) return message.timestamp
  if (!messageTimestamps.has(message)) {
    messageTimestamps.set(message, new Date().toISOString())
  }
  return messageTimestamps.get(message)
}

function isLatestAssistantMessage(index) {
  return latestAssistantMessageIndex.value === index
}

function normalizeVerificationTimestamp(value) {
  if (value == null || value === '') return undefined
  if (typeof value === 'string') return value
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString()
    }
  }
  return String(value)
}

function formatTimestamp(value) {
  if (!value) return '时间未知'
  const date = new Date(normalizeDisplayTimestamp(value))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

function normalizeDisplayTimestamp(value) {
  if (typeof value !== 'string') return value
  if (!value.includes('T')) return value
  if (/[zZ]$/.test(value) || /[+-]\d{2}:\d{2}$/.test(value)) return value
  return `${value}Z`
}

function getRecordDisplayTimestamp(record) {
  if (!record) return ''
  if (record.record_type === 'draft') {
    return record.updated_at || record.created_at || ''
  }
  return record.verified_at || record.updated_at || record.created_at || ''
}

async function loadSandboxSkills() {
  loadingSkills.value = true
  try {
    const response = await skillApi.getSandboxSkills()
    sandboxSkills.value = response.skills || []
    const querySkillId = Number(route.query.skillId)
    if (querySkillId) {
      const matched = sandboxSkills.value.find((item) => item.id === querySkillId)
      if (matched) {
        await selectSkill(matched)
      }
    }
  } catch (error) {
    ElMessage.error(error.message || '加载沙箱 Skill 失败')
  } finally {
    loadingSkills.value = false
  }
}

async function loadHistoryRecords() {
  historyLoading.value = true
  historyError.value = ''
  try {
    const response = await skillApi.getVerificationRecords()
    historyRecords.value = response.records || []
  } catch (error) {
    historyError.value = error.message || '加载历史验证记录失败'
    historyRecords.value = []
  } finally {
    historyLoading.value = false
  }
}

async function openHistory() {
  upsertDraftRecord()
  currentStep.value = 'history'
  selectedRecord.value = null
  loadDraftRecords()
  await loadHistoryRecords()
}

async function selectHistoryRecord(recordId) {
  try {
    const response = await skillApi.getVerificationRecord(recordId)
    selectedRecord.value = response.record || null
  } catch (error) {
    ElMessage.error(error.message || '加载历史详情失败')
  }
}

async function resumeDraftConversation(draftRecord) {
  if (!draftRecord?.skill_id) return
  const matchedSkill = sandboxSkills.value.find((item) => item.id === draftRecord.skill_id)
  if (!matchedSkill) {
    ElMessage.warning('该草稿对应的 Skill 已不在当前沙箱列表中')
    return
  }

  selectedSkill.value = matchedSkill
  draftPersistenceEnabled.value = true
  verifyResult.value = null
  showResult.value = false
  showScoring.value = false
  currentStep.value = 'chat'
  inputMessage.value = draftRecord.input_message || ''

  await initializeOpenClaw(draftRecord.session_key)

  if ((!openClawMessages.value || openClawMessages.value.length === 0) && Array.isArray(draftRecord.conversation_messages)) {
    openClawMessages.value = draftRecord.conversation_messages.map((item) => ({
      role: item.role,
      content: item.content,
      timestamp: item.timestamp,
    }))
  }

  nextTick(scrollToBottom)
}

async function onHistoryItemClick(record) {
  if (record?.record_type === 'draft') {
    await resumeDraftConversation(record)
    return
  }
  await selectHistoryRecord(record.id)
}

async function selectSkill(skill) {
  selectedSkill.value = skill
  draftPersistenceEnabled.value = true
  verifyResult.value = null
  showResult.value = false
  showScoring.value = false
}

async function initializeOpenClaw(preferredSessionKey = null) {
  openClawError.value = ''
  openClawReady.value = false
  try {
    const config = await fetchOpenClawConfig()
    await connect(config.gatewayUrl, config.authToken, config.authMode)
    await loadOpenClawSessions()
    if (selectedSkill.value) {
      const targetSessionKey = preferredSessionKey
      if (targetSessionKey && openClawSessions.value.some((session) => session.key === targetSessionKey)) {
        await switchOpenClawSession(targetSessionKey)
      } else {
        await createSession(`沙箱验证 - ${selectedSkill.value.title}`)
      }
    }
    openClawReady.value = isConnected.value
  } catch (error) {
    openClawError.value = error.message || '连接 OpenClaw Gateway 失败'
    openClawReady.value = false
  }
}

async function enterChat() {
  if (!selectedSkill.value) {
    ElMessage.warning('请先选择一个待验证 Skill')
    return
  }
  draftPersistenceEnabled.value = true
  currentStep.value = 'chat'
  await initializeOpenClaw()
  nextTick(scrollToBottom)
}

async function sendMessage() {
  const content = inputMessage.value.trim()
  if (!content || isGenerating.value || !openClawReady.value) return
  inputMessage.value = ''
  scrollToBottom()
  try {
    await sendOpenClawMessage(content)
    scrollToBottom()
  } catch (error) {
    openClawError.value = error.message || '发送消息失败'
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (messageScroller.value) {
      messageScroller.value.scrollTop = messageScroller.value.scrollHeight
    }
  })
}

async function submitVerification() {
  if (!selectedSkill.value) return
  showScoring.value = false
  verifying.value = true
  try {
    const submittedSkillId = selectedSkill.value.id
    const response = await skillApi.verifySkill(selectedSkill.value.id, {
      user_score: userScore.value,
      verified_by: userStore.userId,
      session_key: openClawActiveSession.value || null,
      conversation_messages: conversationMessages.value,
    })
    draftPersistenceEnabled.value = false
    verifyResult.value = response
    showResult.value = true
    historyRecords.value = []
    selectedRecord.value = null
    historyError.value = ''
    await loadSandboxSkills()
      if (selectedSkill.value) {
        const refreshed = sandboxSkills.value.find((item) => item.id === selectedSkill.value.id)
        if (refreshed) selectedSkill.value = refreshed
      }
      removeDraftRecord(submittedSkillId)
  } catch (error) {
    draftPersistenceEnabled.value = true
    ElMessage.error(error.message || '提交验证失败')
  } finally {
    verifying.value = false
  }
}

function openScoringDialog() {
  const current = verifyResult.value?.user_score
  userScore.value = typeof current === 'number' ? Number(current.toFixed(1)) : 5.0
  showScoring.value = true
}

function finalizeVerificationSession() {
  draftPersistenceEnabled.value = false
  showScoring.value = false
  showResult.value = false
  verifyResult.value = null
  inputMessage.value = ''
  openClawError.value = ''
  selectedSkill.value = null
  currentStep.value = 'select'
}

function closeVerificationResult() {
  finalizeVerificationSession()
}

function goToRegistration() {
  const skillId = selectedSkill.value?.id
  finalizeVerificationSession()
  if (skillId) {
    router.push({ path: '/registration-backflow', query: { skillId: String(skillId) } })
  }
}

watch(
  [conversationMessages, inputMessage, currentStep, selectedSkill, openClawReady],
  () => {
    upsertDraftRecord()
  },
  { deep: true }
)

onBeforeRouteLeave((to, from, next) => {
  upsertDraftRecord()
  next()
})

onUnmounted(() => {
  upsertDraftRecord()
})

onMounted(async () => {
  loadDraftRecords()
  await loadSandboxSkills()
})
</script>

<style scoped>
.sandbox-page,
.verify-layout,
.skill-grid,
.history-shell {
  display: grid;
  gap: 22px;
}

.hero-shell,
.panel,
.skill-tile,
.score-card,
.final-score,
.empty-card,
.score-gauge-card {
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
  background: linear-gradient(135deg, rgba(50, 230, 255, 0.08), transparent 36%);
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
  max-width: 760px;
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
  font-size: 30px;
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
}

.track-node.accent {
  color: var(--color-accent);
}

.track-node.success {
  color: var(--color-success);
}

.track-node.warning {
  color: var(--color-warning);
}

.track-link {
  height: 28px;
  width: 1px;
  margin: 0 auto;
  background: linear-gradient(180deg, rgba(77, 141, 255, 0.16), rgba(50, 230, 255, 0.72));
}

.panel {
  padding: 20px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}

.panel-header.compact {
  margin-bottom: 14px;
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
  line-height: 1.7;
}

.queue-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}

.queue-tile {
  padding: 16px;
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
}

.queue-tile span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
}

.queue-tile strong {
  display: block;
  margin-top: 10px;
  font-size: 22px;
}

.skill-grid {
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}

.skill-tile {
  padding: 18px;
  text-align: left;
  color: inherit;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.skill-tile.selected {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary-soft);
}

.skill-tile:hover {
  transform: translateY(-3px);
}

.skill-tile__trace {
  position: absolute;
  top: 0;
  left: 18px;
  right: 18px;
  height: 2px;
  background: linear-gradient(90deg, rgba(77, 141, 255, 0), rgba(77, 141, 255, 0.8), rgba(50, 230, 255, 0.8), rgba(77, 141, 255, 0));
}

.tile-head {
  display: flex;
  justify-content: space-between;
  gap: 14px;
}

.tile-head h4 {
  margin: 0;
  font-size: 18px;
}

.tile-head p {
  margin: 10px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.badge-row,
.context-ribbon {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.badge {
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.badge--sandbox {
  background: rgba(255, 191, 77, 0.14);
  color: var(--color-warning);
}

.badge--verified,
.badge--registered {
  background: rgba(48, 212, 154, 0.14);
  color: var(--color-success);
}

.badge--unverified,
.badge--unregistered {
  background: rgba(255, 191, 77, 0.14);
  color: var(--color-warning);
}

.badge--failed {
  background: rgba(222, 84, 124, 0.14);
  color: var(--color-danger);
}

.badge--draft {
  background: rgba(77, 141, 255, 0.16);
  color: var(--color-primary);
}

.tile-meta {
  display: grid;
  gap: 6px;
  margin-top: 12px;
  color: var(--color-text-sub);
  font-size: 13px;
}

.empty-card {
  grid-column: 1 / -1;
  text-align: center;
  padding: 52px 20px;
}

.empty-orb {
  width: 88px;
  height: 88px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(50, 230, 255, 0.28), rgba(77, 141, 255, 0.08));
  box-shadow: 0 0 34px rgba(50, 230, 255, 0.16);
}

.verify-layout {
  grid-template-columns: 1.4fr 0.85fr;
}

.history-layout {
  display: grid;
  gap: 18px;
}

.history-shell {
  grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
  align-items: start;
}

.history-list,
.history-detail {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.history-record-shell {
  display: block;
}

.history-record {
  width: 100%;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-panel-strong);
  color: inherit;
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.history-record:hover,
.history-record.selected {
  border-color: var(--color-primary);
  transform: translateY(-2px);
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

.history-record__top,
.history-record__meta,
.history-detail__header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.history-record__meta {
  margin-top: 10px;
  color: var(--color-text-sub);
  font-size: 13px;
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
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
  font-size: 13px;
  font-weight: 600;
}

.history-delete:hover {
  color: var(--color-danger);
  border-color: rgba(222, 84, 124, 0.36);
  background: rgba(222, 84, 124, 0.08);
  transform: translateY(-1px);
}

.history-delete:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.history-detail {
  padding: 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  overflow: hidden;
}

.history-score-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}

.history-detail__header > * {
  min-width: 0;
}

.history-detail__header h3,
.history-detail__header p {
  overflow-wrap: anywhere;
}

.history-detail__metrics,
.history-detail__transcript {
  min-width: 0;
}

.history-empty {
  min-height: 220px;
  align-content: center;
}

.history-message-board {
  height: 320px;
  max-height: 320px;
  overflow-y: auto;
  overflow-x: hidden;
}

.dialogue-panel {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  min-height: 720px;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.context-ribbon {
  padding: 12px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  margin-bottom: 14px;
}

.ribbon-text {
  color: var(--color-text-sub);
  font-size: 13px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.message-board-shell {
  position: relative;
  min-height: 0;
  min-width: 0;
}

.board-corners::before,
.board-corners::after {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  z-index: 2;
}

.board-corners::before {
  top: 10px;
  left: 10px;
  border-top: 1px solid rgba(50, 230, 255, 0.35);
  border-left: 1px solid rgba(50, 230, 255, 0.35);
}

.board-corners::after {
  right: 10px;
  bottom: 10px;
  border-right: 1px solid rgba(50, 230, 255, 0.35);
  border-bottom: 1px solid rgba(50, 230, 255, 0.35);
}

.message-board {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.02), transparent),
    linear-gradient(180deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    var(--color-panel-strong);
  background-size: auto, auto 24px, auto;
  padding: 16px;
  overflow-y: auto;
  overflow-x: hidden;
  display: grid;
  gap: 14px;
  height: 600px;
  max-height: 600px;
  min-width: 0;
}

.message-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.message-row.user {
  flex-direction: row-reverse;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  color: var(--color-text-main);
  font-weight: 700;
  font-size: 14px;
}

.avatar--user {
  background: linear-gradient(135deg, rgba(77, 141, 255, 0.18), rgba(50, 230, 255, 0.2));
  color: #1f4ecf;
}

.avatar--assistant {
  background: linear-gradient(135deg, rgba(127, 152, 186, 0.12), rgba(127, 152, 186, 0.08));
  color: var(--color-text-main);
}

.bubble {
  max-width: min(78%, 700px);
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  padding: 14px 16px;
}

.message-row.user .bubble {
  background: linear-gradient(135deg, rgba(77, 141, 255, 0.18), rgba(50, 230, 255, 0.14));
}

.bubble-role {
  font-size: 12px;
  color: var(--color-text-sub);
  margin-bottom: 6px;
}

.bubble-text {
  line-height: 1.7;
}

.bubble-text :deep(code) {
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(127, 152, 186, 0.16);
}

.typing {
  display: flex;
  gap: 8px;
}

.typing span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color-primary);
  animation: pulse 1.1s infinite ease-in-out;
}

.typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.typing span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes pulse {
  0%, 100% { transform: translateY(0); opacity: 0.4; }
  50% { transform: translateY(-4px); opacity: 1; }
}

.composer {
  display: grid;
  grid-template-columns: 1fr 120px;
  gap: 12px;
  margin-top: 14px;
}

.chat-error-banner {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(222, 84, 124, 0.35);
  background: rgba(222, 84, 124, 0.12);
  color: var(--color-danger);
}

.composer textarea {
  resize: none;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  color: var(--color-text-main);
  padding: 14px 16px;
  outline: none;
}

.composer textarea:disabled,
.send-btn:disabled {
  cursor: not-allowed;
}

.send-btn {
  border: none;
  border-radius: var(--radius-md);
  border: 1px solid rgba(77, 141, 255, 0.26);
  background: linear-gradient(135deg, #2f66da, #3b80f3);
  color: #f3f8ff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1;
  min-height: 52px;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
}

.send-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 10px 22px rgba(45, 102, 210, 0.22);
  filter: saturate(1.03);
}

.scoring-side {
  display: grid;
  gap: 16px;
  align-content: start;
}

.score-gauge-card,
.score-card,
.final-score {
  padding: 18px;
}

.score-gauge-card {
  display: grid;
  gap: 16px;
}

.score-gauge {
  width: 170px;
  height: 170px;
  margin: 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  padding: 14px;
}

.score-gauge__inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--color-panel-strong);
  display: grid;
  place-items: center;
  text-align: center;
}

.score-gauge__inner span {
  color: var(--color-text-sub);
  font-size: 12px;
}

.score-gauge__inner strong {
  display: block;
  margin-top: 8px;
  font-family: var(--font-display);
  font-size: 40px;
}

.threshold-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--color-border);
}

.threshold-line.pass strong {
  color: var(--color-success);
}

.threshold-line.fail strong {
  color: var(--color-warning);
}

.score-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 6px 0;
}

.score-line span {
  color: var(--color-text-sub);
}

.score-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.score-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  border: 1px solid transparent;
}

.score-icon--user {
  background: rgba(77, 141, 255, 0.14);
  border-color: rgba(77, 141, 255, 0.25);
}
.score-icon--user::before { content: '人'; color: #2f66da; font-weight: 700; }

.score-icon--model {
  background: rgba(50, 230, 255, 0.14);
  border-color: rgba(50, 230, 255, 0.28);
}
.score-icon--model::before { content: '模'; color: #0f9fb4; font-weight: 700; }

.score-icon--total {
  background: rgba(98, 116, 255, 0.14);
  border-color: rgba(98, 116, 255, 0.24);
}
.score-icon--total::before { content: '总'; color: #3f57d8; font-weight: 700; }

.score-icon--judge {
  background: rgba(48, 212, 154, 0.14);
  border-color: rgba(48, 212, 154, 0.28);
}
.score-icon--judge::before { content: '判'; color: #159d72; font-weight: 700; }

.score-icon--rule {
  background: rgba(127, 152, 186, 0.16);
  border-color: rgba(127, 152, 186, 0.3);
}
.score-icon--rule::before { content: '规'; color: #586d95; font-weight: 700; }

.score-rule {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.status-card p {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.status-loading {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color-accent);
  box-shadow: 0 0 12px rgba(50, 230, 255, 0.35);
  animation: pulse 1s ease-in-out infinite;
}

.ai-card p,
.final-score p {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.decision-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.decision-item {
  padding: 16px;
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.03);
  min-width: 0;
}

.decision-item span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
}

.decision-item strong {
  display: block;
  margin-top: 10px;
  font-size: 20px;
  overflow-wrap: anywhere;
}

.final-score.pass {
  background: linear-gradient(180deg, rgba(48, 212, 154, 0.12), transparent 55%), var(--color-panel);
}

.final-score.fail {
  background: linear-gradient(180deg, rgba(255, 191, 71, 0.12), transparent 55%), var(--color-panel);
}

.submit-grid {
  display: grid;
  gap: 14px;
}

.submit-item {
  display: flex;
  justify-content: space-between;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
}

.submit-item.highlight {
  border-color: var(--color-primary);
}

.result-shell {
  text-align: center;
  padding: 14px 0 8px;
}

.result-orb {
  width: 88px;
  height: 88px;
  margin: 0 auto 18px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(50, 230, 255, 0.95), rgba(77, 141, 255, 0.3));
  box-shadow: 0 0 38px rgba(77, 141, 255, 0.32);
}

.result-shell.fail .result-orb {
  background: radial-gradient(circle, rgba(255, 191, 71, 0.95), rgba(222, 84, 124, 0.18));
  box-shadow: 0 0 38px rgba(255, 191, 71, 0.24);
}

.result-shell h3 {
  margin: 0 0 10px;
  font-size: 24px;
}

.result-shell p {
  margin: 8px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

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

@media (max-width: 1180px) {
  .hero-shell,
  .verify-layout,
  .history-shell {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .hero-metrics,
  .queue-summary,
  .skill-grid,
  .composer,
  .decision-grid,
  .history-score-grid {
    grid-template-columns: 1fr;
  }

  .panel-header,
  .header-actions,
  .tile-head {
    flex-direction: column;
    align-items: stretch;
  }

  .history-record-shell {
    display: block;
  }

  .history-record__layout {
    grid-template-columns: 1fr;
  }

  .history-record__actions {
    grid-auto-flow: column;
    justify-content: start;
    justify-items: start;
    padding-top: 0;
  }

  .bubble {
    max-width: 100%;
  }
}

@media (max-width: 1280px) {
  .history-score-grid {
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  }
}

/* Template refresh */
.hero-shell,
.panel,
.skill-tile,
.score-card,
.final-score,
.empty-card,
.score-gauge-card,
.queue-tile,
.decision-item,
.submit-item,
.handoff-step,
.threshold-line {
  border-radius: 14px;
}

.hero-shell::before {
  display: none;
}

.hero-shell,
.panel,
.score-card,
.final-score,
.empty-card,
.score-gauge-card {
  background: var(--color-panel);
}

.track-node,
.hero-metric,
.queue-tile,
.skill-tile,
.decision-item,
.submit-item,
.handoff-step,
.threshold-line {
  background: #f8fafc;
}

:root[data-theme='dark'] .track-node,
:root[data-theme='dark'] .hero-metric,
:root[data-theme='dark'] .queue-tile,
:root[data-theme='dark'] .skill-tile,
:root[data-theme='dark'] .decision-item,
:root[data-theme='dark'] .submit-item,
:root[data-theme='dark'] .handoff-step,
:root[data-theme='dark'] .threshold-line {
  background: var(--color-panel-strong);
}

.panel-kicker,
.eyebrow {
  color: var(--color-text-muted);
}

.track-link,
.handoff-link {
  width: 2px;
  background: var(--color-border);
}
</style>
