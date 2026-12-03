import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  try {
    // 1. 관리자 세션 검증
    await requireAdmin()

    // 2. 파라미터 파싱
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const period = searchParams.get('period') || 'all'
    const offset = parseInt(searchParams.get('offset') || '0', 10)
    const limit = parseInt(searchParams.get('limit') || '10', 10)

    // 기간 필터 계산 (1m: 1개월 전, 3m: 3개월 전)
    let p_from: string | null = null
    const now = new Date()
    if (period === '1m') {
      const d = new Date(now)
      d.setMonth(d.getMonth() - 1)
      p_from = d.toISOString()
    } else if (period === '3m') {
      const d = new Date(now)
      d.setMonth(d.getMonth() - 3)
      p_from = d.toISOString()
    }

    const p_status = status === 'all' ? null : status

    // 3. admin_list_orders RPC 호출
    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc('admin_list_orders', {
      p_status,
      p_from,
      p_limit: limit,
      p_offset: offset,
    })

    if (error) {
      console.error('admin_list_orders error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const orders = data || []
    const totalCount = orders[0]?.total_count ? Number(orders[0].total_count) : 0
    const totalSumPrice = orders[0]?.total_sum_price ? Number(orders[0].total_sum_price) : 0
    const hasMore = offset + orders.length < totalCount

    return NextResponse.json({
      orders,
      totalCount,
      totalSumPrice,
      hasMore,
    })
  } catch (err: any) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION') {
      throw err
    }
    if (err?.message === 'UNAUTHORIZED_ADMIN') {
      return NextResponse.json({ error: '관리자 인증이 필요합니다.' }, { status: 401 })
    }
    console.error('Admin orders API error:', err)
    return NextResponse.json(
      { error: '주문 목록을 불러오지 못했습니다.' },
      { status: 500 }
    )
  }
}
