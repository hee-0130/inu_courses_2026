'use client'

import React, { useState } from 'react'
import {
  useAdminOrders,
  AdminOrder,
  AdminOrderStatusFilter,
  AdminOrderPeriodFilter,
} from '@/hooks/useAdminOrders'
import AdminOrderDetailDialog from '@/components/AdminOrderDetailDialog'
import {
  FileText,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  ChevronDown,
  Loader2,
  RefreshCw,
  Eye,
  AlertCircle
} from 'lucide-react'

export default function AdminOrdersClient() {
  const {
    orders,
    totalCount,
    totalSumPrice,
    isLoading,
    isLoadingMore,
    hasMore,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    loadMore,
    refetch,
  } = useAdminOrders()

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const handleRowClick = (orderId: string) => {
    setSelectedOrderId(orderId)
    setIsDetailOpen(true)
  }

  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    return d.toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 1. 상단 필터 & 금액 합계 바 */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-5 rounded-3xl bg-[#141416] border border-zinc-800/90 shadow-xl">
        {/* 필터 탭 (상태 / 기간) */}
        <div className="flex flex-wrap items-center gap-3">
          {/* 상태 필터 */}
          <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium">
            {(
              [
                { label: '전체 상태', value: 'all' },
                { label: '결제완료', value: 'paid' },
                { label: '취소', value: 'cancelled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-zinc-800 text-white font-semibold shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 기간 필터 */}
          <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium">
            {(
              [
                { label: '전체 기간', value: 'all' },
                { label: '최근 1개월', value: '1m' },
                { label: '최근 3개월', value: '3m' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setPeriodFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  periodFilter === tab.value
                    ? 'bg-zinc-800 text-white font-semibold shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={refetch}
            disabled={isLoading}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            title="새로고침"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* 필터 기준 금액 합계 표시 */}
        <div className="flex items-center gap-3 bg-zinc-900/80 px-4 py-2.5 rounded-2xl border border-zinc-800/80">
          <div className="flex flex-col">
            <span className="text-[10px] text-zinc-500 font-medium leading-none mb-1">
              필터 합계 ({totalCount.toLocaleString()}건)
            </span>
            <span className="text-base font-bold font-mono text-emerald-400 leading-none">
              {totalSumPrice.toLocaleString()}원
            </span>
          </div>
        </div>
      </div>

      {/* 2. 주문 목록 표 카드 */}
      <div className="bg-[#141416] rounded-3xl border border-zinc-800/90 shadow-xl overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800/90 bg-zinc-900/60 text-zinc-400 font-medium select-none">
                <th className="py-3.5 px-4">주문번호</th>
                <th className="py-3.5 px-4">사용자 이메일</th>
                <th className="py-3.5 px-4">결제일시</th>
                <th className="py-3.5 px-4">결제수단</th>
                <th className="py-3.5 px-4 text-center">과목 수</th>
                <th className="py-3.5 px-4 text-center">총 학점</th>
                <th className="py-3.5 px-4 text-right">결제금액</th>
                <th className="py-3.5 px-4 text-center">상태</th>
                <th className="py-3.5 px-4">취소 사유</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
              {isLoading && orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-zinc-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
                      <span>주문 내역을 불러오는 중...</span>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-zinc-500">
                    해당 조건의 주문 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const isPaid = order.status === 'paid'
                  const isCancelled = order.status === 'cancelled'

                  return (
                    <tr
                      key={order.id}
                      onClick={() => handleRowClick(order.id)}
                      className="hover:bg-zinc-800/40 cursor-pointer transition-colors group select-none"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-zinc-200 group-hover:text-white transition-colors">
                        {order.order_no}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-400 text-[11px]">
                        <div className="flex flex-col">
                          <span className="text-zinc-200">{order.user_name || '-'}</span>
                          <span className="text-zinc-500">{order.user_email}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-zinc-400">
                        {formatDateTime(order.approved_at || order.paid_at || order.created_at)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-300">
                        {order.toss_method || order.payment_method || '카드'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px]">
                          {order.items_count}개
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-zinc-400">
                        {order.total_credits}학점
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-zinc-100">
                        {order.total_price.toLocaleString()}원
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 font-medium text-[10px]">
                            <CheckCircle2 className="w-3 h-3" /> 결제완료
                          </span>
                        ) : isCancelled ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-medium text-[10px]">
                            <XCircle className="w-3 h-3" /> 취소됨
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-950/60 border border-amber-800/60 text-amber-400 font-medium text-[10px]">
                            <Clock className="w-3 h-3" /> 대기중
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-400 text-[11px] max-w-[150px] truncate">
                        {order.cancel_reason || '-'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 3. 더 보기 버튼 */}
        {hasMore && (
          <div className="p-4 border-t border-zinc-800/80 bg-zinc-900/40 flex items-center justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={isLoadingMore}
              className="px-6 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>불러오는 중...</span>
                </>
              ) : (
                <span>더 보기 ({orders.length} / {totalCount})</span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* 주문 상세 다이얼로그 */}
      <AdminOrderDetailDialog
        orderId={selectedOrderId}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false)
          setSelectedOrderId(null)
        }}
      />
    </div>
  )
}
