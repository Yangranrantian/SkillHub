import { defineStore } from 'pinia'

import { skillApi } from '@/api/skill'

export const useFusionStore = defineStore('fusion', {
  state: () => ({
    personalSkills: [],
    loadingSkills: false,
    selectedSkills: [],
    analyzing: false,
    analysisResult: '',
    analysisError: '',
    analysisTrace: [],
    currentHistoryId: null,
    activeHistoryId: null,
    pollTimer: null,
    generatedSkill: null,
    histories: [],
    loadingHistories: false,
    historyError: '',
    selectedHistory: null,
  }),

  actions: {
    isSelected(id) {
      return this.selectedSkills.some((skill) => skill.id === id)
    },

    resetSession() {
      this.stopHistoryPolling()
      this.selectedSkills = []
      this.analyzing = false
      this.analysisResult = ''
      this.analysisError = ''
      this.analysisTrace = []
      this.currentHistoryId = null
      this.activeHistoryId = null
      this.generatedSkill = null
    },

    clearAnalysisOutput() {
      this.stopHistoryPolling()
      this.analysisResult = ''
      this.analysisError = ''
      this.analysisTrace = []
      this.currentHistoryId = null
      this.activeHistoryId = null
      this.generatedSkill = null
    },

    toggleSkill(skill, maxSourceSkills) {
      if (this.isSelected(skill.id)) {
        this.selectedSkills = this.selectedSkills.filter((item) => item.id !== skill.id)
      } else if (this.selectedSkills.length < maxSourceSkills) {
        this.selectedSkills = [...this.selectedSkills, skill]
      }
      this.clearAnalysisOutput()
    },

    async loadPersonalSkills(force = false) {
      if (this.personalSkills.length && !force) {
        return { skills: this.personalSkills }
      }

      this.loadingSkills = true
      try {
        const response = await skillApi.getSkills({ ownership: 'project' })
        this.personalSkills = response.skills || []
        return response
      } finally {
        this.loadingSkills = false
      }
    },

    async startAnalysis(minSourceSkills, maxSourceSkills) {
      if (this.selectedSkills.length < minSourceSkills || this.selectedSkills.length > maxSourceSkills) {
        return { success: false, message: `请选择 ${minSourceSkills}-${maxSourceSkills} 个项目级 Skill` }
      }

      this.stopHistoryPolling()
      this.analyzing = true
      this.analysisError = ''
      this.analysisResult = ''
      this.analysisTrace = []
      this.generatedSkill = null

      try {
        const response = await skillApi.fusionAnalysis({
          skill_ids: this.selectedSkills.map((skill) => skill.id),
        })
        this.currentHistoryId = response.history_id || null
        this.activeHistoryId = response.history_id || null
        if (response.result) {
          this.analysisResult = response.result
          this.analyzing = false
          return response
        }
        if (response.history_id) {
          await this.refreshHistoryDetail(response.history_id)
          if (this.analyzing) {
            this.startHistoryPolling(response.history_id)
          }
        } else {
          this.analyzing = response.status === 'analyzing'
        }
        return response
      } catch (error) {
        let errorMsg = error.message || '融合分析失败'
        // 超时错误特殊处理
        if (errorMsg.includes('timeout') || error.code === 'ECONNABORTED') {
          errorMsg = '分析请求超时，请稍后重试或检查网络连接'
        }
        this.analysisError = errorMsg
        this.analyzing = false
        throw error
      }
    },

    async generateSkill(payload) {
      const response = await skillApi.generateFromFusion({
        ...payload,
        fusion_history_id: this.currentHistoryId,
      })
      this.generatedSkill = response.skill
      return response
    },

    getHistoryStatusLabel(status) {
      const labels = {
        analyzing: '分析中',
        failed: '失败',
        completed: '已完成',
        generated: '已生成 Skill',
      }
      return labels[status] || '未知状态'
    },

    async selectHistory(history) {
      this.selectedHistory = history || null
      if (!history?.id) return null
      const detail = await this.refreshHistoryDetail(history.id)
      if ((detail?.analysis_status || history.analysis_status) === 'analyzing') {
        this.startHistoryPolling(history.id)
      }
      return detail
    },

    async loadHistories(force = false) {
      if (this.histories.length && !force) {
        return { histories: this.histories }
      }

      this.loadingHistories = true
      this.historyError = ''
      try {
        const response = await skillApi.getFusionHistory()
        this.histories = response.histories || []
        if (!this.histories.length) {
          this.selectedHistory = null
        } else if (!this.selectedHistory || !this.histories.some((item) => item.id === this.selectedHistory.id)) {
          this.selectedHistory = this.histories[0]
        }
        if (this.selectedHistory?.id && this.selectedHistory.analysis_status === 'analyzing') {
          await this.refreshHistoryDetail(this.selectedHistory.id)
          this.startHistoryPolling(this.selectedHistory.id)
        }
        return response
      } catch (error) {
        this.historyError = error.message || '加载历史记录失败'
        throw error
      } finally {
        this.loadingHistories = false
      }
    },

    async deleteHistory(historyId) {
      await skillApi.deleteFusionHistory(historyId)
      this.histories = this.histories.filter((item) => item.id !== historyId)
      if (this.selectedHistory?.id === historyId) {
        this.selectedHistory = null
      }
      if (this.currentHistoryId === historyId || this.activeHistoryId === historyId) {
        this.stopHistoryPolling()
        this.currentHistoryId = null
        this.activeHistoryId = null
        this.analyzing = false
        this.analysisTrace = []
      }
    },

    stopHistoryPolling() {
      if (this.pollTimer) {
        clearTimeout(this.pollTimer)
        this.pollTimer = null
      }
    },

    startHistoryPolling(historyId) {
      if (!historyId) return
      this.stopHistoryPolling()
      this.activeHistoryId = historyId
      this.pollTimer = setTimeout(async () => {
        try {
          const detail = await this.refreshHistoryDetail(historyId)
          if (detail?.analysis_status === 'analyzing' && this.activeHistoryId === historyId) {
            this.startHistoryPolling(historyId)
          }
        } catch {
          if (this.activeHistoryId === historyId && this.analyzing) {
            this.startHistoryPolling(historyId)
          }
        }
      }, 1500)
    },

    applyHistoryDetail(history) {
      if (!history?.id) return
      const normalized = {
        ...history,
        analysis_trace: history.analysis_trace || [],
      }

      const historyIndex = this.histories.findIndex((item) => item.id === normalized.id)
      if (historyIndex >= 0) {
        this.histories.splice(historyIndex, 1, { ...this.histories[historyIndex], ...normalized })
      }

      if (this.selectedHistory?.id === normalized.id) {
        this.selectedHistory = { ...this.selectedHistory, ...normalized }
      }

      if (this.currentHistoryId === normalized.id || this.activeHistoryId === normalized.id) {
        this.currentHistoryId = normalized.id
        this.analysisTrace = normalized.analysis_trace
        this.analysisResult = normalized.analysis_result || ''
        this.analysisError = normalized.error_message || ''
        this.analyzing = normalized.analysis_status === 'analyzing'
      }

      if (normalized.analysis_status !== 'analyzing' && this.activeHistoryId === normalized.id) {
        this.stopHistoryPolling()
      }

      if (normalized.analysis_status === 'generated' && normalized.generated_skill_id && !this.generatedSkill) {
        this.generatedSkill = {
          id: normalized.generated_skill_id,
          title: normalized.generated_skill_title,
        }
      }
    },

    async refreshHistoryDetail(historyId) {
      const response = await skillApi.getFusionHistoryDetail(historyId)
      const history = response.history || null
      if (history) {
        this.applyHistoryDetail(history)
      }
      return history
    },
  },
})
