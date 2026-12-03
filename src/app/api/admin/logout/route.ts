import { NextResponse } from 'next/server'
import { ADMIN_COOKIE_NAME } from '@/lib/admin/session'

export async function POST() {
  const response = NextResponse.json({ success: true, message: '로그아웃되었습니다.' })

  // 관리자 세션 쿠키 삭제 (maxAge: 0)
  response.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })

  return response
}
