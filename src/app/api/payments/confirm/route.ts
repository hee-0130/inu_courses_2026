import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    // 0. 요청 본문 파싱 및 입력값 검증
    const body = await req.json()
    const { paymentKey, orderId, amount } = body

    if (!paymentKey || typeof paymentKey !== 'string' || !paymentKey.trim()) {
      return NextResponse.json({ error: '유효한 결제 키(paymentKey)가 필요합니다.' }, { status: 400 })
    }

    if (!orderId || typeof orderId !== 'string' || !orderId.trim()) {
      return NextResponse.json({ error: '유효한 주문번호(orderId)가 필요합니다.' }, { status: 400 })
    }

    const numericAmount = Number(amount)
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ error: '유효한 결제 금액(amount)이 필요합니다.' }, { status: 400 })
    }

    // 1. 서버 Supabase 클라이언트로 로그인 사용자 확인
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: '로그인이 필요한 서비스입니다.' }, { status: 401 })
    }

    // 2. orders 테이블에서 toss_order_id = orderId인 주문 조회
    //    user_id 일치 및 total_price = amount 검증 (위변조 방지)
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, user_id, order_no, toss_order_id, total_price, status')
      .eq('toss_order_id', orderId.trim())
      .single()

    if (orderError || !order) {
      return NextResponse.json({ error: '주문 정보를 찾을 수 없습니다.' }, { status: 404 })
    }

    // 본인 주문 검증
    if (order.user_id !== user.id) {
      return NextResponse.json({ error: '주문자 정보가 일치하지 않습니다.' }, { status: 403 })
    }

    // 금액 일치 검증: 불일치 시 토스 승인 API를 호출하지 않음
    if (order.total_price !== numericAmount) {
      console.warn(
        `[Payment Security Alert] Amount mismatch for order ${order.order_no}: DB=${order.total_price}, Request=${numericAmount}`
      )
      return NextResponse.json(
        { error: '결제 요청 금액이 주문 금액과 일치하지 않습니다.' },
        { status: 400 }
      )
    }

    // 상태 검증: 이미 결제완료(paid)된 주문인 경우 중복 승인 호출 방지
    if (order.status === 'paid') {
      return NextResponse.json({
        success: true,
        orderNo: order.order_no,
        message: '이미 결제 완료된 주문입니다.',
      })
    }

    if (order.status !== 'pending') {
      return NextResponse.json(
        { error: `결제 대기(pending) 상태의 주문만 승인할 수 있습니다. 현재 상태: ${order.status}` },
        { status: 400 }
      )
    }

    // 3. 토스페이먼츠 결제 승인 API 호출
    // POST https://api.tosspayments.com/v1/payments/confirm
    const tossSecretKey = process.env.TOSS_SECRET_KEY
    if (!tossSecretKey) {
      console.error('[Payment Server Error] TOSS_SECRET_KEY 환경 변수가 설정되어 있지 않습니다.')
      return NextResponse.json(
        { error: '결제 시스템 환경 설정 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
        { status: 500 }
      )
    }

    const basicAuthToken = Buffer.from(`${tossSecretKey}:`).toString('base64')

    let tossResponse: Response
    try {
      tossResponse = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuthToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          paymentKey: paymentKey.trim(),
          orderId: orderId.trim(),
          amount: numericAmount,
        }),
      })
    } catch (networkError: any) {
      console.error('[Toss API Network Error]', networkError)
      return NextResponse.json(
        { error: '결제 승인 통신 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
        { status: 502 }
      )
    }

    const tossData = await tossResponse.json()

    // 승인 실패 처리
    if (!tossResponse.ok) {
      console.error('[Toss Payment Confirm Failed]', {
        status: tossResponse.status,
        code: tossData.code,
        message: tossData.message,
      })

      // fail_order RPC 호출하여 주문을 결제 실패(cancelled) 상태로 변경 시도
      try {
        await supabase.rpc('fail_order', { p_order_id: order.id })
      } catch (failRpcErr) {
        console.error('[fail_order RPC Error]', failRpcErr)
      }

      return NextResponse.json(
        { error: tossData.message || '토스 결제 승인에 실패했습니다.' },
        { status: tossResponse.status }
      )
    }

    // 4. 승인 성공 시 complete_order() RPC 호출
    const tossMethod = tossData.method || tossData.easyPay?.provider || '카드'

    const { data: completeResult, error: completeError } = await supabase.rpc('complete_order', {
      p_order_id: order.id,
      p_payment_key: paymentKey.trim(),
      p_amount: numericAmount,
      p_method: tossMethod,
    })

    // 5. 승인은 성공했으나 complete_order RPC가 실패한 경우 (중대한 시스템 예외 처리)
    if (completeError) {
      console.error('[CRITICAL] Toss payment confirmed, but complete_order RPC failed:', {
        orderId: order.id,
        orderNo: order.order_no,
        paymentKey,
        amount: numericAmount,
        rpcError: completeError.message,
        tossRaw: tossData,
      })

      // 수동 처리 및 감사 대응용으로 toss_raw 및 payment_key 백업 저장 시도 (Admin 클라이언트 활용)
      try {
        const adminSupabase = createSupabaseAdminClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        )
        await adminSupabase
          .from('orders')
          .update({
            payment_key: paymentKey.trim(),
            toss_raw: tossData,
            cancel_reason: `[수동 처리 필요] 토스 결제 승인 완료되었으나 complete_order 처리 중 오류 발생: ${completeError.message}`,
          })
          .eq('id', order.id)
      } catch (backupErr) {
        console.error('[CRITICAL BACKUP FAILED]', backupErr)
      }

      return NextResponse.json(
        {
          error:
            '결제는 정상 승인되었으나 수강신청 처리 중 일시적인 시스템 지연이 발생했습니다. 고객센터로 문의해 주시면 즉시 처리해 드리겠습니다.',
          orderNo: order.order_no,
          needsManualCheck: true,
        },
        { status: 500 }
      )
    }

    // 6. 정상 승인 및 주문 완료 성공
    // 감사 및 환불 대응을 위한 toss_raw 비동기 저장 (결과 반환을 지연시키지 않음)
    try {
      const adminSupabase = createSupabaseAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      await adminSupabase
        .from('orders')
        .update({
          toss_raw: tossData,
        })
        .eq('id', order.id)
    } catch (rawUpdateErr) {
      console.error('[toss_raw update non-blocking error]', rawUpdateErr)
    }

    return NextResponse.json({
      success: true,
      orderNo: completeResult?.order_no || order.order_no,
      orderId: order.id,
      amount: numericAmount,
      paidAt: completeResult?.paid_at,
    })
  } catch (err: any) {
    console.error('[POST /api/payments/confirm Internal Error]', err)
    return NextResponse.json(
      { error: '서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 500 }
    )
  }
}
