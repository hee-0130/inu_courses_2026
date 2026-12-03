'use client'

import React, { useEffect, useState, useRef, Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { CheckCircle2, AlertTriangle, ArrowRight, ShoppingCart, Receipt, Loader2, Home } from 'lucide-react'

interface ConfirmResult {
  orderNo: string
  orderId?: string
  amount: number
  paidAt?: string
}

function PaymentSuccessContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { clearCart, refetchEnrolledCourses, showToast } = useCart()

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [result, setResult] = useState<ConfirmResult | null>(null)

  // React Strict Mode 등에서 confirm API가 두 번 호출되는 것을 방지하기 위한 ref
  const hasRequestedRef = useRef(false)

  const paymentKey = searchParams.get('paymentKey')
  const orderId = searchParams.get('orderId')
  const amountParam = searchParams.get('amount')

  // 1. 비로그인 접근 제어: 로그인하지 않은 상태면 메인 페이지로 redirect
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/')
    }
  }, [user, isAuthLoading, router])

  // 2. 토스 승인 API 호출 (/api/payments/confirm)
  useEffect(() => {
    if (isAuthLoading || !user) return

    // 파라미터 유효성 확인
    if (!paymentKey || !orderId || !amountParam) {
      setErrorMsg('결제 승인에 필요한 파라미터(paymentKey, orderId, amount)가 누락되었습니다.')
      setLoading(false)
      return
    }

    if (hasRequestedRef.current) return
    hasRequestedRef.current = true

    async function confirmPayment() {
      try {
        setLoading(true)
        const numericAmount = Number(amountParam)

        const res = await fetch('/api/payments/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: numericAmount,
          }),
        })

        const data = await res.json()

        if (!res.ok) {
          throw new Error(data.error || '결제 승인 처리에 실패했습니다.')
        }

        // 성공 시 장바구니 비우기 및 신청 완료 과목 갱신
        await clearCart()
        await refetchEnrolledCourses()

        setResult({
          orderNo: data.orderNo || orderId,
          orderId: data.orderId,
          amount: data.amount || numericAmount,
          paidAt: data.paidAt,
        })
        showToast('수강신청 결제가 정상적으로 승인 완료되었습니다!', 'success')
      } catch (err: any) {
        console.error('Payment confirm error:', err)
        setErrorMsg(err.message || '결제 승인 중 오류가 발생했습니다.')
      } finally {
        setLoading(false)
      }
    }

    confirmPayment()
  }, [isAuthLoading, user, paymentKey, orderId, amountParam, clearCart, refetchEnrolledCourses, showToast])

  if (isAuthLoading || (!user && !isAuthLoading)) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
          <span className="text-xs font-semibold text-zinc-500">인증 정보 확인 중...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-zinc-200/90 shadow-2xl p-8 flex flex-col items-center text-center">
        {loading ? (
          /* 승인 진행 중 스피너 */
          <div className="py-12 flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-zinc-900 animate-spin" />
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-bold text-zinc-900">결제 승인 처리 중입니다</h2>
              <p className="text-xs text-zinc-500">잠시만 기다려 주세요. 안전하게 수강신청을 완료하고 있습니다.</p>
            </div>
          </div>
        ) : errorMsg ? (
          /* 검증 또는 승인 실패 화면 */
          <div className="flex flex-col items-center w-full">
            <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-4">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">결제 승인 실패</h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm">
              결제 처리 중 문제가 발생했습니다. 결제 금액이 청구되지 않았습니다.
            </p>

            <div className="w-full my-6 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-left flex flex-col gap-1 text-xs">
              <span className="font-bold text-zinc-800">오류 메시지</span>
              <span className="text-rose-600 leading-relaxed font-mono">{errorMsg}</span>
            </div>

            <div className="flex items-center gap-3 w-full">
              <Link
                href="/cart"
                className="flex-1 py-3 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>장바구니로 돌아가기</span>
              </Link>
              <Link
                href="/"
                className="px-4 py-3 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
              >
                메인으로
              </Link>
            </div>
          </div>
        ) : (
          /* 결제 완료 성공 화면 */
          <div className="flex flex-col items-center w-full">
            {/* Mascot 이미지 */}
            <div className="relative w-28 h-28 mb-3 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-50/80 rounded-full scale-105" />
              <Image
                src="/Mascot.jpg"
                alt="INU 마스코트"
                width={100}
                height={100}
                className="object-contain relative z-10 drop-shadow-xs"
              />
            </div>

            <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-xs font-bold mb-2">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>수강신청 결제 완료</span>
            </div>

            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
              신청이 성공적으로 접수되었습니다!
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-xs">
              인천대학교 교양과목 수강신청 및 토스 결제가 완료되었습니다.
            </p>

            {/* 주문 정보 카드 */}
            <div className="w-full my-6 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between text-zinc-600">
                <span>주문번호</span>
                <span className="font-mono font-bold text-zinc-900">{result?.orderNo}</span>
              </div>
              <div className="flex items-center justify-between text-zinc-600">
                <span>결제금액</span>
                <span className="font-bold text-zinc-950 text-sm">
                  {result?.amount.toLocaleString()}원
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-600">
                <span>결제수단</span>
                <span className="font-medium text-zinc-700">토스페이먼츠</span>
              </div>
            </div>

            {/* 하단 링크 버튼들 */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full">
              <Link
                href="/orders"
                className="w-full sm:flex-1 py-3 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>수강신청 내역 확인</span>
              </Link>
              <Link
                href="/"
                className="w-full sm:w-auto px-5 py-3 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>홈으로</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  )
}
