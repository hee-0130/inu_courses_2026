'use client'

import React, { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import {
  useOrders,
  Order,
  OrderStatusFilter,
  OrderPeriodFilter,
} from '@/hooks/useOrders'
import { useCart } from '@/context/CartContext'
import TimetableGrid from '@/components/TimetableGrid'
import OrderReceiptModal from '@/components/OrderReceiptModal'
import EnrolledTimetableModal from '@/components/EnrolledTimetableModal'
import {
  X,
  Receipt,
  ChevronDown,
  ChevronUp,
  Clock,
  Calendar,
  CheckCircle,
  XCircle,
  CreditCard,
  Building,
  Smartphone,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  AlertCircle,
  Printer,
} from 'lucide-react'

interface OrderHistorySheetProps {
  isOpen: boolean
  onClose: () => void
}

const CANCEL_REASONS = [
  '단순 변심',
  '시간표 변경',
  '다른 과목 선택',
  '기타',
]

export default function OrderHistorySheet({ isOpen, onClose }: OrderHistorySheetProps) {
  const {
    orders,
    totalOrdersCount,
    filteredCount,
    isLoading,
    isLoadingMore,
    hasMore,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    loadMore,
    refetch,
  } = useOrders({ enabled: isOpen })

  const { showToast, refetchEnrolledCourses } = useCart()

  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [orderViewTab, setOrderViewTab] = useState<Record<string, 'list' | 'timetable'>>({})
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // 1. 주문 취소 다이얼로그 상태
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null)
  const [selectedReasonOption, setSelectedReasonOption] = useState<string>('단순 변심')
  const [customReason, setCustomReason] = useState<string>('')
  const [isCancelling, setIsCancelling] = useState<boolean>(false)

  // 2. 영수증 보기 모달 상태
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null)
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false)

  // 3. 내 최종 종합 시간표 모달 상태
  const [isFinalTimetableOpen, setIsFinalTimetableOpen] = useState<boolean>(false)

  // ESC 키 닫기 & 스크롤 락
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cancellingOrder) {
          setCancellingOrder(null)
        } else if (isReceiptOpen) {
          setIsReceiptOpen(false)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, cancellingOrder, isReceiptOpen, onClose])

  // isOpen 변경 시 주문 내역 항상 최신순으로 refetch
  useEffect(() => {
    if (isOpen) {
      refetch()
    }
  }, [isOpen, refetch])

  // 첫 번째 주문 기본 펼침
  useEffect(() => {
    if (orders.length > 0 && !expandedOrderId) {
      setExpandedOrderId(orders[0].id)
    }
  }, [orders, expandedOrderId])

  // 무한 스크롤 감지
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
    if (scrollHeight - scrollTop - clientHeight < 100) {
      if (!isLoading && !isLoadingMore && hasMore) {
        loadMore()
      }
    }
  }

  if (!isOpen) return null

  const toggleExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId))
  }

  // 결제일시 포맷: YYYY.MM.DD HH:mm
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

  // 결제수단 라벨
  const renderPaymentMethod = (method?: string | null) => {
    if (method === 'transfer') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
          <Building className="w-3 h-3 text-zinc-500" />
          계좌이체
        </span>
      )
    }
    if (method === 'easy_pay') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
          <Smartphone className="w-3 h-3 text-zinc-500" />
          간편결제
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
        <CreditCard className="w-3 h-3 text-zinc-500" />
        신용카드
      </span>
    )
  }

  // 7일 초과 여부 확인 (취소 기간 만료 판별)
  const isExpired7Days = (paidAtStr?: string | null) => {
    if (!paidAtStr) return false
    const paidTime = new Date(paidAtStr).getTime()
    return Date.now() - paidTime > 7 * 24 * 60 * 60 * 1000
  }

  // 주문 취소 실행 핸들러
  const handleConfirmCancel = async () => {
    if (!cancellingOrder || isCancelling) return

    const finalReason =
      selectedReasonOption === '기타'
        ? customReason.trim() || '기타 사유'
        : selectedReasonOption

    setIsCancelling(true)

    try {
      const res = await fetch('/api/payments/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: cancellingOrder.id,
          reason: finalReason,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || '주문 취소에 실패했습니다.')
      }

      showToast('주문이 정상적으로 취소되었습니다.', 'success')
      setCancellingOrder(null)
      // 목록 및 수강 신청된 과목 목록 새로고침
      await refetch()
      await refetchEnrolledCourses()
    } catch (err: any) {
      console.error('Cancel order error:', err)
      showToast(err.message || '취소 중 오류가 발생했습니다.', 'error')
    } finally {
      setIsCancelling(false)
    }
  }

  // 영수증 보기 열기
  const handleOpenReceipt = (order: Order, e: React.MouseEvent) => {
    e.stopPropagation()
    setReceiptOrder(order)
    setIsReceiptOpen(true)
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none">
      {/* 배경 딤 (Backdrop) */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-xl bg-white border-l border-zinc-200/90 shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300">
          
          {/* =============================================================== */}
          {/* 1. 상단 헤더 & 필터 바                                          */}
          {/* =============================================================== */}
          <div className="border-b border-zinc-200/80 bg-zinc-50/70 flex flex-col">
            {/* 타이틀 및 전체 주문 수 + 최종 시간표 확인 버튼 */}
            <div className="px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
                  <Receipt className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-zinc-900 tracking-tight">
                    수강 신청 내역
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[11px] font-bold">
                    {totalOrdersCount}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* 내 최종 수강신청 시간표 확인 버튼 */}
                <button
                  type="button"
                  onClick={() => setIsFinalTimetableOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  title="신청 완료된 최종 종합 시간표 보기"
                >
                  <Calendar className="w-3.5 h-3.5 text-zinc-300" />
                  <span>최종 시간표 보기</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
                  title="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 필터 영역: 상태 필터 탭 & 기간 필터 탭 */}
            <div className="px-6 pb-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              {/* 상태 필터: 전체 | 결제완료 | 취소 */}
              <div className="flex items-center p-1 bg-zinc-200/80 rounded-xl text-xs font-bold text-zinc-600">
                {(['all', 'paid', 'cancelled'] as OrderStatusFilter[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`flex-1 sm:flex-initial px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusFilter === st
                        ? 'bg-zinc-900 text-white shadow-xs'
                        : 'hover:text-zinc-900'
                    }`}
                  >
                    {st === 'all' ? '전체' : st === 'paid' ? '결제완료' : '취소'}
                  </button>
                ))}
              </div>

              {/* 기간 필터: 최근 1개월 | 3개월 | 전체 */}
              <div className="flex items-center p-1 bg-zinc-100 rounded-xl text-[11px] font-semibold text-zinc-500 border border-zinc-200/60">
                {(['1m', '3m', 'all'] as OrderPeriodFilter[]).map((pf) => (
                  <button
                    key={pf}
                    type="button"
                    onClick={() => setPeriodFilter(pf)}
                    className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${
                      periodFilter === pf
                        ? 'bg-white text-zinc-900 shadow-2xs font-bold'
                        : 'hover:text-zinc-900'
                    }`}
                  >
                    {pf === '1m' ? '최근 1개월' : pf === '3m' ? '3개월' : '전체 기간'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* 2. 주문 내역 목록 영역                                         */}
          {/* =============================================================== */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-6"
          >
            {isLoading ? (
              /* 로딩 중 스켈레톤 카드 */
              <div className="flex flex-col gap-4">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-zinc-200/80 rounded-2xl p-4 flex flex-col gap-3 animate-pulse shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-32 h-4 bg-zinc-200 rounded-md" />
                      <div className="w-16 h-5 bg-zinc-200 rounded-full" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="w-24 h-3 bg-zinc-200 rounded-md" />
                      <div className="w-20 h-3 bg-zinc-200 rounded-md" />
                    </div>
                    <div className="w-full h-8 bg-zinc-100 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : orders.length === 0 ? (
              /* 주문이 없을 때 Mascot 안내 */
              <div className="h-full flex flex-col items-center justify-center text-center p-8">
                <div className="relative w-28 h-28 mb-3 flex items-center justify-center">
                  <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
                  <Image
                    src="/Mascot.jpg"
                    alt="INU 마스코트"
                    width={96}
                    height={96}
                    className="object-contain relative z-10 opacity-80 drop-shadow-xs"
                  />
                </div>
                <h4 className="text-base font-bold text-zinc-900 tracking-tight mb-1">
                  수강 신청 내역이 없습니다
                </h4>
                <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                  장바구니에서 원하는 과목을 결제하시면 수강 신청 내역을 확인할 수 있습니다.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {orders.map((order) => {
                  const isExpanded = expandedOrderId === order.id
                  const isPaid = order.status === 'paid'
                  const isCancelled = order.status === 'cancelled'
                  const expired = isExpired7Days(order.paid_at || order.created_at)
                  const viewMode = orderViewTab[order.id] || 'list'

                  return (
                    <div
                      key={order.id}
                      className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden shadow-2xs hover:shadow-xs transition-all"
                    >
                      {/* 카드 상단 헤더 */}
                      <div
                        onClick={() => toggleExpand(order.id)}
                        className="p-4.5 cursor-pointer hover:bg-zinc-50/70 transition-colors flex flex-col gap-2.5"
                      >
                        {/* 주문번호 & 상태 배지 */}
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-zinc-900 tracking-tight">
                            {order.order_no}
                          </span>

                          <div className="flex items-center gap-2">
                            {/* 영수증 보기 버튼 */}
                            <button
                              type="button"
                              onClick={(e) => handleOpenReceipt(order, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80 text-[11px] font-semibold text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer"
                              title="전자 영수증 보기 및 인쇄"
                            >
                              <Receipt className="w-3 h-3 text-zinc-500" />
                              <span>영수증 보기</span>
                            </button>

                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-bold shadow-2xs">
                                <CheckCircle className="w-3 h-3 text-white" />
                                결제완료
                              </span>
                            ) : isCancelled ? (
                              <div className="flex items-center gap-1.5">
                                {order.cancelled_at && (
                                  <span className="text-[10px] text-zinc-400">
                                    ({formatDateTime(order.cancelled_at)} 취소)
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200 text-[10px] font-bold">
                                  <XCircle className="w-3 h-3 text-zinc-400" />
                                  취소됨
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-bold">
                                {order.status}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 결제일시 & 결제수단 */}
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                          <span className="flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDateTime(order.paid_at || order.created_at)}
                          </span>

                          <div>{renderPaymentMethod(order.payment_method)}</div>
                        </div>

                        {/* 금액 & 취소 버튼 / 취소 기간 만료 표시 */}
                        <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-zinc-700">
                              {order.items?.length || 0}과목 · {order.total_credits}학점
                            </span>
                            <span className="text-zinc-300">|</span>
                            <span className="font-bold text-zinc-950 text-sm">
                              {order.total_price.toLocaleString()}원
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            {/* 주문 취소 버튼 / 취소 기간 만료 문구 */}
                            {isPaid && (
                              expired ? (
                                <span className="text-[11px] text-zinc-400 font-medium px-2 py-0.5 bg-zinc-100 rounded-md">
                                  취소 기간 만료
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setCancellingOrder(order)
                                    setSelectedReasonOption('단순 변심')
                                    setCustomReason('')
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-zinc-300 hover:border-rose-400 hover:bg-rose-50 text-[11px] font-semibold text-zinc-700 hover:text-rose-600 transition-colors cursor-pointer"
                                >
                                  주문 취소
                                </button>
                              )
                            )}

                            <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-medium">
                              <span>{isExpanded ? '접기' : '상세보기'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 펼쳤을 때: '목록 | 시간표' 탭 */}
                      {isExpanded && (
                        <div className="bg-[#F8F9FA] px-4.5 py-3.5 border-t border-zinc-100 flex flex-col gap-3">
                          {/* 취소 사유 알림 (취소된 경우) */}
                          {isCancelled && order.cancel_reason && (
                            <div className="p-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-600 flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold text-zinc-800">취소 사유: </span>
                                <span>{order.cancel_reason}</span>
                              </div>
                            </div>
                          )}

                          {/* 뷰 모드 탭 스위처 */}
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-zinc-500">
                              신청 과목 내역 ({order.items?.length || 0})
                            </span>

                            <div className="flex items-center p-0.5 bg-zinc-200/80 rounded-lg text-[10px] font-semibold text-zinc-600">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOrderViewTab((prev) => ({ ...prev, [order.id]: 'list' }))
                                }}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                  viewMode === 'list'
                                    ? 'bg-white text-zinc-900 shadow-2xs font-bold'
                                    : 'hover:text-zinc-900'
                                }`}
                              >
                                <List className="w-3 h-3" />
                                <span>목록</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOrderViewTab((prev) => ({ ...prev, [order.id]: 'timetable' }))
                                }}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                  viewMode === 'timetable'
                                    ? 'bg-white text-zinc-900 shadow-2xs font-bold'
                                    : 'hover:text-zinc-900'
                                }`}
                              >
                                <LayoutGrid className="w-3 h-3" />
                                <span>시간표</span>
                              </button>
                            </div>
                          </div>

                          {/* 1. 목록 뷰 */}
                          {viewMode === 'list' ? (
                            <div className="bg-white rounded-xl border border-zinc-200/70 divide-y divide-zinc-200/50 p-1 flex flex-col">
                              {order.items?.map((item) => (
                                <div
                                  key={item.id}
                                  className="p-3 flex items-start justify-between gap-3 text-xs"
                                >
                                  <div className="flex flex-col gap-0.5 min-w-0">
                                    <span className="font-bold text-zinc-900 leading-snug">
                                      {item.course_name}
                                    </span>
                                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                                      <span>
                                        {item.professor ? `${item.professor} 교수` : '담당교수 미정'}
                                      </span>
                                      <span>·</span>
                                      <span>{item.credits}학점</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-500 font-mono mt-0.5">
                                      {item.schedule || '시간표 정보 없음'}
                                    </span>
                                  </div>

                                  <span className="font-bold text-zinc-900 shrink-0 text-xs">
                                    {item.price ? `${item.price.toLocaleString()}원` : '0원'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            /* 2. 시간표 그리드 뷰 (33단계 TimetableGrid 재사용) */
                            <div className="bg-white rounded-xl border border-zinc-200/70 p-3 shadow-2xs">
                              <TimetableGrid
                                items={order.items?.map((item) => ({
                                  courseId: item.course_id,
                                  courseName: item.course_name,
                                  professor: item.professor,
                                  schedule: item.schedule,
                                  credits: item.credits,
                                }))}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* '더 보기' 버튼 */}
                {hasMore && (
                  <div className="pt-2 pb-4 flex justify-center">
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={isLoadingMore}
                      className="px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      {isLoadingMore ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>불러오는 중...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>주문 내역 더 보기 ({orders.length} / {filteredCount})</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* 3. 하단 닫기 바                                                 */}
          {/* =============================================================== */}
          <div className="p-4 bg-zinc-50 border-t border-zinc-200/70">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-xl bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-200 text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
            >
              닫기
            </button>
          </div>

        </div>
      </div>

      {/* =============================================================== */}
      {/* 4. 주문 취소 확인 다이얼로그 (사유 선택 및 기타 입력)            */}
      {/* =============================================================== */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-zinc-200/90 shadow-2xl p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertCircle className="w-5 h-5" />
                <h3 className="text-base font-bold text-zinc-900">
                  수강 신청 주문 취소
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                disabled={isCancelling}
                className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-400 hover:text-zinc-700 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-zinc-600 leading-relaxed bg-[#F8F9FA] p-3.5 rounded-2xl border border-zinc-100">
              <div>
                주문번호: <strong className="font-mono text-zinc-900">{cancellingOrder.order_no}</strong>
              </div>
              <div className="text-zinc-500 mt-0.5">
                총 {cancellingOrder.items?.length || 0}과목 · {cancellingOrder.total_price.toLocaleString()}원
              </div>
              <p className="text-[11px] text-zinc-400 mt-2">
                * 취소 시 해당 주문은 취소 상태로 변경되며, 다시 수강신청을 진행할 수 있습니다.
              </p>
            </div>

            {/* 취소 사유 라디오 선택 */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-zinc-800">
                취소 사유를 선택해 주세요
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {CANCEL_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedReasonOption(reason)}
                    className={`py-2 px-3 rounded-xl border text-left font-medium transition-all cursor-pointer ${
                      selectedReasonOption === reason
                        ? 'border-zinc-900 bg-zinc-900 text-white font-bold shadow-2xs'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            {/* '기타'를 고른 경우 직접 입력 텍스트에어리어 */}
            {selectedReasonOption === '기타' && (
              <div className="flex flex-col gap-1.5 animate-in fade-in duration-150">
                <label className="text-[11px] font-semibold text-zinc-500">
                  기타 사유 입력
                </label>
                <textarea
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="상세 취소 사유를 작성해 주세요."
                  rows={2}
                  className="w-full text-xs p-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-900 resize-none"
                />
              </div>
            )}

            {/* 다이얼로그 버튼 액션 바 */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                disabled={isCancelling}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs disabled:bg-zinc-400"
              >
                {isCancelling ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>취소 처리 중...</span>
                  </>
                ) : (
                  <span>주문 취소 확정</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* 5. 전자 영수증 모달                                             */}
      {/* =============================================================== */}
      <OrderReceiptModal
        order={receiptOrder}
        isOpen={isReceiptOpen}
        onClose={() => {
          setIsReceiptOpen(false)
          setReceiptOrder(null)
        }}
      />

      {/* =============================================================== */}
      {/* 6. 내 최종 수강신청 시간표 모달                                  */}
      {/* =============================================================== */}
      <EnrolledTimetableModal
        isOpen={isFinalTimetableOpen}
        onClose={() => setIsFinalTimetableOpen(false)}
      />
    </div>
  )
}
