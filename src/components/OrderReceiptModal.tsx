'use client'

import React, { useEffect } from 'react'
import Image from 'next/image'
import { Order } from '@/hooks/useOrders'
import { X, Printer, Receipt, CheckCircle, XCircle } from 'lucide-react'

interface OrderReceiptModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
}

export default function OrderReceiptModal({ order, isOpen, onClose }: OrderReceiptModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !order) return null

  // 인쇄 실행
  const handlePrint = () => {
    window.print()
  }

  // 날짜 포맷
  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    const min = String(d.getMinutes()).padStart(2, '0')
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`
  }

  // 결제일시 포맷 (approved_at 우선, 없으면 paid_at, created_at)
  const paymentDateTime = order.approved_at || order.paid_at || order.created_at

  // 결제수단 텍스트 (toss_method 우선 표시)
  const paymentMethodLabel =
    order.toss_method ||
    (order.payment_method === 'transfer'
      ? '계좌이체'
      : order.payment_method === 'easy_pay'
      ? '간편결제'
      : '신용카드')

  // paymentKey 뒷 4자리 마스킹 처리 (전체 노출 방지)
  const maskedPaymentKey = order.payment_key
    ? `****${order.payment_key.slice(-4)}`
    : null

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 select-none print:p-0 print:bg-white print:fixed print:inset-0">
      {/* 모달 컨테이너 */}
      <div
        className="relative w-full max-w-lg bg-white rounded-3xl border border-zinc-200/90 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150 print:max-w-full print:border-none print:shadow-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 컨트롤 바 (화면 전용, 인쇄 시 숨김) */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/80 print:hidden">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-zinc-700" />
            <h3 className="text-sm font-bold text-zinc-900">전자 영수증</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>인쇄</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* =============================================================== */}
        {/* 영수증 본체 인쇄 영역 (print:block)                            */}
        {/* =============================================================== */}
        <div className="p-6 sm:p-8 overflow-y-auto print:overflow-visible print:p-8 print:w-full">
          {/* 영수증 헤더 (Mascot.jpg & 제목) */}
          <div className="flex flex-col items-center text-center pb-6 border-b border-dashed border-zinc-300">
            <div className="relative w-24 h-24 mb-2 flex items-center justify-center">
              <Image
                src="/Mascot.jpg"
                alt="INU 마스코트"
                width={84}
                height={84}
                className="object-contain"
                priority
              />
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-zinc-950 tracking-tight">
              INU 교양과목 수강신청 영수증
            </h2>
            <p className="text-[11px] text-zinc-400 mt-1">인천대학교 교양교육원 수강신청 결제 전표</p>
          </div>

          {/* 기본 주문 메타 정보 */}
          <div className="py-4 border-b border-zinc-200/80 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 font-medium">주문번호</span>
              <span className="font-mono font-bold text-zinc-900">{order.order_no}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 font-medium">결제일시</span>
              <span className="font-mono text-zinc-800">{formatDateTime(paymentDateTime)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 font-medium">결제수단</span>
              <span className="font-semibold text-zinc-800">{paymentMethodLabel}</span>
            </div>
            {maskedPaymentKey && (
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-medium">거래번호(키)</span>
                <span className="font-mono text-zinc-600">{maskedPaymentKey}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 font-medium">결제상태</span>
              {order.status === 'paid' ? (
                <span className="font-bold text-zinc-950 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 inline" />
                  결제완료 (정상)
                </span>
              ) : order.status === 'cancelled' ? (
                <span className="font-bold text-rose-600 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5 text-rose-600 inline" />
                  주문취소 ({formatDateTime(order.cancelled_at)})
                </span>
              ) : (
                <span className="font-bold text-zinc-700">{order.status}</span>
              )}
            </div>
          </div>

          {/* 과목별 상세 품목 테이블 */}
          <div className="py-4 border-b border-dashed border-zinc-300">
            <div className="flex items-center justify-between pb-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
              <span>신청 교과목명</span>
              <span>금액</span>
            </div>

            <div className="divide-y divide-zinc-100 flex flex-col">
              {order.items?.map((item) => (
                <div key={item.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="font-bold text-zinc-900 leading-snug">{item.course_name}</span>
                    <span className="text-[11px] text-zinc-400">
                      {item.professor ? `${item.professor} 교수` : '담당교수 미정'} · {item.credits}학점
                    </span>
                  </div>
                  <span className="font-semibold text-zinc-800 shrink-0 font-mono">
                    {item.price ? `${item.price.toLocaleString()}원` : '0원'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 총 합계 금액 */}
          <div className="py-4 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>총 신청 과목 수</span>
              <span className="font-semibold text-zinc-800">{order.items?.length || 0}과목 ({order.total_credits}학점)</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-zinc-900 text-sm">
              <span className="font-extrabold text-zinc-950">총 결제금액</span>
              <span className="text-lg font-black text-zinc-950 font-mono">
                {order.total_price.toLocaleString()}원
              </span>
            </div>
          </div>

          {/* 취소 사유 안내 (취소된 경우) */}
          {order.status === 'cancelled' && order.cancel_reason && (
            <div className="mt-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
              <span className="font-bold text-zinc-800">취소 사유: </span>
              <span>{order.cancel_reason}</span>
            </div>
          )}

          {/* 하단 풋터 안내 */}
          <div className="mt-6 text-center text-[10px] text-zinc-400 border-t border-zinc-100 pt-4 leading-relaxed">
            본 영수증은 수강 신청 및 가상 결제 증빙용 전표입니다.
            <br />
            인천대학교 통합정보시스템 수강신청 서비스
          </div>
        </div>
      </div>
    </div>
  )
}
