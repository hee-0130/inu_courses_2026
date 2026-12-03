export interface CourseMenuItem {
  category: string // 이수구분 (상위메뉴)
  subCategories: string[] // 이수영역 유일값들 (하위메뉴)
}

/**
 * courses 테이블의 '이수구분' (상위메뉴) 및 '이수영역' (하위메뉴) 유일값 데이터.
 * 매번 DB에서 쿼리 연산하지 않고 정적 상수로 유지 관리합니다.
 */
export const COURSE_MENU_DATA: CourseMenuItem[] = [
  {
    category: '기초교양',
    subCategories: [
      '학문의기초'
    ]
  },
  {
    category: '핵심교양',
    subCategories: [
      '(핵심)INU세미나',
      '(핵심)과학기술',
      '(핵심)사회',
      '(핵심)예술체육',
      '(핵심)외국어',
      '(핵심)인문'
    ]
  },
  {
    category: '심화교양',
    subCategories: [
      '과학기술',
      '사회',
      '예술체육',
      '외국어',
      '인문'
    ]
  }
]
