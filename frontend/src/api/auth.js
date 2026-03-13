import request from '@/utils/request'

export const authApi = {
  login(data) {
    return request.post('/auth/login', data)
  },

  register(data) {
    return request.post('/auth/register', data)
  },

  getCurrentUser() {
    return request.get('/auth/me')
  },

  getUsers() {
    return request.get('/auth/users')
  },

  getProjects() {
    return request.get('/auth/projects')
  },

  getOrganizationUnits() {
    return request.get('/auth/organization-units')
  },

  getPublicProjects() {
    return request.get('/auth/public/projects')
  },

  getPublicOrganizationUnits() {
    return request.get('/auth/public/organization-units')
  },

  createProject(data) {
    return request.post('/users/organizations', data)
  },

  createOrganizationUnit(data) {
    return request.post('/users/organization-units', data)
  },

  deleteProject(data) {
    return request.delete('/users/organizations', { data })
  },

  deleteOrganizationUnit(data) {
    return request.delete('/users/organization-units', { data })
  },
}
