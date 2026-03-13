/**
 * OpenClaw 配置文件
 * 
 * 用于配置 OpenClaw Gateway 连接参数
 */

// Gateway WebSocket 地址
export const GATEWAY_URL = import.meta.env.VITE_OPENCLAW_URL || 'ws://localhost:18789'

// 认证令牌
export const AUTH_TOKEN = import.meta.env.VITE_OPENCLAW_TOKEN || ''

// 认证模式: 'token' | 'password'
export const AUTH_MODE = import.meta.env.VITE_OPENCLAW_AUTH_MODE || 'token'

// OpenClaw 配置对象
export const OPENCLAW_CONFIG = {
  gatewayUrl: GATEWAY_URL,
  authToken: AUTH_TOKEN,
  authMode: AUTH_MODE
}

// 从后端获取配置（动态配置）
export async function fetchOpenClawConfig() {
  try {
    const response = await fetch('/api/openclaw/config')
    if (response.ok) {
      const config = await response.json()
      return {
        gatewayUrl: config.gateway_url || GATEWAY_URL,
        authToken: config.auth_token || AUTH_TOKEN,
        authMode: config.auth_mode || AUTH_MODE
      }
    }
  } catch (err) {
    console.warn('[OpenClawConfig] Failed to fetch config from backend:', err)
  }
  return OPENCLAW_CONFIG
}

export default OPENCLAW_CONFIG
