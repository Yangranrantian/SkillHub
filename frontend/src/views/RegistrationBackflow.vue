<template>
  <div class="backflow-page">
    <section class="hero-shell">
      <div class="hero-copy">
        <p class="eyebrow">Registration Return Process</p>
        <h2>注册回流</h2>
        <p>将已在沙箱中验证通过的 Skill 回流到生产环境。这里模拟目录级迁移：从 `sandbox` 移动到 `production`，并同步更新资源市场状态。</p>

        <div class="hero-metrics">
          <div class="hero-metric">
            <span>待回流</span>
            <strong>{{ verifiedSkills.length }}</strong>
          </div>
          <div class="hero-metric">
            <span>当前选中</span>
            <strong>{{ selectedSkill?.title || '未选择' }}</strong>
          </div>
        </div>
      </div>

      <div class="hero-track">
        <div class="track-node active">沙箱产物</div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ accent: !!selectedSkill }">证书校验</div>
        <div class="track-link"></div>
        <div class="track-node" :class="{ success: showSuccess }">生产注册</div>
      </div>
    </section>

    <section v-if="!showSuccess" class="grid-shell">
      <article class="panel list-panel">
        <div class="panel-header">
          <div>
            <p class="panel-kicker">回流队列</p>
            <h3>可回流 Skill</h3>
            <p>这里只展示“已验证 + 未注册 + 沙箱环境”的 Skill。</p>
          </div>
          <span class="counter">{{ verifiedSkills.length }} 个待处理</span>
        </div>

        <div class="queue-strip">
          <div class="queue-pill">验证已通过</div>
          <div class="queue-pill">等待注册</div>
          <div class="queue-pill">沙箱已锁定</div>
        </div>

        <div class="skill-list" v-loading="loading">
          <button
            v-for="skill in verifiedSkills"
            :key="skill.id"
            class="skill-row"
            :class="{ selected: selectedSkill?.id === skill.id }"
            @click="selectSkill(skill)"
          >
            <div class="skill-row__trace"></div>
            <div class="skill-row__copy">
              <h4>{{ skill.title }}</h4>
              <p>{{ skill.description || '暂无描述' }}</p>
              <div class="meta-row">
                <span>上传人：{{ skill.uploader_id }}</span>
                <span>来源：{{ (skill.source_skill_ids || []).join(' + ') || '系统生成' }}</span>
              </div>
            </div>
            <div class="badge-row">
              <span class="badge badge--verified">已验证</span>
              <span class="badge badge--unregistered">未注册</span>
              <span class="badge badge--sandbox">沙箱</span>
            </div>
          </button>

          <div v-if="!loading && verifiedSkills.length === 0" class="empty-card">
            <div class="empty-orb"></div>
            <h4>当前没有待回流 Skill</h4>
            <p>请先到沙箱验证页，让某个 Skill 通过验证。</p>
            <el-button type="primary" @click="router.push('/sandbox-verify')">去沙箱验证</el-button>
          </div>
        </div>
      </article>

      <aside class="panel detail-panel">
        <div class="panel-header compact">
          <div>
            <p class="panel-kicker">回流关卡</p>
            <h3>回流说明</h3>
            <p>执行后会同时更新目录、环境状态和注册状态。</p>
          </div>
        </div>

        <div v-if="selectedSkill" class="detail-stack">
          <div class="gate-flow">
            <div class="gate-node">
              <span>源目录</span>
              <strong>uploads/sandbox</strong>
            </div>
            <div class="gate-link"></div>
            <div class="gate-node accent">
              <span>验证证书</span>
              <strong>{{ selectedSkill.verification_certificate?.weighted_score?.toFixed(1) || '--' }}</strong>
            </div>
            <div class="gate-link"></div>
            <div class="gate-node success">
              <span>目标目录</span>
              <strong>uploads/production</strong>
            </div>
          </div>

          <div class="info-card">
            <span class="label">当前 Skill</span>
            <strong>{{ selectedSkill.title }}</strong>
          </div>

          <div class="info-card">
            <span class="label">回流后状态</span>
            <strong>已验证 / 已注册 / 生产</strong>
          </div>

          <div class="certificate-card" v-if="selectedSkill.verification_certificate">
            <h4>验证证书摘要</h4>
            <div class="certificate-line">
              <span>生成人</span>
              <strong>{{ selectedSkill.verification_certificate.generated_by }}</strong>
            </div>
            <div class="certificate-line">
              <span>验证时间</span>
              <strong>{{ formatDateTime(selectedSkill.verification_certificate.verified_at) }}</strong>
            </div>
            <div class="certificate-line">
              <span>加权分</span>
              <strong>{{ selectedSkill.verification_certificate.weighted_score?.toFixed(1) }} / 10</strong>
            </div>
            <div class="certificate-line">
              <span>确认人</span>
              <strong>{{ selectedSkill.verification_certificate.verified_by }}</strong>
            </div>
          </div>

          <div class="ops-card">
            <el-button type="primary" size="large" :loading="registering" @click="confirmRegistration">执行注册回流</el-button>
          </div>
        </div>

        <div v-else class="empty-side">
          <h4>请选择一个 Skill</h4>
          <p>选中左侧待回流 Skill 后，这里会展示目录迁移路径与证书摘要。</p>
        </div>
      </aside>
    </section>

    <section v-else class="success-shell panel">
      <div class="success-main">
        <div class="success-orb"></div>
        <p class="eyebrow">回流完成</p>
        <h3>{{ registeredSkill?.title }}</h3>
        <p>这个 Skill 已经从沙箱环境回流到生产环境，资源市场中的状态已更新为“已验证 / 已注册 / 生产”。</p>
        <div class="badge-row center">
          <span class="badge badge--verified">已验证</span>
          <span class="badge badge--registered">已注册</span>
          <span class="badge badge--production">生产</span>
        </div>
        <div class="actions">
          <el-button @click="continueRegistration">继续处理其他 Skill</el-button>
          <el-button type="primary" @click="viewSkillDetail">查看 Skill 详情</el-button>
        </div>
      </div>

      <div class="certificate-card success-certificate" v-if="registeredSkill?.verification_certificate">
        <h4>验证证书摘要</h4>
        <div class="certificate-line">
          <span>生成人</span>
          <strong>{{ registeredSkill.verification_certificate.generated_by }}</strong>
        </div>
        <div class="certificate-line">
          <span>验证时间</span>
          <strong>{{ formatDateTime(registeredSkill.verification_certificate.verified_at) }}</strong>
        </div>
        <div class="certificate-line">
          <span>加权分</span>
          <strong>{{ registeredSkill.verification_certificate.weighted_score?.toFixed(1) }}</strong>
        </div>
        <div class="certificate-line">
          <span>确认人</span>
          <strong>{{ registeredSkill.verification_certificate.verified_by }}</strong>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const registering = ref(false)
const verifiedSkills = ref([])
const selectedSkill = ref(null)
const showSuccess = ref(false)
const registeredSkill = ref(null)

async function loadVerifiedSkills() {
  loading.value = true
  try {
    const response = await skillApi.getSkills()
    verifiedSkills.value = (response.skills || []).filter((skill) => (
      skill.environment === 'sandbox' &&
      skill.verification_status === 'verified' &&
      skill.registration_status !== 'registered'
    ))
    const querySkillId = Number(route.query.skillId)
    if (querySkillId) {
      const matched = verifiedSkills.value.find((skill) => skill.id === querySkillId)
      if (matched) selectedSkill.value = matched
    }
  } catch (error) {
    ElMessage.error(error.message || '加载待回流 Skill 失败')
  } finally {
    loading.value = false
  }
}

function selectSkill(skill) {
  selectedSkill.value = skill
}

function formatDateTime(value) {
  if (!value) return '暂无'
  return new Date(value).toLocaleString('zh-CN')
}

async function confirmRegistration() {
  if (!selectedSkill.value) {
    ElMessage.warning('请先选择一个 Skill')
    return
  }
  try {
    await ElMessageBox.confirm(`确定将“${selectedSkill.value.title}”回流到生产环境吗？`, '确认注册回流', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning',
    })
    await executeRegistration()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '注册回流失败')
    }
  }
}

async function executeRegistration() {
  if (!selectedSkill.value) return
  registering.value = true
  try {
    const response = await skillApi.registerBackflow(selectedSkill.value.id, {
      skill_id: selectedSkill.value.id,
      user_id: userStore.userId,
    })
    registeredSkill.value = response.skill
    showSuccess.value = true
    ElMessage.success('注册回流成功')
  } catch (error) {
    ElMessage.error(error.message || '注册回流失败')
  } finally {
    registering.value = false
  }
}

function continueRegistration() {
  showSuccess.value = false
  selectedSkill.value = null
  registeredSkill.value = null
  loadVerifiedSkills()
}

function viewSkillDetail() {
  if (registeredSkill.value?.id) {
    router.push(`/skill/${registeredSkill.value.id}`)
  }
}

onMounted(loadVerifiedSkills)
</script>

<style scoped>
.backflow-page,
.grid-shell,
.skill-list,
.detail-stack {
  display: grid;
  gap: 22px;
}

.hero-shell,
.panel,
.skill-row,
.info-card,
.ops-card,
.certificate-card,
.empty-card,
.queue-pill {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent), var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.hero-shell {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 20px;
  padding: 26px 28px;
}

.hero-shell::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(48, 212, 154, 0.08), transparent 34%);
  pointer-events: none;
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

.hero-copy {
  display: grid;
  gap: 18px;
}

.hero-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.track-node.active { color: var(--color-primary); }
.track-node.accent { color: var(--color-accent); }
.track-node.success { color: var(--color-success); }

.track-link {
  height: 28px;
  width: 1px;
  margin: 0 auto;
  background: linear-gradient(180deg, rgba(48, 212, 154, 0.16), rgba(50, 230, 255, 0.72));
}

.grid-shell {
  grid-template-columns: 1.2fr 0.9fr;
}

.panel {
  padding: 20px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  margin-bottom: 16px;
}

.panel-header.compact {
  align-items: flex-start;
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

.counter {
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(48, 212, 154, 0.12);
  color: var(--color-success);
  font-size: 12px;
}

.queue-strip {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.queue-pill {
  padding: 10px 14px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--color-text-sub);
}

.skill-row {
  padding: 18px;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  text-align: left;
  color: inherit;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.skill-row.selected {
  border-color: var(--color-success);
  box-shadow: 0 0 0 1px rgba(48, 212, 154, 0.12);
}

.skill-row:hover {
  transform: translateY(-2px);
}

.skill-row__trace {
  position: absolute;
  top: 0;
  left: 18px;
  right: 18px;
  height: 2px;
  background: linear-gradient(90deg, rgba(48, 212, 154, 0), rgba(48, 212, 154, 0.78), rgba(50, 230, 255, 0.7), rgba(48, 212, 154, 0));
}

.skill-row__copy h4 {
  margin: 0 0 10px;
  font-size: 18px;
}

.skill-row__copy p {
  margin: 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.meta-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 12px;
  color: var(--color-text-sub);
  font-size: 13px;
}

.badge-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-content: flex-start;
}

.badge-row.center {
  justify-content: center;
}

.badge {
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.badge--sandbox,
.badge--unregistered {
  background: rgba(255, 191, 77, 0.14);
  color: var(--color-warning);
}

.badge--verified,
.badge--registered,
.badge--production {
  background: rgba(48, 212, 154, 0.14);
  color: var(--color-success);
}

.detail-stack {
  align-content: start;
}

.gate-flow {
  display: grid;
  gap: 12px;
}

.gate-node {
  padding: 16px;
  border-radius: 18px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
}

.gate-node span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
}

.gate-node strong {
  display: block;
  margin-top: 10px;
  font-size: 20px;
}

.gate-node.accent strong {
  color: var(--color-accent);
}

.gate-node.success strong {
  color: var(--color-success);
}

.gate-link {
  height: 28px;
  width: 1px;
  margin: 0 auto;
  background: linear-gradient(180deg, rgba(48, 212, 154, 0.2), rgba(50, 230, 255, 0.72));
}

.info-card,
.ops-card,
.certificate-card {
  padding: 18px;
}

.info-card .label {
  display: block;
  color: var(--color-text-sub);
  margin-bottom: 8px;
  font-size: 12px;
}

.info-card strong {
  display: block;
  font-size: 18px;
}

.ops-card {
  text-align: center;
}

.certificate-card h4 {
  margin: 0 0 16px;
  font-size: 20px;
}

.certificate-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border);
}

.certificate-line:last-child {
  border-bottom: none;
}

.certificate-line span {
  color: var(--color-text-sub);
}

.empty-side {
  color: var(--color-text-sub);
  line-height: 1.8;
  padding: 14px 0;
}

.empty-card {
  text-align: center;
  padding: 52px 20px;
}

.empty-orb {
  width: 88px;
  height: 88px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(48, 212, 154, 0.28), rgba(50, 230, 255, 0.08));
  box-shadow: 0 0 34px rgba(48, 212, 154, 0.16);
}

.success-shell {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 22px;
  padding: 24px;
}

.success-main {
  text-align: center;
  padding: 20px;
}

.success-orb {
  width: 88px;
  height: 88px;
  margin: 0 auto 18px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(48, 212, 154, 0.95), rgba(50, 230, 255, 0.3));
  box-shadow: 0 0 38px rgba(48, 212, 154, 0.3);
}

.success-main h3 {
  margin: 0 0 10px;
  font-size: 28px;
}

.success-main p {
  margin: 8px 0 0;
  color: var(--color-text-sub);
  line-height: 1.8;
}

.actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 22px;
  flex-wrap: wrap;
}

.success-certificate {
  background: linear-gradient(180deg, rgba(48, 212, 154, 0.08), transparent 40%), var(--color-panel);
}

@media (max-width: 1180px) {
  .hero-shell,
  .grid-shell,
  .success-shell {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .hero-metrics,
  .skill-row,
  .panel-header {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .badge-row {
    justify-content: flex-start;
  }
}

/* Template refresh */
.hero-shell,
.panel,
.skill-row,
.info-card,
.ops-card,
.certificate-card,
.empty-card,
.queue-pill,
.gate-node {
  border-radius: 14px;
}

.hero-shell::before {
  display: none;
}

.hero-shell,
.panel,
.info-card,
.ops-card,
.certificate-card,
.empty-card,
.success-certificate {
  background: var(--color-panel);
}

.track-node,
.hero-metric,
.skill-row,
.queue-pill,
.gate-node {
  background: #f8fafc;
}

:root[data-theme='dark'] .track-node,
:root[data-theme='dark'] .hero-metric,
:root[data-theme='dark'] .skill-row,
:root[data-theme='dark'] .queue-pill,
:root[data-theme='dark'] .gate-node {
  background: var(--color-panel-strong);
}

.panel-kicker,
.eyebrow {
  color: var(--color-text-muted);
}

.track-link,
.gate-link {
  width: 2px;
  background: var(--color-border);
}
</style>
