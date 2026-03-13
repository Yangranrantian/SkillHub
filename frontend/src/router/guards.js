/**
 * 路由守卫
 */
import { useUserStore } from '@/stores/modules/user'

export function setupRouterGuards(router) {
  router.beforeEach((to, from, next) => {
    const userStore = useUserStore()
    
    // 需要登录
    if (to.meta.requiresAuth && !userStore.isLoggedIn) {
      next({ path: '/login', query: { redirect: to.fullPath } })
      return
    }
    
    // 需要管理员权限
    if (to.meta.requiresAdmin && !userStore.isAdmin) {
      next({ path: '/' })
      return
    }
    
    // 需要超级管理员权限
    if (to.meta.requiresSuperAdmin && !userStore.isSuperAdmin) {
      next({ path: '/' })
      return
    }
    
    next()
  })
  
  router.afterEach((to) => {
    // 设置页面标题
    document.title = to.meta.title ? `${to.meta.title} - SkillHub` : 'SkillHub'
  })
}
