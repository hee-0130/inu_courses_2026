import crypto from 'crypto'
import { cookies } from 'next/headers'
import { connection } from 'next/server'

export const ADMIN_COOKIE_NAME = 'admin_session'
export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60 // 12시간

function getSecretKey(): string {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) {
    throw new Error('ADMIN_SESSION_SECRET is not configured')
  }
  return secret
}

/**
 * 만료 시간(exp)을 포함한 페이로드를 HMAC-SHA256으로 서명하여 세션 토큰 문자열 생성
 * 형식: <payloadBase64>.<signatureBase64>
 */
export function createSignedSessionToken(): string {
  const secret = getSecretKey()
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  })

  const payloadB64 = Buffer.from(payload).toString('base64url')
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url')

  return `${payloadB64}.${signature}`
}

/**
 * Web Crypto API를 사용한 토큰 검증 (Edge Runtime & Node.js 공통 호환)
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

/**
 * Node.js 환경 동기식 토큰 검증
 */
export function verifySessionToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [payloadB64, signature] = parts
  const secret = getSecretKey()

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url')

  const sigBuffer = Buffer.from(signature)
  const expectedSigBuffer = Buffer.from(expectedSignature)

  if (sigBuffer.length !== expectedSigBuffer.length) {
    return false
  }

  // 타이밍 공격 방지 비교
  if (!crypto.timingSafeEqual(sigBuffer, expectedSigBuffer)) {
    return false
  }

  try {
    const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8')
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

/**
 * 관리자 권한 필수 검증 함수
 * 쿠키 서명 및 만료를 검증하고, 실패하면 예외(Error)를 던집니다.
 * 서버 컴포넌트 및 API 라우트에서 호출하여 사용합니다.
 */
export async function requireAdmin(): Promise<void> {
  // Next.js 16 Partial Prerendering: Date.now() 및 cookies() 등 요청 시점 데이터 접근을 위한 connection() 호출
  await connection()
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value

  if (!token || !verifySessionToken(token)) {
    throw new Error('UNAUTHORIZED_ADMIN')
  }
}
