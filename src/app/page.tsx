'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import CourseSidebar from '@/components/CourseSidebar'
import CourseSearchBar, { SearchFilterState } from '@/components/CourseSearchBar'
import CourseListClient from '@/components/CourseListClient'
import LoginModal from '@/components/LoginModal'
import UserProfileMenu from '@/components/UserProfileMenu'
import CartSheet from '@/components/CartSheet'
import CheckoutModal from '@/components/CheckoutModal'
import OrderHistorySheet from '@/components/OrderHistorySheet'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { ShoppingCart, Receipt } from 'lucide-react'
import Link from 'next/link'

function HomeContent() {
  const router = useRouter()
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const [selectedCategory, setSelectedCategory] = useState<string>('전체')
  const [selectedSubCategory, setSelectedSubCategory] = useState<string | null>(null)
  const [searchFilter, setSearchFilter] = useState<SearchFilterState | null>(null)

  // 모달 및 슬라이드 시트 상태 관리
  const [isCartSheetOpen, setIsCartSheetOpen] = useState(false)
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false)
  const [isOrderHistoryOpen, setIsOrderHistoryOpen] = useState(false)

  // CartContext 상태
  const { totalCount, totalCredits, isLoginModalOpen, setIsLoginModalOpen } = useCart()

  // 비로그인 상태로 /cart 또는 /orders 접근 후 리다이렉트되었을 때 로그인 모달 자동 오픈
  useEffect(() => {
    if (searchParams.get('login') === 'true' && !user) {
      setIsLoginModalOpen(true)
    }
  }, [searchParams, user, setIsLoginModalOpen])

  const handleSelectCategory = (category: string, subCategory: string | null) => {
    setSelectedCategory(category)
    setSelectedSubCategory(subCategory)
    setSearchFilter(null)
  }

  const handleSearch = (filters: SearchFilterState) => {
    setSearchFilter(filters)
  }

  const handleClearSearch = () => {
    setSearchFilter(null)
  }

  // 상단 '주문내역' 클릭 -> 새로운 페이지(/orders)로 이동 (비로그인이면 로그인 모달 오픈)
  const handleOrderHistoryClick = () => {
    if (!user) {
      setIsLoginModalOpen(true)
    } else {
      router.push('/orders')
    }
  }

  // 상단 '장바구니' 클릭
  const handleCartClick = () => {
    if (!user) {
      setIsLoginModalOpen(true)
    } else {
      setIsCartSheetOpen(true)
    }
  }

  // 장바구니에서 '결제하기' 클릭 시 -> 결제 다이얼로그 오픈 (장바구니 패널 위에 뜸)
  const handleOpenCheckout = () => {
    setIsCheckoutModalOpen(true)
  }

  // 결제 완료 후 후속 처리
  const handleSuccessOrder = () => {
    setIsCartSheetOpen(false)
  }

  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex flex-col md:flex-row">
      {/* 1. 좌측 사이드바 메뉴 */}
      <CourseSidebar
        activeCategory={selectedCategory}
        activeSubCategory={selectedSubCategory}
        onSelectMenu={handleSelectCategory}
      />

      {/* 2. 우측 메인 영역 */}
      <main className="flex-1 p-4 md:p-8 flex flex-col min-w-0 max-w-7xl mx-auto w-full">
        {/* 상단 바: 브레드크럼 & [장바구니 배지] + [사용자 프로필/로그인 메뉴] */}
        <div className="flex items-center justify-between mb-4 px-1">
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
            <span>INU 수강신청</span>
            <span>/</span>
            <span className="text-zinc-700 font-semibold">교양과목 장바구니</span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 주문내역 버튼 (장바구니 왼쪽 옆) */}
            <button
              type="button"
              onClick={handleOrderHistoryClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors shadow-2xs cursor-pointer group"
              title="수강 신청 주문내역 보기"
            >
              <Receipt className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-800 transition-colors" />
              <span>주문내역</span>
            </button>

            {/* 장바구니 링크 버튼 */}
            <button
              type="button"
              onClick={handleCartClick}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors shadow-2xs cursor-pointer group"
              title="장바구니 열기"
            >
              <div className="relative">
                <ShoppingCart className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-800 transition-colors" />
                {totalCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-zinc-900 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {totalCount}
                  </span>
                )}
              </div>
              <span className="ml-0.5">장바구니</span>
              {totalCount > 0 && (
                <span className="text-[11px] font-medium text-zinc-400">
                  ({totalCredits}학점)
                </span>
              )}
            </button>

            {/* 사용자 프로필 / 로그인 메뉴 */}
            <UserProfileMenu
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
              onOpenOrderHistory={() => router.push('/orders')}
            />
          </div>
        </div>

        {/* 상단 검색창 */}
        <CourseSearchBar
          onSearch={handleSearch}
          onReset={handleClearSearch}
        />

        {/* 교과목 목록 영역 */}
        <CourseListClient
          selectedCategory={selectedCategory}
          selectedSubCategory={selectedSubCategory}
          searchFilter={searchFilter}
          onSelectCategory={handleSelectCategory}
          onClearSearch={handleClearSearch}
        />

        {/* 1. 장바구니 오른쪽 슬라이드 패널 (Sheet) */}
        <CartSheet
          isOpen={isCartSheetOpen}
          onClose={() => setIsCartSheetOpen(false)}
          onOpenCheckout={handleOpenCheckout}
        />

        {/* 2. 결제 확인 다이얼로그 (Checkout Modal) */}
        <CheckoutModal
          isOpen={isCheckoutModalOpen}
          onClose={() => setIsCheckoutModalOpen(false)}
          onSuccessOrder={handleSuccessOrder}
        />

        {/* 3. 수강 신청 내역 오른쪽 슬라이드 패널 (Order History Sheet) */}
        <OrderHistorySheet
          isOpen={isOrderHistoryOpen}
          onClose={() => setIsOrderHistoryOpen(false)}
        />

        {/* 4. 로그인 팝업 모달 */}
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </main>
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  )
}

