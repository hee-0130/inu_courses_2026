import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import AdminOrdersClient from '@/components/AdminOrdersClient'
import {
  ArrowLeft,
  ShieldCheck,
  Receipt,
  Users,
  BarChart3,
  LogOut,
  Loader2,
} from 'lucide-react'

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

async function AdminOrdersContent() {
  // 관리자 세션 검증 (실패 시 메인 리다이렉트)
  try {
    await requireAdmin()
  } catch {
    redirect('/')
  }

  return <AdminOrdersClient />
}

export default function AdminOrdersPage() {
  return (
    <div className="min-h-screen bg-[#0d0d0f] text-zinc-100 flex flex-col font-sans">
      <div className="max-w-7xl mx-auto w-full p-4 md:p-8 flex flex-col gap-6">
        {/* 상단 헤더 바 */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#141416] px-5 py-4 rounded-2xl border border-zinc-800/90 shadow-lg">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>대시보드로 돌아가기</span>
            </Link>
            <div className="h-4 w-[1px] bg-zinc-800 hidden sm:block" />
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-400" />
              <h1 className="text-sm font-bold text-white tracking-tight">
                전체 주문 내역 관리
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {/* 통계 분석 바로가기 */}
            <Link
              href="/admin/stats"
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>통계 분석</span>
            </Link>

            {/* 사용자 관리 바로가기 */}
            <Link
              href="/admin"
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              <span>사용자 활동</span>
            </Link>

            <span className="hidden sm:inline-block text-[11px] font-mono px-2.5 py-1 bg-zinc-900 border border-zinc-800 text-emerald-400 rounded-lg">
              ADMIN_SESSION_ACTIVE
            </span>
            <AdminLogoutButton />
          </div>
        </header>

        {/* 바디 영역 */}
        <Suspense
          fallback={
            <div className="w-full py-24 flex flex-col items-center justify-center gap-3 text-zinc-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
              <span>주문 관리 데이터를 안전하게 불러오는 중입니다...</span>
            </div>
          }
        >
          <AdminOrdersContent />
        </Suspense>
      </div>
    </div>
  )
}
