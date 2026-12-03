import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { ADMIN_COOKIE_NAME, verifySessionTokenEdge } from '@/lib/admin/session-edge'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // /admin 및 하위 경로 보호
  if (pathname.startsWith('/admin')) {
    const adminSession = request.cookies.get(ADMIN_COOKIE_NAME)?.value

    // 세션 쿠키가 없거나 유효하지 않으면 메인 페이지로 리다이렉트
    if (!adminSession) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      return NextResponse.redirect(url)
    }

    const isValid = await verifySessionTokenEdge(adminSession)
    if (!isValid) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      return NextResponse.redirect(url)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*'],
}
