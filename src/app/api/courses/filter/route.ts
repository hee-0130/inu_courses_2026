import { createClient } from '@supabase/supabase-js'
import { Course } from '@/types/course'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const category = searchParams.get('category') // 이수구분
  const subCategory = searchParams.get('subCategory') // 이수영역
  const searchType = searchParams.get('searchType') || 'courseName' // 'courseName' | 'professor'
  const queryText = searchParams.get('query')?.trim() // 검색어

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  const supabase = createClient(supabaseUrl, supabaseKey)

  let query = supabase.from('courses').select('*')

  // 이수구분 필터링
  if (category && category !== '전체' && category !== '전체 이수구분') {
    query = query.eq('이수구분', category)
  }

  // 이수영역 필터링
  if (subCategory && subCategory !== '전체' && subCategory !== '전체 이수영역') {
    query = query.eq('이수영역', subCategory)
  }

  // 검색어 (교과목명 또는 담당교수 일부 일치: ilike)
  if (queryText) {
    if (searchType === 'professor') {
      // 교수명 검색
      query = query.ilike('담당교수', `%${queryText}%`)
    } else {
      // 교과목명 검색: 특수문자(괄호)가 포함된 컬럼명 "교과목명(영문)"은 따옴표로 감싸서 PostgREST 구문 에러 방지
      query = query.or(`교과목명.ilike.%${queryText}%,"교과목명(영문)".ilike.%${queryText}%`)
    }
  }

  const { data, error } = await query

  if (error) {
    console.error('Supabase query error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    courses: (data as Course[]) || [],
  })
}
