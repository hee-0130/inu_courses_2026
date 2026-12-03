import { createClient } from '@/lib/supabase/server'
import { Course } from '@/types/course'

// 배열을 무작위로 섞는 유틸리티
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export interface GroupedCourses {
  basicCourses: Course[]    // 기초교양 (8개: 4개씩 2줄)
  coreCourses: Course[]     // 핵심교양 (8개: 4개씩 2줄)
  advancedCourses: Course[] // 심화교양 (8개: 4개씩 2줄)
}

/**
 * Supabase courses 테이블에서 데이터를 가져와
 * 학문의 기초 8개, 핵심교양 8개, 심화교양 8개를 랜덤으로 구성합니다.
 */
export async function getRandomGroupedCourses(): Promise<GroupedCourses> {
  const supabase = await createClient()

  const [basicRes, coreRes, advancedRes] = await Promise.all([
    // 1. 학문의 기초 (기초교양)
    supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '기초교양'),

    // 2. 핵심교양
    supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '핵심교양'),

    // 3. 심화교양
    supabase
      .from('courses')
      .select('*')
      .eq('이수구분', '심화교양'),
  ])

  const basicData = (basicRes.data as Course[]) || []
  const coreData = (coreRes.data as Course[]) || []
  const advancedData = (advancedRes.data as Course[]) || []

  // 각 그룹별로 무작위 셔플 후 8개 추출 (4개씩 2줄)
  const basicCourses = shuffleArray(basicData).slice(0, 8)
  const coreCourses = shuffleArray(coreData).slice(0, 8)
  const advancedCourses = shuffleArray(advancedData).slice(0, 8)

  return {
    basicCourses,
    coreCourses,
    advancedCourses,
  }
}
