import { createRouter, createWebHistory } from 'vue-router'
import { setupRouterGuards } from './guards'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { title: '资源市场' },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { title: '登录', guest: true },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/Register.vue'),
    meta: { title: '注册', guest: true },
  },
  {
    path: '/upload',
    name: 'Upload',
    component: () => import('@/views/Upload.vue'),
    meta: { title: '上传资源', requiresAuth: true },
  },
  {
    path: '/skill/:id',
    name: 'SkillDetail',
    component: () => import('@/views/SkillDetail.vue'),
    meta: { title: 'Skill 详情' },
  },
  {
    path: '/users',
    name: 'UserManage',
    component: () => import('@/views/UserManage.vue'),
    meta: { title: '用户管理', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/fusion',
    name: 'FusionAnalysis',
    component: () => import('@/views/FusionAnalysis.vue'),
    meta: { title: '融合分析', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/self-evolution',
    name: 'SelfEvolution',
    component: () => import('@/views/SelfEvolution.vue'),
    meta: { title: '自我演进', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/sandbox-verify',
    name: 'SandboxVerify',
    component: () => import('@/views/SandboxVerify.vue'),
    meta: { title: '沙箱验证', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/registration-backflow',
    name: 'RegistrationBackflow',
    component: () => import('@/views/RegistrationBackflow.vue'),
    meta: { title: '注册回流', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/Home.vue'),
    meta: { title: '页面不存在' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

setupRouterGuards(router)

export default router
