import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get('userId')
  const status = searchParams.get('status') // 'all' | 'paid' | 'cancelled'
  const period = searchParams.get('period') // '1m' | '3m' | 'all'
  const offset = parseInt(searchParams.get('offset') || '0', 10)
  const limit = parseInt(searchParams.get('limit') || '10', 10)

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabaseAdmin = createClient(supabaseUrl, serviceKey)

  // 1. 전체 주문 수(필터 무관 전체 건수) 조회
  const { count: totalOrdersCount } = await supabaseAdmin
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)

  // 2. 쿼리 빌더 구성
  let query = supabaseAdmin
    .from('orders')
    .select(
      `
      id,
      user_id,
      order_no,
      total_credits,
      total_price,
      status,
      payment_method,
      toss_order_id,
      payment_key,
      approved_at,
      toss_method,
      created_at,
      paid_at,
      cancelled_at,
      cancel_reason,
      items:order_items(*)
    `,
      { count: 'exact' }
    )
    .eq('user_id', userId)

  // 상태 필터 적용
  if (status && status !== 'all') {
    query = query.eq('status', status)
  }

  // 기간 필터 적용 (최근 1개월, 3개월)
  if (period === '1m') {
    const d = new Date()
    d.setMonth(d.getMonth() - 1)
    query = query.gte('created_at', d.toISOString())
  } else if (period === '3m') {
    const d = new Date()
    d.setMonth(d.getMonth() - 3)
    query = query.gte('created_at', d.toISOString())
  }

  // 최신순 정렬 및 페이지네이션
  query = query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  const { data, count, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const hasMore = count ? offset + (data?.length || 0) < count : false

  return NextResponse.json({
    orders: data || [],
    totalCount: totalOrdersCount ?? (count || 0),
    filteredCount: count || 0,
    hasMore,
  })
}
