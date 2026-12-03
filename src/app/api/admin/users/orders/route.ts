import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  try {
    // 1. 관리자 세션 검증
    await requireAdmin()

    // 2. userId 쿼리 파라미터 파싱
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { error: 'userId가 필요합니다.' },
        { status: 400 }
      )
    }

    // 3. admin_user_orders RPC 호출
    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc('admin_user_orders', {
      p_user_id: userId,
    })

    if (error) {
      console.error('admin_user_orders error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ orders: data || [] })
  } catch (err: any) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION') {
      throw err
    }
    if (err?.message === 'UNAUTHORIZED_ADMIN') {
      return NextResponse.json({ error: '인증되지 않았습니다.' }, { status: 401 })
    }
    console.error('Admin user orders API error:', err)
    return NextResponse.json(
      { error: '주문 내역을 불러오지 못했습니다.' },
      { status: 500 }
    )
  }
}
