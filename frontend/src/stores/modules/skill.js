/**
 * 技能资源状态管理
 */
import { defineStore } from 'pinia'
import { skillApi } from '@/api/skill'

export const useSkillStore = defineStore('skill', {
  state: () => ({
    skills: [],
    total: 0,
    currentSkill: null,
    loading: false,
    filters: {
      ownership: null,
      businessType: null,
      deliveryType: null,
      search: ''
    }
  }),
  
  getters: {
    hasFilters: (state) => {
      return state.filters.ownership || 
             state.filters.businessType || 
             state.filters.deliveryType || 
             state.filters.search
    }
  },
  
  actions: {
    async fetchSkills(params = {}) {
      this.loading = true
      try {
        const queryParams = {
          ownership: this.filters.ownership,
          business_type: this.filters.businessType,
          delivery_type: this.filters.deliveryType,
          search: this.filters.search,
          ...params
        }
        
        const response = await skillApi.getSkills(queryParams)
        this.skills = response.skills || []
        this.total = response.total || 0
        return response
      } catch (error) {
        this.skills = []
        this.total = 0
        throw error
      } finally {
        this.loading = false
      }
    },
    
    async fetchSkill(id) {
      try {
        const response = await skillApi.getSkill(id)
        this.currentSkill = response
        return response
      } catch (error) {
        this.currentSkill = null
        throw error
      }
    },
    
    setFilters(filters) {
      this.filters = { ...this.filters, ...filters }
    },
    
    resetFilters() {
      this.filters = {
        ownership: null,
        businessType: null,
        deliveryType: null,
        search: ''
      }
    },
    
    clearCurrentSkill() {
      this.currentSkill = null
    }
  }
})
