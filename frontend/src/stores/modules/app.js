/**
 * 应用状态管理
 */
import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', {
  state: () => ({
    theme: localStorage.getItem('skillhub_theme') || 'light',
    sidebarCollapsed: false,
    loading: false,
    loadingText: ''
  }),
  
  getters: {
    isDarkTheme: (state) => state.theme === 'dark'
  },
  
  actions: {
    setTheme(theme) {
      this.theme = theme
      localStorage.setItem('skillhub_theme', theme)
      document.documentElement.setAttribute('data-theme', theme)
    },
    
    toggleTheme() {
      const newTheme = this.theme === 'light' ? 'dark' : 'light'
      this.setTheme(newTheme)
    },
    
    initTheme() {
      const savedTheme = localStorage.getItem('skillhub_theme')
      if (savedTheme) {
        this.theme = savedTheme
        document.documentElement.setAttribute('data-theme', savedTheme)
      }
    },
    
    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed
    },
    
    setLoading(loading, text = '') {
      this.loading = loading
      this.loadingText = text
    }
  }
})
