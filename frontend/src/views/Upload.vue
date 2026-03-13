<template>
  <div class="page-shell upload-container">
    <section class="page-header">
      <div class="page-header__copy">
        <p class="eyebrow">Upload Center</p>
        <h2>上传资源</h2>
        <p class="page-subtitle">上传 ZIP 包并填写 Skill 基础信息，提交后进入资源市场。</p>
      </div>
    </section>

    <div class="page-panel upload-card">
      <div class="upload-area">
        <el-form :model="form" :rules="rules" ref="formRef" label-position="top" class="info-form">
          <el-form-item label="ZIP 文件">
            <div class="zip-action-row">
              <div class="zip-action-row__picker">
                <input ref="fileInput" type="file" accept=".zip" @change="handleFileSelect" />
                <div v-if="uploadedFile" class="file-tip">已选择：{{ uploadedFile.name }}</div>
              </div>
              <button
                class="btn-secondary zip-preprocess-btn"
                type="button"
                :disabled="!uploadedFile || parsingZip"
                @click="parseZip"
              >
                {{ parsingZip ? '识别中...' : '识别并填充' }}
              </button>
            </div>
            <div class="field-tip">
              可从 ZIP 中识别并自动填写 Skill 名称、描述；实际导入和解压将在上传时完成。
            </div>
          </el-form-item>

        <div class="form-grid">
          <el-form-item label="Skill 名称" prop="title">
            <el-input v-model="form.title" placeholder="请输入 Skill 名称" />
          </el-form-item>
          <el-form-item label="版本号">
            <el-input v-model="form.version" placeholder="如 1.0.0" />
          </el-form-item>
        </div>

        <el-form-item label="Skill 描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="4" placeholder="请输入 Skill 描述" />
        </el-form-item>

        <div class="form-grid">
          <el-form-item label="归属" prop="ownership">
            <el-select v-model="form.ownership" placeholder="请选择归属" :disabled="ownershipOptions.length === 1">
              <el-option v-for="item in ownershipOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="业务类型" prop="businessType">
            <el-select v-model="form.businessType" placeholder="请选择业务类型">
              <el-option v-for="item in businessTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
        </div>

        <el-form-item v-if="needsOrganization" label="目标组织" prop="organizationName">
          <el-select v-model="form.organizationName" placeholder="请选择目标组织" :disabled="!canChooseOrganization">
            <el-option v-for="organization in availableOrganizations" :key="organization" :label="organization" :value="organization" />
          </el-select>
        </el-form-item>

        <el-form-item v-if="form.ownership === 'project'" label="项目名称" prop="projectName">
          <el-select v-model="form.projectName" placeholder="请选择项目" :loading="projectLoading" :disabled="availableProjects.length <= 1">
            <el-option v-for="project in availableProjects" :key="project" :label="project" :value="project" />
          </el-select>
          <div class="field-tip">项目级 Skill 需要绑定所属项目。</div>
        </el-form-item>
        <div v-if="form.ownership === 'organization'" class="field-tip">
          将对该组织下全部项目生效（共 {{ organizationProjectCount }} 个项目）。
        </div>

        <el-form-item v-if="form.businessType === '集群集成交付'" label="交付细分">
          <el-select v-model="form.deliveryType" placeholder="请选择交付细分">
            <el-option label="作业管理" value="作业管理" />
            <el-option label="智慧工勘" value="智慧工勘" />
            <el-option label="建模仿真" value="建模仿真" />
            <el-option label="系统设计" value="系统设计" />
            <el-option label="设备安装" value="设备安装" />
            <el-option label="软调部署与调测" value="软调部署与调测" />
          </el-select>
        </el-form-item>

        <el-form-item label="标签">
          <el-select v-model="form.tags" multiple filterable allow-create default-first-option placeholder="输入后回车可添加标签">
            <el-option v-for="tag in form.tags" :key="tag" :label="tag" :value="tag" />
          </el-select>
        </el-form-item>

          <div class="step-actions">
            <button class="btn-primary" type="button" @click="submitUpload" :disabled="submitting">{{ submitting ? '上传中...' : '上传资源' }}</button>
          </div>
        </el-form>
      </div>
    </div>
  </div>
</template>

<script setup>
import axios from 'axios'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '../stores/user'
import { skillApi } from '@/api/skill'

const router = useRouter()
const userStore = useUserStore()
const fileInput = ref()
const formRef = ref()
const uploadedFile = ref(null)
const submitting = ref(false)
const parsingZip = ref(false)

const BUSINESS_TYPES_BY_OWNERSHIP = {
  project: ['集群集成交付', '迁移调优'],
  personal: ['集群集成交付', '迁移调优'],
  organization: ['集群集成交付', '迁移调优'],
  public: ['办公协同'],
}
const ALL_BUSINESS_TYPES = ['集群集成交付', '迁移调优', '办公协同']

const form = reactive({
  title: '',
  description: '',
  ownership: 'project',
  businessType: '',
  deliveryType: '',
  organizationName: '',
  projectName: '',
  tags: [],
  version: '1.0.0',
})

const organizationUnits = ref([])
const projectOptions = ref([])
const projectLoading = ref(false)

const canChooseOrganization = computed(() => userStore.isSuperAdmin)
const needsOrganization = computed(() => form.ownership !== 'public')
const needsProject = computed(() => form.ownership === 'project')

const ownershipOptions = computed(() => {
  if (userStore.isSuperAdmin) {
    return [
      { label: '项目', value: 'project' },
      { label: '组织', value: 'organization' },
      { label: '公共', value: 'public' },
    ]
  }
  if (userStore.isOrgAdmin) {
    return [
      { label: '项目', value: 'project' },
      { label: '组织', value: 'organization' },
    ]
  }
  return [{ label: '项目', value: 'project' }]
})

const availableOrganizations = computed(() => {
  if (userStore.isSuperAdmin) {
    return organizationUnits.value
  }
  const ownOrganization = (userStore.organizationName || '').trim()
  return ownOrganization ? [ownOrganization] : []
})

const availableProjects = computed(() => {
  if (userStore.isSuperAdmin) {
    return projectOptions.value
  }
  const allowed = new Set(userStore.userProjects || [])
  return projectOptions.value.filter((project) => allowed.has(project))
})

const organizationProjectCount = computed(() => projectOptions.value.length)

const businessTypeOptions = computed(() => {
  const types = BUSINESS_TYPES_BY_OWNERSHIP[form.ownership] || ALL_BUSINESS_TYPES
  return types.map((type) => ({ label: type, value: type }))
})

const validateOrganizationName = (rule, value, callback) => {
  if (!needsOrganization.value) {
    callback()
    return
  }
  if (!value) {
    callback(new Error('请选择目标组织'))
    return
  }
  if (!userStore.isSuperAdmin && value !== userStore.organizationName) {
    callback(new Error('仅可选择当前所属组织'))
    return
  }
  callback()
}

const validateProjectName = (rule, value, callback) => {
  if (!needsProject.value) {
    callback()
    return
  }
  if (!value) {
    callback(new Error('请选择项目名称'))
    return
  }
  callback()
}

const rules = {
  title: [{ required: true, message: '请输入 Skill 名称', trigger: 'blur' }],
  description: [{ required: true, message: '请输入 Skill 描述', trigger: 'blur' }],
  ownership: [{ required: true, message: '请选择归属', trigger: 'change' }],
  businessType: [{ required: true, message: '请选择业务类型', trigger: 'change' }],
  organizationName: [{ validator: validateOrganizationName, trigger: 'change' }],
  projectName: [{ validator: validateProjectName, trigger: 'change' }],
}

const syncDefaultOwnership = () => {
  const options = ownershipOptions.value.map((item) => item.value)
  if (!options.includes(form.ownership)) {
    form.ownership = options[0] || 'project'
  }
}

const ensureDefaultOrganization = () => {
  if (!needsOrganization.value) return
  if (form.organizationName) return
  if (availableOrganizations.value.length > 0) {
    form.organizationName = availableOrganizations.value[0]
  }
}

const loadOrganizationUnits = async () => {
  if (!userStore.isSuperAdmin) {
    organizationUnits.value = availableOrganizations.value
    ensureDefaultOrganization()
    return
  }
  try {
    const response = await axios.get('/api/auth/organization-units')
    organizationUnits.value = response.data.organization_units || []
  } catch (error) {
    organizationUnits.value = []
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '加载组织列表失败')
  } finally {
    ensureDefaultOrganization()
  }
}

const loadProjectsByOrganization = async (organizationName) => {
  if (!organizationName) {
    projectOptions.value = []
    return
  }
  projectLoading.value = true
  try {
    const response = await axios.get('/api/auth/projects', {
      params: { organization_name: organizationName },
    })
    projectOptions.value = response.data.organizations || []
  } catch (error) {
    projectOptions.value = []
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '加载项目列表失败')
  } finally {
    projectLoading.value = false
  }
}

watch(
  () => availableOrganizations.value,
  () => {
    ensureDefaultOrganization()
  },
  { immediate: true },
)

watch(
  () => availableProjects.value,
  (projects) => {
    if (needsProject.value && projects.length === 1 && !form.projectName) {
      form.projectName = projects[0]
    }
  },
  { immediate: true },
)

watch(
  () => form.organizationName,
  async (organizationName) => {
    form.projectName = ''
    await loadProjectsByOrganization(organizationName)
  },
)

watch(
  () => form.ownership,
  (ownership) => {
    if (ownership === 'public') {
      form.organizationName = ''
      form.projectName = ''
      formRef.value?.clearValidate(['organizationName', 'projectName'])
      return
    }

    ensureDefaultOrganization()
    if (ownership !== 'project') {
      form.projectName = ''
      formRef.value?.clearValidate(['projectName'])
    } else if (availableProjects.value.length === 1) {
      form.projectName = availableProjects.value[0]
    }
  },
)

onMounted(async () => {
  syncDefaultOwnership()
  ensureDefaultOrganization()
  await loadOrganizationUnits()
  if (form.organizationName) {
    await loadProjectsByOrganization(form.organizationName)
  }
})

const handleFileSelect = (event) => {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.name.endsWith('.zip')) {
    ElMessage.warning('请选择 .zip 文件')
    return
  }
  uploadedFile.value = file
}

const parseZip = async () => {
  if (!uploadedFile.value) {
    ElMessage.warning('请先选择 ZIP 文件')
    return
  }
  parsingZip.value = true
  try {
    const response = await skillApi.parseZip(uploadedFile.value)
    if (response.success) {
      const data = response.data || {}
      if (!form.title && data.name) {
        form.title = data.name
      }
      if (!form.description && data.description) {
        form.description = data.description
      }
      if ((!form.tags || form.tags.length === 0) && Array.isArray(data.tags) && data.tags.length > 0) {
        form.tags = data.tags
      }
      ElMessage.success('已识别 ZIP 信息，并自动填充可用字段')
    } else {
      ElMessage.error(response.message || 'ZIP 解析失败')
    }
  } catch (error) {
    ElMessage.error(error.message || '解析 ZIP 失败')
  } finally {
    parsingZip.value = false
  }
}

const submitUpload = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (!uploadedFile.value) {
    ElMessage.warning('请先选择 ZIP 文件')
    return
  }

  const formData = new FormData()
  formData.append('file', uploadedFile.value)
  formData.append('title', form.title)
  formData.append('description', form.description)
  formData.append('ownership', form.ownership)
  formData.append('business_type', form.businessType)
  formData.append('delivery_type', form.deliveryType || '')
  formData.append('organization_name', needsOrganization.value ? form.organizationName : '')
  formData.append('project_name', needsProject.value ? form.projectName : '')
  formData.append('tags', JSON.stringify(form.tags || []))
  formData.append('version', form.version)
  formData.append('uploader_id', userStore.userId)

  submitting.value = true
  try {
    const response = await skillApi.createSkill(formData)
    if (response.success) {
      ElMessage.success('上传成功')
      router.push('/')
    } else {
      ElMessage.error(response.message || '上传失败')
    }
  } catch (error) {
    ElMessage.error(error.message || '上传失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.upload-container {
  width: 100%;
}

.page-shell {
  display: grid;
  gap: 14px;
}

.page-panel {
  padding: 16px 18px;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.page-header {
  padding: 20px 22px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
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

.upload-card {
  border-radius: 14px;
  min-height: 190px;
}

.upload-area {
  border-radius: 10px;
  margin-top: 0;
}

.page-header__copy h2 {
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-primary);
  margin: 0;
  line-height: 1.08;
}

.page-subtitle {
  max-width: 700px;
  color: var(--color-text-sub);
  margin: 8px 0 0;
  line-height: 1.6;
}

.info-form {
  max-width: 780px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.zip-action-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
}

.zip-action-row__picker {
  min-width: 0;
}

.field-tip,
.file-tip {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-sub);
}

.step-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  cursor: pointer;
  font-weight: 700;
}

.btn-primary {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}

.btn-secondary {
  background: #f8fafc;
  color: var(--color-primary);
}

.btn-primary:hover {
  background: #dbeafe;
}

.btn-secondary:hover {
  background: #f1f5f9;
}

:deep(.el-form-item__label) {
  font-size: 12px !important;
  color: var(--color-text-sub) !important;
  font-weight: 600;
}

@media (max-width: 720px) {
  .page-header {
    padding: 22px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .zip-action-row {
    grid-template-columns: 1fr;
  }
}
</style>
