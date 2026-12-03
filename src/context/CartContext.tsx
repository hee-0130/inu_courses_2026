'use client'

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react'
import { Course } from '@/types/course'
import { useAuth } from './AuthContext'
import { checkScheduleConflict } from '@/lib/schedule'

export interface CartItem {
  id: string
  userId: string
  courseId: number
  createdAt: string
  course: Course
}

export type ToastType = 'success' | 'warning' | 'info' | 'error'

export interface ToastMessage {
  id: string
  message: string
  type: ToastType
}

export interface EnrolledCourseItem {
  courseId: number
  courseName: string
  professor?: string | null
  schedule?: string | null
  credits?: number | null
  price?: number | null
  orderNo?: string
}

interface CartContextType {
  cartItems: CartItem[]
  isLoading: boolean
  totalCount: number
  totalCredits: number
  totalPrice: number
  hasDuplicateCourseNames: boolean
  duplicateCourseNames: Set<string>
  hasEnrolledConflict: boolean
  enrolledConflictMessage: string | null
  isInCart: (courseId: number) => boolean
  isEnrolled: (course: Course) => boolean
  enrolledCourseIds: Set<number>
  enrolledCourseNames: Set<string>
  enrolledItems: EnrolledCourseItem[]
  refetchEnrolledCourses: () => Promise<void>
  addToCart: (course: Course) => Promise<boolean>
  removeFromCart: (courseId: number) => Promise<boolean>
  clearCart: () => Promise<void>
  toasts: ToastMessage[]
  removeToast: (id: string) => void
  showToast: (message: string, type?: ToastType) => void
  isLoginModalOpen: boolean
  setIsLoginModalOpen: (open: boolean) => void
}

const CartContext = createContext<CartContextType>({
  cartItems: [],
  isLoading: false,
  totalCount: 0,
  totalCredits: 0,
  totalPrice: 0,
  hasDuplicateCourseNames: false,
  duplicateCourseNames: new Set(),
  hasEnrolledConflict: false,
  enrolledConflictMessage: null,
  isInCart: () => false,
  isEnrolled: () => false,
  enrolledCourseIds: new Set(),
  enrolledCourseNames: new Set(),
  enrolledItems: [],
  refetchEnrolledCourses: async () => {},
  addToCart: async () => false,
  removeFromCart: async () => false,
  clearCart: async () => {},
  toasts: [],
  removeToast: () => {},
  showToast: () => {},
  isLoginModalOpen: false,
  setIsLoginModalOpen: () => {},
})

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)

  // 결제완료(paid)된 주문에 포함된 과목 목록 (과목 ID 및 교과목명 Set, 상세 리스트)
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<number>>(new Set())
  const [enrolledCourseNames, setEnrolledCourseNames] = useState<Set<string>>(new Set())
  const [enrolledItems, setEnrolledItems] = useState<EnrolledCourseItem[]>([])

  // 결제 완료된 과목 조회 함수
  const refetchEnrolledCourses = async () => {
    if (!user) {
      setEnrolledCourseIds(new Set())
      setEnrolledCourseNames(new Set())
      setEnrolledItems([])
      return
    }

    try {
      const res = await fetch(`/api/orders/enrolled?userId=${user.id}`)
      if (!res.ok) return
      const data = await res.json()
      setEnrolledCourseIds(new Set(data.courseIds || []))
      setEnrolledCourseNames(new Set(data.courseNames || []))
      setEnrolledItems(data.enrolledItems || [])
    } catch (err) {
      console.error('Failed to load enrolled courses:', err)
    }
  }

  // 로그인 상태 변화 시 결제 완료 목록 로드
  useEffect(() => {
    if (user) {
      refetchEnrolledCourses()
    } else {
      setEnrolledCourseIds(new Set())
      setEnrolledCourseNames(new Set())
      setEnrolledItems([])
    }
  }, [user])

  // 특정 과목이 이미 결제 완료(수강신청 완료)되었는지 검사하는 헬퍼
  const isEnrolled = (course: Course): boolean => {
    if (!user) return false
    if (enrolledCourseIds.has(course.순번)) return true
    const cleanName = course.교과목명?.trim()
    if (cleanName && enrolledCourseNames.has(cleanName)) return true
    return false
  }

  // 토스트 메시지 띄우기 함수
  const showToast = (message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, message, type }])

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  // 1. 유저 로그인 시 장바구니 목록 로드, 로그아웃 시 비우기
  useEffect(() => {
    if (!user) {
      setCartItems([])
      return
    }

    let isCancelled = false
    setIsLoading(true)

    async function loadCart() {
      try {
        const res = await fetch(`/api/cart?userId=${user!.id}`)
        if (!res.ok) throw new Error('Failed to load cart')
        const data = await res.json()
        if (!isCancelled) {
          setCartItems(data.items || [])
        }
      } catch (err) {
        console.error('Cart load error:', err)
      } finally {
        if (!isCancelled) setIsLoading(false)
      }
    }

    loadCart()

    return () => {
      isCancelled = true
    }
  }, [user])

  // 장바구니 담김 여부 확인
  const isInCart = (courseId: number): boolean => {
    return cartItems.some((item) => item.courseId === courseId)
  }

  // 2. 장바구니에 교과목 담기
  const addToCart = async (course: Course): Promise<boolean> => {
    // 비로그인 상태인 경우 로그인 팝업 띄우기
    if (!user) {
      setIsLoginModalOpen(true)
      showToast('로그인이 필요한 서비스입니다.', 'info')
      return false
    }

    // 이미 수강 신청(결제완료)된 과목(같은 교과목명 포함)인 경우 담기 차단
    if (isEnrolled(course)) {
      showToast('이미 수강 신청한 교과목입니다.', 'warning')
      return false
    }

    // 동일 강좌(순번)가 이미 담겨 있는 경우
    if (isInCart(course.순번)) {
      showToast(`'${course.교과목명}'은(는) 이미 장바구니에 담겨 있습니다.`, 'info')
      return false
    }

    // 동일 교과목명(분반만 다른 경우) 중복 담기 방지
    const cleanNewName = course.교과목명?.trim()
    const duplicateNameItem = cartItems.find(
      (item) => item.course.교과목명?.trim() === cleanNewName
    )
    if (duplicateNameItem) {
      showToast('이미 같은 교과목(다른 분반)이 담겨 있습니다.', 'warning')
      return false
    }

    // 1. 이미 수강 신청(결제완료)된 과목과 시간표 충돌 검사
    const newSchedule = course['시간표(시간)'] || course['시간표(교시)']
    for (const enrolled of enrolledItems) {
      const conflictDetail = checkScheduleConflict(enrolled.schedule, newSchedule)
      if (conflictDetail) {
        showToast(
          `시간표 충돌! 이미 수강 신청한 '${enrolled.courseName}'과 ${conflictDetail}에 시간이 겹칩니다.`,
          'warning'
        )
        return false
      }
    }

    // 2. 장바구니 내 다른 과목들과의 시간표 충돌 검사
    for (const item of cartItems) {
      const existingSchedule = item.course['시간표(시간)'] || item.course['시간표(교시)']
      const conflictDetail = checkScheduleConflict(existingSchedule, newSchedule)
      if (conflictDetail) {
        showToast(
          `시간표 충돌! '${item.course.교과목명}'과 ${conflictDetail}에 시간이 겹칩니다.`,
          'warning'
        )
        return false
      }
    }

    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          courseId: course.순번,
        }),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || 'Failed to add item')
      }

      const data = await res.json()
      setCartItems((prev) => [...prev, data.item])
      showToast(`'${course.교과목명}'을(를) 장바구니에 담았습니다.`, 'success')
      return true
    } catch (err: any) {
      console.error('Add to cart error:', err)
      showToast('장바구니 담기에 실패했습니다.', 'error')
      return false
    }
  }

  // 3. 장바구니에서 교과목 삭제
  const removeFromCart = async (courseId: number): Promise<boolean> => {
    if (!user) return false

    const targetItem = cartItems.find((item) => item.courseId === courseId)
    const courseTitle = targetItem?.course?.교과목명 || '교과목'

    try {
      const res = await fetch(`/api/cart?userId=${user.id}&courseId=${courseId}`, {
        method: 'DELETE',
      })

      if (!res.ok) throw new Error('Failed to remove item')

      setCartItems((prev) => prev.filter((item) => item.courseId !== courseId))
      showToast(`'${courseTitle}'을(를) 장바구니에서 제외했습니다.`, 'info')
      return true
    } catch (err) {
      console.error('Remove from cart error:', err)
      showToast('장바구니 제외에 실패했습니다.', 'error')
      return false
    }
  }

  // 4. 장바구니 전체 비우기
  const clearCart = async () => {
    if (!user) return

    try {
      const res = await fetch(`/api/cart?userId=${user.id}&clearAll=true`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to clear cart')

      setCartItems([])
      showToast('장바구니를 모두 비웠습니다.', 'info')
    } catch (err) {
      console.error('Clear cart error:', err)
      showToast('장바구니 비우기에 실패했습니다.', 'error')
    }
  }

  // 중복된 교과목명 집합 계산 (같은 교과목명이 2개 이상 존재하는 경우)
  const duplicateCourseNames = useMemo(() => {
    const counts = new Map<string, number>()
    cartItems.forEach((item) => {
      const name = item.course.교과목명?.trim()
      if (name) {
        counts.set(name, (counts.get(name) || 0) + 1)
      }
    })

    const duplicates = new Set<string>()
    counts.forEach((count, name) => {
      if (count > 1) {
        duplicates.add(name)
      }
    })
    return duplicates
  }, [cartItems])

  const hasDuplicateCourseNames = duplicateCourseNames.size > 0

  // 장바구니 항목과 이미 결제완료된 수강신청 항목 간의 시간표 충돌 검사
  const enrolledConflictMessage = useMemo(() => {
    if (cartItems.length === 0 || enrolledItems.length === 0) return null

    for (const item of cartItems) {
      const cartSchedule = item.course['시간표(시간)'] || item.course['시간표(교시)']
      for (const enrolled of enrolledItems) {
        const conflictDetail = checkScheduleConflict(enrolled.schedule, cartSchedule)
        if (conflictDetail) {
          return `'${item.course.교과목명}' 과목이 이미 수강 신청된 '${enrolled.courseName}' 과목과 ${conflictDetail}에 시간이 겹칩니다.`
        }
      }
    }
    return null
  }, [cartItems, enrolledItems])

  const hasEnrolledConflict = enrolledConflictMessage !== null

  // 통계 계산
  const totalCount = cartItems.length

  const totalCredits = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + (Number(item.course.학점) || 0), 0)
  }, [cartItems])

  const totalPrice = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + (Number(item.course.수강가격) || 0), 0)
  }, [cartItems])

  return (
    <CartContext.Provider
      value={{
        cartItems,
        isLoading,
        totalCount,
        totalCredits,
        totalPrice,
        hasDuplicateCourseNames,
        duplicateCourseNames,
        hasEnrolledConflict,
        enrolledConflictMessage,
        isInCart,
        isEnrolled,
        enrolledCourseIds,
        enrolledCourseNames,
        enrolledItems,
        refetchEnrolledCourses,
        addToCart,
        removeFromCart,
        clearCart,
        toasts,
        removeToast,
        showToast,
        isLoginModalOpen,
        setIsLoginModalOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
