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
        <span class="auth-eyebrow">账号入口</span>
        <h1 class="auth-title">登录</h1>
        <p class="auth-subtitle">登录你的账号，进入 Skill 资源平台。</p>
      </div>

      <div class="auth-form-panel">
        <el-form ref="formRef" :model="loginForm" :rules="rules" class="auth-form" label-position="top">
          <el-form-item prop="workId">
            <label class="form-label">工号</label>
            <el-input
              v-model="loginForm.workId"
              placeholder="请输入工号"
              class="form-input"
            />
          </el-form-item>

          <el-form-item prop="password">
            <label class="form-label">密码</label>
            <el-input
              v-model="loginForm.password"
              type="password"
              placeholder="请输入密码"
              class="form-input"
              show-password
              @keyup.enter="handleLogin"
            />
          </el-form-item>

          <el-form-item class="auth-form__submit">
            <el-button
              type="primary"
              class="auth-primary-btn"
              :loading="loading"
              @click="handleLogin"
            >
              {{ loading ? '登录中...' : '登录' }}
            </el-button>
          </el-form-item>
        </el-form>

        <div class="auth-footer">
          <span class="auth-footer-text">还没有账号？</span>
          <el-link type="primary" class="auth-footer-link" @click="$router.push('/register')">
            立即注册
          </el-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'

const router = useRouter()
const userStore = useUserStore()

const formRef = ref()
const loading = ref(false)

const loginForm = reactive({
  workId: '',
  password: '',
})

const rules = {
  workId: [{ required: true, message: '请输入工号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const handleLogin = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  const result = await userStore.login(loginForm.workId, loginForm.password)
  loading.value = false

  if (result.success) {
    ElMessage.success('登录成功')
    router.push('/')
  } else {
    ElMessage.error(result.message || '登录失败')
  }
}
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
  width: min(100%, 1120px);
  display: grid;
  grid-template-columns: minmax(280px, 420px) minmax(360px, 460px);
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
  min-width: 0;
}

.auth-brand-title {
  font-family: var(--font-display);
  font-size: clamp(22px, 2.1vw, 30px) !important;
  font-weight: 800;
  color: var(--color-primary);
  letter-spacing: -0.03em;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  max-width: 30ch;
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
  background: #ffffff;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.form-label {
  display: block;
  margin-bottom: 6px;
  color: var(--color-text-sub);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.form-input :deep(.el-input__wrapper) {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: #fff;
  box-shadow: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.form-input :deep(.el-input__wrapper:hover) {
  border-color: var(--color-border-strong);
}

.form-input :deep(.el-input__wrapper.is-focus) {
  border-color: #93c5fd;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.16);
}

.form-input :deep(.el-input__inner) {
  height: 40px;
  color: var(--color-text-main);
  font-size: 14px;
}

.form-input :deep(.el-input__inner::placeholder) {
  color: var(--color-text-muted);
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
  box-shadow: none;
  font-size: 14px;
  font-weight: 700;
}

.auth-primary-btn:hover {
  background: #dbeafe;
  border-color: #93c5fd;
}

.auth-primary-btn:active {
  transform: translateY(1px);
}

.auth-primary-btn.is-disabled {
  opacity: 0.58;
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

:deep(.el-form-item:last-of-type) {
  margin-bottom: 0;
}

:deep(.el-form-item__content) {
  display: block;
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

@media (max-width: 900px) {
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

@media (max-width: 640px) {
  .auth-shell {
    padding: 10px 8px 14px;
    min-height: calc(100vh - 72px);
  }

  .auth-page-card {
    gap: 12px;
  }

  .auth-title {
    font-size: 40px;
  }

  .auth-brand-title {
    font-size: clamp(18px, 5.3vw, 24px) !important;
  }
}
</style>
