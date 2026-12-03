'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import {
  useOrders,
  Order,
  OrderStatusFilter,
  OrderPeriodFilter,
} from '@/hooks/useOrders'
import UserProfileMenu from '@/components/UserProfileMenu'
import LoginModal from '@/components/LoginModal'
import TimetableGrid from '@/components/TimetableGrid'
import OrderReceiptModal from '@/components/OrderReceiptModal'
import EnrolledTimetableModal from '@/components/EnrolledTimetableModal'
import {
  Receipt,
  ShoppingCart,
  ArrowLeft,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  LayoutGrid,
  List,
  CreditCard,
  Building,
  Smartphone,
  Loader2,
} from 'lucide-react'

const CANCEL_REASONS = [
  '단순 변심',
  '시간표 변경',
  '다른 과목 선택',
  '기타',
]

export default function OrdersPage() {
  const router = useRouter()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { totalCount, totalCredits, isLoginModalOpen, setIsLoginModalOpen, showToast, refetchEnrolledCourses } = useCart()

  // useOrders 훅 활용 (페이지네이션, 상태/기간 필터링 등)
  const {
    orders,
    totalOrdersCount,
    isLoading,
    isLoadingMore,
    hasMore,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    loadMore,
    refetch,
  } = useOrders({ enabled: !!user })

  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [orderViewTab, setOrderViewTab] = useState<Record<string, 'list' | 'timetable'>>({})

  // 주문 취소 다이얼로그 상태
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null)
  const [selectedReasonOption, setSelectedReasonOption] = useState<string>('단순 변심')
  const [customReason, setCustomReason] = useState<string>('')
  const [isCancelling, setIsCancelling] = useState(false)

  // 전자 영수증 모달
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null)
  const [isReceiptOpen, setIsReceiptOpen] = useState(false)

  // 최종 수강신청 시간표 모달
  const [isFinalTimetableOpen, setIsFinalTimetableOpen] = useState(false)

  // 아코디언 토글
  const toggleExpand = (id: string) => {
    setExpandedOrderId((prev) => (prev === id ? null : id))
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

  // 결제수단 뱃지 렌더러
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

  // 비로그인 상태 안내
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
          <span className="text-xs font-semibold text-zinc-500">인증 정보 확인 중...</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-zinc-200/90 shadow-xl p-8 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-zinc-100 flex items-center justify-center mb-4">
            <Receipt className="w-8 h-8 text-zinc-400" />
          </div>
          <h2 className="text-lg font-bold text-zinc-900 mb-2">로그인이 필요합니다</h2>
          <p className="text-xs text-zinc-500 mb-6 leading-relaxed">
            수강 신청 내역을 조회하려면 로그인이 필요합니다.
          </p>
          <div className="flex gap-3 w-full">
            <Link
              href="/"
              className="flex-1 py-2.5 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors text-center"
            >
              메인으로 이동
            </Link>
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-colors shadow-xs"
            >
              로그인하기
            </button>
          </div>
        </div>
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col">
      {/* 상단 네비게이션 헤더 */}
      <header className="bg-white border-b border-zinc-200/90 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>강좌 목록으로</span>
            </Link>
            <div className="h-4 w-[1px] bg-zinc-200" />
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-zinc-900" />
              <h1 className="text-sm sm:text-base font-bold text-zinc-900 tracking-tight">
                수강 신청 및 주문 내역
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 장바구니 링크 */}
            <Link
              href="/cart"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors shadow-2xs cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="w-3.5 h-3.5 text-zinc-500" />
                {totalCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-zinc-900 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {totalCount}
                  </span>
                )}
              </div>
              <span className="ml-0.5">장바구니</span>
              {totalCount > 0 && (
                <span className="text-[11px] font-medium text-zinc-400">
                  ({totalCredits}학점)
                </span>
              )}
            </Link>

            {/* 사용자 프로필 메뉴 */}
            <UserProfileMenu
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
              onOpenOrderHistory={() => {}}
            />
          </div>
        </div>
      </header>

      {/* 메인 컨텐츠 영역 */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        {/* 상단 타이틀 & 필터 바 */}
        <div className="flex flex-col gap-4 pb-2 border-b border-zinc-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
                  내 수강 신청 내역
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-xs font-bold">
                  전체 {totalOrdersCount}건
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                결제 완료된 교양과목 신청 내역 및 취소 상태를 확인할 수 있습니다.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* 내 최종 수강신청 시간표 확인 버튼 */}
              <button
                type="button"
                onClick={() => setIsFinalTimetableOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-zinc-300" />
                <span>최종 시간표 보기</span>
              </button>
            </div>
          </div>

          {/* 상태 필터 탭 & 기간 필터 탭 */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-zinc-200/80 shadow-2xs">
            {/* 상태 필터: 전체 | 결제완료 | 취소 */}
            <div className="flex items-center p-1 bg-zinc-100 rounded-xl text-xs font-bold text-zinc-600">
              {(['all', 'paid', 'cancelled'] as OrderStatusFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`flex-1 sm:flex-initial px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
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
            <div className="flex items-center p-1 bg-zinc-100 rounded-xl text-xs font-semibold text-zinc-500">
              {(['1m', '3m', 'all'] as OrderPeriodFilter[]).map((pf) => (
                <button
                  key={pf}
                  type="button"
                  onClick={() => setPeriodFilter(pf)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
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

        {/* 주문 내역 목록 영역 */}
        {isLoading ? (
          <div className="flex flex-col gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-zinc-200/80 rounded-2xl p-6 flex flex-col gap-3 animate-pulse shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div className="w-40 h-5 bg-zinc-200 rounded-md" />
                  <div className="w-20 h-6 bg-zinc-200 rounded-full" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="w-32 h-4 bg-zinc-200 rounded-md" />
                  <div className="w-28 h-4 bg-zinc-200 rounded-md" />
                </div>
                <div className="w-full h-10 bg-zinc-100 rounded-xl" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-zinc-200/90 rounded-3xl p-12 flex flex-col items-center justify-center text-center shadow-2xs">
            <div className="relative w-28 h-28 mb-4 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
              <Image
                src="/Mascot.jpg"
                alt="INU 마스코트"
                width={100}
                height={100}
                className="object-contain relative z-10 opacity-80"
              />
            </div>
            <h3 className="text-base font-bold text-zinc-800 tracking-tight mb-1">
              신청한 수강 내역이 없습니다
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mb-6">
              원하는 교양 과목을 장바구니에 담은 후 결제를 완료하시면 수강 신청 내역이 생성됩니다.
            </p>
            <Link
              href="/"
              className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              교양 과목 둘러보기
            </Link>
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
                  {/* 주문 헤더 카드 */}
                  <div
                    onClick={() => toggleExpand(order.id)}
                    className="p-5 cursor-pointer hover:bg-zinc-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-zinc-900 tracking-tight">
                          {order.order_no}
                        </span>

                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-xs font-bold shadow-2xs">
                            <CheckCircle className="w-3 h-3 text-white" />
                            결제완료
                          </span>
                        ) : isCancelled ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200 text-xs font-bold">
                            <XCircle className="w-3 h-3 text-zinc-400" />
                            취소됨
                            {order.cancelled_at && (
                              <span className="font-normal text-[11px] text-zinc-400 ml-1">
                                ({formatDateTime(order.cancelled_at)})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-xs font-bold">
                            {order.status}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                        <span className="flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
                          <Calendar className="w-3.5 h-3.5" />
                          결제일시: {formatDateTime(order.paid_at || order.created_at)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-400">결제수단:</span>
                          {renderPaymentMethod(order.payment_method)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-zinc-100">
                      <div className="text-right">
                        <span className="text-[11px] text-zinc-400 block">
                          {order.items?.length || 0}과목 · {order.total_credits}학점
                        </span>
                        <span className="text-base font-extrabold text-zinc-950">
                          {order.total_price.toLocaleString()}원
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* 영수증 보기 버튼 */}
                        <button
                          type="button"
                          onClick={(e) => handleOpenReceipt(order, e)}
                          className="px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          title="전자 영수증 확인 및 인쇄"
                        >
                          <Receipt className="w-3.5 h-3.5 text-zinc-500" />
                          <span>영수증 보기</span>
                        </button>

                        {/* 주문 취소 버튼 / 취소 기간 만료 문구 */}
                        {isPaid && (
                          expired ? (
                            <span className="text-xs text-zinc-400 font-medium px-2.5 py-1.5 bg-zinc-100 rounded-xl">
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
                              className="px-3 py-1.5 rounded-xl border border-zinc-300 hover:border-rose-400 hover:bg-rose-50 text-xs font-semibold text-zinc-700 hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              주문 취소
                            </button>
                          )
                        )}

                        <div className="flex items-center gap-1 text-xs text-zinc-400 font-medium pl-1">
                          <span>{isExpanded ? '접기' : '상세보기'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 아코디언 본체 */}
                  {isExpanded && (
                    <div className="bg-[#F8F9FA] px-5 py-4 border-t border-zinc-100 flex flex-col gap-4">
                      {/* 취소 사유 안내 (취소된 주문일 경우) */}
                      {isCancelled && order.cancel_reason && (
                        <div className="p-3.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-600 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-zinc-800">취소 사유: </span>
                            <span>{order.cancel_reason}</span>
                          </div>
                        </div>
                      )}

                      {/* 탭 컨트롤 바: 목록 | 시간표 */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-700">
                          신청 과목 상세 ({order.items?.length || 0}과목)
                        </span>

                        <div className="flex items-center p-0.5 bg-zinc-200/80 rounded-xl text-xs font-semibold text-zinc-600">
                          <button
                            type="button"
                            onClick={() =>
                              setOrderViewTab((prev) => ({ ...prev, [order.id]: 'list' }))
                            }
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer ${
                              viewMode === 'list'
                                ? 'bg-white text-zinc-900 shadow-2xs'
                                : 'hover:text-zinc-900'
                            }`}
                          >
                            <List className="w-3.5 h-3.5" />
                            <span>목록 뷰</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOrderViewTab((prev) => ({ ...prev, [order.id]: 'timetable' }))
                            }
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer ${
                              viewMode === 'timetable'
                                ? 'bg-white text-zinc-900 shadow-2xs'
                                : 'hover:text-zinc-900'
                            }`}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>시간표 그리드</span>
                          </button>
                        </div>
                      </div>

                      {/* 1. 목록 뷰 */}
                      {viewMode === 'list' ? (
                        <div className="divide-y divide-zinc-200/60 bg-white rounded-2xl border border-zinc-200/80 px-4 py-2">
                          {order.items?.map((item) => (
                            <div
                              key={item.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="flex flex-col">
                                <span className="font-bold text-zinc-900 text-sm">
                                  {item.course_name}
                                </span>
                                <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                                  <span>{item.professor ? `${item.professor} 교수` : '담당교수 미정'}</span>
                                  <span>·</span>
                                  <span>{item.credits}학점</span>
                                  <span>·</span>
                                  <span className="font-mono text-zinc-400">{item.schedule || '시간표 정보 없음'}</span>
                                </div>
                              </div>
                              <span className="font-bold text-zinc-900 text-sm shrink-0">
                                {item.price ? `${item.price.toLocaleString()}원` : '0원'}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        /* 2. 시간표 그리드 뷰 (order_items schedule 스냅샷 사용) */
                        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-2xs">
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

            {/* 더 보기 버튼 */}
            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={isLoadingMore}
                  className="px-6 py-2.5 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-bold text-zinc-800 transition-colors shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>불러오는 중...</span>
                    </>
                  ) : (
                    <span>더 보기 (다음 10개)</span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 주문 취소 확인 모달 다이얼로그 */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-zinc-200/90 shadow-2xl p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-rose-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-base font-bold text-zinc-900">
                수강 신청 주문 취소
              </h3>
            </div>

            <p className="text-xs text-zinc-600 leading-relaxed">
              <strong>{cancellingOrder.order_no}</strong> 주문을 정말 취소하시겠습니까?
              <br />
              취소 후에는 해당 교과목의 수강 신청이 즉시 무효 처리됩니다.
            </p>

            {/* 취소 사유 선택 라디오/버튼 그룹 */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-zinc-700">취소 사유 선택</label>
              <div className="grid grid-cols-2 gap-2">
                {CANCEL_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedReasonOption(reason)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all cursor-pointer ${
                      selectedReasonOption === reason
                        ? 'border-zinc-900 bg-zinc-900 text-white font-bold shadow-xs'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              {selectedReasonOption === '기타' && (
                <textarea
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="구체적인 취소 사유를 직접 입력해 주세요"
                  rows={3}
                  className="w-full text-xs p-3 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-zinc-900 resize-none mt-1"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                disabled={isCancelling}
                className="px-4 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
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

      {/* 전자 영수증 모달 */}
      <OrderReceiptModal
        order={receiptOrder}
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
      />

      {/* 로그인 팝업 모달 */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* 내 최종 수강신청 종합 시간표 모달 */}
      <EnrolledTimetableModal
        isOpen={isFinalTimetableOpen}
        onClose={() => setIsFinalTimetableOpen(false)}
      />
    </div>
  )
}
