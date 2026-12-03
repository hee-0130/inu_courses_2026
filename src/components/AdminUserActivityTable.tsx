'use client'

import React, { useState, useMemo } from 'react'
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  CreditCard,
  Calendar,
  X,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  User,
  Loader2
} from 'lucide-react'

export interface AdminUserItem {
  id: string
  email: string
  name: string
  role: string
  created_at: string
  last_active_at: string
  cart_count: number
  paid_order_count: number
  total_paid_amount: number
  total_count: number
}

interface UserOrder {
  id: string
  order_no: string
  user_id: string
  total_credits: number
  total_price: number
  status: string
  payment_method: string
  toss_method: string | null
  created_at: string
  paid_at: string | null
  cancelled_at: string | null
  items_count: number
}

interface AdminUserActivityTableProps {
  initialUsers: AdminUserItem[]
  totalUsersCount: number
}

export default function AdminUserActivityTable({
  initialUsers,
  totalUsersCount,
}: AdminUserActivityTableProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20

  // 슬라이드 패널 상태
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null)
  const [userOrders, setUserOrders] = useState<UserOrder[]>([])
  const [isLoadingOrders, setIsLoadingOrders] = useState(false)
  const [orderError, setOrderError] = useState('')

  // 클라이언트 검색 필터링 (이메일, 이름)
  const filteredUsers = useMemo(() => {
    if (!searchTerm.trim()) return initialUsers
    const term = searchTerm.toLowerCase().trim()
    return initialUsers.filter(
      (u) =>
        u.email?.toLowerCase().includes(term) ||
        u.name?.toLowerCase().includes(term)
    )
  }, [initialUsers, searchTerm])

  // 페이지네이션 슬라이스
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize))
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredUsers.slice(start, start + pageSize)
  }, [filteredUsers, currentPage, pageSize])

  // 사용자 행 클릭 시 주문 목록 슬라이드 패널 오픈
  const handleUserClick = async (user: AdminUserItem) => {
    setSelectedUser(user)
    setIsLoadingOrders(true)
    setOrderError('')
    setUserOrders([])

    try {
      const res = await fetch(`/api/admin/users/orders?userId=${user.id}`)
      const data = await res.json()
      if (res.ok) {
        setUserOrders(data.orders || [])
      } else {
        setOrderError(data.error || '주문 내역을 불러오지 못했습니다.')
      }
    } catch {
      setOrderError('주문 내역 조회 중 오류가 발생했습니다.')
    } finally {
      setIsLoadingOrders(false)
    }
  }

  const closePanel = () => {
    setSelectedUser(null)
    setUserOrders([])
    setOrderError('')
  }

  const formatDate = (isoString?: string) => {
    if (!isoString) return '-'
    const d = new Date(isoString)
    return d.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  }

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '-'
    const d = new Date(isoString)
    return d.toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="relative flex flex-col gap-4">
      {/* 검색 바 및 카운트 헤더 */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#141416] p-4 rounded-2xl border border-zinc-800/90 shadow-md">
        <div className="flex items-center gap-2 text-zinc-100 font-semibold text-sm">
          <span>사용자 활동 내역</span>
          <span className="text-xs font-normal text-zinc-500">
            (총 {filteredUsers.length}명)
          </span>
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="이메일 또는 이름으로 검색"
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
          />
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 사용자 표 카드 */}
      <div className="bg-[#141416] rounded-3xl border border-zinc-800/90 shadow-xl overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800/90 bg-zinc-900/60 text-zinc-400 font-medium select-none">
                <th className="py-3.5 px-4">사용자</th>
                <th className="py-3.5 px-4">가입일</th>
                <th className="py-3.5 px-4 text-center">장바구니</th>
                <th className="py-3.5 px-4 text-center">결제완료</th>
                <th className="py-3.5 px-4 text-right">누적 결제금액</th>
                <th className="py-3.5 px-4 text-right">마지막 활동</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500">
                    검색 결과와 일치하는 사용자가 없습니다.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => handleUserClick(user)}
                    className="hover:bg-zinc-800/40 cursor-pointer transition-colors group"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-700/60 flex items-center justify-center text-zinc-300 font-bold text-[11px] shrink-0">
                          {user.name?.[0] || 'U'}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-zinc-100 truncate group-hover:text-white transition-colors">
                            {user.name || '(이름 없음)'}
                          </span>
                          <span className="text-[11px] text-zinc-500 font-mono truncate">
                            {user.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 font-mono text-[11px]">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono text-[11px]">
                        {user.cart_count}개
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] ${
                          user.paid_order_count > 0
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                            : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                        }`}
                      >
                        {user.paid_order_count}건
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-zinc-200">
                      {user.total_paid_amount.toLocaleString()}원
                    </td>
                    <td className="py-3.5 px-4 text-right text-zinc-400 font-mono text-[11px]">
                      {formatDate(user.last_active_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 바 */}
        {totalPages > 1 && (
          <div className="p-3.5 border-t border-zinc-800/80 bg-zinc-900/40 flex items-center justify-between text-xs text-zinc-400">
            <span>
              {currentPage} / {totalPages} 페이지
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 오른쪽 슬라이드 오버레이 및 패널 */}
      {selectedUser && (
        <div className="fixed inset-0 z-60 flex justify-end">
          {/* 어두운 배경 오버레이 */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={closePanel}
          />

          {/* 슬라이드 패널 */}
          <div className="relative w-full max-w-lg h-full bg-[#141416] text-zinc-100 border-l border-zinc-800 shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200">
            {/* 패널 헤더 */}
            <div className="p-5 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-100 font-bold">
                  {selectedUser.name?.[0] || 'U'}
                </div>
                <div className="flex flex-col">
                  <h3 className="font-bold text-sm text-white">
                    {selectedUser.name}님의 주문 내역
                  </h3>
                  <span className="text-xs text-zinc-400 font-mono">
                    {selectedUser.email}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={closePanel}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 패널 요약 바 */}
            <div className="grid grid-cols-3 gap-2 p-4 bg-zinc-900/60 border-b border-zinc-800/60 text-xs">
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800/80 flex flex-col">
                <span className="text-[10px] text-zinc-500 mb-0.5">장바구니</span>
                <span className="font-mono font-bold text-zinc-200">
                  {selectedUser.cart_count}과목
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800/80 flex flex-col">
                <span className="text-[10px] text-zinc-500 mb-0.5">결제완료</span>
                <span className="font-mono font-bold text-emerald-400">
                  {selectedUser.paid_order_count}건
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800/80 flex flex-col">
                <span className="text-[10px] text-zinc-500 mb-0.5">누적 결제액</span>
                <span className="font-mono font-bold text-zinc-100 truncate">
                  {selectedUser.total_paid_amount.toLocaleString()}원
                </span>
              </div>
            </div>

            {/* 주문 내역 목록 영역 */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
              {isLoadingOrders ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16 text-zinc-500 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>주문 내역을 불러오는 중...</span>
                </div>
              ) : orderError ? (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-900/60 text-xs text-rose-300">
                  {orderError}
                </div>
              ) : userOrders.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16 text-zinc-500 text-xs">
                  <FileText className="w-8 h-8 opacity-30" />
                  <span>주문 내역이 없습니다.</span>
                </div>
              ) : (
                userOrders.map((order) => {
                  const isPaid = order.status === 'paid'
                  const isCancelled = order.status === 'cancelled'

                  return (
                    <div
                      key={order.id}
                      className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800/90 flex flex-col gap-2.5 text-xs hover:border-zinc-700 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-zinc-400 text-[11px]">
                          {order.order_no}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isPaid ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 font-medium text-[10px] flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              결제완료
                            </span>
                          ) : isCancelled ? (
                            <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-medium text-[10px] flex items-center gap-1">
                              <XCircle className="w-3 h-3" />
                              취소됨
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950/60 border border-amber-800/60 text-amber-400 font-medium text-[10px] flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              대기중
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-zinc-800/80 pt-2 text-zinc-300">
                        <div className="flex items-center gap-2 text-zinc-400 text-[11px]">
                          <span>{order.items_count}개 과목</span>
                          <span>•</span>
                          <span>{order.total_credits}학점</span>
                        </div>
                        <span className="font-mono font-bold text-sm text-white">
                          {order.total_price.toLocaleString()}원
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 font-mono">
                        <span>
                          {order.toss_method || order.payment_method || '카드'}
                        </span>
                        <span>{formatDateTime(order.created_at)}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
