/**
 * 设备身份管理模块
 * 使用 IndexedDB 存储设备密钥对，支持 Ed25519 签名
 */

const DB_NAME = 'openclaw_device'
const DB_VERSION = 1
const STORE_NAME = 'identity'
const IDENTITY_KEY = 'device'

/**
 * 打开 IndexedDB 数据库
 */
function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('浏览器不支持 IndexedDB'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/**
 * 从 IndexedDB 获取数据
 */
function idbGet(db, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/**
 * 向 IndexedDB 写入数据
 */
function idbPut(db, key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req = store.put(value, key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

/**
 * 将 ArrayBuffer 转换为 Base64 URL 格式
 */
function bufToBase64Url(buf) {
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * 将 ArrayBuffer 转换为十六进制字符串
 */
function bufToHex(buf) {
  const bytes = new Uint8Array(buf)
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * 生成 Ed25519 密钥对
 */
function generateKeyPair() {
  if (!crypto.subtle) {
    return Promise.reject(new Error('Web Crypto API 不可用'))
  }
  return crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])
}

/**
 * 导出公钥的原始格式（用于认证）
 */
function exportPublicKeyRaw(key) {
  return crypto.subtle.exportKey('spki', key).then(spki => spki.slice(12))
}

/**
 * 计算公钥指纹
 */
function fingerprintKey(key) {
  return exportPublicKeyRaw(key).then(raw =>
    crypto.subtle.digest('SHA-256', raw).then(hash => bufToHex(hash))
  )
}

/**
 * 构建设备认证负载
 */
function buildDeviceAuthPayload(params) {
  const version = params.nonce ? 'v2' : 'v1'
  const scopes = params.scopes.join(',')
  const token = params.token || ''
  const base = [
    version,
    params.deviceId,
    params.clientId,
    params.clientMode,
    params.role,
    scopes,
    String(params.signedAtMs),
    token
  ]
  if (version === 'v2') base.push(params.nonce || '')
  return base.join('|')
}

/**
 * 签名负载
 */
function signPayload(privateKey, payload) {
  const data = new TextEncoder().encode(payload)
  return crypto.subtle.sign('Ed25519', privateKey, data).then(sig => bufToBase64Url(sig))
}

/**
 * 获取或创建设备身份
 * @returns {Promise<{id: string, publicKeyRaw: string, keyPair: CryptoKeyPair}>}
 */
function getOrCreateDeviceIdentity() {
  console.log('[DeviceIdentity] Starting getOrCreateDeviceIdentity...')
  return openDB().then(db => {
    console.log('[DeviceIdentity] DB opened')
    return idbGet(db, IDENTITY_KEY).then(stored => {
      console.log('[DeviceIdentity] Stored identity:', stored ? 'found' : 'not found')
      if (stored && stored.version === 1) {
        return Promise.all([
          crypto.subtle.importKey('jwk', stored.jwkPrivate, { name: 'Ed25519' }, true, ['sign']),
          crypto.subtle.importKey('jwk', stored.jwkPublic, { name: 'Ed25519' }, true, ['verify'])
        ]).then(keys => {
          db.close()
          return {
            id: stored.deviceId,
            publicKeyRaw: stored.publicKeyRaw,
            keyPair: { privateKey: keys[0], publicKey: keys[1] }
          }
        }).catch((err) => {
          console.log('[DeviceIdentity] Failed to import stored keys, will regenerate:', err)
          return null
        })
      }
    }).then(identity => {
      if (identity) {
        console.log('[DeviceIdentity] Using existing identity:', identity.id)
        return identity
      }

      // 生成新身份
      console.log('[DeviceIdentity] Generating new key pair...')
      return generateKeyPair().then(keyPair => {
        console.log('[DeviceIdentity] Key pair generated')
        return Promise.all([
          exportPublicKeyRaw(keyPair.publicKey),
          fingerprintKey(keyPair.publicKey),
          crypto.subtle.exportKey('jwk', keyPair.publicKey),
          crypto.subtle.exportKey('jwk', keyPair.privateKey)
        ]).then(results => {
          const publicKeyRaw = bufToBase64Url(results[0])
          const deviceId = results[1]
          const jwkPublic = results[2]
          const jwkPrivate = results[3]

          const record = {
            version: 1,
            deviceId: deviceId,
            publicKeyRaw: publicKeyRaw,
            jwkPublic: jwkPublic,
            jwkPrivate: jwkPrivate
          }
          console.log('[DeviceIdentity] Saving identity to DB...')
          return idbPut(db, IDENTITY_KEY, record).then(() => {
            console.log('[DeviceIdentity] Identity saved')
            db.close()
            return { id: deviceId, publicKeyRaw: publicKeyRaw, keyPair: keyPair }
          })
        })
      }).catch(err => {
        console.error('[DeviceIdentity] Key generation failed:', err)
        throw err
      })
    })
  }).catch(err => {
    console.error('[DeviceIdentity] DB operation failed:', err)
    throw err
  })
}

/**
 * 检查浏览器是否支持 Ed25519
 */
async function checkEd25519Support() {
  if (!window.crypto || !window.crypto.subtle) {
    return { supported: false, reason: 'Web Crypto API 不可用' }
  }
  try {
    const testKey = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])
    return { supported: true }
  } catch (e) {
    return {
      supported: false,
      reason: '浏览器不支持 Ed25519 算法。请使用 Chrome 105+、Edge 105+ 或 Firefox 130+'
    }
  }
}

// 导出模块
export const DeviceIdentity = {
  getOrCreate: getOrCreateDeviceIdentity,
  buildAuthPayload: buildDeviceAuthPayload,
  signPayload: signPayload,
  checkSupport: checkEd25519Support
}

export default DeviceIdentity
