'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

export interface AdminOrderItem {
  id: string
  course_id: number
  course_name: string
  professor?: string | null
  schedule?: string | null
  credits: number
  price: number
}

export interface AdminOrder {
  id: string
  order_no: string
  user_id: string
  user_email: string
  user_name: string
  total_credits: number
  total_price: number
  status: 'pending' | 'paid' | 'cancelled'
  payment_method?: string | null
  toss_method?: string | null
  payment_key?: string | null
  created_at: string
  paid_at?: string | null
  approved_at?: string | null
  cancelled_at?: string | null
  cancel_reason?: string | null
  items_count: number
  total_count: number
  total_sum_price: number
}

export type AdminOrderStatusFilter = 'all' | 'paid' | 'cancelled'
export type AdminOrderPeriodFilter = '1m' | '3m' | 'all'

export function useAdminOrders() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalSumPrice, setTotalSumPrice] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false)
  const [hasMore, setHasMore] = useState<boolean>(false)

  const [statusFilter, setStatusFilter] = useState<AdminOrderStatusFilter>('all')
  const [periodFilter, setPeriodFilter] = useState<AdminOrderPeriodFilter>('all')

  const offsetRef = useRef<number>(0)
  const LIMIT = 10

  const fetchOrders = useCallback(
    async (isLoadMore: boolean = false) => {
      try {
        if (isLoadMore) {
          setIsLoadingMore(true)
        } else {
          setIsLoading(true)
          offsetRef.current = 0
        }

        const currentOffset = isLoadMore ? offsetRef.current : 0
        const queryParams = new URLSearchParams({
          status: statusFilter,
          period: periodFilter,
          offset: String(currentOffset),
          limit: String(LIMIT),
        })

        const res = await fetch(`/api/admin/orders?${queryParams.toString()}`)
        if (!res.ok) throw new Error('주문 내역 조회 실패')
        const data = await res.json()

        const newOrders = data.orders || []

        if (isLoadMore) {
          setOrders((prev) => [...prev, ...newOrders])
          offsetRef.current += newOrders.length
        } else {
          setOrders(newOrders)
          offsetRef.current = newOrders.length
        }

        setTotalCount(data.totalCount ?? 0)
        setTotalSumPrice(data.totalSumPrice ?? 0)
        setHasMore(data.hasMore ?? false)
      } catch (err) {
        console.error('Failed to fetch admin orders:', err)
      } finally {
        setIsLoading(false)
        setIsLoadingMore(false)
      }
    },
    [statusFilter, periodFilter]
  )

  useEffect(() => {
    fetchOrders(false)
  }, [fetchOrders])

  const loadMore = useCallback(() => {
    if (isLoading || isLoadingMore || !hasMore) return
    fetchOrders(true)
  }, [fetchOrders, isLoading, isLoadingMore, hasMore])

  const refetch = useCallback(() => {
    fetchOrders(false)
  }, [fetchOrders])

  return {
    orders,
    totalCount,
    totalSumPrice,
    isLoading,
    isLoadingMore,
    hasMore,
    statusFilter,
    setStatusFilter,
    periodFilter,
    setPeriodFilter,
    loadMore,
    refetch,
  }
}
