import request from '@/utils/request'

export const skillApi = {
  getSkills(params) {
    return request.get('/skills', { params })
  },
  getSkill(id) {
    return request.get(`/skills/${id}`)
  },
  createSkill(data) {
    return request.post('/skills', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  updateSkill(id, data) {
    return request.put(`/skills/${id}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  deleteSkill(id) {
    return request.delete(`/skills/${id}`)
  },
  parseZip(file) {
    const formData = new FormData()
    formData.append('file', file)
    return request.post('/skills/parse-zip', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  downloadSkill(id, params) {
    return request.get(`/skills/${id}/download`, { params })
  },
  getSkillFile(id) {
    return request.get(`/skills/${id}/file`, { responseType: 'blob' })
  },
  fusionAnalysis(data) {
    return request.post('/skills/fusion-analysis', data, { timeout: 150000 })
  },
  getFusionHistory() {
    return request.get('/skills/fusion-analysis-history')
  },
  getFusionHistoryDetail(id) {
    return request.get(`/skills/fusion-analysis-history/${id}`)
  },
  deleteFusionHistory(id) {
    return request.delete(`/skills/fusion-analysis-history/${id}`)
  },
  generateFromFusion(data) {
    return request.post('/skills/generate-from-fusion', data)
  },
  getEvolutionLogStream(params) {
    return request.get('/evolution/log-stream', { params })
  },
  getEvolutionInsights(params) {
    return request.get('/evolution/insights', { params })
  },
  generateFromEvolution(data) {
    return request.post('/evolution/generate-skill', data)
  },
  getSkillByAction(action, date) {
    return request.get('/evolution/skill-by-action', { params: { action, date } })
  },
  getEvolutionActionDetail(action, date) {
    return request.get('/evolution/action-detail', { params: { action, date } })
  },
  getSandboxSkills() {
    return request.get('/skills/list-sandbox')
  },
  getVerificationRecords() {
    return request.get('/skills/verification-records')
  },
  getVerificationRecord(id) {
    return request.get(`/skills/verification-records/${id}`)
  },
  deleteVerificationRecord(id) {
    return request.delete(`/skills/verification-records/${id}`)
  },
  verifySkill(id, data) {
    return request.post(`/skills/${id}/verify`, data)
  },
  registerBackflow(id, data) {
    return request.post(`/skills/${id}/register-backflow`, data)
  },
  executeReplacement(data) {
    return request.post('/skills/replacement/execute', data)
  },
  getReplacementMappings(params) {
    return request.get('/skills/replacement/mappings', { params })
  },
  rollbackReplacement(mappingId, data) {
    return request.post(`/skills/replacement/mappings/${mappingId}/rollback`, data)
  },
}
