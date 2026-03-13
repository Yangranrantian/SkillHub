<template>
  <div class="detail-page" v-loading="loading">
    <template v-if="skill && !editMode">
      <section class="hero-shell">
        <div class="hero-copy">
          <div class="hero-top">
            <button class="back-btn" @click="router.push('/')">返回资源市场</button>
            <div class="badge-row">
              <span
                v-for="badge in detailBadges"
                :key="badge.key"
                class="badge"
                :class="badge.className"
              >{{ badge.label }}</span>
            </div>
          </div>
          <h1>{{ skill.title }}</h1>
          <p>{{ skill.description || '暂无描述' }}</p>
        </div>
        <div class="hero-actions">
          <el-button v-if="canEdit" class="hero-action-btn" @click="handleEdit">编辑</el-button>
          <el-button v-if="canDelete" class="hero-action-btn" type="danger" plain @click="handleDelete">删除</el-button>
          <el-button class="hero-action-btn" type="primary" @click="handleDownload">下载资源</el-button>
        </div>
      </section>

      <section class="panel markdown-panel">
        <div class="panel-header">
          <div>
            <h3>SKILL.md</h3>
            <p>这里优先展示这个 Skill 的完整使用说明与结构内容。</p>
          </div>
        </div>
        <pre>{{ skill.skill_md_content || '未读取到 SKILL.md 内容' }}</pre>
      </section>

      <section class="panel info-switch-panel">
        <div class="panel-header">
          <div>
            <h3>补充信息</h3>
            <p>按需查看验证、来源、标签和版本等辅助信息。</p>
          </div>
        </div>

        <div class="tab-row">
          <button
            v-for="tab in infoTabs"
            :key="tab.key"
            type="button"
            class="tab-chip"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>

        <div v-if="activeTab === 'verification'" class="info-grid">
          <div class="info-card">
            <span>验证状态</span>
            <strong>{{ verificationLabel(skill.verification_status) }}</strong>
          </div>
          <div class="info-card">
            <span>注册状态</span>
            <strong>{{ registrationLabel(skill.registration_status) }}</strong>
          </div>
          <div class="info-card">
            <span>验证分数</span>
            <strong>{{ verificationScore }}</strong>
          </div>
          <div class="info-card">
            <span>验证人</span>
            <strong>{{ skill.verification_certificate?.verified_by || '暂无' }}</strong>
          </div>
          <div class="info-card info-card--wide">
            <span>验证时间</span>
            <strong>{{ formatDateTime(skill.verification_certificate?.verified_at) }}</strong>
          </div>
        </div>

        <div v-else-if="activeTab === 'source'" class="info-grid">
          <div class="info-card">
            <span>生成来源</span>
            <strong>{{ generationLabel(skill.generation_source) }}</strong>
          </div>
          <div class="info-card">
            <span>上传人</span>
            <strong>{{ skill.uploader_id || '暂无' }}</strong>
          </div>
          <div class="info-card">
            <span>来源 Skill ID</span>
            <strong>{{ (skill.source_skill_ids || []).join('、') || '暂无' }}</strong>
          </div>
          <div class="info-card" v-if="skill.generation_context?.source_projects?.length">
            <span>来源项目</span>
            <strong>{{ skill.generation_context.source_projects.join('、') }}</strong>
          </div>
          <div class="info-card" v-if="skill.generation_context?.top_action">
            <span>高频路径</span>
            <strong>{{ skill.generation_context.top_action }}</strong>
          </div>
          <div class="info-card" v-if="skill.generation_context?.hit_count">
            <span>命中次数</span>
            <strong>{{ skill.generation_context.hit_count }}</strong>
          </div>
          <div class="info-card info-card--wide" v-if="skill.generation_context?.source_log_ids?.length">
            <span>来源日志</span>
            <strong>{{ skill.generation_context.source_log_ids.join('、') }}</strong>
          </div>
        </div>

        <div v-else-if="activeTab === 'tags'" class="tag-panel">
          <span v-for="tag in skill.tags || []" :key="tag" class="tag-chip">{{ tag }}</span>
          <span v-if="!(skill.tags || []).length" class="text-muted">暂无标签</span>
        </div>

        <div v-else class="info-grid">
          <div class="info-card">
            <span>上传人</span>
            <strong>{{ skill.uploader_id }}</strong>
          </div>
          <div class="info-card">
            <span>版本</span>
            <strong>{{ skill.version }}</strong>
          </div>
          <div class="info-card">
            <span>业务类型</span>
            <strong>{{ skill.business_type }}</strong>
          </div>
          <div class="info-card">
            <span>交付细分</span>
            <strong>{{ skill.delivery_type || '暂无' }}</strong>
          </div>
          <div class="info-card">
            <span>上传时间</span>
            <strong>{{ formatDateTime(skill.upload_time) }}</strong>
          </div>
          <div class="info-card">
            <span>更新时间</span>
            <strong>{{ formatDateTime(skill.update_time) }}</strong>
          </div>
        </div>
      </section>
    </template>

    <section v-if="editMode" class="panel form-panel">
      <div class="panel-header">
        <div>
          <h3>编辑 Skill</h3>
          <p>更新基础信息，不改变现有验证与注册状态。</p>
        </div>
      </div>
      <el-form ref="formRef" :model="editForm" :rules="rules" label-position="top">
        <el-form-item label="Skill 名称" prop="title">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input v-model="editForm.description" type="textarea" :rows="4" />
        </el-form-item>
        <div class="form-grid">
          <el-form-item label="归属" prop="ownership">
            <el-select v-model="editForm.ownership">
              <el-option label="项目" value="project" />
              <el-option v-if="userStore.isAdmin" label="组织" value="organization" />
              <el-option label="公共" value="public" />
            </el-select>
          </el-form-item>
          <el-form-item label="业务类型" prop="businessType">
            <el-select v-model="editForm.businessType">
              <el-option v-for="item in businessTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="交付细分">
            <el-input v-model="editForm.deliveryType" />
          </el-form-item>
          <el-form-item label="版本号">
            <el-input v-model="editForm.version" />
          </el-form-item>
        </div>
        <el-form-item label="标签">
          <el-select
            v-model="editForm.tags"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="输入标签并回车确认"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
      <div class="actions">
        <el-button @click="cancelEdit">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

import { skillApi } from '@/api/skill'
import { useUserStore } from '@/stores/user'
import { deriveSkillBadges } from '@/utils/skillBadges'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const skill = ref(null)
const loading = ref(false)
const saving = ref(false)
const editMode = ref(false)
const activeTab = ref('verification')
const formRef = ref()

const BUSINESS_TYPES_BY_OWNERSHIP = {
  project: ['集群集成交付', '迁移调优'],
  personal: ['集群集成交付', '迁移调优'],
  organization: ['集群集成交付', '迁移调优'],
  public: ['办公协同'],
}
const ALL_BUSINESS_TYPES = ['集群集成交付', '迁移调优', '办公协同']
const infoTabs = [
  { key: 'verification', label: '验证信息' },
  { key: 'source', label: '来源信息' },
  { key: 'tags', label: '标签信息' },
  { key: 'version', label: '版本信息' },
]

const editForm = reactive({
  title: '',
  description: '',
  ownership: '',
  businessType: '',
  deliveryType: '',
  tags: [],
  version: '',
})

const rules = {
  title: [{ required: true, message: '请输入 Skill 名称', trigger: 'blur' }],
  description: [{ required: true, message: '请输入描述', trigger: 'blur' }],
  ownership: [{ required: true, message: '请选择归属', trigger: 'change' }],
  businessType: [{ required: true, message: '请选择业务类型', trigger: 'change' }],
}

const canEdit = computed(() => skill.value && (userStore.isAdmin || skill.value.uploader_id === userStore.userId))
const canDelete = computed(() => canEdit.value)
const detailBadges = computed(() => (skill.value ? deriveSkillBadges(skill.value) : []))
const verificationScore = computed(() => {
  if (!skill.value?.verification_certificate?.weighted_score && skill.value?.verification_certificate?.weighted_score !== 0) {
    return '暂无'
  }
  return `${skill.value.verification_certificate.weighted_score.toFixed(1)} / 10`
})
const businessTypeOptions = computed(() => {
  const types = editForm.ownership ? (BUSINESS_TYPES_BY_OWNERSHIP[editForm.ownership] || ALL_BUSINESS_TYPES) : ALL_BUSINESS_TYPES
  return types.map((type) => ({ label: type, value: type }))
})

function normalizeOwnershipValue(value) {
  return value === 'personal' ? 'project' : value
}

function generationLabel(value) {
  if (!value) return '暂无'
  return value === 'evolution' ? '自我演进' : '融合生成'
}

function verificationLabel(value) {
  if (value === 'verified') return '已验证'
  if (value === 'failed') return '验证未通过'
  return '未验证'
}

function registrationLabel(value) {
  return value === 'registered' ? '已注册' : '未注册'
}

function formatDateTime(value) {
  if (!value) return '暂无'
  return new Date(value).toLocaleString('zh-CN')
}

function getDetailPrefillFromState() {
  const state = window.history?.state
  if (!state || typeof state !== 'object') return null
  const prefill = state.detailPrefill
  if (!prefill || typeof prefill !== 'object') return null
  return prefill
}

async function loadSkill() {
  loading.value = true
  try {
    const response = await skillApi.getSkill(route.params.id)
    const detail = response?.skill || response
    const prefill = getDetailPrefillFromState()
    if (detail && prefill) {
      detail.organization_name = detail.organization_name || prefill.organization_name || ''
      detail.project_name = detail.project_name || prefill.project_name || ''
      detail.ownership = detail.ownership || prefill.ownership || ''
      detail.business_type = detail.business_type || prefill.business_type || ''
      detail.verification_status = detail.verification_status || prefill.verification_status || ''
      detail.registration_status = detail.registration_status || prefill.registration_status || ''
    }
    skill.value = detail
  } catch (error) {
    ElMessage.error(error.message || '加载 Skill 详情失败')
    router.push('/')
  } finally {
    loading.value = false
  }
}

function handleEdit() {
  if (!skill.value) return
  editForm.title = skill.value.title
  editForm.description = skill.value.description
  editForm.ownership = normalizeOwnershipValue(skill.value.ownership)
  editForm.businessType = skill.value.business_type
  editForm.deliveryType = skill.value.delivery_type || ''
  editForm.tags = [...(skill.value.tags || [])]
  editForm.version = skill.value.version
  editMode.value = true
}

function cancelEdit() {
  editMode.value = false
}

async function saveEdit() {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid || !skill.value) return
  saving.value = true
  try {
    const formData = new FormData()
    formData.append('title', editForm.title)
    formData.append('description', editForm.description)
    formData.append('ownership', editForm.ownership)
    formData.append('business_type', editForm.businessType)
    formData.append('delivery_type', editForm.deliveryType)
    formData.append('tags', JSON.stringify(editForm.tags))
    formData.append('version', editForm.version)
    formData.append('updater_id', userStore.userId)
    await skillApi.updateSkill(skill.value.id, formData)
    ElMessage.success('保存成功')
    editMode.value = false
    loadSkill()
  } catch (error) {
    ElMessage.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (!skill.value) return
  try {
    await ElMessageBox.confirm(`确定删除“${skill.value.title}”吗？`, '删除确认', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
    await skillApi.deleteSkill(skill.value.id)
    ElMessage.success('删除成功')
    router.push('/')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

async function handleDownload() {
  if (!skill.value) return
  try {
    const response = await axios.get(`/api/skills/${skill.value.id}/download`, {
      params: { target: 'cursor', user_id: userStore.userId },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.download = `skill-${skill.value.id}.zip`
    link.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('下载成功')
  } catch (error) {
    ElMessage.error('下载失败')
  }
}

watch(() => editForm.ownership, (ownership) => {
  const valid = ownership ? (BUSINESS_TYPES_BY_OWNERSHIP[ownership] || ALL_BUSINESS_TYPES) : ALL_BUSINESS_TYPES
  if (editForm.businessType && !valid.includes(editForm.businessType)) {
    editForm.businessType = ''
  }
})

onMounted(async () => {
  await loadSkill()
  if (route.query.edit === 'true') {
    handleEdit()
  }
})
</script>

<style scoped>
.detail-page {
  display: grid;
  gap: 22px;
}

.hero-shell,
.panel,
.info-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.hero-shell {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 28px;
}

.hero-top,
.badge-row,
.actions,
.tab-row,
.tag-panel {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.back-btn,
.tab-chip {
  border: 1px solid var(--color-border);
  background: #f8fafc;
  color: var(--color-primary);
  cursor: pointer;
}

.back-btn {
  border-radius: 10px;
  padding: 7px 12px;
  font-weight: 700;
}

.hero-copy h1 {
  margin: 10px 0 8px;
  font-size: 36px;
  font-family: var(--font-display);
  font-weight: 800;
  color: var(--color-primary);
  letter-spacing: -0.02em;
}

.hero-copy p {
  margin: 0;
  color: var(--color-text-sub);
  line-height: 1.8;
  max-width: 760px;
}

.hero-actions {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  border: 1px solid transparent;
  line-height: 1;
  white-space: nowrap;
}

.badge--personal { background: rgba(21, 112, 239, 0.12); color: var(--color-primary); }
.badge--organization { background: #ecfeff; color: #0f766e; border-color: #99f6e4; }
.badge--public { background: #f1f5f9; color: #475569; border-color: #dbe4ef; }
.badge--project { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.badge--business { color: var(--color-text-main); }
.badge--business-pill {
  padding: 7px 12px;
  border-color: #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
}
.badge--pending, .badge--unverified, .badge--unregistered { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
.badge--registered, .badge--verified { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.badge--failed { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }

.hero-action-btn {
  min-height: 42px;
  min-width: 112px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.panel {
  padding: 18px;
  border-radius: 14px;
  background: var(--color-panel);
}

.panel-header {
  margin-bottom: 18px;
}

.panel-header h3 {
  margin: 0;
  font-size: 22px;
}

.panel-header p {
  margin: 8px 0 0;
  color: var(--color-text-sub);
  line-height: 1.7;
}

.markdown-panel pre {
  margin: 0;
  padding: 18px;
  border-radius: var(--radius-md);
  background: var(--color-panel-strong);
  border: 1px solid var(--color-border);
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.8;
}

.tab-chip {
  padding: 8px 12px;
  border-radius: 10px;
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.tab-chip.active {
  color: #fff;
  background: var(--color-accent);
  border-color: var(--color-accent);
}

.tab-chip:hover {
  transform: translateY(-1px);
  border-color: var(--color-border-strong);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.info-card {
  padding: 16px;
}

.info-card span {
  display: block;
  color: var(--color-text-sub);
  font-size: 12px;
  margin-bottom: 8px;
}

.info-card strong {
  display: block;
  font-size: 16px;
  line-height: 1.6;
}

.info-card--wide {
  grid-column: 1 / -1;
}

.tag-panel {
  min-height: 72px;
  align-items: flex-start;
}

.tag-chip {
  padding: 6px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #dbe4ef;
  font-size: 12px;
}

.text-muted {
  color: var(--color-text-sub);
}

.form-panel {
  padding: 24px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1100px) {
  .hero-shell,
  .form-grid,
  .info-grid {
    display: grid;
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .hero-top {
    flex-direction: column;
  }
}
</style>
