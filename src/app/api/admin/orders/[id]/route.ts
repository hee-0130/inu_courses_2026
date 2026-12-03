import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. 관리자 세션 검증
    await requireAdmin()

    const { id } = await params

    if (!id) {
      return NextResponse.json({ error: '주문 ID가 필요합니다.' }, { status: 400 })
    }

    // 2. admin_order_detail RPC 호출
    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc('admin_order_detail', {
      p_order_id: id,
    })

    if (error) {
      console.error('admin_order_detail error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (err: any) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION') {
      throw err
    }
    if (err?.message === 'UNAUTHORIZED_ADMIN') {
      return NextResponse.json({ error: '관리자 인증이 필요합니다.' }, { status: 401 })
    }
    console.error('Admin order detail API error:', err)
    return NextResponse.json(
      { error: '주문 상세를 불러오지 못했습니다.' },
      { status: 500 }
    )
  }
}
