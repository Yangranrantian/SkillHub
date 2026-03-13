import axios from 'axios'
import { ElMessage } from 'element-plus'

function getStoredAuth() {
  const modern = {
    token: localStorage.getItem('skillhub_token') || '',
    userId: localStorage.getItem('skillhub_userId') || '',
    userName: localStorage.getItem('skillhub_userName') || '',
    userRole: localStorage.getItem('skillhub_userRole') || '',
  }

  if (modern.token) {
    return modern
  }

  const legacy = {
    token: localStorage.getItem('token') || '',
    userId: localStorage.getItem('userId') || '',
    userName: localStorage.getItem('userName') || '',
    userRole: localStorage.getItem('userRole') || '',
  }

  if (legacy.token) {
    localStorage.setItem('skillhub_token', legacy.token)
    if (legacy.userId) localStorage.setItem('skillhub_userId', legacy.userId)
    if (legacy.userName) localStorage.setItem('skillhub_userName', legacy.userName)
    if (legacy.userRole) localStorage.setItem('skillhub_userRole', legacy.userRole)
  }

  return legacy
}

function clearStoredAuth() {
  ;[
    'skillhub_token',
    'skillhub_userId',
    'skillhub_userName',
    'skillhub_userRole',
    'token',
    'userId',
    'userName',
    'userRole',
  ].forEach((key) => localStorage.removeItem(key))
}

const request = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

request.interceptors.request.use(
  (config) => {
    const { token } = getStoredAuth()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

request.interceptors.response.use(
  (response) => {
    const { data } = response
    if (data.success === false) {
      ElMessage.error(data.message || '请求失败')
      return Promise.reject(new Error(data.message))
    }
    return data
  },
  (error) => {
    const { response } = error
    const requestUrl = error?.config?.url || ''
    const isLoginRequest = typeof requestUrl === 'string' && requestUrl.includes('/auth/login')

    if (response) {
      switch (response.status) {
        case 401:
          if (isLoginRequest) {
            // 登录接口的认证失败由登录页自行展示具体提示文案。
            break
          }
          ElMessage.error('登录已过期，请重新登录')
          clearStoredAuth()
          window.location.href = '/login'
          break
        case 403:
          ElMessage.error('权限不足')
          break
        case 404:
          ElMessage.error('资源不存在')
          break
        case 500:
          ElMessage.error('服务器错误')
          break
        default:
          ElMessage.error(response.data?.detail || '请求失败')
      }
    } else {
      ElMessage.error('网络错误')
    }

    return Promise.reject(error)
  }
)

export default request
