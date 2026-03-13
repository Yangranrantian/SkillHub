<template>
  <div class="auth-shell">
    <section class="auth-page-card">
      <div class="auth-hero">
        <div class="auth-brand">
          <div class="auth-brand-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2 3 7l9 5 9-5-9-5Z" />
              <path d="M3 12l9 5 9-5" />
              <path d="M3 17l9 5 9-5" />
            </svg>
          </div>
          <div class="auth-brand-copy">
            <span class="auth-brand-title">交付Skill中心</span>
            <span class="auth-brand-subtitle">AI应用使能团队</span>
          </div>
        </div>
        <span class="auth-eyebrow">Create Account</span>
        <h1 class="auth-title">注册</h1>
        <p class="auth-subtitle">创建你的账号，加入 Skill 资源平台并开始协作。</p>
      </div>

      <div class="auth-form-panel">
        <el-form ref="formRef" :model="registerForm" :rules="rules" class="auth-form" label-position="top">
          <div class="form-row">
            <el-form-item prop="workId">
              <label class="form-label">工号</label>
              <el-input v-model="registerForm.workId" placeholder="请输入工号" class="form-input" />
            </el-form-item>

            <el-form-item prop="name">
              <label class="form-label">姓名</label>
              <el-input v-model="registerForm.name" placeholder="请输入姓名" class="form-input" />
            </el-form-item>
          </div>

          <el-form-item prop="password">
            <label class="form-label">密码</label>
            <el-input v-model="registerForm.password" type="password" placeholder="请输入至少 6 位密码" class="form-input" show-password />
          </el-form-item>

          <el-form-item prop="confirmPassword">
            <label class="form-label">确认密码</label>
            <el-input v-model="registerForm.confirmPassword" type="password" placeholder="请再次输入密码" class="form-input" show-password />
          </el-form-item>

          <el-form-item prop="role">
            <label class="form-label">角色</label>
            <el-select v-model="registerForm.role" placeholder="请选择角色" class="form-select">
              <el-option label="普通用户" value="normal" />
              <el-option label="组织管理员" value="org_admin" />
            </el-select>
          </el-form-item>

          <el-form-item prop="organizationName">
            <label class="form-label">所属组织</label>
            <el-select
              v-model="registerForm.organizationName"
              placeholder="请选择所属组织"
              class="form-select"
              filterable
            >
              <el-option v-for="unit in organizationUnits" :key="unit" :label="unit" :value="unit" />
            </el-select>
            <div v-if="organizationUnitsLoaded && organizationUnits.length === 0" class="organization-empty-tip">
              当前没有可选组织，请联系管理员先创建组织。
            </div>
          </el-form-item>

          <el-form-item v-if="isNormalRole" prop="projectName">
            <label class="form-label">所属项目</label>
            <el-select
              v-model="registerForm.projectName"
              placeholder="请先选择组织，再选择一个项目"
              class="form-select"
              filterable
              :disabled="!registerForm.organizationName"
              :loading="projectsLoading"
            >
              <el-option v-for="project in projects" :key="project" :label="project" :value="project" />
            </el-select>
            <div v-if="registerForm.organizationName && projectsLoaded && projects.length === 0" class="organization-empty-tip">
              当前组织下暂无项目，请联系管理员添加项目。
            </div>
          </el-form-item>
          <div v-else class="role-hint">组织管理员注册后默认拥有该组织下全部项目权限。</div>

          <el-form-item class="auth-form__submit">
            <el-button type="primary" class="auth-primary-btn" :disabled="organizationUnits.length === 0" :loading="loading" @click="handleRegister">
              {{ loading ? '注册中...' : '立即注册' }}
            </el-button>
          </el-form-item>
        </el-form>

        <div class="auth-footer">
          <span class="auth-footer-text">已有账号？</span>
          <el-link type="primary" class="auth-footer-link" @click="$router.push('/login')">去登录</el-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'

const router = useRouter()
const userStore = useUserStore()

const formRef = ref()
const loading = ref(false)
const organizationUnits = ref([])
const organizationUnitsLoaded = ref(false)
const projects = ref([])
const projectsLoaded = ref(false)
const projectsLoading = ref(false)

const registerForm = reactive({
  workId: '',
  name: '',
  password: '',
  confirmPassword: '',
  organizationName: '',
  projectName: '',
  role: 'normal',
})

const isNormalRole = computed(() => registerForm.role === 'normal')

const validateConfirmPassword = (rule, value, callback) => {
  if (value !== registerForm.password) {
    callback(new Error('两次输入的密码不一致'))
    return
  }
  callback()
}

const validateProjectName = (rule, value, callback) => {
  if (!isNormalRole.value) {
    callback()
    return
  }
  if (!value) {
    callback(new Error('普通用户必须选择一个项目'))
    return
  }
  callback()
}

const rules = {
  workId: [{ required: true, message: '请输入工号', trigger: 'blur' }],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度至少 6 位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
  organizationName: [{ required: true, message: '请选择所属组织', trigger: 'change' }],
  projectName: [{ validator: validateProjectName, trigger: 'change' }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
}

const loadOrganizationUnits = async () => {
  try {
    const response = await axios.get('/api/auth/public/organization-units')
    organizationUnits.value = response.data.organization_units || []
  } catch (error) {
    organizationUnits.value = []
    ElMessage.error('加载组织列表失败，请稍后重试')
  } finally {
    organizationUnitsLoaded.value = true
  }
}

const loadProjectsByOrganization = async (organizationName) => {
  if (!organizationName) {
    projects.value = []
    projectsLoaded.value = false
    return
  }

  projectsLoading.value = true
  try {
    const response = await axios.get('/api/auth/public/projects', {
      params: { organization_name: organizationName },
    })
    projects.value = response.data.organizations || []
  } catch (error) {
    projects.value = []
    ElMessage.error('加载项目列表失败，请稍后重试')
  } finally {
    projectsLoading.value = false
    projectsLoaded.value = true
  }
}

watch(
  () => registerForm.organizationName,
  (organizationName) => {
    registerForm.projectName = ''
    loadProjectsByOrganization(organizationName)
  },
)

watch(
  () => registerForm.role,
  (role) => {
    if (role === 'org_admin') {
      registerForm.projectName = ''
      formRef.value?.clearValidate(['projectName'])
    }
  },
)

const handleRegister = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  const result = await userStore.register(
    registerForm.workId,
    registerForm.name,
    registerForm.password,
    registerForm.role,
    registerForm.organizationName,
    registerForm.projectName ? [registerForm.projectName] : [],
  )
  loading.value = false

  if (result.success) {
    ElMessage.success('注册成功，请登录')
    router.push('/login')
  } else {
    ElMessage.error(result.message || '注册失败')
  }
}

onMounted(() => {
  loadOrganizationUnits()
})
</script>

<style scoped>
.auth-shell {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 96px);
  padding: 20px 18px 28px;
}

.auth-page-card {
  width: min(100%, 1180px);
  display: grid;
  grid-template-columns: minmax(280px, 420px) minmax(420px, 1fr);
  gap: 22px;
  align-items: stretch;
  padding: 22px;
  border-radius: 16px;
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.auth-hero {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  padding: 10px;
}

.auth-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 4px;
}

.auth-brand-mark {
  width: 54px;
  height: 54px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border: 1px solid var(--color-border);
  color: var(--color-accent);
}

.auth-brand-mark svg {
  width: 24px;
  height: 24px;
}

.auth-brand-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.auth-brand-title {
  font-family: var(--font-display);
  font-size: 40px;
  font-weight: 800;
  color: var(--color-primary);
  letter-spacing: -0.03em;
}

.auth-brand-subtitle {
  color: var(--color-text-sub);
  font-size: 13px;
}

.auth-eyebrow {
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #0ea5e9;
}

.auth-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 64px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--color-primary);
}

.auth-subtitle {
  margin: 0;
  max-width: 34ch;
  font-size: 16px;
  line-height: 1.75;
  color: var(--color-text-sub);
}

.auth-form-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  padding: 20px;
  border-radius: 14px;
  border: 1px solid var(--color-border);
  background: #fff;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.form-label {
  display: block;
  margin-bottom: 6px;
  color: var(--color-text-sub);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.form-input :deep(.el-input__wrapper),
.form-select :deep(.el-select__wrapper) {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: #fff;
  box-shadow: none;
}

.form-select {
  width: 100%;
}

.organization-empty-tip {
  margin-top: 6px;
  color: var(--color-danger);
  font-size: 12px;
}

.role-hint {
  margin-top: -2px;
  margin-bottom: 8px;
  color: var(--color-text-sub);
  font-size: 12px;
}

.auth-form__submit {
  margin-top: 4px;
  margin-bottom: 0;
}

.auth-primary-btn {
  width: 100%;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 14px;
  font-weight: 700;
  box-shadow: none;
}

.auth-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

.auth-footer-text {
  color: var(--color-text-sub);
  font-size: 13px;
}

.auth-footer-link {
  font-size: 13px;
  font-weight: 700;
}

:deep(.el-form-item) {
  margin-bottom: 13px;
}

:deep(.el-form-item__error) {
  padding-top: 4px;
  font-size: 12px;
}

:root[data-theme='dark'] .auth-page-card {
  background: var(--color-panel);
}

:root[data-theme='dark'] .auth-form-panel {
  background: var(--color-panel-strong);
}

:root[data-theme='dark'] .auth-brand-mark {
  background: rgba(148, 163, 184, 0.08);
}

@media (max-width: 960px) {
  .auth-page-card {
    grid-template-columns: 1fr;
    padding: 16px;
  }

  .auth-hero,
  .auth-form-panel {
    padding: 14px;
  }

  .auth-subtitle {
    max-width: none;
  }

  .auth-title {
    font-size: 48px;
  }
}

@media (max-width: 720px) {
  .auth-shell {
    padding: 10px 8px 14px;
    min-height: calc(100vh - 72px);
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .auth-title {
    font-size: 40px;
  }

  .auth-brand-title {
    font-size: 30px;
  }
}
</style>
