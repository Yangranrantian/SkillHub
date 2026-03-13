/**
 * 本地存储工具
 */

const prefix = 'skillhub_'

export const storage = {
  // localStorage
  get(key) {
    const value = localStorage.getItem(prefix + key)
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  },
  
  set(key, value) {
    if (typeof value === 'object') {
      localStorage.setItem(prefix + key, JSON.stringify(value))
    } else {
      localStorage.setItem(prefix + key, value)
    }
  },
  
  remove(key) {
    localStorage.removeItem(prefix + key)
  },
  
  clear() {
    Object.keys(localStorage)
      .filter(key => key.startsWith(prefix))
      .forEach(key => localStorage.removeItem(key))
  },
  
  // sessionStorage
  session: {
    get(key) {
      const value = sessionStorage.getItem(prefix + key)
      try {
        return JSON.parse(value)
      } catch {
        return value
      }
    },
    
    set(key, value) {
      if (typeof value === 'object') {
        sessionStorage.setItem(prefix + key, JSON.stringify(value))
      } else {
        sessionStorage.setItem(prefix + key, value)
      }
    },
    
    remove(key) {
      sessionStorage.removeItem(prefix + key)
    },
    
    clear() {
      Object.keys(sessionStorage)
        .filter(key => key.startsWith(prefix))
        .forEach(key => sessionStorage.removeItem(key))
    }
  }
}
