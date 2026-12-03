'use client'

import React, { useEffect, useState } from 'react'
import {
  X,
  CreditCard,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  User,
  Loader2,
  FileText
} from 'lucide-react'
import TimetableGrid, { TimetableCourseItem } from '@/components/TimetableGrid'

interface AdminOrderDetailDialogProps {
  orderId: string | null
  isOpen: boolean
  onClose: () => void
}

export default function AdminOrderDetailDialog({
  orderId,
  isOpen,
  onClose,
}: AdminOrderDetailDialogProps) {
  const [detailData, setDetailData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!isOpen || !orderId) {
      setDetailData(null)
      return
    }

    const fetchDetail = async () => {
      setIsLoading(true)
      setErrorMsg('')
      try {
        const res = await fetch(`/api/admin/orders/${orderId}`)
        const data = await res.json()
        if (res.ok) {
          setDetailData(data)
        } else {
          setErrorMsg(data.error || '주문 상세 정보를 불러오지 못했습니다.')
        }
      } catch {
        setErrorMsg('상세 정보 조회 중 오류가 발생했습니다.')
      } finally {
        setIsLoading(false)
      }
    }

    fetchDetail()
  }, [isOpen, orderId])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const order = detailData?.order
  const items: any[] = detailData?.items || []

  // TimetableGrid용 아이템 매핑
  const timetableItems: TimetableCourseItem[] = items.map((item) => ({
    courseId: item.course_id,
    courseName: item.course_name,
    professor: item.professor,
    schedule: item.schedule,
    credits: item.credits,
  }))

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

  // paymentKey 뒷 4자리 마스킹 처리
  const maskedPaymentKey = order?.payment_key
    ? `****${order.payment_key.slice(-4)}`
    : '-'

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 select-none">
      <div
        className="relative w-full max-w-2xl bg-[#141416] text-zinc-100 rounded-3xl border border-zinc-800/90 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 헤더 */}
        <div className="p-5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white">
              <FileText className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex flex-col">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                주문 상세 내역
                {order && (
                  <span className="font-mono text-xs font-normal text-zinc-400">
                    ({order.order_no})
                  </span>
                )}
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                {order ? order.user_email : '로딩 중...'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 바디 영역 (스크롤) */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
              <span>주문 상세 정보를 불러오는 중입니다...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-900/60 text-xs text-rose-300">
              {errorMsg}
            </div>
          ) : order ? (
            <>
              {/* 결제 정보 요약 카드 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800/80 text-xs">
                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-500 mb-0.5">상태</span>
                  <div>
                    {order.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 결제완료
                      </span>
                    ) : order.status === 'cancelled' ? (
                      <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold text-[11px]">
                        <XCircle className="w-3.5 h-3.5" /> 취소됨
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-semibold text-[11px]">
                        <Clock className="w-3.5 h-3.5" /> 대기중
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-500 mb-0.5">결제금액</span>
                  <span className="font-mono font-bold text-zinc-100">
                    {order.total_price.toLocaleString()}원
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-500 mb-0.5">결제수단</span>
                  <span className="font-mono text-zinc-300">
                    {order.toss_method || order.payment_method || '카드'}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] text-zinc-500 mb-0.5">토스 키(마스킹)</span>
                  <span className="font-mono font-bold text-zinc-300">
                    {maskedPaymentKey}
                  </span>
                </div>
              </div>

              {/* 승인 일시 및 취소 사유 */}
              <div className="p-3.5 rounded-2xl bg-zinc-900/40 border border-zinc-800/60 flex flex-col gap-1.5 text-xs text-zinc-400 font-mono">
                <div className="flex items-center justify-between">
                  <span>승인 시각:</span>
                  <span className="text-zinc-200">
                    {formatDateTime(order.approved_at || order.paid_at)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>주문 생성:</span>
                  <span className="text-zinc-300">{formatDateTime(order.created_at)}</span>
                </div>
                {order.cancelled_at && (
                  <div className="flex items-center justify-between text-rose-400 border-t border-zinc-800/60 pt-1.5">
                    <span>취소 시각:</span>
                    <span>{formatDateTime(order.cancelled_at)}</span>
                  </div>
                )}
                {order.cancel_reason && (
                  <div className="flex items-center justify-between text-rose-400">
                    <span>취소 사유:</span>
                    <span className="font-sans font-medium">{order.cancel_reason}</span>
                  </div>
                )}
              </div>

              {/* 신청 과목 목록 */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
                  <span>신청 과목 목록 ({items.length}개)</span>
                  <span className="text-zinc-500 font-mono">
                    총 {order.total_credits}학점
                  </span>
                </div>
                <div className="divide-y divide-zinc-800/80 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 overflow-hidden">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 flex items-center justify-between text-xs"
                    >
                      <div className="flex flex-col">
                        <span className="font-semibold text-zinc-100">
                          {item.course_name}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {item.professor || '교수 미지정'} • {item.schedule || '시간 미지정'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-zinc-400">{item.credits}학점</span>
                        <span className="font-bold text-zinc-200">
                          {item.price.toLocaleString()}원
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 시간표 그리드 시각화 */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-zinc-300">
                  시간표 미리보기
                </span>
                <div className="rounded-2xl border border-zinc-800/90 overflow-hidden bg-white text-zinc-900 p-2">
                  <TimetableGrid items={timetableItems} isCompactPreview={true} />
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* 하단 닫기 바 */}
        <div className="p-4 border-t border-zinc-800/80 bg-zinc-900/60 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
