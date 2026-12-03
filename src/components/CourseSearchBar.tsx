'use client'

import React, { useState } from 'react'
import { COURSE_MENU_DATA } from '@/constants/courseMenu'
import { Search, ChevronDown, RotateCcw } from 'lucide-react'

export interface SearchFilterState {
  category: string
  subCategory: string
  searchType: 'courseName' | 'professor'
  query: string
}

interface CourseSearchBarProps {
  onSearch: (filters: SearchFilterState) => void
  onReset: () => void
}

export default function CourseSearchBar({ onSearch, onReset }: CourseSearchBarProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('전체 이수구분')
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('전체 이수영역')
  const [searchType, setSearchType] = useState<'courseName' | 'professor'>('courseName')
  const [query, setQuery] = useState<string>('')

  // 현재 선택된 이수구분에 따른 하위 이수영역 목록
  const currentCategoryItem = COURSE_MENU_DATA.find(
    (item) => item.category === selectedCategory
  )
  const availableSubCategories = currentCategoryItem
    ? currentCategoryItem.subCategories
    : COURSE_MENU_DATA.flatMap((item) => item.subCategories)

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCat = e.target.value
    setSelectedCategory(newCat)
    setSelectedSubCategory('전체 이수영역')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSearch({
      category: selectedCategory,
      subCategory: selectedSubCategory,
      searchType,
      query: query.trim(),
    })
  }

  const handleReset = () => {
    setSelectedCategory('전체 이수구분')
    setSelectedSubCategory('전체 이수영역')
    setSearchType('courseName')
    setQuery('')
    onReset()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full bg-white border border-zinc-200/90 rounded-[20px] p-3 md:p-4 shadow-xs mb-8"
    >
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        
        {/* 필터 셀렉트 박스 영역: [이수구분] + [이수영역] + [검색 대상: 교과목명 / 담당교수] */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          
          {/* 1. 이수구분 선택 */}
          <div className="relative w-full sm:w-36">
            <select
              value={selectedCategory}
              onChange={handleCategoryChange}
              className="w-full appearance-none bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-200 rounded-xl px-3 py-2.5 text-xs font-medium text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 cursor-pointer transition-colors pr-8"
            >
              <option value="전체 이수구분">전체 이수구분</option>
              {COURSE_MENU_DATA.map((item) => (
                <option key={item.category} value={item.category}>
                  {item.category}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* 2. 이수영역 선택 */}
          <div className="relative w-full sm:w-40">
            <select
              value={selectedSubCategory}
              onChange={(e) => setSelectedSubCategory(e.target.value)}
              className="w-full appearance-none bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-200 rounded-xl px-3 py-2.5 text-xs font-medium text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 cursor-pointer transition-colors pr-8"
            >
              <option value="전체 이수영역">전체 이수영역</option>
              {availableSubCategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* 3. 검색 옵션 (기본: 교과목명 / 교수명) */}
          <div className="relative w-full sm:w-32">
            <select
              value={searchType}
              onChange={(e) => setSearchType(e.target.value as 'courseName' | 'professor')}
              className="w-full appearance-none bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 cursor-pointer transition-colors pr-8"
            >
              <option value="courseName">교과목명</option>
              <option value="professor">담당교수</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

        </div>

        {/* 구분선 (데스크톱) */}
        <div className="hidden lg:block w-[1px] h-7 bg-zinc-200" />

        {/* 4. 검색창 입력 영역 */}
        <div className="relative flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchType === 'professor'
                  ? '교수명을 입력하세요 (예: 윤영규, 송윤진...)'
                  : '교과목명 일부를 입력하세요 (예: 미학, 정치, 파이썬...)'
              }
              className="w-full bg-zinc-50 hover:bg-zinc-100/70 focus:bg-white border border-zinc-200 rounded-xl pl-10 pr-20 py-2.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 transition-all font-medium"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 bg-zinc-900 hover:bg-black text-white text-xs font-semibold rounded-lg transition-colors shadow-2xs"
            >
              검색
            </button>
          </div>

          {/* 초기화 버튼 */}
          {(query || selectedCategory !== '전체 이수구분' || selectedSubCategory !== '전체 이수영역' || searchType !== 'courseName') && (
            <button
              type="button"
              onClick={handleReset}
              className="h-10 px-3 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-600 transition-colors flex items-center gap-1.5 shrink-0"
              title="검색 조건 초기화"
            >
              <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">초기화</span>
            </button>
          )}
        </div>

      </div>
    </form>
  )
}
