import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { createAdminClient } from '@/lib/supabase/admin'
import AdminUserActivityTable, { AdminUserItem } from '@/components/AdminUserActivityTable'
import { 
  Users, 
  CreditCard, 
  CheckCircle2, 
  XCircle, 
  ArrowLeft, 
  ShieldCheck, 
  LogOut,
  Loader2 
} from 'lucide-react'

// 관리자 로그아웃 버튼 컴포넌트
function AdminLogoutButton() {
  return (
    <form action="/api/admin/logout" method="POST">
      <button
        type="submit"
        className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>로그아웃</span>
      </button>
    </form>
  )
}

async function AdminDashboardContent() {
  // 1. 관리자 세션 검증 (실패 시 메인 페이지로 redirect)
  try {
    await requireAdmin()
  } catch {
    redirect('/')
  }

  // 2. 서버에서 admin_* RPC를 호출하여 초기 데이터 수집
  const supabase = createAdminClient()

  // 통계 및 사용자 목록 병렬 호출
  const [statsRes, usersRes] = await Promise.all([
    supabase.rpc('admin_stats'),
    supabase.rpc('admin_list_users', { p_limit: 100, p_offset: 0 }),
  ])

  const stats = statsRes.data || {
    total_user_count: 0,
    total_paid_amount: 0,
    total_paid_count: 0,
    total_cancelled_count: 0,
  }

  const users: AdminUserItem[] = (usersRes.data || []).map((u: any) => ({
    id: u.id,
    email: u.email || '',
    name: u.name || '',
    role: u.role || 'user',
    created_at: u.created_at,
    last_active_at: u.last_active_at || u.created_at,
    cart_count: Number(u.cart_count || 0),
    paid_order_count: Number(u.paid_order_count || 0),
    total_paid_amount: Number(u.total_paid_amount || 0),
    total_count: Number(u.total_count || 0),
  }))

  const totalUserCount = stats.total_user_count || users[0]?.total_count || users.length

  return (
    <div className="flex flex-col gap-6">
      {/* 1. 상단 요약 카드 4개 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 총 회원 수 */}
        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">총 회원 수</span>
            <span className="text-2xl font-bold font-mono text-zinc-100 tracking-tight">
              {totalUserCount.toLocaleString()}명
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* 누적 결제금액 */}
        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">누적 결제금액</span>
            <span className="text-2xl font-bold font-mono text-zinc-100 tracking-tight">
              {Number(stats.total_paid_amount || 0).toLocaleString()}원
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>

        {/* 결제완료 주문 수 */}
        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">결제완료 주문 수</span>
            <span className="text-2xl font-bold font-mono text-emerald-400 tracking-tight">
              {Number(stats.total_paid_count || 0).toLocaleString()}건
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* 취소 주문 수 */}
        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">취소 주문 수</span>
            <span className="text-2xl font-bold font-mono text-zinc-400 tracking-tight">
              {Number(stats.total_cancelled_count || 0).toLocaleString()}건
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. 중앙 '사용자 활동' 표 */}
      <AdminUserActivityTable
        initialUsers={users}
        totalUsersCount={totalUserCount}
      />
    </div>
  )
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[#0d0d0f] text-zinc-100 flex flex-col font-sans">
      <div className="max-w-7xl mx-auto w-full p-4 md:p-8 flex flex-col gap-6">
        {/* 상단 헤더 바 */}
        <header className="flex items-center justify-between bg-[#141416] px-5 py-4 rounded-2xl border border-zinc-800/90 shadow-lg">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>사이트로 돌아가기</span>
            </Link>
            <div className="h-4 w-[1px] bg-zinc-800" />
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h1 className="text-sm font-bold text-white tracking-tight">
                INU 과목신청 관리자 대시보드
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/stats"
              className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <span>통계 분석 →</span>
            </Link>
            <Link
              href="/admin/orders"
              className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <span>주문 목록 →</span>
            </Link>
            <span className="hidden sm:inline-block text-[11px] font-mono px-2.5 py-1 bg-zinc-900 border border-zinc-800 text-emerald-400 rounded-lg">
              ADMIN_SESSION_ACTIVE
            </span>
            <AdminLogoutButton />
          </div>
        </header>

        {/* 대시보드 내용 (Suspense 래핑) */}
        <Suspense
          fallback={
            <div className="w-full py-24 flex flex-col items-center justify-center gap-3 text-zinc-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
              <span>관리자 데이터를 안전하게 불러오는 중입니다...</span>
            </div>
          }
        >
          <AdminDashboardContent />
        </Suspense>
      </div>
    </div>
  )
}
