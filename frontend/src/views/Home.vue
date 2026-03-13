<template>
  <div class="market-page">
    <section class="page-header">
      <div class="page-header__copy">
        <p class="eyebrow">Resource Market</p>
        <h2>资源市场</h2>
        <p>浏览并检索全量 Skill 资源，支持按归属、业务类型与组织/项目快速筛选。</p>
      </div>
      <div class="page-header__stats">
        <div class="stat-chip">
          <span>总 Skills</span>
          <strong>{{ skills.length }}</strong>
        </div>
        <div class="stat-chip">
          <span>待验证</span>
          <strong>{{ verificationQueueCount }}</strong>
        </div>
        <div class="stat-chip">
          <span>已注册</span>
          <strong>{{ registeredCount }}</strong>
        </div>
      </div>
    </section>

    <section class="filter-card">
      <div class="filter-header">
        <div>
          <h2>筛选条件</h2>
          <p>按归属、业务类型、组织/项目名称和关键词筛选 Skill。</p>
        </div>
        <button class="tag-toggle-btn" @click="showBadgeLabels = !showBadgeLabels">
          {{ showBadgeLabels ? '隐藏标签' : '展示标签' }}
        </button>
      </div>

      <div class="filter-grid">
        <div class="field-block">
          <label>归属</label>
          <el-select v-model="filters.ownership" clearable placeholder="全部" @change="loadSkills">
            <el-option label="项目" value="project" />
            <el-option label="组织" value="organization" />
            <el-option label="公共" value="public" />
          </el-select>
        </div>
        <div class="field-block">
          <label>业务类型</label>
          <el-select v-model="filters.businessType" clearable placeholder="全部">
            <el-option v-for="item in businessTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="field-block">
          <label>{{ projectFilterLabel }}</label>
          <el-select v-model="filters.projectName" clearable filterable placeholder="全部" @change="loadSkills">
            <el-option v-for="project in projectOptions" :key="project" :label="project" :value="project" />
          </el-select>
        </div>
        <div class="field-block search-block">
          <label>关键词</label>
          <el-input v-model="filters.search" placeholder="输入标题或描述关键词" @keyup.enter="loadSkills" clearable />
        </div>
      </div>
    </section>

    <section class="skills-grid">
      <TableSkeleton
        v-if="loading"
        variant="cards"
        :rows="6"
        :card-min-width="300"
      />
      <template v-else>
        <article v-for="skill in skills" :key="skill.id" class="skill-card-shell" @click="viewSkill(skill)">
          <span class="skill-card__stripe" :class="stripeClass(skill)"></span>
          <div class="skill-card">
            <div class="skill-card__header">
              <div class="skill-card__identity">
                <div class="skill-card__icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 2 3 7l9 5 9-5-9-5Z" />
                    <path d="M3 12l9 5 9-5" />
                    <path d="M3 17l9 5 9-5" />
                  </svg>
                </div>
                <div class="skill-card__title-block">
                  <h3>{{ skill.title }}</h3>
                </div>
              </div>

              <div class="badge-control">
                <button class="badge-toggle" type="button" @click.stop>
                  <span class="badge-dot" :class="stripeClass(skill)"></span>
                  <span>{{ skillTagItems(skill).length }} 个标签</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <div class="badge-dropdown" :class="{ 'badge-dropdown--open': showBadgeLabels }" @click.stop>
                  <div class="badge-dropdown__title">全部标签</div>
                  <span
                    v-for="tag in skillTagItems(skill)"
                    :key="tag.key"
                    class="badge-dropdown__item"
                    :class="[showBadgeLabels ? 'badge' : 'tag-pill', tag.kind]"
                  >
                    {{ tag.label }}
                  </span>
                </div>
              </div>
            </div>

            <div class="skill-card__summary">
              <p>{{ skill.description || '暂无描述' }}</p>
            </div>

            <div class="skill-card__footer" @click.stop>
              <button class="primary-action" @click="downloadSkill(skill.id)">下载</button>
              <button v-if="canEdit(skill)" class="icon-action" @click="editSkill(skill.id)">编辑</button>
              <button v-if="canDelete(skill)" class="icon-action danger" @click="deleteSkill(skill.id)">删除</button>
            </div>
          </div>
        </article>

        <div v-if="skills.length === 0" class="empty-panel">
          <div class="empty-panel__icon"></div>
          <h3>暂无可用 Skill</h3>
          <p>当前筛选条件下暂无 Skill，可调整筛选条件或上传新的 Skill。</p>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

import { skillApi } from '@/api/skill'
import { authApi } from '@/api/auth'
import { useUserStore } from '@/stores/user'
import { deriveSkillBadges } from '@/utils/skillBadges'
import TableSkeleton from '@/components/common/TableSkeleton.vue'

const router = useRouter()
const userStore = useUserStore()
const skills = ref([])
const loading = ref(false)
const projectOptions = ref([])
const showBadgeLabels = ref(false)

const filters = reactive({
  ownership: '',
  businessType: '',
  deliveryType: '',
  projectName: '',
  search: '',
})

const CLUSTER_INTEGRATION_TYPE = '集群集成交付'
const BUSINESS_TYPES_BY_OWNERSHIP = {
  project: ['集群集成交付', '迁移调优'],
  personal: ['集群集成交付', '迁移调优'],
  organization: ['集群集成交付', '迁移调优'],
  public: ['办公协同'],
}
const ALL_BUSINESS_TYPES = ['集群集成交付', '迁移调优', '办公协同']

const verificationQueueCount = computed(() => skills.value.filter((item) => item.verification_status === 'unverified').length)
const registeredCount = computed(() => skills.value.filter((item) => item.registration_status === 'registered').length)
const projectFilterLabel = computed(() => (filters.ownership === 'organization' ? '组织名称' : '项目名称'))
const businessTypeOptions = computed(() => {
  const types = filters.ownership ? (BUSINESS_TYPES_BY_OWNERSHIP[filters.ownership] || ALL_BUSINESS_TYPES) : ALL_BUSINESS_TYPES
  return types.map((type) => ({ label: type, value: type }))
})

watch(() => filters.businessType, () => loadSkills())
watch(
  () => filters.ownership,
  () => {
    filters.projectName = ''
    loadProjects()
  },
)

async function loadProjects() {
  try {
    if (filters.ownership === 'organization') {
      const response = await authApi.getPublicOrganizationUnits()
      projectOptions.value = response.organization_units || []
      return
    }
    const response = await authApi.getPublicProjects()
    projectOptions.value = response.organizations || []
  } catch {
    projectOptions.value = []
  }
}

async function loadSkills() {
  loading.value = true
  try {
    const params = {}
    if (filters.ownership) params.ownership = filters.ownership
    if (filters.businessType) params.business_type = filters.businessType
    if (filters.projectName) params.project_name = filters.projectName
    if (filters.search) params.search = filters.search
    const response = await skillApi.getSkills(params)
    skills.value = response.skills || []
  } catch (error) {
    ElMessage.error(error.message || '加载 Skill 列表失败')
  } finally {
    loading.value = false
  }
}

function skillTagItems(skill) {
  return deriveSkillBadges(skill).map((badge) => ({
    key: badge.key,
    label: badge.label,
    kind: badge.className,
  }))
}

function stripeClass(skill) {
  const stripes = ['stripe--blue', 'stripe--purple', 'stripe--green', 'stripe--amber']
  const numericId = Number(skill?.id)
  if (Number.isFinite(numericId)) {
    return stripes[Math.abs(numericId) % stripes.length]
  }
  const titleLength = (skill?.title || '').length
  return stripes[titleLength % stripes.length]
}

function canEdit(skill) {
  return userStore.isLoggedIn && (userStore.isAdmin || skill.uploader_id === userStore.userId)
}

function canDelete(skill) {
  return canEdit(skill)
}

function viewSkill(skill) {
  if (!skill?.id) return
  const detailPrefill = {
    organization_name: skill.organization_name || '',
    project_name: skill.project_name || '',
    ownership: skill.ownership || '',
    business_type: skill.business_type || '',
    verification_status: skill.verification_status || '',
    registration_status: skill.registration_status || '',
  }
  router.push({
    path: `/skill/${skill.id}`,
    state: { detailPrefill },
  })
}

function editSkill(id) {
  router.push(`/skill/${id}?edit=true`)
}

async function downloadSkill(id) {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录后再下载')
    router.push('/login')
    return
  }

  try {
    const response = await axios.get(`/api/skills/${id}/download`, {
      params: { target: 'cursor', user_id: userStore.userId },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.download = `skill-${id}.zip`
    link.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('下载成功')
    loadSkills()
  } catch {
    ElMessage.error('下载失败')
  }
}

async function deleteSkill(id) {
  try {
    await ElMessageBox.confirm('确定要删除这个 Skill 吗？', '删除确认', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
    await skillApi.deleteSkill(id)
    ElMessage.success('删除成功')
    loadSkills()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

onMounted(() => {
  loadProjects()
  loadSkills()
})
</script>

<style scoped>
.market-page {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.page-header,
.filter-card,
.skill-card,
.empty-panel {
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.filter-card {
  padding: 14px 16px;
}

.page-header {
  padding: 20px 22px;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) auto;
  align-items: start;
  gap: 16px;
}

.page-header__copy {
  display: grid;
  gap: 14px;
  max-width: 700px;
}

.eyebrow {
  margin: 0 0 8px;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.16em;
}

.page-header__copy h2,
.filter-header h2 {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.page-header__copy h2 {
  font-size: 34px;
  color: var(--color-primary);
  line-height: 1.08;
}

.filter-header h2 {
  font-size: 24px;
}

.filter-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}

.page-header__copy p,
.filter-header p {
  margin: 12px 0 0;
  color: var(--color-text-sub);
  line-height: 1.8;
}

.page-header__copy p {
  max-width: 700px;
}

.page-header__stats {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: stretch;
}

.stat-chip {
  padding: 12px;
  border-radius: 14px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  min-width: 104px;
  text-align: center;
}

.stat-chip span {
  font-size: 12px;
  color: var(--color-text-sub);
}

.stat-chip strong {
  display: block;
  margin-top: 6px;
  color: var(--color-primary);
  font-size: 28px;
  font-family: var(--font-display);
  font-weight: 750;
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 10px;
}

.field-block {
  grid-column: span 3;
  display: grid;
  gap: 6px;
}

.field-block label {
  font-size: 12px;
  color: var(--color-text-sub);
  font-weight: 600;
}

.search-block {
  grid-column: span 6;
}

.skills-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: stretch;
  min-width: 0;
}

.skills-grid > * {
  min-width: 0;
}

.skills-grid :deep(.table-skeleton--cards) {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.skill-card-shell {
  position: relative;
  padding-left: 8px;
  display: flex;
  cursor: pointer;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

.skill-card__stripe {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  border-radius: 999px;
  box-shadow: 2px 0 8px rgba(15, 23, 42, 0.1);
}

.stripe--blue {
  background: #60a5fa;
}

.stripe--purple {
  background: #a78bfa;
}

.stripe--green {
  background: #4ade80;
}

.stripe--amber {
  background: #fbbf24;
}

.skill-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  width: 100%;
  min-height: 258px;
  height: 100%;
  overflow: hidden;
  border-left: none;
  border-radius: 0 12px 12px 0;
  transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}

.skill-card-shell:hover .skill-card {
  border-color: var(--color-border-strong);
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
}

.skill-card__header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.skill-card__identity {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.skill-card__icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-panel-strong);
  border: 1px solid var(--color-border);
  color: var(--color-accent);
}

.skill-card__icon svg {
  width: 16px;
  height: 16px;
}

.skill-card__title-block h3,
.empty-panel h3 {
  margin: 0;
  font-size: 26px;
  line-height: 1.08;
  color: var(--color-primary);
  letter-spacing: -0.02em;
}

.skill-card__title-block h3 {
  font-size: 17px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.22;
}

.skill-card__summary {
  flex: 1;
  min-height: 0;
}

.skill-card__summary p,
.empty-panel p {
  margin: 0;
  color: var(--color-text-sub);
  line-height: 1.75;
}

.skill-card__summary p {
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.52;
}

.badge-control {
  position: relative;
  flex-shrink: 0;
}

.badge-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 8px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.badge-toggle svg {
  width: 12px;
  height: 12px;
  color: var(--color-text-muted);
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.badge-dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  z-index: 8;
  min-width: 138px;
  max-width: 220px;
  display: grid;
  gap: 6px;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.12);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-8px) scale(0.96);
  transition: all 0.2s ease;
  pointer-events: none;
}

.skill-card-shell:hover .badge-dropdown,
.badge-dropdown--open {
  opacity: 1;
  visibility: visible;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

.badge-dropdown__title {
  padding: 0 2px 6px;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.badge-dropdown__item {
  width: fit-content;
  max-width: 100%;
}

.tag-toggle-btn {
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
  padding: 7px 12px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.tag-toggle-btn:hover {
  border-color: var(--color-border-strong);
  background: var(--btn-secondary-bg-hover);
}

.badge,
.tag-pill {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  border: 1px solid transparent;
  line-height: 1;
}

.badge--personal { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
.badge--organization { background: #ecfeff; color: #0f766e; border-color: #99f6e4; }
.badge--public { background: #f1f5f9; color: #475569; border-color: #dbe4ef; }
.badge--project { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.badge--status { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
.badge--pending,
.badge--unverified,
.badge--unregistered { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
.badge--registered,
.badge--verified { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.badge--failed { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
.badge--business-pill { background: #eef2ff; color: #3730a3; border-color: #c7d2fe; }

.skill-card__footer {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 6px;
  margin-top: auto;
  align-items: stretch;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}

.primary-action,
.icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 34px;
  min-width: 0;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: #f8fafc;
  color: var(--color-primary);
  cursor: pointer;
  font-weight: 600;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.primary-action {
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}

.primary-action:hover,
.icon-action:hover {
  border-color: var(--color-border-strong);
}

.icon-action.danger {
  color: #dc2626;
  background: #fff5f5;
  border-color: #fecaca;
}

.empty-panel {
  grid-column: 1 / -1;
  padding: 44px 18px;
  text-align: center;
}

.empty-panel__icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(148, 163, 184, 0.28), rgba(241, 245, 249, 0.95));
}

@media (max-width: 1100px) {
  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .skills-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .skills-grid :deep(.table-skeleton--cards) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .field-block {
    grid-column: span 1;
  }

  .search-block {
    grid-column: span 2;
  }
}

@media (max-width: 900px) {
  .page-header {
    grid-template-columns: 1fr;
    padding: 22px;
  }

  .skill-card__header {
    gap: 10px;
  }

  .skill-card__identity {
    flex-direction: column;
  }

  .badge-control {
    width: 100%;
  }

  .badge-dropdown {
    right: auto;
    left: 0;
  }
}

@media (max-width: 720px) {
  .filter-grid,
  .skills-grid {
    grid-template-columns: 1fr;
  }

  .skills-grid :deep(.table-skeleton--cards) {
    grid-template-columns: 1fr;
  }

  .field-block,
  .search-block {
    grid-column: span 1;
  }

  .skill-card__title-block h3 {
    font-size: 16px;
  }

  .skill-card-shell {
    padding-left: 8px;
    min-height: 0;
  }
}
</style>
