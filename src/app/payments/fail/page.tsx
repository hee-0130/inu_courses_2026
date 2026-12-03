'use client'

import React, { useEffect, useState, useRef, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { XCircle, AlertCircle, ShoppingCart, Home, RefreshCw } from 'lucide-react'

function PaymentFailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isLoading: isAuthLoading } = useAuth()

  const code = searchParams.get('code')
  const message = searchParams.get('message')
  const orderId = searchParams.get('orderId')

  const isUserCancel = code === 'PAY_PROCESS_CANCELED' || code === 'USER_CANCEL'
  const hasFailedRef = useRef(false)

  // 1. 비로그인 접근 제어: 로그인하지 않은 상태면 메인 페이지로 redirect
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/')
    }
  }, [user, isAuthLoading, router])

  // 2. orderId가 존재하는 경우 fail_order RPC 호출하여 pending 주문 정리
  useEffect(() => {
    if (isAuthLoading || !user || !orderId) return
    if (hasFailedRef.current) return
    hasFailedRef.current = true

    async function cleanupPendingOrder() {
      try {
        const supabase = createClient()
        // orderId가 toss_order_id인 경우 orders 테이블에서 실제 id 조회
        const { data: order } = await supabase
          .from('orders')
          .select('id, status')
          .eq('toss_order_id', orderId)
          .single()

        if (order && order.status === 'pending') {
          await supabase.rpc('fail_order', {
            p_order_id: order.id,
          })
        }
      } catch (err) {
        console.error('Failed to cleanup pending order:', err)
      }
    }

    cleanupPendingOrder()
  }, [isAuthLoading, user, orderId])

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
        {isUserCancel ? (
          /* 1. 사용자가 결제를 취소한 경우 안내 */
          <div className="flex flex-col items-center w-full">
            <div className="w-16 h-16 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-bold mb-2">
              <span>결제 취소됨</span>
            </div>

            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
              결제가 취소되었습니다
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm leading-relaxed">
              사용자 요청으로 결제 진행이 중단되었습니다.
              <br />
              담아두신 교과목은 장바구니에 안전하게 보관되어 있습니다.
            </p>

            <div className="flex items-center gap-3 w-full mt-6">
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
          /* 2. 결제 실패 오류 발생 시 */
          <div className="flex flex-col items-center w-full">
            <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-4">
              <XCircle className="w-8 h-8" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60 text-xs font-bold mb-2">
              <span>결제 처리 실패</span>
            </div>

            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
              결제를 완료하지 못했습니다
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm">
              카드사 또는 결제 대행사 처리 중 오류가 발생했습니다.
            </p>

            {/* 에러 코드 및 메시지 */}
            <div className="w-full my-6 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-left flex flex-col gap-1.5 text-xs">
              {code && (
                <div className="flex items-center justify-between text-zinc-500">
                  <span>오류 코드</span>
                  <span className="font-mono font-bold text-zinc-700">{code}</span>
                </div>
              )}
              <div className="flex flex-col gap-0.5 text-zinc-600 pt-1 border-t border-zinc-200/60">
                <span className="font-semibold text-zinc-700">실패 사유</span>
                <span className="text-rose-600 font-medium leading-relaxed">
                  {message || '알 수 없는 결제 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full">
              <Link
                href="/cart"
                className="flex-1 py-3 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>장바구니에서 다시 시도</span>
              </Link>
              <Link
                href="/"
                className="px-4 py-3 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
              >
                홈으로
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function PaymentFailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
        </div>
      }
    >
      <PaymentFailContent />
    </Suspense>
  )
}
