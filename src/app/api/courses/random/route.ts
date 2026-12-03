import { createClient } from '@supabase/supabase-js'
import { Course } from '@/types/course'
import { NextResponse } from 'next/server'

function shuffleArray<T>(array: T[]): T[] {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  // 서버 사이드 전용 Service Role Key를 우선 사용하여 RLS 제한 없이 안전하게 조회
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  const supabase = createClient(supabaseUrl, supabaseKey)

  const [basicRes, coreRes, advancedRes] = await Promise.all([
    supabase.from('courses').select('*').eq('이수구분', '기초교양'),
    supabase.from('courses').select('*').eq('이수구분', '핵심교양'),
    supabase.from('courses').select('*').eq('이수구분', '심화교양'),
  ])

  const basicData = (basicRes.data as Course[]) || []
  const coreData = (coreRes.data as Course[]) || []
  const advancedData = (advancedRes.data as Course[]) || []

  // 각 그룹별로 무작위 8개 (4개씩 2줄)
  const basicCourses = shuffleArray(basicData).slice(0, 8)
  const coreCourses = shuffleArray(coreData).slice(0, 8)
  const advancedCourses = shuffleArray(advancedData).slice(0, 8)

  return NextResponse.json({
    basicCourses,
    coreCourses,
    advancedCourses,
  })
}
