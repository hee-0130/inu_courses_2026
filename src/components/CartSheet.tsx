'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import { useCart } from '@/context/CartContext'
import { Course } from '@/types/course'
import TimetableGrid from '@/components/TimetableGrid'
import CourseDetailModal from '@/components/CourseDetailModal'
import {
  X,
  Trash2,
  ShoppingCart,
  Clock,
  User,
  Award,
  AlertTriangle,
  CreditCard,
  Calendar,
  List,
  Maximize2,
} from 'lucide-react'

interface CartSheetProps {
  isOpen: boolean
  onClose: () => void
  onOpenCheckout: () => void
}

type TabType = 'list' | 'timetable'

export default function CartSheet({ isOpen, onClose, onOpenCheckout }: CartSheetProps) {
  const {
    cartItems,
    totalCount,
    totalCredits,
    totalPrice,
    hasDuplicateCourseNames,
    duplicateCourseNames,
    hasEnrolledConflict,
    enrolledConflictMessage,
    removeFromCart,
    clearCart,
  } = useCart()

  // 1. 상단 탭 상태 (기본은 'list' 목록 탭)
  const [activeTab, setActiveTab] = useState<TabType>('list')

  // 2. 시간표 블록 클릭 시 띄울 '자세히' 팝업용 상태
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<Course | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)

  // 3. 시간표 '크게 보기' 다이얼로그 상태
  const [isExpandDialogOpen, setIsExpandDialogOpen] = useState(false)

  // ESC 키로 닫기 및 스크롤 락
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isExpandDialogOpen) {
          setIsExpandDialogOpen(false)
        } else if (isDetailModalOpen) {
          setIsDetailModalOpen(false)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, isExpandDialogOpen, isDetailModalOpen, onClose])

  if (!isOpen) return null

  // 전체 비우기 핸들러
  const handleClearAll = async () => {
    if (totalCount === 0) return
    const confirmed = window.confirm('장바구니에 담긴 모든 교과목을 비우시겠습니까?')
    if (confirmed) {
      await clearCart()
    }
  }

  // 결제하기 버튼 클릭
  const handleCheckout = () => {
    if (totalCount === 0 || hasDuplicateCourseNames) return
    onOpenCheckout()
  }

  // 과목 클릭 시 상세 모달 오픈
  const handleCourseClick = (course: Course) => {
    setSelectedCourseForDetail(course)
    setIsDetailModalOpen(true)
  }

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-hidden select-none">
        {/* 배경 딤 오버레이 */}
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
          onClick={onClose}
        />

        {/* 오른쪽 슬라이드 패널 (Sheet)
            - 시간표 탭일 때는 더 시원하게 볼 수 있도록 너비를 max-w-xl(576px)로 확장 */}
        <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
          <div
            className={`w-screen bg-white border-l border-zinc-200/90 shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300 transition-all ${
              activeTab === 'timetable' ? 'max-w-xl' : 'max-w-md'
            }`}
          >
            {/* =============================================================== */}
            {/* 1. 상단 헤더 & 탭 네비게이션                                     */}
            {/* =============================================================== */}
            <div className="border-b border-zinc-200/80 bg-zinc-50/70 flex flex-col">
              {/* 타이틀 및 닫기 버튼 */}
              <div className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
                    <ShoppingCart className="w-4 h-4" />
                  </div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-zinc-900 tracking-tight">
                      내 장바구니
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[11px] font-bold">
                      {totalCount}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
                  title="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* '목록 | 시간표' 탭 버튼 */}
              <div className="px-6 pb-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'list'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-600'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>목록 보기</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('timetable')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'timetable'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-600'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>시간표 보기</span>
                </button>
              </div>
            </div>

            {/* 중복 과목 경고 알림 바 */}
            {hasDuplicateCourseNames && (
              <div className="px-6 py-2.5 bg-amber-50/90 border-b border-amber-200/80 flex items-center gap-2.5 text-amber-800 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-medium leading-tight">
                  중복 담긴 교과목(다른 분반)이 있습니다. 중복을 삭제해야 결제할 수 있습니다.
                </span>
              </div>
            )}

            {/* =============================================================== */}
            {/* 2. 패널 본체 (탭에 따라 목록 vs 시간표 분기)                     */}
            {/* =============================================================== */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'timetable' ? (
                /* (1) 시간표 탭 화면 */
                <TimetableGrid
                  cartItems={cartItems}
                  onCourseClick={handleCourseClick}
                  onOpenExpandDialog={() => setIsExpandDialogOpen(true)}
                />
              ) : (
                /* (2) 기존 목록 탭 화면 */
                totalCount === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <div className="relative w-28 h-28 mb-4 flex items-center justify-center">
                      <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
                      <Image
                        src="/Mascot.jpg"
                        alt="INU 마스코트"
                        width={100}
                        height={100}
                        className="object-contain relative z-10 opacity-90 drop-shadow-xs"
                      />
                    </div>
                    <h3 className="text-base font-bold text-zinc-800 tracking-tight mb-1">
                      담은 교과목이 없습니다
                    </h3>
                    <p className="text-xs text-zinc-400 max-w-[220px] leading-relaxed">
                      원하는 교양 강좌의 &apos;장바구니 담기&apos; 버튼을 눌러 나만의 시간표를 만들어 보세요.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {/* 이미 수강 신청 완료된 과목과의 시간표 충돌 경고 */}
                    {hasEnrolledConflict && enrolledConflictMessage && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 shadow-2xs">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">기 수강신청 과목과 시간표 충돌!</span>
                          <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                            {enrolledConflictMessage}
                            <br />
                            충돌되는 과목을 장바구니에서 삭제해 주셔야 결제가 가능합니다.
                          </p>
                        </div>
                      </div>
                    )}

                    {cartItems.map((item) => {
                      const course = item.course
                      const rawSchedule = course['시간표(시간)'] || course['시간표(교시)'] || '시간표 정보 없음'
                      const isDuplicate = duplicateCourseNames.has(course.교과목명?.trim() || '')

                      return (
                        <div
                          key={item.id}
                          className={`bg-white rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col gap-2 relative group border ${
                            isDuplicate
                              ? 'border-amber-300 ring-2 ring-amber-400/20 bg-amber-50/20'
                              : 'border-zinc-200/90'
                          }`}
                        >
                          {/* 카드 상단: 이수영역 배지 + (중복 과목 배지) + 삭제(X) 버튼 */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-100 text-[10px] font-semibold text-zinc-700">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                {course.이수영역 || course.이수구분 || '교양'}
                              </span>

                              {isDuplicate && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  중복 과목
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(course.순번)}
                              className="w-7 h-7 rounded-lg bg-zinc-50 hover:bg-rose-50 text-zinc-400 hover:text-rose-600 border border-zinc-200/60 hover:border-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                              title="장바구니에서 제외"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* 교과목명 & 담당교수 (클릭 시 상세 모달) */}
                          <div
                            onClick={() => handleCourseClick(course)}
                            className="cursor-pointer group/title"
                          >
                            <h4 className="text-sm font-bold text-zinc-900 tracking-tight leading-snug line-clamp-1 group-hover/title:underline">
                              {course.교과목명}
                            </h4>
                            <div className="flex items-center gap-1 text-[11px] text-zinc-500 mt-0.5">
                              <User className="w-3 h-3 text-zinc-400" />
                              <span>{course.담당교수 ? `${course.담당교수} 교수` : '담당교수 미정'}</span>
                            </div>
                          </div>

                          {/* 세부 정보 박스 */}
                          <div className="bg-[#F8F9FA] rounded-xl p-2.5 flex flex-col gap-1.5 text-[11px] border border-zinc-100 mt-1">
                            <div className="flex items-center gap-1.5 text-zinc-600">
                              <Clock className="w-3 h-3 text-zinc-400 shrink-0" />
                              <span className="truncate">{rawSchedule.trim()}</span>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-zinc-200/50">
                              <span className="text-zinc-500 flex items-center gap-1 font-medium">
                                <Award className="w-3 h-3 text-zinc-400" />
                                {course.학점 ?? 0}학점
                              </span>
                              <span className="text-zinc-900 font-bold">
                                {course.수강가격 ? `${course.수강가격.toLocaleString()}원` : '0원'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              )}
            </div>

            {/* =============================================================== */}
            {/* 3. 하단 요약 및 결제/비우기 버튼                                 */}
            {/* =============================================================== */}
            {totalCount > 0 && (
              <div className="p-6 bg-zinc-50 border-t border-zinc-200/80 flex flex-col gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>총 신청 과목 수</span>
                    <span className="font-semibold text-zinc-800">{totalCount}과목</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>총 학점</span>
                    <span className="font-semibold text-zinc-800">{totalCredits}학점</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-200 text-sm">
                    <span className="font-bold text-zinc-900">총 수강가격</span>
                    <span className="text-base font-extrabold text-zinc-950">
                      {totalPrice.toLocaleString()}원
                    </span>
                  </div>
                </div>

                {/* '결제하기' 버튼 */}
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={totalCount === 0 || hasDuplicateCourseNames || hasEnrolledConflict}
                  className={`w-full h-12 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-xs ${
                    totalCount === 0 || hasDuplicateCourseNames || hasEnrolledConflict
                      ? 'bg-zinc-300 text-zinc-500 cursor-not-allowed shadow-none'
                      : 'bg-zinc-900 hover:bg-black text-white cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {hasDuplicateCourseNames
                      ? '중복 과목 해소 후 결제 가능'
                      : hasEnrolledConflict
                      ? '시간표 충돌 해소 후 결제 가능'
                      : `${totalPrice.toLocaleString()}원 결제하기`}
                  </span>
                </button>

                {/* '장바구니 전체 비우기' 보조 버튼 */}
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="w-full py-2 text-zinc-400 hover:text-rose-600 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer hover:bg-zinc-100/60 rounded-xl"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>장바구니 전체 비우기</span>
                </button>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* =============================================================== */}
      {/* 4. 시간표 '크게 보기' 모달 다이얼로그                            */}
      {/* =============================================================== */}
      {isExpandDialogOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 select-none">
          <div
            className="relative w-full max-w-4xl bg-white rounded-[28px] border border-zinc-200/90 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 다이얼로그 헤더 */}
            <div className="px-6 py-4 border-b border-zinc-100 bg-zinc-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-900 tracking-tight">
                    주간 시간표 전체보기
                  </h3>
                  <p className="text-[11px] text-zinc-400">장바구니 교과목 주간 일정 상세 뷰</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExpandDialogOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 다이얼로그 바디 (확장된 그리드) */}
            <div className="p-6 overflow-y-auto">
              <TimetableGrid
                cartItems={cartItems}
                onCourseClick={handleCourseClick}
                isExpandedDialog={true}
              />
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* 5. 과목 블록 클릭 시 열리는 '자세히' 팝업 모달                  */}
      {/* =============================================================== */}
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false)
          setSelectedCourseForDetail(null)
        }}
      />
    </>
  )
}
