/**
 * Gateway WebSocket 客户端模块
 * 处理与 OpenClaw Gateway 的通信
 */

import { DeviceIdentity } from './deviceIdentity.js'

export class GatewayClient {
  constructor(wsUrl, authToken, authMode) {
    this.wsUrl = wsUrl || 'ws://' + window.location.hostname + ':18789'
    this.authToken = authToken || ''
    this.authMode = authMode || 'token'
    this.clientId = 'webchat'
    this.ws = null
    this.pendingRequests = new Map()
    this.eventHandlers = []
    this.statusHandler = null
    this.msgId = 0
    this.connected = false
    this.connectNonce = null
    this.deviceIdentity = null
    this._connectResolve = null
    this._connectReject = null
    this._connectTimeout = null
    this._challengeTimeout = null
    this._connectionAttempts = 0
    this._maxRetries = 3
  }

  setDeviceIdentity(identity) {
    this.deviceIdentity = identity
  }

  genId(prefix = 'req') {
    this.msgId++
    return `${prefix}-${this.msgId}-${Date.now()}`
  }

  genIdempotencyKey() {
    return `key-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
  }

  onStatus(handler) {
    this.statusHandler = handler
  }

  onEvent(handler) {
    this.eventHandlers.push(handler)
    return () => {
      this.eventHandlers = this.eventHandlers.filter(h => h !== handler)
    }
  }

  _updateStatus(status, error) {
    console.log('[Gateway] Status:', status, error ? '- ' + error : '')
    if (this.statusHandler) this.statusHandler(status, error)
  }

  _emitEvent(event, payload) {
    this.eventHandlers.forEach(h => {
      try { h(event, payload) } catch (e) { console.error(e) }
    })
  }

  connect() {
    if (this.ws) {
      console.log('[Gateway] Already connected or connecting')
      return Promise.resolve()
    }
    
    this.connectNonce = null
    this._connectionAttempts++
    console.log(`[Gateway] Connection attempt ${this._connectionAttempts}/${this._maxRetries + 1}`)
    
    this._updateStatus('connecting')

    return new Promise((resolve, reject) => {
      try {
        console.log('[Gateway] Creating WebSocket to:', this.wsUrl)
        
        // 检查 URL 格式
        if (!this.wsUrl.startsWith('ws://') && !this.wsUrl.startsWith('wss://')) {
          reject(new Error('WebSocket URL 格式错误，必须以 ws:// 或 wss:// 开头'))
          return
        }

        this.ws = new WebSocket(this.wsUrl)

        // 连接超时 10 秒
        const timeout = setTimeout(() => {
          console.error('[Gateway] Connection timeout')
          reject(new Error('连接超时 - 无法连接到 OpenClaw Gateway，请检查地址是否正确'))
          this.disconnect()
        }, 10000)

        this.ws.onopen = () => {
          console.log('[Gateway] WebSocket opened, waiting for challenge...')
          // challenge 响应超时 10 秒
          this._challengeTimeout = setTimeout(() => {
            console.error('[Gateway] Challenge timeout - no connect.challenge received')
            reject(new Error('认证超时 - Gateway 未发送认证挑战，请检查 Gateway 是否正常运行'))
            this.disconnect()
          }, 10000)
        }

        this.ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data)
            console.log('[Gateway] Received message:', msg.type, msg.event || msg.id || '')
            this._handleMessage(msg)
          } catch (err) {
            console.error('[Gateway] Parse error:', err.message, '- Raw data:', ev.data.substring(0, 200))
          }
        }

        this.ws.onclose = (ev) => {
          console.log('[Gateway] WebSocket closed:', ev.code, ev.reason)
          clearTimeout(timeout)
          clearTimeout(this._challengeTimeout)
          this.ws = null
          this.connected = false
          this._updateStatus('disconnected')
          this.pendingRequests.forEach(p => p.reject(new Error('disconnected')))
          this.pendingRequests.clear()
          if (this._connectReject) {
            const reason = ev.reason || this._getCloseReason(ev.code)
            this._connectReject(new Error('连接已关闭: ' + reason))
            this._cleanupConnectPromise()
          }
        }

        this.ws.onerror = (err) => {
          console.error('[Gateway] WebSocket error:', err)
          clearTimeout(timeout)
          clearTimeout(this._challengeTimeout)
          if (!this.connected) {
            reject(new Error('WebSocket 连接失败 - 请检查 Gateway 地址和网络'))
          }
        }

        this._connectResolve = resolve
        this._connectReject = reject
        this._connectTimeout = timeout
      } catch (err) {
        clearTimeout(this._connectTimeout)
        clearTimeout(this._challengeTimeout)
        console.error('[Gateway] Connection setup error:', err)
        reject(err)
      }
    })
  }

  _getCloseReason(code) {
    const reasons = {
      1000: '正常关闭',
      1001: '终端离开',
      1002: '协议错误',
      1003: '无法接受的数据',
      1005: '没有状态码',
      1006: '连接异常关闭',
      1007: '数据格式错误',
      1008: '政策违规',
      1009: '消息太大',
      1010: '需要扩展',
      1011: '服务器错误',
      1015: 'TLS 握手失败'
    }
    return reasons[code] || `未知原因 (code: ${code})`
  }

  _handleMessage(msg) {
    if (msg.type === 'event') {
      if (msg.event === 'connect.challenge') {
        console.log('[Gateway] Received challenge, processing...')
        clearTimeout(this._challengeTimeout)
        this.connectNonce = msg.payload?.nonce || null
        this._handleChallenge().catch(err => {
          console.error('[Gateway] Challenge failed:', err.message)
          this.disconnect()
          if (this._connectReject) {
            this._connectReject(err.message || 'Challenge failed')
            this._cleanupConnectPromise()
          }
        })
        return
      }

      if (msg.event === 'connected') {
        console.log('[Gateway] Connected event received')
        this.connected = true
        this._connectionAttempts = 0
        this._updateStatus('connected')
        if (this._connectResolve) {
          this._connectResolve()
          this._cleanupConnectPromise()
        }
      }

      this._emitEvent(msg.event, msg.payload || {})

    } else if (msg.type === 'res' && msg.id) {
      const pending = this.pendingRequests.get(msg.id)
      if (pending) {
        this.pendingRequests.delete(msg.id)
        if (msg.ok) {
          pending.resolve(msg.payload || {})
        } else {
          const error = msg.error || msg.payload?.error || 'unknown error'
          const errorObj = new Error(error)
          errorObj.code = msg.payload?.code
          pending.reject(errorObj)
        }
      }

      if (msg.id?.startsWith('connect-') && msg.ok) {
        console.log('[Gateway] Connect response OK, marking as connected')
        this.connected = true
        this._connectionAttempts = 0
        this._updateStatus('connected')
        if (this._connectResolve) {
          this._connectResolve()
          this._cleanupConnectPromise()
        }
      }
    }
  }

  _handleChallenge() {
    return new Promise((resolve, reject) => {
      try {
        console.log('[Gateway] Starting challenge handling...')
        const id = this.genId('connect')
        const role = 'operator'
        const scopes = ['operator.read', 'operator.write', 'operator.admin']
        const signedAtMs = Date.now()
        const nonce = this.connectNonce || undefined

        if (!this.deviceIdentity) {
          throw new Error('Device identity required for connection')
        }
        console.log('[Gateway] Device identity:', this.deviceIdentity.id)
        console.log('[Gateway] Auth mode:', this.authMode)
        console.log('[Gateway] Has token:', !!this.authToken)

        const payload = DeviceIdentity.buildAuthPayload({
          deviceId: this.deviceIdentity.id,
          clientId: this.clientId,
          clientMode: 'webchat',
          role: role,
          scopes: scopes,
          signedAtMs: signedAtMs,
          token: this.authToken || null,
          nonce: nonce
        })
        console.log('[Gateway] Payload:', payload)

        DeviceIdentity.signPayload(this.deviceIdentity.keyPair.privateKey, payload)
          .then(signature => {
            console.log('[Gateway] Signature created:', signature.substring(0, 20) + '...')

            const device = {
              id: this.deviceIdentity.id,
              publicKey: this.deviceIdentity.publicKeyRaw,
              signature: signature,
              signedAt: signedAtMs
            }

            if (nonce) device.nonce = nonce

            const connectData = {
              minProtocol: 3,
              maxProtocol: 3,
              client: {
                id: this.clientId,
                version: '1.0.0',
                platform: 'web',
                mode: 'webchat'
              },
              role: role,
              scopes: scopes,
              caps: [],
              commands: [],
              permissions: {},
              auth: this.authMode === 'password'
                ? { password: this.authToken }
                : { token: this.authToken },
              device: device,
              locale: navigator.language || 'zh-CN',
              userAgent: 'openclaw-demo/1.0.0'
            }

            console.log('[Gateway] Connect data:', JSON.stringify({
              ...connectData,
              auth: { 
                mode: this.authMode,
                hasToken: !!this.authToken,
                tokenLength: this.authToken?.length || 0,
                tokenPreview: this.authToken ? this.authToken.substring(0, 10) + '...' : 'EMPTY'
              }
            }, null, 2))
            console.log('[Gateway] Sending connect request...')
            return this.request(id, 'connect', connectData)
          })
          .then(() => {
            console.log('[Gateway] Connect request succeeded!')
            resolve()
          })
          .catch(err => {
            console.error('[Gateway] Connect failed:', err)
            if (err?.code === 'NOT_PAIRED' || err?.message?.includes('NOT_PAIRED')) {
              this._updateStatus('pairing')
              this.disconnect()
              reject(new Error('设备未配对 - 请在 Gateway 中配对此设备'))
              return
            }
            if (err?.code === 'AUTH_FAILED' || err?.message?.includes('AUTH')) {
              this.disconnect()
              reject(new Error('认证失败 - 请检查 Token 是否正确'))
              return
            }
            this.disconnect()
            reject(err)
          })
      } catch (err) {
        console.error('[Gateway] Challenge handling error:', err)
        reject(err)
      }
    })
  }

  _cleanupConnectPromise() {
    this._connectResolve = null
    this._connectReject = null
    if (this._connectTimeout) {
      clearTimeout(this._connectTimeout)
      this._connectTimeout = null
    }
    if (this._challengeTimeout) {
      clearTimeout(this._challengeTimeout)
      this._challengeTimeout = null
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.connected = false
    this._cleanupConnectPromise()
    this.pendingRequests.forEach(p => p.reject(new Error('disconnected')))
    this.pendingRequests.clear()
  }

  request(id, method, params) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket 未连接'))
        return
      }

      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id)
        reject(new Error('请求超时'))
      }, 30000)

      this.pendingRequests.set(id, {
        resolve: (value) => {
          clearTimeout(timeout)
          resolve(value)
        },
        reject: (reason) => {
          clearTimeout(timeout)
          reject(reason)
        }
      })

      const message = { type: 'req', id: id, method: method, params: params }
      console.log('[Gateway] Sending:', method, id)
      this.ws.send(JSON.stringify(message))
    })
  }

  send(method, data) {
    return this.request(this.genId(), method, data)
  }

  // 会话相关方法
  async listSessions() {
    const res = await this.send('sessions.list', {})
    return (res.sessions || []).map(s => ({
      key: s.key || s.sessionKey,
      label: s.label || s.key || s.sessionKey
    }))
  }

  async createSession(label = '') {
    try {
      const res = await this.send('sessions.create', { channel: 'webchat' })
      return {
        key: res.key || res.sessionKey,
        label: label || res.label || res.key || res.sessionKey
      }
    } catch (err) {
      // 如果都失败，使用本地生成的会话 key
      console.warn('[Gateway] sessions.create failed, using local key:', err)
      const key = 'agent:main:webchat-' + Date.now()
      return {
        key,
        label: label || '新会话'
      }
    }
  }

  async deleteSession(sessionKey) {
    try {
      // 先尝试 sessions.delete（复数形式）
      try {
        await this.send('sessions.delete', { sessionKey })
      } catch (err) {
        // 如果失败，尝试 session.delete（单数形式，兼容旧版）
        await this.send('session.delete', { sessionKey })
      }
    } catch (err) {
      // 某些 Gateway 可能不支持删除，静默失败
      console.warn('Delete session not supported or failed:', err)
    }
    return true
  }

  async getHistory(sessionKey, limit = 50) {
    try {
      const res = await this.send('chat.history', { sessionKey, limit })
      return res.messages || []
    } catch (err) {
      console.warn('Load history failed:', err)
      throw err
    }
  }

  async sendMessage(sessionKey, message) {
    await this.send('chat.send', {
      sessionKey,
      message,
      deliver: false,
      idempotencyKey: this.genIdempotencyKey()
    })
    return true
  }
}

export default GatewayClient
