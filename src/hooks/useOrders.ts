'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'

export interface OrderItem {
  id: string
  order_id: string
  course_id: number
  course_name: string
  professor?: string | null
  schedule?: string | null
  credits: number
  price: number
}

export interface Order {
  id: string
  user_id: string
  order_no: string
  total_credits: number
  total_price: number
  status: 'pending' | 'paid' | 'cancelled'
  payment_method?: 'card' | 'transfer' | 'easy_pay' | null
  toss_order_id?: string | null
  payment_key?: string | null
  approved_at?: string | null
  toss_method?: string | null
  created_at: string
  paid_at?: string | null
  cancelled_at?: string | null
  cancel_reason?: string | null
  items: OrderItem[]
}

export type OrderStatusFilter = 'all' | 'paid' | 'cancelled'
export type OrderPeriodFilter = '1m' | '3m' | 'all'

interface UseOrdersOptions {
  enabled?: boolean
}

export function useOrders(options: UseOrdersOptions = {}) {
  const { enabled = true } = options
  const { user } = useAuth()

  const [orders, setOrders] = useState<Order[]>([])
  const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0)
  const [filteredCount, setFilteredCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false)
  const [hasMore, setHasMore] = useState<boolean>(false)

  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all')
  const [periodFilter, setPeriodFilter] = useState<OrderPeriodFilter>('all')

  const offsetRef = useRef<number>(0)
  const LIMIT = 10

  // 1. 초기/필터 변경 시 주문 목록 조회 (처음 10개)
  const fetchOrders = useCallback(
    async (isLoadMore: boolean = false) => {
      if (!user || !enabled) return

      try {
        if (isLoadMore) {
          setIsLoadingMore(true)
        } else {
          setIsLoading(true)
          offsetRef.current = 0
        }

        const currentOffset = isLoadMore ? offsetRef.current : 0
        const queryParams = new URLSearchParams({
          userId: user.id,
          status: statusFilter,
          period: periodFilter,
          offset: String(currentOffset),
          limit: String(LIMIT),
        })

        const res = await fetch(`/api/orders?${queryParams.toString()}`)
        if (!res.ok) throw new Error('주문 내역 조회 실패')
        const data = await res.json()

        if (isLoadMore) {
          setOrders((prev) => [...prev, ...(data.orders || [])])
          offsetRef.current += (data.orders || []).length
        } else {
          setOrders(data.orders || [])
          offsetRef.current = (data.orders || []).length
        }

        setTotalOrdersCount(data.totalCount ?? 0)
        setFilteredCount(data.filteredCount ?? 0)
        setHasMore(data.hasMore ?? false)
      } catch (err) {
        console.error('Failed to fetch orders:', err)
      } finally {
        setIsLoading(false)
        setIsLoadingMore(false)
      }
    },
    [user, enabled, statusFilter, periodFilter]
  )

  // 필터 변경 시 새로고침
  useEffect(() => {
    if (enabled && user) {
      fetchOrders(false)
    }
  }, [enabled, user, statusFilter, periodFilter, fetchOrders])

  // 다음 10개 더 불러오기
  const loadMore = useCallback(() => {
    if (!isLoading && !isLoadingMore && hasMore) {
      fetchOrders(true)
    }
  }, [isLoading, isLoadingMore, hasMore, fetchOrders])

  return {
    orders,
    totalOrdersCount,
    filteredCount,
    isLoading,
    isLoadingMore,
    hasMore,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    loadMore,
    refetch: () => fetchOrders(false),
  }
}
