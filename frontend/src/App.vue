<template>
  <Transition name="loader-fade">
    <TechLoader v-if="showTechLoader" />
  </Transition>
  <Transition name="content-fade" appear>
    <div v-if="!showTechLoader" class="app-shell">
    <el-container class="shell-layout">
      <el-aside
        class="shell-sidebar"
        :class="{ 'shell-sidebar--collapsed': appStore.sidebarCollapsed }"
        :width="appStore.sidebarCollapsed ? '92px' : '260px'"
      >
        <div class="brand-block">
          <button class="brand-mark" @click="router.push('/')" aria-label="交付Skill中心 首页">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2 3 7l9 5 9-5-9-5Z" />
              <path d="M3 12l9 5 9-5" />
              <path d="M3 17l9 5 9-5" />
            </svg>
          </button>
          <div v-if="!appStore.sidebarCollapsed" class="brand-copy">
            <span class="brand-title">交付Skill中心</span>
            <span class="brand-subtitle">AI应用使能团队</span>
          </div>
          <button class="icon-btn" @click="appStore.toggleSidebar()" aria-label="折叠导航">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path v-if="appStore.sidebarCollapsed" d="M9 18l6-6-6-6" />
              <path v-else d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        </div>

        <el-menu :default-active="route.path" router class="nav-menu" :collapse="appStore.sidebarCollapsed">
          <el-menu-item index="/" :title="navTitle('资源市场')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            <span class="nav-label">资源市场</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isLoggedIn" index="/upload" :title="navTitle('上传资源')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5-5 5 5" />
              <path d="M12 5v12" />
            </svg>
            <span class="nav-label">上传资源</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isAdmin" index="/fusion" :title="navTitle('融合分析')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="8" cy="8" r="3" />
              <circle cx="16" cy="8" r="3" />
              <circle cx="12" cy="16" r="3" />
              <path d="M10.5 10.2 11.3 13" />
              <path d="M13.5 10.2 12.7 13" />
            </svg>
            <span class="nav-label">融合分析</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isAdmin" index="/sandbox-verify" :title="navTitle('沙箱验证')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span class="nav-label">沙箱验证</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isAdmin" index="/registration-backflow" :title="navTitle('注册回流')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M5 7h11l3 3v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
              <path d="M12 11v6" />
              <path d="m9.5 14.5 2.5 2.5 2.5-2.5" />
            </svg>
            <span class="nav-label">注册回流</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isAdmin" index="/self-evolution" :title="navTitle('自我演进')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 12a8 8 0 0 1 8-8" />
              <path d="M20 12a8 8 0 0 1-8 8" />
              <path d="M12 4v4" />
              <path d="M12 16v4" />
              <path d="m6.34 6.34 2.83 2.83" />
              <path d="m14.83 14.83 2.83 2.83" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            <span class="nav-label">自我演进</span>
          </el-menu-item>
          <el-menu-item v-if="userStore.isAdmin" index="/users" :title="navTitle('用户管理')">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span class="nav-label">用户管理</span>
          </el-menu-item>
        </el-menu>

      </el-aside>

      <el-container>
        <el-header class="topbar">
          <div class="topbar-actions">
            <button class="topbar-theme-switch" @click="appStore.toggleTheme()">
              <span class="chip-dot"></span>
              <span>{{ appStore.theme === 'dark' ? '浅色主题' : '深色主题' }}</span>
            </button>
            <div v-if="userStore.isLoggedIn" class="topbar-user-panel">
              <div class="user-avatar user-avatar--themed" :class="roleAvatarToneClass">{{ (topbarDisplayName || 'U').slice(0, 1) }}</div>
              <div class="topbar-user-copy">
                <div class="topbar-user-name">{{ topbarDisplayName }}</div>
                <div class="topbar-user-role">{{ roleText }}</div>
              </div>
              <button class="topbar-user-logout" @click="logout" aria-label="退出登录">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
              </button>
            </div>
            <div v-else class="topbar-auth-actions">
              <button class="topbar-login-btn" @click="router.push('/login')">登录</button>
              <button class="topbar-register-btn" @click="router.push('/register')">注册</button>
            </div>
          </div>
        </el-header>
        <el-main class="page-host">
          <router-view />
        </el-main>
      </el-container>
    </el-container>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TechLoader from './components/common/TechLoader.vue'
import { useLoader } from './composables/useLoader'
import { useUserStore } from './stores/user'
import { useAppStore } from './stores/modules/app'

const TECH_LOADER_KEY = 'skillhub_intro_seen_v1'
const TECH_LOADER_DURATION_MS = 2600

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const appStore = useAppStore()
const hasSeenTechLoader = safeGetIntroSeen()
const { isLoading: showTechLoader, finish } = useLoader(hasSeenTechLoader ? 0 : TECH_LOADER_DURATION_MS)
const hasPersistedTechLoader = ref(hasSeenTechLoader)

if (hasSeenTechLoader) {
  finish()
}

const roleText = computed(() => {
  if (userStore.userRole === 'super_admin') return '超级管理员'
  if (userStore.userRole === 'org_admin') return '组织管理员'
  return '普通用户'
})

const topbarDisplayName = computed(() => {
  if (userStore.userRole === 'super_admin') return 'admin'
  return userStore.userName || '用户'
})

const roleAvatarToneClass = computed(() => {
  if (userStore.userRole === 'super_admin') return 'user-avatar--super-admin'
  if (userStore.userRole === 'org_admin') return 'user-avatar--org-admin'
  return 'user-avatar--normal-user'
})

function navTitle(label) {
  return appStore.sidebarCollapsed ? label : ''
}

function logout() {
  userStore.logout()
  router.push('/login')
}

function safeGetIntroSeen() {
  try {
    return window.localStorage.getItem(TECH_LOADER_KEY) === 'true'
  } catch {
    return false
  }
}

function safeSetIntroSeen() {
  try {
    window.localStorage.setItem(TECH_LOADER_KEY, 'true')
  } catch {
    // Ignore storage failures so the app still becomes usable.
  }
}

watch(showTechLoader, (isLoading) => {
  if (isLoading || hasPersistedTechLoader.value) {
    return
  }

  safeSetIntroSeen()
  hasPersistedTechLoader.value = true
})
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Manrope:wght@500;600;700;800&family=Noto+Sans+SC:wght@400;500;700;800&display=swap');

:root {
  --font-sans: 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --font-display: 'Manrope', 'Noto Sans SC', 'PingFang SC', sans-serif;
  --font-mono: 'JetBrains Mono', 'Consolas', monospace;
  --radius-sm: 10px;
  --radius-md: 14px;
  --radius-lg: 18px;
  --color-bg: #f8fafc;
  --color-bg-elevated: rgba(255, 255, 255, 0.9);
  --color-panel: #ffffff;
  --color-panel-strong: #ffffff;
  --color-border: #e2e8f0;
  --color-border-strong: #cbd5e1;
  --color-text-main: #0f172a;
  --color-text-sub: #64748b;
  --color-text-muted: #94a3b8;
  --color-primary: #334155;
  --color-primary-soft: rgba(51, 65, 85, 0.08);
  --color-accent: #2563eb;
  --color-success: #059669;
  --color-warning: #d97706;
  --color-danger: #dc2626;
  --shadow-soft: 0 8px 24px rgba(15, 23, 42, 0.06);
  --shadow-strong: 0 16px 40px rgba(15, 23, 42, 0.1);
  --type-display-xl: clamp(1.76rem, 2.35vw, 2.12rem);
  --type-display-lg: clamp(1.54rem, 2.02vw, 1.86rem);
  --type-display-md: clamp(1.2rem, 1.6vw, 1.46rem);
  --type-heading-lg: clamp(1rem, 1.24vw, 1.16rem);
  --type-heading-md: 1rem;
  --type-body-md: 0.86rem;
  --type-body-sm: 0.76rem;
  --control-h-lg: 38px;
  --control-h-md: 34px;
  --control-h-sm: 30px;
  --motion-fast: 0.18s;
  --motion-base: 0.24s;
  --btn-primary-bg: #eff6ff;
  --btn-primary-border: #bfdbfe;
  --btn-primary-text: #1d4ed8;
  --btn-primary-bg-hover: #dbeafe;
  --btn-secondary-bg: #f8fafc;
  --btn-secondary-border: #dbe4ef;
  --btn-secondary-text: #334155;
  --btn-secondary-bg-hover: #f1f5f9;
  --btn-danger-bg: #fef2f2;
  --btn-danger-border: #fecaca;
  --btn-danger-text: #b91c1c;
  --btn-danger-bg-hover: #fee2e2;
  --page-gradient:
    radial-gradient(circle at 8% -12%, rgba(148, 163, 184, 0.12), transparent 30%),
    radial-gradient(circle at 95% -6%, rgba(203, 213, 225, 0.28), transparent 28%),
    linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);

  --el-color-primary: var(--color-accent);
  --el-bg-color: var(--color-panel);
  --el-bg-color-overlay: #ffffff;
  --el-text-color-primary: var(--color-text-main);
  --el-text-color-regular: var(--color-text-sub);
  --el-border-color: var(--color-border);
  --el-border-color-light: var(--color-border);
  --el-border-color-lighter: #e9eff6;
  --el-fill-color-blank: #ffffff;
  --el-fill-color-light: #f8fafc;
  --el-mask-color: rgba(15, 23, 42, 0.38);

  /* legacy aliases for old pages/components */
  --color-bg-base: var(--color-bg);
  --color-bg-sub: #f8fafc;
  --radius-base: 10px;
  --color-text-light: var(--color-text-muted);
}

:root[data-theme='dark'] {
  --color-bg: #0b1220;
  --color-bg-elevated: rgba(12, 19, 33, 0.94);
  --color-panel: #111b2e;
  --color-panel-strong: #17243a;
  --color-border: #21324d;
  --color-border-strong: #32507a;
  --color-text-main: #e2e8f0;
  --color-text-sub: #a6b6cf;
  --color-text-muted: #7187a8;
  --color-primary: #cbd5e1;
  --color-primary-soft: rgba(148, 163, 184, 0.12);
  --color-accent: #60a5fa;
  --color-success: #34d399;
  --color-warning: #fbbf24;
  --color-danger: #f87171;
  --shadow-soft: 0 12px 30px rgba(2, 8, 20, 0.42);
  --shadow-strong: 0 20px 48px rgba(2, 8, 20, 0.56);
  --page-gradient:
    radial-gradient(circle at 10% -10%, rgba(51, 65, 85, 0.34), transparent 26%),
    radial-gradient(circle at 95% -8%, rgba(30, 41, 59, 0.6), transparent 28%),
    linear-gradient(180deg, #0b1220 0%, #0f172a 100%);

  --el-bg-color: var(--color-panel);
  --el-bg-color-overlay: var(--color-panel-strong);
  --el-text-color-primary: var(--color-text-main);
  --el-text-color-regular: var(--color-text-sub);
  --el-border-color: var(--color-border);
  --el-border-color-light: var(--color-border);
  --el-border-color-lighter: #2c3d59;
  --el-fill-color-blank: var(--color-panel-strong);
  --el-fill-color-light: rgba(148, 163, 184, 0.08);
  --el-mask-color: rgba(2, 8, 20, 0.72);

  --color-bg-base: var(--color-bg);
  --color-bg-sub: rgba(148, 163, 184, 0.08);
  --radius-base: 10px;
  --color-text-light: var(--color-text-muted);
  --btn-primary-bg: rgba(96, 165, 250, 0.14);
  --btn-primary-border: rgba(96, 165, 250, 0.34);
  --btn-primary-text: #93c5fd;
  --btn-primary-bg-hover: rgba(96, 165, 250, 0.24);
  --btn-secondary-bg: rgba(148, 163, 184, 0.08);
  --btn-secondary-border: #2f4364;
  --btn-secondary-text: #cbd5e1;
  --btn-secondary-bg-hover: rgba(148, 163, 184, 0.14);
  --btn-danger-bg: rgba(248, 113, 113, 0.12);
  --btn-danger-border: rgba(248, 113, 113, 0.32);
  --btn-danger-text: #fca5a5;
  --btn-danger-bg-hover: rgba(248, 113, 113, 0.2);
}

* { box-sizing: border-box; }

html,
body,
#app {
  height: 100%;
  margin: 0;
}

body {
  font-family: var(--font-sans);
  color: var(--color-text-main);
  background: var(--page-gradient);
  background-attachment: fixed;
}

button,
input,
textarea {
  font: inherit;
}

.app-shell,
.shell-layout {
  min-height: 100%;
}

.shell-layout > .el-container {
  min-width: 0;
}

.shell-layout > .el-container > .el-header,
.shell-layout > .el-container > .el-main {
  min-width: 0;
}

.shell-sidebar {
  border-right: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
  transition: width 0.22s ease;
  display: flex;
  flex-direction: column;
  padding: 12px 10px;
}

.brand-block {
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr) 36px;
  grid-template-areas: "mark copy toggle";
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  padding: 2px 4px;
}

.shell-sidebar--collapsed .brand-block {
  grid-template-columns: 1fr;
  grid-template-areas:
    "mark"
    "toggle";
  justify-items: center;
  gap: 8px;
}

.brand-mark,
.icon-btn,
.topbar-theme-switch,
.topbar-user-logout,
.topbar-login-btn,
.topbar-register-btn {
  border: 1px solid var(--color-border);
  background: var(--color-panel);
  color: var(--color-text-main);
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
}

.brand-mark {
  grid-area: mark;
  width: 46px;
  height: 46px;
  border-radius: 12px;
  box-shadow: var(--shadow-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.brand-mark:hover,
.icon-btn:hover,
.topbar-theme-switch:hover,
.topbar-user-logout:hover,
.topbar-login-btn:hover,
.topbar-register-btn:hover {
  border-color: var(--color-border-strong);
  transform: translateY(-1px);
}

.brand-mark svg {
  width: 22px;
  height: 22px;
}

.brand-copy {
  grid-area: copy;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  width: 100%;
  min-width: 0;
}

.brand-title {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(18px, 2vw, 20px);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
  white-space: nowrap;
  color: var(--color-primary);
}

.brand-subtitle {
  font-size: clamp(12px, 0.9vw, 13px);
  line-height: 1.2;
  white-space: nowrap;
  color: var(--color-text-sub);
}

.icon-btn {
  grid-area: toggle;
  justify-self: end;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn svg {
  width: 16px;
  height: 16px;
}

.shell-sidebar--collapsed .icon-btn {
  width: 40px;
  height: 40px;
  justify-self: center;
  align-self: center;
}

.nav-menu,
.nav-menu.el-menu {
  border-right: none;
  background: transparent;
}

.nav-menu .el-menu-item {
  border-radius: 10px;
  margin-bottom: 6px;
  height: 44px;
  color: var(--color-text-sub);
  transition: background 0.2s ease, color 0.2s ease;
}

.nav-menu .el-menu-item.is-active {
  background: #f1f5f9;
  border: 1px solid var(--color-border);
  color: var(--color-primary);
  font-weight: 600;
}

:root[data-theme='dark'] .nav-menu .el-menu-item.is-active {
  background: rgba(148, 163, 184, 0.1);
}

.nav-menu .el-menu-item:hover {
  background: #f8fafc;
  color: var(--color-primary);
}

:root[data-theme='dark'] .nav-menu .el-menu-item:hover {
  background: rgba(148, 163, 184, 0.08);
}

.nav-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  margin-right: 8px;
}

.nav-menu.el-menu--collapse .el-menu-item {
  justify-content: center;
  padding: 0;
}

.nav-menu.el-menu--collapse .nav-icon {
  margin-right: 0;
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-family: var(--font-display);
}

.user-avatar--themed {
  color: var(--color-accent);
  border: 1px solid var(--color-border);
  background: #eff6ff;
}

:root[data-theme='dark'] .user-avatar--themed {
  background: rgba(96, 165, 250, 0.14);
}

.user-avatar--super-admin {
  background: #dbeafe;
  color: #1d4ed8;
}

.user-avatar--org-admin {
  background: #dcfce7;
  color: #047857;
}

.user-avatar--normal-user {
  background: #e2e8f0;
  color: #334155;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 56px;
  padding: 10px 20px;
  background: var(--color-bg-elevated);
  backdrop-filter: blur(10px);
}

.topbar-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.topbar-theme-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  color: var(--color-text-sub);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.topbar-user-panel {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 34px;
  gap: 8px;
  align-items: center;
  min-width: 190px;
  padding: 5px 6px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-panel);
}

.topbar-user-copy {
  min-width: 0;
}

.topbar-user-name {
  font-weight: 700;
  line-height: 1.2;
}

.topbar-user-role {
  color: var(--color-text-sub);
  font-size: 11px;
}

.topbar-user-logout {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  justify-self: end;
}

.topbar-user-logout svg {
  width: 15px;
  height: 15px;
}

.topbar-auth-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.topbar-login-btn,
.topbar-register-btn {
  min-height: 34px;
  padding: 0 14px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 13px;
}

.topbar-register-btn {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #fff;
}

.chip-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-accent);
}

.page-host {
  padding: 16px;
  min-width: 0;
}

.el-main {
  background: transparent;
}

/* Global component tone aligned to template */
.el-input__wrapper,
.el-select__wrapper,
.el-textarea__inner {
  border-radius: 10px !important;
  border: 1px solid var(--color-border) !important;
  box-shadow: none !important;
  background: var(--color-panel) !important;
}

.el-input__wrapper.is-focus,
.el-select__wrapper.is-focused,
.el-textarea__inner:focus {
  border-color: #93c5fd !important;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.18) !important;
}

.el-button {
  border-radius: 10px !important;
  font-weight: 600 !important;
}

.el-button--default {
  background: #f8fafc !important;
  border-color: var(--color-border) !important;
  color: var(--color-primary) !important;
}

.el-button--primary {
  background: var(--color-accent) !important;
  border-color: var(--color-accent) !important;
}

.el-button--success {
  background: var(--color-success) !important;
  border-color: var(--color-success) !important;
}

.el-button--danger {
  background: var(--color-danger) !important;
  border-color: var(--color-danger) !important;
}

.el-table {
  --el-table-header-bg-color: #f8fafc;
  --el-table-tr-bg-color: var(--color-panel);
}

.el-dialog {
  border-radius: 14px !important;
  border: 1px solid var(--color-border) !important;
  overflow: hidden;
}

.el-dialog__header {
  border-bottom: 1px solid var(--color-border);
  margin-right: 0 !important;
}

/* Shared container language */
.page-shell,
.market-page,
.fusion-page,
.sandbox-page,
.backflow-page,
.evolution-page,
.user-manage-container,
.upload-container,
.skill-detail-page {
  animation: fadeIn 0.22s ease-out;
}

.page-panel,
.panel,
.hero-shell,
.filter-card,
.page-header,
.skill-card,
.empty-panel {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

/* Round 3 polish: typography hierarchy and controls baseline */
.page-host :is(.page-title, .page-header__copy h1, .hero-copy h1, .auth-title) {
  font-family: var(--font-display) !important;
  font-size: var(--type-display-xl) !important;
  font-weight: 780 !important;
  letter-spacing: -0.022em !important;
  line-height: 1.12 !important;
  color: var(--color-primary) !important;
}

.page-host :is(.hero-shell h2, .hero-copy h2, .workspace-header h2, .filter-header h2, .page-header__copy h2) {
  font-family: var(--font-display) !important;
  font-size: var(--type-display-md) !important;
  font-weight: 760 !important;
  letter-spacing: -0.014em !important;
  line-height: 1.18 !important;
  color: var(--color-primary) !important;
}

.page-host :is(.panel-header h3, .hero-copy h3, .success-main h3) {
  font-family: var(--font-display) !important;
  font-size: var(--type-heading-lg) !important;
  font-weight: 730 !important;
  letter-spacing: -0.015em !important;
  line-height: 1.26 !important;
}

.page-host .auth-brand-title {
  font-family: var(--font-display) !important;
  font-size: clamp(2rem, 3vw, 2.5rem) !important;
  font-weight: 800 !important;
  letter-spacing: -0.03em !important;
}

.page-host :is(.page-subtitle, .hero-shell p, .panel-header p, .auth-subtitle, .skill-card__summary p, .page-header__copy p) {
  font-size: var(--type-body-md) !important;
  line-height: 1.6 !important;
  color: var(--color-text-sub) !important;
}

.page-host :is(.panel-kicker, .eyebrow) {
  font-size: 0.68rem !important;
  letter-spacing: 0.14em !important;
  color: var(--color-text-muted) !important;
  font-weight: 700 !important;
}

.el-button {
  min-height: var(--control-h-md) !important;
  padding: 0 14px !important;
}

.page-host button:not(.el-button) {
  border-radius: 10px;
  font-size: 12px;
  font-weight: 620;
  letter-spacing: 0.01em;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, color 0.18s ease;
}

.page-host button:not(.el-button):hover:not(:disabled) {
  transform: translateY(-1px);
}

.page-host :is(.primary-action, .icon-action, .btn-primary, .btn-secondary, .auth-primary-btn, .panel-action, .history-trigger, .hero-action-btn, .btn-start-chat, .btn-new-session) {
  min-height: var(--control-h-lg) !important;
  padding: 0 14px !important;
  border-radius: 10px !important;
}

.page-host :is(.tag-toggle-btn, .tab-chip, .back-btn, .btn-log, .btn-clear, .btn-log-clear, .btn-menu, .btn-clear-mobile, .btn-send, .topbar-theme-switch, .topbar-user-logout, .icon-btn) {
  min-height: var(--control-h-sm) !important;
}

.page-host :is(.market-page, .fusion-page, .sandbox-page, .backflow-page, .evolution-page, .page-shell) {
  gap: 14px !important;
}

.page-host :is(.page-panel, .panel, .page-header, .filter-card, .hero-shell, .skill-card, .empty-panel) {
  border-radius: 12px !important;
}

.page-host :is(.page-header, .hero-shell) {
  padding: 20px 22px !important;
  gap: 16px !important;
}

.page-host :is(.page-panel, .panel, .filter-card) {
  padding: 16px 18px !important;
}

.page-host :is(.page-header__copy, .hero-copy) {
  gap: 14px !important;
}

.page-host :is(.stat-chip, .hero-metric, .queue-tile, .metric-card, .insight-card, .queue-pill) {
  padding: 12px !important;
  border-radius: 12px !important;
}

.page-host :is(.skill-card, .skill-tile, .skill-row, .skill-option, .history-record, .history-detail) {
  padding: 14px !important;
}

.page-host .skill-card__title-block h3 {
  font-family: var(--font-display);
  font-size: clamp(0.98rem, 1.28vw, 1.22rem) !important;
  font-weight: 750 !important;
  letter-spacing: -0.02em !important;
  line-height: 1.2 !important;
}

.page-host :is(.stat-chip strong, .hero-metric strong, .queue-tile strong) {
  font-family: var(--font-display);
  font-size: clamp(1.1rem, 1.4vw, 1.38rem) !important;
  font-weight: 730 !important;
}

.page-host :is(.badge, .tag-chip, .queue-pill) {
  font-size: var(--type-body-sm) !important;
}

/* Round 4: semantic buttons */
.page-host :is(
  .primary-action,
  .btn-primary,
  .auth-primary-btn,
  .panel-action,
  .hero-action-btn,
  .btn-start-chat,
  .btn-new-session,
  .btn-send
) {
  background: var(--btn-primary-bg) !important;
  border: 1px solid var(--btn-primary-border) !important;
  color: var(--btn-primary-text) !important;
  box-shadow: none !important;
}

.page-host :is(
  .primary-action,
  .btn-primary,
  .auth-primary-btn,
  .panel-action,
  .hero-action-btn,
  .btn-start-chat,
  .btn-new-session,
  .btn-send
):hover:not(:disabled) {
  background: var(--btn-primary-bg-hover) !important;
  border-color: var(--btn-primary-border) !important;
}

.page-host :is(
  .icon-action:not(.danger),
  .btn-secondary,
  .history-trigger,
  .tag-toggle-btn,
  .tab-chip,
  .back-btn,
  .btn-log,
  .btn-clear,
  .btn-log-clear,
  .btn-menu,
  .btn-clear-mobile
) {
  background: var(--btn-secondary-bg) !important;
  border: 1px solid var(--btn-secondary-border) !important;
  color: var(--btn-secondary-text) !important;
  box-shadow: none !important;
}

.page-host :is(
  .icon-action:not(.danger),
  .btn-secondary,
  .history-trigger,
  .tag-toggle-btn,
  .tab-chip,
  .back-btn,
  .btn-log,
  .btn-clear,
  .btn-log-clear,
  .btn-menu,
  .btn-clear-mobile
):hover:not(:disabled) {
  background: var(--btn-secondary-bg-hover) !important;
  border-color: var(--btn-secondary-border) !important;
}

.page-host :is(
  .icon-action.danger,
  .btn-delete
) {
  background: var(--btn-danger-bg) !important;
  border: 1px solid var(--btn-danger-border) !important;
  color: var(--btn-danger-text) !important;
}

.page-host :is(
  .icon-action.danger,
  .btn-delete
):hover:not(:disabled) {
  background: var(--btn-danger-bg-hover) !important;
}

.page-host :is(
  .primary-action,
  .icon-action,
  .btn-primary,
  .btn-secondary,
  .auth-primary-btn,
  .panel-action,
  .history-trigger,
  .hero-action-btn,
  .tag-toggle-btn,
  .tab-chip,
  .back-btn,
  .btn-log,
  .btn-clear,
  .btn-log-clear,
  .btn-menu,
  .btn-clear-mobile,
  .btn-start-chat,
  .btn-new-session,
  .btn-send,
  .btn-delete
) {
  transition:
    transform var(--motion-fast) ease,
    background var(--motion-fast) ease,
    border-color var(--motion-fast) ease,
    color var(--motion-fast) ease,
    opacity var(--motion-fast) ease !important;
}

.page-host :is(
  .primary-action,
  .icon-action,
  .btn-primary,
  .btn-secondary,
  .auth-primary-btn,
  .panel-action,
  .history-trigger,
  .hero-action-btn,
  .tag-toggle-btn,
  .tab-chip,
  .back-btn,
  .btn-log,
  .btn-clear,
  .btn-log-clear,
  .btn-menu,
  .btn-clear-mobile,
  .btn-start-chat,
  .btn-new-session,
  .btn-send,
  .btn-delete
):disabled {
  opacity: 0.55 !important;
  cursor: not-allowed !important;
}

/* Round 4: empty-state language */
.page-host :is(.empty-panel, .empty-card, .empty-state, .history-empty) {
  position: relative;
  overflow: hidden;
}

.page-host :is(.empty-panel, .empty-card, .empty-state, .history-empty)::before {
  content: '';
  position: absolute;
  inset: auto 50% 14px auto;
  width: 180px;
  height: 180px;
  transform: translateX(50%);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(148, 163, 184, 0.18), transparent 68%);
  pointer-events: none;
  animation: emptyAura 3.8s ease-in-out infinite;
}

.page-host :is(.empty-panel__icon, .empty-orb, .empty-icon) {
  border: 1px solid var(--color-border);
  background: linear-gradient(180deg, #ffffff, #f8fafc);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
  animation: emptyBob 2.8s ease-in-out infinite;
}

:root[data-theme='dark'] .page-host :is(.empty-panel__icon, .empty-orb, .empty-icon) {
  background: linear-gradient(180deg, var(--color-panel-strong), var(--color-panel));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.page-host .empty-state svg {
  color: var(--color-text-muted);
  filter: drop-shadow(0 4px 12px rgba(15, 23, 42, 0.1));
  animation: emptyBob 2.8s ease-in-out infinite;
}

.page-host :is(.empty-panel h3, .empty-card h3, .empty-state h3, .history-empty h4) {
  margin-top: 4px;
  font-family: var(--font-display);
  font-weight: 760;
  letter-spacing: -0.015em;
}

.page-host :is(.empty-panel p, .empty-card p, .empty-state p, .history-empty p) {
  color: var(--color-text-sub);
  line-height: 1.74;
}

@keyframes emptyBob {
  0%, 100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-4px);
  }
}

@keyframes emptyAura {
  0%, 100% {
    transform: translateX(50%) scale(0.94);
    opacity: 0.55;
  }

  50% {
    transform: translateX(50%) scale(1.05);
    opacity: 0.95;
  }
}

@media (max-width: 900px) {
  .shell-sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
  }

  .topbar {
    padding: 10px 14px;
  }

  .topbar-actions {
    width: 100%;
    justify-content: flex-end;
    flex-wrap: wrap;
  }

  .page-host {
    padding: 10px;
  }

  .page-host :is(.page-title, .page-header__copy h1, .hero-copy h1, .auth-title) {
    font-size: clamp(1.46rem, 5.2vw, 1.9rem) !important;
  }

  .page-host :is(.hero-shell h2, .hero-copy h2, .workspace-header h2, .filter-header h2, .page-header__copy h2) {
    font-size: clamp(1.08rem, 4vw, 1.42rem) !important;
  }
}
</style>
