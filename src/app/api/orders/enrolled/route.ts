import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get('userId')

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  const supabaseAdmin = createClient(supabaseUrl, serviceKey)

  // 결제완료(status = 'paid')된 주문들의 모든 order_items 조회
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select(`
      id,
      order_no,
      status,
      created_at,
      items:order_items (
        id,
        course_id,
        course_name,
        professor,
        schedule,
        credits,
        price
      )
    `)
    .eq('user_id', userId)
    .eq('status', 'paid')
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const courseIds: number[] = []
  const courseNames: string[] = []
  const enrolledItemsMap = new Map<number | string, any>()

  if (data) {
    for (const order of data) {
      if (order.items && Array.isArray(order.items)) {
        for (const item of order.items) {
          if (item.course_id) {
            courseIds.push(item.course_id)
            if (!enrolledItemsMap.has(item.course_id)) {
              enrolledItemsMap.set(item.course_id, {
                courseId: item.course_id,
                courseName: item.course_name,
                professor: item.professor,
                schedule: item.schedule,
                credits: item.credits,
                price: item.price,
                orderNo: order.order_no,
              })
            }
          }
          if (item.course_name) courseNames.push(item.course_name.trim())
        }
      }
    }
  }

  const enrolledItems = Array.from(enrolledItemsMap.values())

  return NextResponse.json({
    courseIds: Array.from(new Set(courseIds)),
    courseNames: Array.from(new Set(courseNames)),
    enrolledItems,
  })
}
