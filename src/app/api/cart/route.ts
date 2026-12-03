import { createClient } from '@supabase/supabase-js'
import { Course } from '@/types/course'
import { NextRequest, NextResponse } from 'next/server'

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// 1. GET: 특정 유저의 장바구니 목록 조회 (cart_items + courses 조인)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get('userId')

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  }

  const supabase = getAdminClient()

  // cart_items 와 courses 조인
  const { data, error } = await supabase
    .from('cart_items')
    .select(`
      id,
      user_id,
      course_id,
      created_at,
      course:courses(*)
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // 데이터 가공: items 리스트
  const items = (data || []).map((row: any) => ({
    id: row.id,
    userId: row.user_id,
    courseId: row.course_id,
    createdAt: row.created_at,
    course: row.course as Course,
  }))

  return NextResponse.json({ items })
}

// 2. POST: 장바구니에 강좌 담기
export async function POST(request: NextRequest) {
  try {
    const { userId, courseId } = await request.json()

    if (!userId || !courseId) {
      return NextResponse.json(
        { error: 'userId and courseId are required' },
        { status: 400 }
      )
    }

    const supabase = getAdminClient()

    const { data, error } = await supabase
      .from('cart_items')
      .insert({
        user_id: userId,
        course_id: courseId,
      })
      .select(`
        id,
        user_id,
        course_id,
        created_at,
        course:courses(*)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      item: {
        id: data.id,
        userId: data.user_id,
        courseId: data.course_id,
        createdAt: data.created_at,
        course: (Array.isArray(data.course) ? data.course[0] : data.course) as Course,
      },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// 3. DELETE: 장바구니에서 강좌 삭제 (또는 전체 비우기)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const courseId = searchParams.get('courseId')
    const clearAll = searchParams.get('clearAll') === 'true'

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    const supabase = getAdminClient()

    if (clearAll) {
      const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', userId)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ success: true, cleared: true })
    }

    if (!courseId) {
      return NextResponse.json(
        { error: 'courseId is required for single item deletion' },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from('cart_items')
      .delete()
      .eq('user_id', userId)
      .eq('course_id', Number(courseId))

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, courseId: Number(courseId) })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
