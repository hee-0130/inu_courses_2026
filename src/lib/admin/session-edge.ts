export const ADMIN_COOKIE_NAME = 'admin_session'
export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60 // 12시간

/**
 * Web Crypto API를 사용한 토큰 검증 (Edge Runtime & Node.js 100% 호환, Node crypto 모듈 불필요)
 */
export async function verifySessionTokenEdge(token: string): Promise<boolean> {
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [payloadB64, signature] = parts
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) return false

  try {
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    )

    // base64url to Uint8Array
    const binarySig = atob(signature.replace(/-/g, '+').replace(/_/g, '/'))
    const sigBytes = new Uint8Array(binarySig.length)
    for (let i = 0; i < binarySig.length; i++) {
      sigBytes[i] = binarySig.charCodeAt(i)
    }

    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      encoder.encode(payloadB64)
    )

    if (!isValid) return false

    const payloadJson = atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/'))
    const payload = JSON.parse(payloadJson)

    if (payload.role !== 'admin' || typeof payload.exp !== 'number') {
      return false
    }

    if (Date.now() > payload.exp) {
      return false
    }

    return true
  } catch {
    return false
  }
}
