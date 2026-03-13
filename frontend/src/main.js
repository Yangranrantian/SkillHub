import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'
import './styles/base.css'
import './styles/loader-variables.css'

import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import { useAppStore } from './stores/modules/app'

const app = createApp(App)

// 注册图标
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.use(createPinia())
app.use(router)
app.use(ElementPlus)

// 初始化用户认证和主题
const userStore = useUserStore()
const appStore = useAppStore()
userStore.initAuth()
appStore.initTheme()

app.mount('#app')
