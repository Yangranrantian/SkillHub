import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { useFusionStore } from '../fusion'
import { skillApi } from '@/api/skill'

vi.mock('@/api/skill', () => ({
  skillApi: {
    fusionAnalysis: vi.fn(),
    getFusionHistoryDetail: vi.fn(),
  },
}))

describe('fusion store polling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts analysis and polls fusion history detail until completion', async () => {
    const store = useFusionStore()
    store.selectedSkills = [
      { id: 1, title: 'Skill A' },
      { id: 2, title: 'Skill B' },
    ]

    skillApi.fusionAnalysis.mockResolvedValue({
      success: true,
      status: 'analyzing',
      history_id: 77,
      result: null,
    })
    skillApi.getFusionHistoryDetail
      .mockResolvedValueOnce({
        history: {
          id: 77,
          analysis_status: 'analyzing',
          analysis_trace: [{ id: 'trace-1', type: 'status', content: '正在读取来源 Skill。' }],
          analysis_result: null,
          error_message: null,
        },
      })
      .mockResolvedValueOnce({
        history: {
          id: 77,
          analysis_status: 'completed',
          analysis_trace: [
            { id: 'trace-1', type: 'status', content: '正在读取来源 Skill。' },
            { id: 'trace-2', type: 'result', content: '分析完成。' },
          ],
          analysis_result: '融合结果',
          error_message: null,
        },
      })

    await store.startAnalysis(2, 3)

    expect(store.currentHistoryId).toBe(77)
    expect(store.analyzing).toBe(true)
    expect(store.analysisTrace).toEqual([{ id: 'trace-1', type: 'status', content: '正在读取来源 Skill。' }])

    await vi.advanceTimersByTimeAsync(1600)

    expect(store.analyzing).toBe(false)
    expect(store.analysisResult).toBe('融合结果')
    expect(store.analysisTrace[1].type).toBe('result')
    expect(skillApi.getFusionHistoryDetail).toHaveBeenCalledTimes(2)
  })
})
