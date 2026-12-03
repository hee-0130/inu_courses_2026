import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    const { orderId, reason } = await req.json()

    if (!orderId || typeof orderId !== 'string') {
      return NextResponse.json({ error: '주문 ID(orderId)가 필요합니다.' }, { status: 400 })
    }

    const cancelReason = typeof reason === 'string' && reason.trim() ? reason.trim() : '사용자 직접 취소'

    // 1. 로그인 사용자 확인
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: '로그인이 필요한 서비스입니다.' }, { status: 401 })
    }

    // 2. 주문 정보 조회 (본인 주문 여부, 결제 상태, 7일 경과, payment_key 확인)
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, user_id, order_no, status, total_price, payment_key, paid_at, created_at, toss_raw')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return NextResponse.json({ error: '해당 주문을 찾을 수 없습니다.' }, { status: 404 })
    }

    // 본인 확인
    if (order.user_id !== user.id) {
      return NextResponse.json({ error: '본인의 주문만 취소할 수 있습니다.' }, { status: 403 })
    }

    // 상태 확인
    if (order.status !== 'paid') {
      return NextResponse.json(
        { error: `결제완료(paid) 상태의 주문만 취소할 수 있습니다. 현재 상태: ${order.status}` },
        { status: 400 }
      )
    }

    // 7일 경과 여부 확인 (7일 초과 시 토스 취소 호출 차단)
    const paidTime = order.paid_at ? new Date(order.paid_at).getTime() : new Date(order.created_at).getTime()
    const isExpired7Days = Date.now() - paidTime > 7 * 24 * 60 * 60 * 1000
    if (isExpired7Days) {
      return NextResponse.json(
        { error: '결제일로부터 7일이 경과하여 취소할 수 없습니다. (취소 기간 만료)' },
        { status: 400 }
      )
    }

    // 3. 토스페이먼츠 결제 취소 API 호출 (payment_key가 존재하는 경우)
    // POST https://api.tosspayments.com/v1/payments/{paymentKey}/cancel
    if (order.payment_key) {
      const tossSecretKey = process.env.TOSS_SECRET_KEY
      if (!tossSecretKey) {
        console.error('[Payment Cancel Error] TOSS_SECRET_KEY 환경 변수가 누락되었습니다.')
        return NextResponse.json(
          { error: '결제 시스템 환경 설정 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
          { status: 500 }
        )
      }

      const basicAuthToken = Buffer.from(`${tossSecretKey}:`).toString('base64')

      let tossResponse: Response
      try {
        tossResponse = await fetch(
          `https://api.tosspayments.com/v1/payments/${encodeURIComponent(order.payment_key)}/cancel`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basicAuthToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              cancelReason,
            }),
          }
        )
      } catch (networkErr: any) {
        console.error('[Toss Cancel API Network Error]', networkErr)
        return NextResponse.json(
          { error: '토스 결제 취소 통신 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
          { status: 502 }
        )
      }

      const tossData = await tossResponse.json()

      // 토스 취소 실패 시 DB 상태를 변경하지 않고 즉시 오류 반환
      if (!tossResponse.ok) {
        console.error('[Toss Cancel Failed]', {
          status: tossResponse.status,
          code: tossData.code,
          message: tossData.message,
        })
        return NextResponse.json(
          { error: tossData.message || '토스 결제 취소 처리에 실패했습니다.' },
          { status: tossResponse.status }
        )
      }

      // 취소 응답 toss_raw에 갱신 저장 (선택적 감사 로그)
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
      } catch (logErr) {
        console.error('[toss_raw update log error]', logErr)
      }
    }

    // 4. 토스 취소가 성공한 뒤에만 cancel_order() RPC 호출하여 DB 상태를 cancelled로 변경
    const { data: cancelResult, error: rpcError } = await supabase.rpc('cancel_order', {
      p_order_id: order.id,
      p_reason: cancelReason,
    })

    if (rpcError) {
      console.error('[cancel_order RPC Error]', rpcError)
      return NextResponse.json({ error: rpcError.message || '주문 취소 처리 실패' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      order: cancelResult,
      message: '주문이 성공적으로 취소되었습니다.',
    })
  } catch (err: any) {
    console.error('[POST /api/payments/cancel Internal Error]', err)
    return NextResponse.json(
      { error: '서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 500 }
    )
  }
}
