'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { getTossPayments, getTossClientKey, isWidgetClientKey } from '@/lib/toss/client'
import { X, CreditCard, Building, Smartphone, Check, Loader2, CheckCircle2, ShieldCheck, Calendar } from 'lucide-react'
import TimetableGrid, { TimetableCourseItem } from './TimetableGrid'

interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccessOrder?: () => void
}

type PaymentMethod = 'card' | 'transfer' | 'easy_pay'

export default function CheckoutModal({ isOpen, onClose, onSuccessOrder }: CheckoutModalProps) {
  const { user, profile } = useAuth()
  const {
    cartItems,
    totalCount,
    totalCredits,
    totalPrice,
    hasDuplicateCourseNames,
    hasEnrolledConflict,
    enrolledConflictMessage,
    clearCart,
    refetchEnrolledCourses,
    showToast,
  } = useCart()
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card')
  const [agreed, setAgreed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [completedOrder, setCompletedOrder] = useState<{
    order_no: string
    total_price: number
    total_credits: number
    items: TimetableCourseItem[]
  } | null>(null)

  // 모달이 열릴 때 상태 초기화
  useEffect(() => {
    if (isOpen) {
      setAgreed(false)
      setIsSubmitting(false)
      setCompletedOrder(null)
    }
  }, [isOpen])

  // ESC 키로 닫기
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  // 결제 완료하기 핸들러 (create_order -> 토스 requestPayment 호출)
  const handleCompletePayment = async () => {
    if (!agreed || isSubmitting || totalCount === 0) return

    if (!user) {
      showToast('로그인이 필요합니다.', 'warning')
      return
    }

    if (hasEnrolledConflict) {
      showToast(enrolledConflictMessage || '이미 신청된 교과목과 시간표가 충돌합니다.', 'warning')
      return
    }

    setIsSubmitting(true)
    const supabase = createClient()
    let createdOrderId: string | null = null

    try {
      // 1. 주문 생성 RPC 호출 (status='pending', DB 재계산 금액 반환)
      const { data: orderData, error: orderError } = await supabase.rpc('create_order', {
        p_payment_method: paymentMethod,
      })

      if (orderError || !orderData) {
        throw new Error(orderError?.message || '주문 생성에 실패했습니다.')
      }

      createdOrderId = orderData.order_id
      const tossOrderId = orderData.order_no
      const totalAmount = orderData.total_price

      // 2. 토스 customerKey 조회 또는 생성 (users 테이블에서 가져옴)
      let customerKey = 'INU_USER_' + user.id.replace(/-/g, '')
      try {
        const { data: dbUser } = await supabase
          .from('users')
          .select('customer_key')
          .eq('id', user.id)
          .single()

        if (dbUser?.customer_key) {
          customerKey = dbUser.customer_key
        } else {
          // customer_key가 없으면 저장
          await supabase.from('users').update({ customer_key: customerKey }).eq('id', user.id)
        }
      } catch (userKeyErr) {
        console.warn('CustomerKey lookup/update note:', userKeyErr)
      }

      // 3. 토스 SDK 로드 및 결제창 호출
      const clientKey = getTossClientKey()
      const tossPayments = await getTossPayments()

      // 주문명 생성 (예: "교양과목 3건" 또는 "AI사고와데이터리터러시 외 2건")
      const firstCourseName = cartItems[0]?.course?.교과목명 || '교양과목'
      const orderName =
        cartItems.length > 1
          ? `${firstCourseName} 외 ${cartItems.length - 1}건`
          : firstCourseName

      const customerName = profile?.name || user.email?.split('@')[0] || '인천대 학생'
      const customerEmail = user.email || undefined

      const origin = window.location.origin
      const successUrl = `${origin}/payments/success`
      const failUrl = `${origin}/payments/fail`

      // 키 접두사에 따라 분기:
      // 1) test_gck_ / live_gck_ (결제위젯 키): 결제창 팝업 방식인 requestPaymentWindow 호출
      // 2) test_ck_ / live_ck_ (API 개별 연동 키): payment({ customerKey }).requestPayment(...)
      if (isWidgetClientKey(clientKey)) {
        const widgets = tossPayments.widgets({ customerKey })
        await widgets.setAmount({
          currency: 'KRW',
          value: totalAmount,
        })
        // requestPaymentWindow는 DOM 렌더링 없이 즉시 결제창(통합 결제창/팝업)을 띄웁니다.
        // amount 객체(currency, value)가 필수로 포함되어야 합니다.
        await widgets.requestPaymentWindow({
          amount: {
            currency: 'KRW',
            value: totalAmount,
          },
          orderId: tossOrderId,
          orderName,
          customerName,
          customerEmail,
          successUrl,
          failUrl,
        })
      } else {
        const payment = tossPayments.payment({ customerKey })
        if (paymentMethod === 'transfer') {
          await payment.requestPayment({
            method: 'TRANSFER',
            amount: {
              currency: 'KRW',
              value: totalAmount,
            },
            orderId: tossOrderId,
            orderName,
            customerName,
            customerEmail,
            successUrl,
            failUrl,
            transfer: {
              useEscrow: false,
            },
          })
        } else {
          await payment.requestPayment({
            method: 'CARD',
            amount: {
              currency: 'KRW',
              value: totalAmount,
            },
            orderId: tossOrderId,
            orderName,
            customerName,
            customerEmail,
            successUrl,
            failUrl,
            card: {
              useEscrow: false,
              flowMode: 'DEFAULT',
            },
          })
        }
      }

      // 리다이렉트 방식이므로 정상 호출 시 브라우저가 이동하거나 팝업이 열립니다.
    } catch (err: any) {
      console.error('Payment request error:', err)

      // 사용자가 결제창을 닫거나 에러 발생 시 fail_order RPC 호출하여 pending 주문 취소
      if (createdOrderId) {
        try {
          await supabase.rpc('fail_order', {
            p_order_id: createdOrderId,
          })
        } catch (failRpcErr) {
          console.error('fail_order cleanup error:', failRpcErr)
        }
      }

      // 사용자가 직접 취소한 경우 안내
      if (err.code === 'USER_CANCEL' || err.message?.includes('취소')) {
        showToast('결제가 취소되었습니다. 장바구니 목록은 유지됩니다.', 'info')
      } else {
        showToast(err.message || '결제 진행 중 오류가 발생했습니다.', 'error')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 select-none">
      <div
        className={`relative w-full ${
          completedOrder ? 'max-w-2xl' : 'max-w-lg'
        } bg-white rounded-[28px] border border-zinc-200/90 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute right-4 top-4 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-400 hover:text-zinc-800 flex items-center justify-center transition-colors cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {completedOrder ? (
          /* =============================================================== */
          /* 1. 결제 완료 화면 (Mascot.jpg, 주문번호, 결제금액)               */
          /* =============================================================== */
          <div className="p-8 flex flex-col items-center text-center">
            <div className="relative w-32 h-32 mb-4 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-50/80 rounded-full scale-105" />
              <Image
                src="/Mascot.jpg"
                alt="INU 마스코트"
                width={110}
                height={110}
                className="object-contain relative z-10 drop-shadow-xs"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-xs font-semibold mb-2">
              <CheckCircle2 className="w-3.5 h-3.5" />
              수강신청 결제 완료
            </div>

            <h3 className="text-xl font-bold text-zinc-900 tracking-tight">
              신청이 정상적으로 완료되었습니다!
            </h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-xs">
              이번 학기 수강신청이 성공적으로 접수되었습니다.
            </p>

            {/* 주문 정보 카드 */}
            <div className="w-full bg-[#F8F9FA] border border-zinc-100 rounded-2xl p-4 my-5 flex flex-col gap-2.5 text-xs text-left">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-medium">주문번호</span>
                <span className="font-mono font-bold text-zinc-900">{completedOrder.order_no}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-medium">신청 학점</span>
                <span className="font-semibold text-zinc-800">{completedOrder.total_credits}학점</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-zinc-200/60">
                <span className="text-zinc-700 font-bold">최종 결제 금액</span>
                <span className="text-base font-extrabold text-zinc-950">
                  {completedOrder.total_price.toLocaleString()}원
                </span>
              </div>
            </div>

            {/* 신청 완료 시간표 그리드 (order_items schedule 스냅샷 활용) */}
            {completedOrder.items && completedOrder.items.length > 0 && (
              <div className="w-full mb-6 text-left">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="w-4 h-4 text-zinc-600" />
                  <h4 className="text-xs font-bold text-zinc-900">
                    신청 완료된 시간표 일정
                  </h4>
                </div>
                <div className="max-h-[280px] overflow-y-auto rounded-2xl border border-zinc-200/80 p-2 bg-[#F8F9FA]">
                  <TimetableGrid items={completedOrder.items} />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full h-12 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
            >
              확인 및 닫기
            </button>
          </div>
        ) : (
          /* =============================================================== */
          /* 2. 결제 확인 다이얼로그 본문                                    */
          /* =============================================================== */
          <>
            {/* 상단 헤더 */}
            <div className="px-6 py-5 border-b border-zinc-100 bg-zinc-50/70">
              <h3 className="text-base font-bold text-zinc-900 tracking-tight">
                수강신청 결제 확인
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                신청할 교과목과 결제 내역을 확인하고 결제를 진행해 주세요.
              </p>
            </div>

            {/* 바디 (스크롤) */}
            <div className="p-6 overflow-y-auto space-y-5">
              
              {/* 주문 과목 목록 */}
              <div>
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
                  신청 교과목 목록 ({totalCount}과목)
                </h4>
                <div className="bg-[#F8F9FA] rounded-2xl p-3 border border-zinc-100 divide-y divide-zinc-200/50 max-h-48 overflow-y-auto">
                  {cartItems.map((item) => (
                    <div key={item.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                      <div className="flex flex-col min-w-0 pr-3">
                        <span className="font-bold text-zinc-900 truncate">
                          {item.course.교과목명}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {item.course.담당교수 ? `${item.course.담당교수} 교수` : '교수 미정'} · {item.course.학점 ?? 0}학점
                        </span>
                      </div>
                      <span className="font-semibold text-zinc-800 shrink-0">
                        {item.course.수강가격 ? `${item.course.수강가격.toLocaleString()}원` : '0원'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 결제수단 선택 UI (모의 결제) */}
              <div>
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
                  결제 수단 선택 (모의 결제)
                </h4>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs font-bold'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 font-medium'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>신용카드</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transfer')}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'transfer'
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs font-bold'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 font-medium'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                    <span>계좌이체</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('easy_pay')}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'easy_pay'
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs font-bold'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 font-medium'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>간편결제</span>
                  </button>
                </div>
              </div>

              {/* 금액 요약 */}
              <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/70 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between text-zinc-500">
                  <span>총 신청 학점</span>
                  <span className="font-semibold text-zinc-800">{totalCredits}학점</span>
                </div>
                <div className="flex items-center justify-between text-zinc-500">
                  <span>총 교과목 수</span>
                  <span className="font-semibold text-zinc-800">{totalCount}과목</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-200 text-sm">
                  <span className="font-bold text-zinc-900">최종 결제 금액</span>
                  <span className="text-base font-extrabold text-zinc-950">
                    {totalPrice.toLocaleString()}원
                  </span>
                </div>
              </div>

              {/* 시간표 충돌 경고 문구 */}
              {hasEnrolledConflict && enrolledConflictMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <span className="font-bold shrink-0">시간표 충돌!</span>
                  <span className="leading-snug">{enrolledConflictMessage}</span>
                </div>
              )}

              {/* 동의 체크박스 */}
              <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
                />
                <span className="text-xs text-zinc-600 leading-snug">
                  신청 교과목 및 결제 금액 내역을 확인하였으며, 이에 동의합니다. (모의 결제)
                </span>
              </label>

            </div>

            {/* 하단 버튼 */}
            <div className="p-6 bg-zinc-50/80 border-t border-zinc-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-600 transition-colors cursor-pointer"
              >
                취소
              </button>

              <button
                type="button"
                onClick={handleCompletePayment}
                disabled={!agreed || isSubmitting || totalCount === 0 || hasEnrolledConflict}
                className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-xs ${
                  !agreed || isSubmitting || totalCount === 0 || hasEnrolledConflict
                    ? 'bg-zinc-300 text-zinc-500 cursor-not-allowed shadow-none'
                    : 'bg-zinc-900 hover:bg-black text-white cursor-pointer active:scale-[0.99]'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>결제 처리 중...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>결제 완료하기</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  )
}
