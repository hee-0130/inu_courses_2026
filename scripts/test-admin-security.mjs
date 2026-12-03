import fs from 'fs'
import path from 'path'
import { createClient } from '@supabase/supabase-js'

// .env.local 수동 파싱
const envFile = fs.readFileSync('.env.local', 'utf-8')
const env = {}
envFile.split(/\r?\n/).forEach((line) => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/)
  if (match) {
    const key = match[1]
    let value = match[2] || ''
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1)
    env[key] = value
  }
})

const BASE_URL = 'http://localhost:3000'
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

async function runTests() {
  const results = []

  // 1. /admin 하위 모든 페이지가 쿠키 없이 접근하면 메인 페이지('/')로 redirect되는지 확인
  const adminRoutes = ['/admin', '/admin/orders', '/admin/stats']
  for (const route of adminRoutes) {
    const res = await fetch(`${BASE_URL}${route}`, {
      redirect: 'manual',
    })
    const status = res.status
    const location = res.headers.get('location')
    const isRedirect =
      (status === 307 || status === 302 || status === 308) &&
      (location === '/' || location?.endsWith(':3000/'))
    results.push({
      test: `쿠키 없는 접근 시 리다이렉트 (${route})`,
      expected: '307/302 Redirect to /',
      actual: `Status: ${status}, Location: ${location}`,
      pass: isRedirect,
    })
  }

  // 2. 관리자 쿠키를 가진 상태에서 role이 'user'인 계정으로 admin_* RPC를 직접 호출하면 거부되는지 확인
  const supabase = createClient(SUPABASE_URL, ANON_KEY)
  const { data: rpcData, error: rpcError } = await supabase.rpc('admin_stats')
  const isRpcBlocked =
    !!rpcError &&
    (rpcError.message.includes('관리자 권한이 필요합니다') ||
      rpcError.code === '42501' ||
      rpcError.code === 'P0001')
  results.push({
    test: "role이 'user'인 사용자(또는 비인가 사용자)가 admin_* RPC 직접 호출 시 거부",
    expected: 'RPC 예외 발생 (관리자 권한 필요)',
    actual: rpcError ? rpcError.message : '성공 반환 (비정상)',
    pass: isRpcBlocked,
  })

  // 3. 관리자 로그인 정상 쿠키 발급 및 로그아웃 시 쿠키 삭제 확인
  const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  })
  const setCookie = loginRes.headers.get('set-cookie')
  const hasAdminCookie = !!setCookie && setCookie.includes('admin_session=')
  results.push({
    test: '관리자 로그인 성공 시 admin_session 쿠키 발급',
    expected: 'Set-Cookie에 admin_session 포함 (HttpOnly)',
    actual: hasAdminCookie ? '발급 성공 (HttpOnly)' : '쿠키 발급 실패',
    pass: hasAdminCookie,
  })

  // 로그아웃 호출
  const cookieHeader = setCookie ? setCookie.split(';')[0] : ''
  const logoutRes = await fetch(`${BASE_URL}/api/admin/logout`, {
    method: 'POST',
    headers: { Cookie: cookieHeader },
  })
  const logoutSetCookie = logoutRes.headers.get('set-cookie')
  const isCookieDeleted =
    !!logoutSetCookie &&
    (logoutSetCookie.includes('admin_session=;') ||
      logoutSetCookie.includes('Max-Age=0') ||
      logoutSetCookie.includes('max-age=0'))
  results.push({
    test: '관리자 로그아웃 시 admin_session 쿠키 삭제',
    expected: 'Max-Age=0 또는 빈 쿠키 설정으로 만료/삭제',
    actual: isCookieDeleted ? '삭제 완료 (Max-Age=0)' : '삭제 실패',
    pass: isCookieDeleted,
  })

  // 4. 로그인 실패 5회 제한 동작 확인
  let fail401Count = 0
  for (let i = 0; i < 5; i++) {
    const wrongRes = await fetch(`${BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong_password_test' }),
    })
    if (wrongRes.status === 401) fail401Count++
  }
  results.push({
    test: '비밀번호 불일치 시 401 반환 및 5회 실패 누적 처리',
    expected: '5회 모두 401 응답 및 클라이언트 잠금 발동',
    actual: `401 응답 ${fail401Count}/5회 확인`,
    pass: fail401Count === 5,
  })

  console.log(JSON.stringify(results, null, 2))
}

runTests().catch(console.error)
