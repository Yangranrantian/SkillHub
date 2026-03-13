<template>
  <div class="intro">
    <div class="intro-container" ref="orb">
      <div class="orb-ring"></div>
      <div class="orb-ring"></div>
      <div class="orb-ring"></div>
      <div class="orb-core"></div>
    </div>
    <div class="intro-text-box">
      <div class="intro-title-l">SKILL HUB</div>
      <div class="intro-sub-l">AI应用使能团队 · 核心能力注入中...</div>
    </div>
    <div class="loading-bar-container">
      <div class="loading-bar"></div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'

const orb = ref(null)

onMounted(() => {
  if (!orb.value) return
  
  // Particle effect
  const count = 30
  for (let i = 0; i < count; i++) {
    const p = document.createElement("div")
    p.className = "particle"
    const angle = Math.random() * Math.PI * 2
    const dist = 100 + Math.random() * 150
    const tx = Math.cos(angle) * dist + "px"
    const ty = Math.sin(angle) * dist + "px"
    
    p.style.setProperty("--tx", tx)
    p.style.setProperty("--ty", ty)
    p.style.left = "50%"
    p.style.top = "50%"
    p.style.animation = `particleFly ${1 + Math.random()}s cubic-bezier(0.4, 0, 0.2, 1) forwards`
    p.style.animationDelay = Math.random() * 0.5 + "s"
    orb.value.appendChild(p)
  }
})
</script>

<style>
/* Global animations needed for particles created dynamically */
@keyframes particleFly { 
  0% { transform: translate(var(--tx), var(--ty)); opacity: 0; } 
  50% { opacity: 1; } 
  100% { transform: translate(0, 0); opacity: 0; } 
}

.particle {
  position: absolute; width: 4px; height: 4px; background: var(--loader-primary);
  border-radius: 50%; pointer-events: none;
  opacity: 0;
  box-shadow: 0 0 10px var(--loader-primary);
  z-index: 10;
}
</style>

<style scoped>
@import url("https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&display=swap");

.intro {
  position: fixed; inset: 0; z-index: 9999;
  background: var(--loader-bg);
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 32px;
  font-family: 'Rajdhani', sans-serif;
  overflow: hidden;
}

.intro-container { position: relative; width: 120px; height: 120px; display: grid; place-items: center; }

.orb-ring {
  position: absolute; inset: 0; border-radius: 50%;
  border: 2px solid transparent;
  border-top-color: var(--loader-primary);
  border-left-color: var(--loader-secondary);
  animation: spin 2s linear infinite;
  box-shadow: 0 0 20px var(--loader-primary);
}
.orb-ring:nth-child(2) {
  inset: 15px; border-top-color: var(--loader-secondary); border-left-color: transparent; border-right-color: var(--loader-accent);
  animation: spin 1.5s linear infinite reverse;
  box-shadow: 0 0 15px var(--loader-accent);
}
.orb-ring:nth-child(3) {
  inset: 30px; border: 2px dashed var(--loader-muted);
  animation: spin 4s linear infinite;
  opacity: 0.5;
}

.orb-core {
  width: 12px; height: 12px; background: var(--loader-core); border-radius: 50%;
  box-shadow: 0 0 30px var(--loader-core), 0 0 60px var(--loader-primary);
  animation: pulse 0.8s ease-in-out infinite alternate;
  z-index: 2;
}

.intro-text-box { text-align: center; overflow: hidden; position: relative; z-index: 2; }
.intro-title-l {
  font-size: 42px; font-weight: 800; letter-spacing: 6px;
  background: linear-gradient(to right, var(--loader-core), var(--loader-secondary));
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  opacity: 0; transform: translateY(20px);
  animation: textUp 0.6s 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}
.intro-sub-l {
  font-size: 14px; color: var(--loader-muted); letter-spacing: 3px; margin-top: 8px;
  opacity: 0;
  animation: fadeIn 0.6s 0.8s forwards;
  font-family: 'JetBrains Mono', monospace;
}

.loading-bar-container {
  width: 240px; height: 2px; background: rgba(255,255,255,0.1);
  border-radius: 2px; overflow: hidden; position: relative;
  margin-top: 10px;
}
.loading-bar {
  width: 100%; height: 100%; background: var(--loader-primary);
  transform: translateX(-100%);
  animation: loadProgress 2.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  box-shadow: 0 0 10px var(--loader-primary);
}

@keyframes spin { 100% { transform: rotate(360deg); } }
@keyframes pulse { from { transform: scale(0.8); opacity: 0.6; } to { transform: scale(1.2); opacity: 1; } }
@keyframes textUp { to { opacity: 1; transform: translateY(0); } }
@keyframes fadeIn { to { opacity: 1; } }
@keyframes loadProgress { 0% { transform: translateX(-100%); } 40% { transform: translateX(-30%); } 100% { transform: translateX(0); } }
</style>