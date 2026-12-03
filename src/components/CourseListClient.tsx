'use client'

import React, { useEffect, useState } from 'react'
import CourseCard from '@/components/CourseCard'
import CourseDetailModal from '@/components/CourseDetailModal'
import Pagination from '@/components/Pagination'
import { Course } from '@/types/course'
import { SearchFilterState } from '@/components/CourseSearchBar'
import { Compass, Layers, BookOpen, Sparkles, AlertCircle, Plus, ArrowLeft, Search } from 'lucide-react'

interface CourseListProps {
  selectedCategory: string
  selectedSubCategory: string | null
  searchFilter: SearchFilterState | null
  onSelectCategory: (category: string, subCategory: string | null) => void
  onClearSearch: () => void
}

const ITEMS_PER_PAGE = 24 // 4개씩 6줄 = 24개

export default function CourseListClient({
  selectedCategory,
  selectedSubCategory,
  searchFilter,
  onSelectCategory,
  onClearSearch,
}: CourseListProps) {
  // 전체 홈 모드 추천 데이터 (학문의 기초 8개, 핵심교양 8개, 심화교양 8개)
  const [basicCourses, setBasicCourses] = useState<Course[]>([])
  const [coreCourses, setCoreCourses] = useState<Course[]>([])
  const [advancedCourses, setAdvancedCourses] = useState<Course[]>([])

  // 검색 또는 카테고리 필터 결과 목록
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)

  // 페이지네이션
  const [currentPage, setCurrentPage] = useState(1)

  // 모달 상태
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<Course | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleOpenDetail = (course: Course) => {
    setSelectedCourseForDetail(course)
    setIsModalOpen(true)
  }

  const handleCloseDetail = () => {
    setIsModalOpen(false)
    setSelectedCourseForDetail(null)
  }

  // 검색 중인지 여부
  const isSearchActive = !!searchFilter
  // 전체 추천 모드인지 여부 (검색도 없고, 사이드바 선택도 '전체'인 경우)
  const isAllMode = !isSearchActive && selectedCategory === '전체' && !selectedSubCategory

  // 필터 조건 변경 시 1페이지로 리셋
  useEffect(() => {
    setCurrentPage(1)
  }, [selectedCategory, selectedSubCategory, searchFilter])

  useEffect(() => {
    let isCancelled = false
    setLoading(true)

    async function loadData() {
      try {
        if (isAllMode) {
          // 1. 전체 추천 모드
          const res = await fetch('/api/courses/random')
          if (!res.ok) throw new Error('Failed to load random courses')
          const data = await res.json()
          if (!isCancelled) {
            setBasicCourses(data.basicCourses || [])
            setCoreCourses(data.coreCourses || [])
            setAdvancedCourses(data.advancedCourses || [])
          }
        } else if (isSearchActive) {
          // 2. 검색창 검색 모드
          const params = new URLSearchParams()
          if (searchFilter.category && searchFilter.category !== '전체 이수구분') {
            params.set('category', searchFilter.category)
          }
          if (searchFilter.subCategory && searchFilter.subCategory !== '전체 이수영역') {
            params.set('subCategory', searchFilter.subCategory)
          }
          if (searchFilter.searchType) {
            params.set('searchType', searchFilter.searchType)
          }
          if (searchFilter.query) {
            params.set('query', searchFilter.query)
          }

          const res = await fetch(`/api/courses/filter?${params.toString()}`)
          if (!res.ok) throw new Error('Failed to load search courses')
          const data = await res.json()
          if (!isCancelled) {
            setFilteredCourses(data.courses || [])
          }
        } else {
          // 3. 사이드바 메뉴 필터 모드
          const params = new URLSearchParams()
          if (selectedCategory && selectedCategory !== '전체') {
            params.set('category', selectedCategory)
          }
          if (selectedSubCategory) {
            params.set('subCategory', selectedSubCategory)
          }

          const res = await fetch(`/api/courses/filter?${params.toString()}`)
          if (!res.ok) throw new Error('Failed to load filtered courses')
          const data = await res.json()
          if (!isCancelled) {
            setFilteredCourses(data.courses || [])
          }
        }
      } catch (err) {
        console.error('Course load error:', err)
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      isCancelled = true
    }
  }, [selectedCategory, selectedSubCategory, searchFilter, isAllMode, isSearchActive])

  // 현재 페이지의 24개 (4열 × 6행)
  const totalItems = filteredCourses.length
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const currentDisplayedCourses = filteredCourses.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-10 animate-pulse">
        {[1, 2].map((s) => (
          <div key={s} className="flex flex-col gap-4">
            <div className="h-10 bg-zinc-200/80 rounded-xl w-64" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((c) => (
                <div key={c} className="h-64 bg-zinc-200/60 rounded-[20px]" />
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={isModalOpen}
        onClose={handleCloseDetail}
      />

      {/* 1. 검색 결과 또는 메뉴 필터링 결과 화면 (4열×6줄 + 페이징) */}
      {!isAllMode ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClearSearch()
                  onSelectCategory('전체', null)
                }}
                className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-600 transition-colors shadow-2xs"
                title="전체 홈으로 돌아가기"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-lg font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                  {isSearchActive ? (
                    <span className="flex items-center gap-2">
                      <Search className="w-4 h-4 text-zinc-500" />
                      <span>
                        {searchFilter.query
                          ? `'${searchFilter.query}' 검색 결과`
                          : '조건별 필터링 검색 결과'}
                      </span>
                    </span>
                  ) : selectedSubCategory ? (
                    `${selectedCategory} > ${selectedSubCategory}`
                  ) : (
                    selectedCategory
                  )}
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-zinc-900 text-white">
                    총 {totalItems}개 강좌
                  </span>
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isSearchActive && (
                    <span className="inline-block mr-2 font-medium text-zinc-700">
                      [옵션: {searchFilter.searchType === 'professor' ? '담당교수 검색' : '교과목명 검색'}
                      {searchFilter.category !== '전체 이수구분' && ` / ${searchFilter.category}`}
                      {searchFilter.subCategory !== '전체 이수영역' && ` / ${searchFilter.subCategory}`}]
                    </span>
                  )}
                  페이지당 24개(4열×6줄)씩 표시됩니다. (현재 {currentPage} / {totalPages || 1} 페이지)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClearSearch()
                onSelectCategory('전체', null)
              }}
              className="text-xs font-semibold text-zinc-600 hover:text-zinc-950 underline underline-offset-4 self-start sm:self-auto"
            >
              전체 화면으로 돌아가기
            </button>
          </div>

          {totalItems === 0 ? (
            <div className="w-full bg-white border border-zinc-200 rounded-[20px] p-12 flex flex-col items-center justify-center text-center">
              <AlertCircle className="w-8 h-8 text-zinc-400 mb-2" />
              <p className="text-sm font-semibold text-zinc-700">
                일치하는 교과목이 없습니다.
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                검색어를 확인하거나 필터 옵션을 변경하여 다시 검색해 보세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClearSearch()
                  onSelectCategory('전체', null)
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-medium"
              >
                전체 목록으로 돌아가기
              </button>
            </div>
          ) : (
            <>
              {/* 4개씩 6줄 그리드 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {currentDisplayedCourses.map((course) => (
                  <CourseCard
                    key={course.순번}
                    course={course}
                    onDetailClick={handleOpenDetail}
                  />
                ))}
              </div>

              {/* 페이지네이션 */}
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </div>
      ) : (
        /* 2. 전체 추천 모드 (학문의 기초, 핵심교양, 심화교양 각 8개) */
        <div className="flex flex-col gap-10">
          
          {/* 섹션 1: 학문의 기초 */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                    학문의 기초
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      기초교양
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCategory('기초교양', null)}
                      className="w-5 h-5 rounded-md bg-zinc-100 hover:bg-zinc-900 text-zinc-600 hover:text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                      title="학문의 기초 전체 과목 모두 보기"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </h2>
                  <p className="text-xs text-zinc-500">인천대학교 기초교양 추천 교과목</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('기초교양', null)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors"
              >
                <span>전체보기</span>
                <Plus className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {basicCourses.map((course) => (
                <CourseCard
                  key={course.순번}
                  course={course}
                  onDetailClick={handleOpenDetail}
                />
              ))}
            </div>
          </section>

          {/* 섹션 2: 핵심교양 */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
                  <Compass className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                    핵심교양
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                      핵심교양
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCategory('핵심교양', null)}
                      className="w-5 h-5 rounded-md bg-zinc-100 hover:bg-zinc-900 text-zinc-600 hover:text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                      title="핵심교양 전체 과목 모두 보기"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </h2>
                  <p className="text-xs text-zinc-500">다양한 학문 분야의 핵심적 지식과 소양</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('핵심교양', null)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors"
              >
                <span>전체보기</span>
                <Plus className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {coreCourses.map((course) => (
                <CourseCard
                  key={course.순번}
                  course={course}
                  onDetailClick={handleOpenDetail}
                />
              ))}
            </div>
          </section>

          {/* 섹션 3: 심화교양 */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
                  <Layers className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                    심화교양
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/60">
                      심화교양
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCategory('심화교양', null)}
                      className="w-5 h-5 rounded-md bg-zinc-100 hover:bg-zinc-900 text-zinc-600 hover:text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                      title="심화교양 전체 과목 모두 보기"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </h2>
                  <p className="text-xs text-zinc-500">전문적 이해와 융합적 사고를 넓히는 교양</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('심화교양', null)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors"
              >
                <span>전체보기</span>
                <Plus className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {advancedCourses.map((course) => (
                <CourseCard
                  key={course.순번}
                  course={course}
                  onDetailClick={handleOpenDetail}
                />
              ))}
            </div>
          </section>

        </div>
      )}
    </>
  )
}
