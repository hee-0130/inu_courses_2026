'use client'

import React, { useState } from 'react'
import { COURSE_MENU_DATA } from '@/constants/courseMenu'
import AdminAuthModal from '@/components/AdminAuthModal'
import { 
  Menu as MenuIcon, 
  ChevronRight, 
  ChevronDown, 
  Check, 
  Sparkles,
  RotateCcw,
  BookOpen,
  Compass,
  GraduationCap
} from 'lucide-react'

interface CourseSidebarProps {
  activeCategory?: string
  activeSubCategory?: string | null
  onSelectMenu?: (category: string, subCategory: string | null) => void
}

export default function CourseSidebar({
  activeCategory = '전체',
  activeSubCategory = null,
  onSelectMenu
}: CourseSidebarProps) {
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false)
  // 각 이수구분(상위메뉴)의 아코디언 열림/닫힘 상태
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    기초교양: true,
    핵심교양: true,
    심화교양: true
  })

  const toggleCategory = (category: string) => {
    setOpenCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }))
  }

  const handleSelect = (category: string, subCategory: string | null) => {
    if (onSelectMenu) {
      onSelectMenu(category, subCategory)
    }
  }

  return (
    <aside className="w-[280px] shrink-0 p-3 self-start flex flex-col font-sans select-none sticky top-0 max-h-screen">
      {/* design_ref1.jpg 좌측 사이드바: 딥블랙/다크그레이(#141415), 섬세한 테두리, 둥근 코너(rounded-2xl) */}
      <div className="w-full max-h-[calc(100vh-1.5rem)] bg-[#141416] text-zinc-300 rounded-[22px] border border-zinc-800/90 shadow-xl flex flex-col overflow-hidden">
        
        {/* 상단 스크롤 가능 섹션 (스크롤 기능 유지하되 스크롤바는 보이지 않게 처리) */}
        <div className="flex-1 overflow-y-auto overscroll-contain no-scrollbar">
          
          {/* 1. 최상단 'Menu' 헤더 바 */}
          <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-800/80 sticky top-0 bg-[#141416] z-10">
            <span className="text-[14px] font-semibold text-zinc-100 tracking-tight">
              Menu
            </span>
            <button 
              type="button"
              className="text-zinc-400 hover:text-zinc-100 transition-colors p-1"
              title="메뉴"
            >
              <MenuIcon className="w-4 h-4" />
            </button>
          </div>

          {/* 2. '전체 강의' 기본 옵션 아이템 */}
          <div className="border-b border-zinc-800/80">
            <button
              onClick={() => handleSelect('전체', null)}
              className="w-full h-14 px-4 flex items-center justify-between hover:bg-zinc-800/40 transition-colors text-left"
            >
              <div className="flex flex-col">
                <span className="text-[11px] text-zinc-500 font-medium leading-none mb-1">
                  강의 구분
                </span>
                <span className={`text-[13px] font-medium leading-none ${activeCategory === '전체' ? 'text-white font-semibold' : 'text-zinc-300'}`}>
                  전체 강의 보기
                </span>
              </div>
              <div className="flex items-center">
                {activeCategory === '전체' ? (
                  <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.7)]" />
                ) : (
                  <div className="w-2.5 h-2.5 rounded-full bg-zinc-700/80" />
                )}
              </div>
            </button>
          </div>

          {/* 3. 이수구분(상위메뉴) 및 이수영역(하위메뉴) 리스트 */}
          <div className="flex flex-col">
            {COURSE_MENU_DATA.map((item) => {
              const isOpen = !!openCategories[item.category]
              const isCategorySelected = activeCategory === item.category && !activeSubCategory

              return (
                <div key={item.category} className="border-b border-zinc-800/80 flex flex-col">
                  {/* 상위메뉴 행 (design_ref1의 Style, Base Color 등 행 스타일) */}
                  <div 
                    onClick={() => {
                      toggleCategory(item.category)
                      handleSelect(item.category, null)
                    }}
                    className="h-14 px-4 flex items-center justify-between hover:bg-zinc-800/40 cursor-pointer transition-colors"
                  >
                    <div className="flex flex-col">
                      <span className="text-[11px] text-zinc-500 font-medium leading-none mb-1">
                        이수구분
                      </span>
                      <span className={`text-[13px] font-medium leading-none ${activeCategory === item.category ? 'text-white font-semibold' : 'text-zinc-200'}`}>
                        {item.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {/* 상태 인디케이터 (원형 도트) */}
                      {isCategorySelected ? (
                        <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.7)]" />
                      ) : activeCategory === item.category ? (
                        <div className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
                      ) : (
                        <div className="w-2.5 h-2.5 rounded-full bg-zinc-700/80" />
                      )}

                      {/* 드롭다운/토글 화살표 */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleCategory(item.category)
                        }}
                        className="text-zinc-500 hover:text-zinc-200 transition-colors p-0.5"
                      >
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 하위메뉴 행 목록 (이수영역) */}
                  {isOpen && (
                    <div className="bg-[#0f0f11] py-1.5 px-2 flex flex-col gap-0.5 border-t border-zinc-900">
                      {item.subCategories.map((subCat) => {
                        const isSubSelected =
                          activeCategory === item.category &&
                          activeSubCategory === subCat

                        return (
                          <button
                            key={subCat}
                            onClick={() => handleSelect(item.category, subCat)}
                            className={`w-full h-9 px-3 rounded-lg flex items-center justify-between text-xs transition-all ${
                              isSubSelected
                                ? 'bg-zinc-800/90 text-white font-medium border border-zinc-700/60'
                                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 border border-transparent'
                            }`}
                          >
                            <span className="truncate pr-2">{subCat}</span>
                            {isSubSelected ? (
                              <Check className="w-3.5 h-3.5 text-zinc-100 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0 opacity-60" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

        </div>

        {/* 하단 버튼 영역 (design_ref1의 '--preset', 'Open Preset', 'Shuffle' 버튼 스타일) */}
        <div className="p-3.5 flex flex-col gap-2 border-t border-zinc-800/80 bg-[#141416]">
          {/* 프리셋/상태 인디케이터 버튼 */}
          <div className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800/90 flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono text-[11px] text-zinc-400 truncate">
              {activeCategory === '전체' 
                ? 'ALL_COURSES' 
                : activeSubCategory 
                ? `${activeCategory} / ${activeSubCategory}` 
                : activeCategory}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          {/* 전체 초기화 버튼 */}
          <button
            type="button"
            onClick={() => handleSelect('전체', null)}
            className="w-full h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800/90 text-xs font-medium text-zinc-200 transition-colors flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
            선택 초기화
          </button>

          {/* 맨 하단 관리자 메뉴 버튼 (작고 흐릿하게 배치) */}
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="text-[11px] text-zinc-500 opacity-40 hover:opacity-90 hover:text-zinc-300 transition-opacity py-1 px-2.5 rounded-md cursor-pointer select-none"
              title="관리자 모드"
            >
              관리자
            </button>
          </div>
        </div>

      </div>

      {/* 관리자 비밀번호 확인 모달 */}
      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onSuccess={() => {
          // 필요 시 관리자 페이지 이동 또는 기능 연동
        }}
      />
    </aside>
  )
}
