/**
 * 用户管理相关 API
 */
import request from '@/utils/request'

export const userApi = {
  // 获取用户列表
  getUsers() {
    return request.get('/users')
  },
  
  // 更新用户角色
  updateUser(workId, data) {
    return request.put(`/users/${workId}`, null, { params: data })
  },
  
  // 删除用户
  deleteUser(workId) {
    return request.delete(`/users/${workId}`)
  },
  
  // 批量分配组织
  batchAssignOrganization(data) {
    return request.post('/users/batch-assign-organization', data)
  },
  
  // 移除用户组织
  removeOrganization(data) {
    return request.post('/users/remove-organization', data)
  }
}
