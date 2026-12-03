import fs from 'fs'
import { createClient } from '@supabase/supabase-js'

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
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY
const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_KEY)

async function runChecks() {
  const results = {}

  // 1. 비밀번호 확인
  results.passwordConfigured = Boolean(env.ADMIN_PASSWORD)

  // 2. 로그인 테스트: 설정된 비밀번호로 성공, 틀린 비밀번호 거부
  const correctLogin = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  })
  const correctStatus = correctLogin.status
  const setCookie = correctLogin.headers.get('set-cookie')

  const wrongLogin = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'wrongpassword' }),
  })
  const wrongStatus = wrongLogin.status

  results.loginTest = {
    correctSuccess: correctStatus === 200 && !!setCookie && setCookie.includes('admin_session='),
    wrongBlocked: wrongStatus === 401,
  }

  // 3. /admin 진입 확인 (쿠키 있는 경우 200, 없는 경우 307 리다이렉트)
  const cookieHeader = setCookie ? setCookie.split(';')[0] : ''
  const authedAdminRes = await fetch(`${BASE_URL}/admin`, {
    headers: { Cookie: cookieHeader },
  })
  const noCookieAdminRes = await fetch(`${BASE_URL}/admin`, {
    redirect: 'manual',
  })

  results.adminAccess = {
    authedStatus: authedAdminRes.status,
    noCookieBlocked: noCookieAdminRes.status === 307 || noCookieAdminRes.status === 302,
  }

  // 4. DB 실제 데이터와 admin_* RPC 일치 확인
  const { data: dbUsers, count: dbUserCount } = await supabaseAdmin.from('users').select('*', { count: 'exact' })
  const { data: dbOrders } = await supabaseAdmin.from('orders').select('*')
  const dbPaidOrders = dbOrders.filter((o) => o.status === 'paid')
  const dbPaidTotalAmount = dbPaidOrders.reduce((sum, o) => sum + (o.total_price || 0), 0)

  // admin_stats RPC 조회
  const { data: statsData } = await supabaseAdmin.rpc('admin_stats')
  // admin_list_orders RPC 조회 (전체)
  const { data: ordersList, error: ordersListErr } = await supabaseAdmin.rpc('admin_list_orders', { p_status: null, p_from: null, p_limit: 100, p_offset: 0 })
  console.log('ordersListErr:', ordersListErr)
  const rpcOrdersSum = ordersList?.[0]?.total_sum_price || 0
  const rpcOrdersCount = ordersList?.[0]?.total_count || 0

  results.dataConsistency = {
    dbUserCount: dbUsers.length,
    rpcUserCount: statsData.total_user_count,
    userCountMatches: dbUsers.length === statsData.total_user_count,

    dbPaidTotalAmount,
    rpcStatsPaidAmount: statsData.total_paid_amount,
    paidAmountMatches: dbPaidTotalAmount === statsData.total_paid_amount,

    statsOrdersTotalCount: statsData.total_paid_count + statsData.total_cancelled_count + (dbOrders.filter(o => o.status === 'pending').length),
    rpcOrdersCount,
    rpcOrdersSum,
  }

  // 5. '더 보기' 중복 여부 확인 (offset 0, limit 1 vs offset 1, limit 1)
  const { data: page1 } = await supabaseAdmin.rpc('admin_list_orders', { p_limit: 1, p_offset: 0 })
  const { data: page2 } = await supabaseAdmin.rpc('admin_list_orders', { p_limit: 1, p_offset: 1 })
  const hasDuplicate = page1.length > 0 && page2.length > 0 && page1[0].id === page2[0].id
  results.paginationDuplicateTest = !hasDuplicate

  console.log(JSON.stringify(results, null, 2))
}

runChecks().catch(console.error)
