'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import UserProfileMenu from '@/components/UserProfileMenu'
import LoginModal from '@/components/LoginModal'
import CheckoutModal from '@/components/CheckoutModal'
import TimetableGrid from '@/components/TimetableGrid'
import CourseDetailModal from '@/components/CourseDetailModal'
import { Course } from '@/types/course'
import {
  ShoppingCart,
  Receipt,
  ArrowLeft,
  Trash2,
  CreditCard,
  AlertTriangle,
  Clock,
  User,
  Award,
  BookOpen,
  Calendar,
  List,
  LayoutGrid,
} from 'lucide-react'

export default function CartPage() {
  const router = useRouter()
  const { user, isLoading: isAuthLoading } = useAuth()
  const {
    cartItems,
    isLoading: isCartLoading,
    totalCount,
    totalCredits,
    totalPrice,
    hasDuplicateCourseNames,
    duplicateCourseNames,
    hasEnrolledConflict,
    enrolledConflictMessage,
    removeFromCart,
    clearCart,
    isLoginModalOpen,
    setIsLoginModalOpen,
  } = useCart()

  const [activeTab, setActiveTab] = useState<'list' | 'timetable'>('list')
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false)
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<Course | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)

  // 1. 비로그인 접근 제어: 로그인하지 않은 상태면 메인 페이지로 redirect하며 로그인 모달 요청
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/?login=true')
    }
  }, [user, isAuthLoading, router])

  if (isAuthLoading || (!user && !isAuthLoading)) {
    return (
      <div className="min-h-screen bg-[#F4F4F6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
          <span className="text-xs font-semibold text-zinc-500">인증 정보 확인 중...</span>
        </div>
      </div>
    )
  }

  const handleClearAll = async () => {
    if (confirm('장바구니의 모든 교과목을 삭제하시겠습니까?')) {
      await clearCart()
    }
  }

  const handleCourseClick = (course: Course) => {
    setSelectedCourseForDetail(course)
    setIsDetailModalOpen(true)
  }

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col">
      {/* 상단 네비게이션 헤더 */}
      <header className="bg-white border-b border-zinc-200/90 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 text-xs font-semibold text-zinc-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>강좌 목록으로</span>
            </Link>
            <div className="h-4 w-[1px] bg-zinc-200" />
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-zinc-900" />
              <h1 className="text-sm sm:text-base font-bold text-zinc-900 tracking-tight">
                내 장바구니
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[11px] font-bold">
                {totalCount}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 주문내역 링크 버튼 (장바구니 페이지 내 배치) */}
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors shadow-2xs cursor-pointer group"
              title="수강 신청 주문내역 보기"
            >
              <Receipt className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-800 transition-colors" />
              <span>주문내역</span>
            </Link>

            {/* 사용자 프로필 메뉴 */}
            <UserProfileMenu
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
              onOpenOrderHistory={() => router.push('/orders')}
            />
          </div>
        </div>
      </header>

      {/* 메인 장바구니 컨텐츠 */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        {/* 상단 탭 스위처: 목록 보기 vs 시간표 보기 */}
        <div className="flex items-center justify-between pb-2 border-b border-zinc-200">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
              수강신청 장바구니 목록
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              담은 교과목을 확인하고 시간표 및 총 수강 결제를 진행하세요.
            </p>
          </div>

          <div className="flex items-center p-1 bg-zinc-200/80 rounded-2xl text-xs font-bold text-zinc-600">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'hover:text-zinc-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>목록 보기</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('timetable')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl transition-all cursor-pointer ${
                activeTab === 'timetable'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'hover:text-zinc-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>주간 시간표</span>
            </button>
          </div>
        </div>

        {totalCount === 0 ? (
          /* 빈 장바구니 */
          <div className="bg-white border border-zinc-200/90 rounded-3xl p-12 flex flex-col items-center justify-center text-center shadow-2xs">
            <div className="relative w-28 h-28 mb-4 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
              <Image
                src="/Mascot.jpg"
                alt="INU 마스코트"
                width={100}
                height={100}
                className="object-contain relative z-10 opacity-80"
              />
            </div>
            <h3 className="text-base font-bold text-zinc-800 tracking-tight mb-1">
              담은 교과목이 없습니다
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mb-6">
              개설 교양 강좌에서 원하는 과목을 찾아 장바구니에 담아보세요.
            </p>
            <Link
              href="/"
              className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs"
            >
              교양 과목 둘러보기
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* 좌측 2열: 과목 목록 or 시간표 그리드 */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              {/* 중복 과목 경고 알림 */}
              {hasDuplicateCourseNames && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs flex items-start gap-2 shadow-2xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">중복 과목이 존재합니다.</span>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      동일한 교과목명(다른 분반)이 장바구니에 여러 개 담겨 있습니다. 하나를 제외하고 삭제해 주셔야 결제가 가능합니다.
                    </p>
                  </div>
                </div>
              )}

              {/* 이미 수강 신청 완료된 과목과의 시간표 충돌 경고 */}
              {hasEnrolledConflict && enrolledConflictMessage && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 shadow-2xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">기 수강신청 과목과 시간표 충돌!</span>
                    <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                      {enrolledConflictMessage}
                      <br />
                      해당 과목을 장바구니에서 삭제해 주셔야 결제를 진행할 수 있습니다.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'list' ? (
                <div className="flex flex-col gap-3">
                  {cartItems.map((item) => {
                    const isDuplicate = duplicateCourseNames.has(item.course.교과목명?.trim() || '')
                    const schedule = item.course['시간표(시간)'] || item.course['시간표(교시)'] || '시간표 정보 없음'

                    return (
                      <div
                        key={item.id}
                        className={`bg-white border rounded-2xl p-4.5 flex flex-col gap-2.5 shadow-2xs hover:shadow-xs transition-all ${
                          isDuplicate ? 'border-amber-400 bg-amber-50/20 ring-1 ring-amber-300' : 'border-zinc-200/90'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-[11px] font-semibold">
                              {item.course.이수영역 || item.course.이수구분 || '교양'}
                            </span>
                            {isDuplicate && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                중복 과목
                              </span>
                            )}
                            <span className="text-[11px] text-zinc-400 font-mono">
                              #{item.course.학수번호}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.courseId)}
                            className="p-1 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-zinc-100 transition-colors"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <h4
                            onClick={() => handleCourseClick(item.course)}
                            className="text-base font-bold text-zinc-900 tracking-tight hover:underline cursor-pointer"
                          >
                            {item.course.교과목명}
                          </h4>
                          <span className="text-sm font-extrabold text-zinc-950">
                            {item.course.수강가격 ? `${item.course.수강가격.toLocaleString()}원` : '0원'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-zinc-500 pt-1 border-t border-zinc-100">
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-zinc-400" />
                            {item.course.담당교수 ? `${item.course.담당교수} 교수` : '담당교수 미정'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Award className="w-3.5 h-3.5 text-zinc-400" />
                            {item.course.학점 ?? 0}학점
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[11px] text-zinc-400">
                            <Clock className="w-3.5 h-3.5 text-zinc-400" />
                            {schedule}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-zinc-200/90 p-5 shadow-2xs">
                  <TimetableGrid
                    cartItems={cartItems}
                    onCourseClick={handleCourseClick}
                    isExpandedDialog={false}
                  />
                </div>
              )}
            </div>

            {/* 우측 1열: 결제 금액 요약 및 액션 바 */}
            <div className="lg:col-span-1 sticky top-24 bg-white border border-zinc-200/90 rounded-3xl p-6 flex flex-col gap-4 shadow-2xs">
              <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-100 pb-3">
                결제 금액 요약
              </h3>

              <div className="flex flex-col gap-2.5 text-xs">
                <div className="flex items-center justify-between text-zinc-500">
                  <span>총 담은 과목</span>
                  <span className="font-semibold text-zinc-800">{totalCount}과목</span>
                </div>
                <div className="flex items-center justify-between text-zinc-500">
                  <span>총 신청 학점</span>
                  <span className="font-semibold text-zinc-800">{totalCredits}학점</span>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-zinc-200/80">
                  <span className="text-sm font-bold text-zinc-900">최종 결제 금액</span>
                  <span className="text-lg font-extrabold text-zinc-950">
                    {totalPrice.toLocaleString()}원
                  </span>
                </div>
              </div>

              {/* 결제하기 버튼 */}
              <button
                type="button"
                onClick={() => setIsCheckoutModalOpen(true)}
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

              {/* 전체 비우기 버튼 */}
              <button
                type="button"
                onClick={handleClearAll}
                className="w-full py-2 text-zinc-400 hover:text-rose-600 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer hover:bg-zinc-100/60 rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>장바구니 전체 비우기</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* 결제 확인 모달 */}
      <CheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        onSuccessOrder={() => router.push('/orders')}
      />

      {/* 과목 상세 모달 */}
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false)
          setSelectedCourseForDetail(null)
        }}
      />

      {/* 로그인 팝업 */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </div>
  )
}
