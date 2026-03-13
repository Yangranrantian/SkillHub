import request from '@/utils/request'

function buildApiError(error, fallbackMessage) {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return new Error(detail)
  }
  if (error instanceof Error && error.message) {
    return error
  }
  return new Error(fallbackMessage)
}

export async function listLocalSessions() {
  try {
    return await request.get('/openclaw/local-sessions')
  } catch (error) {
    throw buildApiError(error, '加载本地 OpenClaw 会话失败')
  }
}

export async function getLocalSessionHistory(sessionKey, limit = 50) {
  try {
    return await request.get(`/openclaw/local-sessions/${encodeURIComponent(sessionKey)}/history`, {
      params: { limit },
    })
  } catch (error) {
    throw buildApiError(error, '加载本地 OpenClaw 历史失败')
  }
}

export const openclawApi = {
  listLocalSessions,
  getLocalSessionHistory,
}

export default openclawApi
