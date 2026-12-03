'use client'

import React, { useState, useMemo } from 'react'
import {
  TrendingUp,
  CreditCard,
  Award,
  Layers,
  Calendar,
  CheckCircle2,
  XCircle,
  Users,
  ArrowUpRight
} from 'lucide-react'

export interface DailyStat {
  date: string
  paid_count: number
  paid_amount: number
}

export interface PaymentMethodStat {
  method: string
  count: number
  total_amount: number
}

export interface PopularCourseStat {
  course_id: number
  course_name: string
  professor: string
  cart_count: number
  paid_count: number
  total_revenue: number
}

export interface CategoryStat {
  category: string
  sub_category: string
  paid_count: number
  total_amount: number
}

export interface AdminStatsData {
  total_user_count: number
  total_paid_count: number
  total_paid_amount: number
  total_cancelled_count: number
  today_paid_count: number
  today_paid_amount: number
  today_cancelled_count: number
  daily_stats: DailyStat[]
  payment_method_stats: PaymentMethodStat[]
  popular_courses: PopularCourseStat[]
  category_stats: CategoryStat[]
}

interface AdminStatsClientProps {
  initialData: AdminStatsData
}

export default function AdminStatsClient({ initialData }: AdminStatsClientProps) {
  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('7d')
  const [metricType, setMetricType] = useState<'amount' | 'count'>('amount')

  // 일별 데이터 필터링 (7일, 30일, 전체)
  const filteredDailyStats = useMemo(() => {
    const list = [...(initialData.daily_stats || [])]
    if (period === 'all') return list

    const days = period === '7d' ? 7 : 30
    const now = new Date()
    const targetDate = new Date(now)
    targetDate.setDate(targetDate.getDate() - days)
    const targetIso = targetDate.toISOString().slice(0, 10)

    return list.filter((item) => item.date >= targetIso)
  }, [initialData.daily_stats, period])

  // 선 그래프 계산
  const maxMetricValue = useMemo(() => {
    if (filteredDailyStats.length === 0) return 1
    return Math.max(
      ...filteredDailyStats.map((d) =>
        metricType === 'amount' ? d.paid_amount : d.paid_count
      ),
      1
    )
  }, [filteredDailyStats, metricType])

  // 결제수단 전체 수량 합계 (비율 계산용)
  const totalMethodCount = useMemo(() => {
    return (initialData.payment_method_stats || []).reduce(
      (acc, cur) => acc + cur.count,
      0
    )
  }, [initialData.payment_method_stats])

  return (
    <div className="flex flex-col gap-6">
      {/* 1. 상단 통계 개요 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">총 결제금액</span>
            <span className="text-2xl font-bold font-mono text-zinc-100 tracking-tight">
              {Number(initialData.total_paid_amount || 0).toLocaleString()}원
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">결제완료 주문</span>
            <span className="text-2xl font-bold font-mono text-emerald-400 tracking-tight">
              {Number(initialData.total_paid_count || 0).toLocaleString()}건
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">오늘 결제액</span>
            <span className="text-2xl font-bold font-mono text-zinc-200 tracking-tight">
              {Number(initialData.today_paid_amount || 0).toLocaleString()}원
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-3xl border border-zinc-800/90 shadow-xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-zinc-400 font-medium mb-1">취소 주문 건수</span>
            <span className="text-2xl font-bold font-mono text-zinc-400 tracking-tight">
              {Number(initialData.total_cancelled_count || 0).toLocaleString()}건
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. 일별 결제 건수 및 결제금액 선 그래프 (흑백 모던 컨셉 SVG) */}
      <div className="p-6 rounded-3xl bg-[#141416] border border-zinc-800/90 shadow-xl flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-white">일별 결제 트렌드</h3>
          </div>

          <div className="flex items-center gap-2">
            {/* 금액 / 건수 전환 버튼 */}
            <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setMetricType('amount')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  metricType === 'amount'
                    ? 'bg-zinc-800 text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                결제금액
              </button>
              <button
                type="button"
                onClick={() => setMetricType('count')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  metricType === 'count'
                    ? 'bg-zinc-800 text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                결제건수
              </button>
            </div>

            {/* 기간 필터 버튼 */}
            <div className="flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
              {(
                [
                  { label: '최근 7일', val: '7d' },
                  { label: '최근 30일', val: '30d' },
                  { label: '전체', val: 'all' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.val}
                  type="button"
                  onClick={() => setPeriod(tab.val)}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    period === tab.val
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 선 그래프 차트 본체 */}
        <div className="w-full h-64 bg-zinc-900/50 rounded-2xl border border-zinc-800/80 p-4 flex flex-col justify-between">
          {filteredDailyStats.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
              해당 기간의 결제 내역이 없습니다.
            </div>
          ) : (
            <div className="relative w-full h-full flex flex-col justify-between">
              {/* 상단 최대값 힌트 */}
              <div className="text-[10px] text-zinc-500 font-mono self-end">
                최고: {maxMetricValue.toLocaleString()}
                {metricType === 'amount' ? '원' : '건'}
              </div>

              {/* SVG 라인 그래프 */}
              <div className="relative flex-1 w-full my-2">
                <svg
                  className="w-full h-full overflow-visible"
                  viewBox="0 0 1000 200"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="gradientLine" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* 배경 그리드 수평선 */}
                  <line x1="0" y1="50" x2="1000" y2="50" stroke="#27272a" strokeDasharray="4 4" />
                  <line x1="0" y1="100" x2="1000" y2="100" stroke="#27272a" strokeDasharray="4 4" />
                  <line x1="0" y1="150" x2="1000" y2="150" stroke="#27272a" strokeDasharray="4 4" />

                  {/* 영역 및 선 계산 */}
                  {(() => {
                    const count = filteredDailyStats.length
                    const step = count > 1 ? 1000 / (count - 1) : 500
                    const points = filteredDailyStats.map((item, idx) => {
                      const val = metricType === 'amount' ? item.paid_amount : item.paid_count
                      const y = 180 - (val / maxMetricValue) * 160
                      const x = count > 1 ? idx * step : 500
                      return `${x},${y}`
                    })

                    const areaPoints = `0,200 ${points.join(' ')} 1000,200`

                    return (
                      <>
                        <polygon points={areaPoints} fill="url(#gradientLine)" />
                        <polyline
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={points.join(' ')}
                        />
                        {/* 데이터 포인트 동그라미 */}
                        {filteredDailyStats.map((item, idx) => {
                          const val = metricType === 'amount' ? item.paid_amount : item.paid_count
                          const y = 180 - (val / maxMetricValue) * 160
                          const x = count > 1 ? idx * step : 500
                          return (
                            <circle
                              key={item.date}
                              cx={x}
                              cy={y}
                              r="4"
                              fill="#ffffff"
                              stroke="#141416"
                              strokeWidth="2"
                            />
                          )
                        })}
                      </>
                    )
                  })()}
                </svg>
              </div>

              {/* x축 날짜 라벨 */}
              <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono px-1">
                {filteredDailyStats.map((item, idx) => {
                  const shouldShow =
                    filteredDailyStats.length <= 7 ||
                    idx === 0 ||
                    idx === Math.floor(filteredDailyStats.length / 2) ||
                    idx === filteredDailyStats.length - 1
                  return shouldShow ? (
                    <span key={item.date}>{item.date.slice(5)}</span>
                  ) : (
                    <span key={item.date} className="invisible">.</span>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. 하단 2단 그리드: 결제수단 비율(막대) & 학과/이수구분별 결제금액 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 결제수단 비율 막대 그래프 */}
        <div className="p-6 rounded-3xl bg-[#141416] border border-zinc-800/90 shadow-xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-zinc-300" />
              <h3 className="font-bold text-sm text-white">결제수단 비율</h3>
            </div>
            <span className="text-xs text-zinc-500 font-mono">
              총 {totalMethodCount}건
            </span>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            {(initialData.payment_method_stats || []).length === 0 ? (
              <span className="text-xs text-zinc-500 py-8 text-center">
                결제 데이터가 없습니다.
              </span>
            ) : (
              initialData.payment_method_stats.map((m) => {
                const percent =
                  totalMethodCount > 0
                    ? Math.round((m.count / totalMethodCount) * 100)
                    : 0

                return (
                  <div key={m.method} className="flex flex-col gap-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-200">{m.method}</span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-zinc-400">{m.count}건 ({percent}%)</span>
                        <span className="font-bold text-zinc-100">
                          {m.total_amount.toLocaleString()}원
                        </span>
                      </div>
                    </div>
                    {/* 진행 막대 */}
                    <div className="w-full h-2.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-white transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* 학과·이수구분별 결제 금액 합계 */}
        <div className="p-6 rounded-3xl bg-[#141416] border border-zinc-800/90 shadow-xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-zinc-300" />
              <h3 className="font-bold text-sm text-white">이수구분별 결제 현황</h3>
            </div>
            <span className="text-xs text-zinc-500 font-mono">
              카테고리 집계
            </span>
          </div>

          <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
            {(initialData.category_stats || []).length === 0 ? (
              <span className="text-xs text-zinc-500 py-8 text-center">
                이수구분별 결제 내역이 없습니다.
              </span>
            ) : (
              initialData.category_stats.map((cat, idx) => (
                <div
                  key={`${cat.category}-${cat.sub_category}-${idx}`}
                  className="p-3 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 flex items-center justify-between text-xs hover:border-zinc-700 transition-colors"
                >
                  <div className="flex flex-col">
                    <span className="font-semibold text-zinc-100">
                      {cat.category}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">
                      {cat.sub_category} • {cat.paid_count}건 결제
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-zinc-200">
                    {cat.total_amount.toLocaleString()}원
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 4. 인기 과목 상위 10개 표 */}
      <div className="p-6 rounded-3xl bg-[#141416] border border-zinc-800/90 shadow-xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-white">인기 과목 상위 10개</h3>
          </div>
          <span className="text-xs text-zinc-500 font-mono">
            장바구니 담긴 횟수 및 결제 순위
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-zinc-800/80">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800/90 bg-zinc-900/80 text-zinc-400 font-medium select-none">
                <th className="py-3 px-4 w-12 text-center">순위</th>
                <th className="py-3 px-4">과목명</th>
                <th className="py-3 px-4">담당교수</th>
                <th className="py-3 px-4 text-center">담긴 횟수</th>
                <th className="py-3 px-4 text-center">결제 횟수</th>
                <th className="py-3 px-4 text-right">총 결제금액</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
              {(initialData.popular_courses || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500">
                    인기 과목 데이터가 없습니다.
                  </td>
                </tr>
              ) : (
                initialData.popular_courses.map((c, idx) => (
                  <tr
                    key={c.course_id}
                    className="hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-zinc-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-zinc-100">
                      {c.course_name}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 font-mono text-[11px]">
                      {c.professor || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px]">
                        {c.cart_count}회
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 font-bold text-[11px]">
                        {c.paid_count}회
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-zinc-100">
                      {c.total_revenue.toLocaleString()}원
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
