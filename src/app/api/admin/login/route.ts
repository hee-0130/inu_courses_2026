import { NextResponse } from 'next/server'
import crypto from 'crypto'
import {
  createSignedSessionToken,
  ADMIN_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from '@/lib/admin/session'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const { password } = body

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { error: '비밀번호가 올바르지 않습니다.' },
        { status: 401 }
      )
    }

    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminPassword) {
      console.error('ADMIN_PASSWORD is not set in environment variables')
      return NextResponse.json(
        { error: '비밀번호가 올바르지 않습니다.' },
        { status: 401 }
      )
    }

    // crypto.timingSafeEqual은 버퍼 길이가 동일해야 하므로 sha256 해시 버퍼로 변환 후 비교
    const passwordHash = crypto
      .createHash('sha256')
      .update(Buffer.from(password))
      .digest()

    const adminPasswordHash = crypto
      .createHash('sha256')
      .update(Buffer.from(adminPassword))
      .digest()

    const isMatch = crypto.timingSafeEqual(passwordHash, adminPasswordHash)

    if (!isMatch) {
      // 어떤 값이 틀렸는지는 알려주지 않고 일관된 401 반환
      return NextResponse.json(
        { error: '비밀번호가 올바르지 않습니다.' },
        { status: 401 }
      )
    }

    // 일치 시 서명된 세션 토큰 생성
    const token = createSignedSessionToken()

    // httpOnly, secure, sameSite: lax, 12시간 만료 쿠키 설정
    const response = NextResponse.json({ success: true })
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    })

    return response
  } catch (err: any) {
    console.error('Admin login error:', err)
    return NextResponse.json(
      { error: '비밀번호가 올바르지 않습니다.' },
      { status: 401 }
    )
  }
}
