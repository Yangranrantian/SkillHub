import axios from 'axios'
import { defineStore } from 'pinia'
import { authApi } from '@/api/auth'

function syncAxiosAuthorization(token) {
  if (token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
    return
  }

  delete axios.defaults.headers.common['Authorization']
}

function readProjectList(key) {
  const raw = localStorage.getItem(key)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function readStoredUser() {
  const modern = {
    userId: localStorage.getItem('skillhub_userId') || '',
    userName: localStorage.getItem('skillhub_userName') || '',
    userRole: localStorage.getItem('skillhub_userRole') || '',
    organizationName: localStorage.getItem('skillhub_organizationName') || '',
    userProjects: readProjectList('skillhub_userProjects'),
    token: localStorage.getItem('skillhub_token') || '',
  }

  if (modern.token) {
    return modern
  }

  const legacy = {
    userId: localStorage.getItem('userId') || '',
    userName: localStorage.getItem('userName') || '',
    userRole: localStorage.getItem('userRole') || '',
    organizationName: localStorage.getItem('organizationName') || '',
    userProjects: readProjectList('userProjects'),
    token: localStorage.getItem('token') || '',
  }

  if (legacy.token) {
    localStorage.setItem('skillhub_userId', legacy.userId)
    localStorage.setItem('skillhub_userName', legacy.userName)
    localStorage.setItem('skillhub_userRole', legacy.userRole)
    localStorage.setItem('skillhub_organizationName', legacy.organizationName)
    localStorage.setItem('skillhub_userProjects', JSON.stringify(legacy.userProjects || []))
    localStorage.setItem('skillhub_token', legacy.token)
  }

  return legacy
}

function clearStoredUser() {
  ;[
    'skillhub_userId',
    'skillhub_userName',
    'skillhub_userRole',
    'skillhub_organizationName',
    'skillhub_userProjects',
    'skillhub_token',
    'userId',
    'userName',
    'userRole',
    'organizationName',
    'userProjects',
    'token',
  ].forEach((key) => localStorage.removeItem(key))
}

function persistStoredUser(state) {
  localStorage.setItem('skillhub_userId', state.userId || '')
  localStorage.setItem('skillhub_userName', state.userName || '')
  localStorage.setItem('skillhub_userRole', state.userRole || '')
  localStorage.setItem('skillhub_organizationName', state.organizationName || '')
  localStorage.setItem('skillhub_userProjects', JSON.stringify(state.userProjects || []))
  localStorage.setItem('skillhub_token', state.token || '')
  syncAxiosAuthorization(state.token)
}

export const useUserStore = defineStore('user', {
  state: () => ({
    ...readStoredUser(),
  }),

  getters: {
    isLoggedIn: (state) => !!state.userId,
    isSuperAdmin: (state) => state.userRole === 'super_admin',
    isOrgAdmin: (state) => state.userRole === 'org_admin',
    isAdmin: (state) => state.userRole === 'super_admin' || state.userRole === 'org_admin',
    hasMultipleProjects: (state) => (state.userProjects || []).length > 1,
  },

  actions: {
    async login(workId, password) {
      try {
        const response = await authApi.login({
          work_id: workId,
          password,
        })

        if (response.success) {
          this.userId = response.user.work_id
          this.userName = response.user.name
          this.userRole = response.user.role
          this.organizationName = response.user.organization_name || ''
          this.userProjects = response.user.projects || []
          this.token = response.token
          persistStoredUser(this)
          return { success: true }
        }

        return { success: false, message: response.message }
      } catch (error) {
        const message =
          error?.response?.data?.detail ||
          error?.response?.data?.message ||
          error?.message ||
          '登录失败'
        return { success: false, message }
      }
    },

    async register(workId, name, password, role = 'normal', organizationName = '', projectNames = []) {
      try {
        return await authApi.register({
          work_id: workId,
          name,
          password,
          role,
          organization_name: organizationName,
          project_names: projectNames,
        })
      } catch (error) {
        return { success: false, message: error.message }
      }
    },

    logout() {
      this.userId = ''
      this.userName = ''
      this.userRole = ''
      this.organizationName = ''
      this.userProjects = []
      this.token = ''
      clearStoredUser()
      syncAxiosAuthorization('')
    },

    initAuth() {
      const stored = readStoredUser()
      this.userId = stored.userId
      this.userName = stored.userName
      this.userRole = stored.userRole
      this.organizationName = stored.organizationName || ''
      this.userProjects = stored.userProjects || []
      this.token = stored.token
      syncAxiosAuthorization(stored.token)
    },
  },
})
