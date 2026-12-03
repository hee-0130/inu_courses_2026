'use client'

import React, { useMemo } from 'react'
import Image from 'next/image'
import { Course } from '@/types/course'
import { CartItem } from '@/context/CartContext'
import { parseTimetable, timeStringToMinutes, DayOfWeek, ParsedSchedule } from '@/lib/timetable'
import { Maximize2, AlertTriangle, Clock, MapPin, Sparkles, BookOpen } from 'lucide-react'

export interface TimetableCourseItem {
  courseId: number | string
  courseName?: string | null
  professor?: string | null
  schedule?: string | null
  credits?: number | null
  category?: string | null
  rawCourse?: Course
}

interface TimetableGridProps {
  cartItems?: CartItem[]
  items?: TimetableCourseItem[]
  previewCourse?: Course | null
  onCourseClick?: (course: Course) => void
  onOpenExpandDialog?: () => void
  isExpandedDialog?: boolean
  isCompactPreview?: boolean
}

interface ScheduleBlock {
  courseId: number | string
  courseName: string
  rawCourse?: Course
  slot: ParsedSchedule
  startMin: number
  endMin: number
  durationMin: number
  colorIndex: number
  hasConflict: boolean
  isPreview?: boolean
}

// 흑백/다크 모던 컨셉에 어울리는 부드럽고 세련된 옅은 파스텔 팔레트
const PASTEL_PALETTE = [
  { bg: 'bg-blue-50/90', border: 'border-blue-200', text: 'text-blue-900', sub: 'text-blue-700' },
  { bg: 'bg-emerald-50/90', border: 'border-emerald-200', text: 'text-emerald-900', sub: 'text-emerald-700' },
  { bg: 'bg-purple-50/90', border: 'border-purple-200', text: 'text-purple-900', sub: 'text-purple-700' },
  { bg: 'bg-amber-50/90', border: 'border-amber-200', text: 'text-amber-900', sub: 'text-amber-700' },
  { bg: 'bg-rose-50/90', border: 'border-rose-200', text: 'text-rose-900', sub: 'text-rose-700' },
  { bg: 'bg-indigo-50/90', border: 'border-indigo-200', text: 'text-indigo-900', sub: 'text-indigo-700' },
  { bg: 'bg-teal-50/90', border: 'border-teal-200', text: 'text-teal-900', sub: 'text-teal-700' },
  { bg: 'bg-cyan-50/90', border: 'border-cyan-200', text: 'text-cyan-900', sub: 'text-cyan-700' },
]

export default function TimetableGrid({
  cartItems,
  items,
  previewCourse,
  onCourseClick,
  onOpenExpandDialog,
  isExpandedDialog = false,
  isCompactPreview = false,
}: TimetableGridProps) {
  // 표준 목록 구성
  const standardItems: TimetableCourseItem[] = useMemo(() => {
    if (items) return items
    if (cartItems) {
      return cartItems.map((c) => ({
        courseId: c.course.순번,
        courseName: c.course.교과목명,
        professor: c.course.담당교수,
        schedule: c.course['시간표(시간)'] || c.course['시간표(교시)'],
        credits: c.course.학점,
        category: c.course.이수영역 || c.course.이수구분,
        rawCourse: c.course,
      }))
    }
    return []
  }, [cartItems, items])

  // 1. 파싱 및 블록 생성 + 시간 미정 과목 분리
  const { blocks, unscheduledCourses, days, minHour, maxHour, dayCounts, emptyDays, totalCredits } =
    useMemo(() => {
      const parsedBlocks: ScheduleBlock[] = []
      const unscheduled: TimetableCourseItem[] = []
      let creditsSum = 0

      // 기본 등록/장바구니 아이템 파싱
      standardItems.forEach((item, courseIdx) => {
        creditsSum += Number(item.credits) || 0
        const slots = parseTimetable(item.schedule)

        if (slots.length === 0) {
          unscheduled.push(item)
        } else {
          slots.forEach((slot) => {
            const sMin = timeStringToMinutes(slot.start)
            const eMin = timeStringToMinutes(slot.end)
            parsedBlocks.push({
              courseId: item.courseId,
              courseName: item.courseName || '교과목명 미정',
              rawCourse: item.rawCourse,
              slot,
              startMin: sMin,
              endMin: eMin,
              durationMin: eMin - sMin,
              colorIndex: courseIdx % PASTEL_PALETTE.length,
              hasConflict: false,
              isPreview: false,
            })
          })
        }
      })

      // 미리 보기(previewCourse)가 주어진 경우 점선 블록으로 추가
      if (previewCourse) {
        const previewSchedule = previewCourse['시간표(시간)'] || previewCourse['시간표(교시)']
        const previewSlots = parseTimetable(previewSchedule)

        previewSlots.forEach((slot) => {
          const sMin = timeStringToMinutes(slot.start)
          const eMin = timeStringToMinutes(slot.end)
          parsedBlocks.push({
            courseId: `preview-${previewCourse.순번}`,
            courseName: previewCourse.교과목명 || '교과목명 미정',
            rawCourse: previewCourse,
            slot,
            startMin: sMin,
            endMin: eMin,
            durationMin: eMin - sMin,
            colorIndex: 4, // rose tint
            hasConflict: false,
            isPreview: true,
          })
        })
      }

      // 겹침(충돌) 판별
      for (let i = 0; i < parsedBlocks.length; i++) {
        for (let j = i + 1; j < parsedBlocks.length; j++) {
          const a = parsedBlocks[i]
          const b = parsedBlocks[j]
          if (a.slot.day === b.slot.day) {
            if (a.startMin < b.endMin && a.endMin > b.startMin) {
              a.hasConflict = true
              b.hasConflict = true
            }
          }
        }
      }

      // 토요일 수업이 있는 경우 토요일 열 추가
      const hasSaturday = parsedBlocks.some((b) => b.slot.day === '토')
      const activeDays: DayOfWeek[] = hasSaturday
        ? ['월', '화', '수', '목', '금', '토']
        : ['월', '화', '수', '목', '금']

      // 시간 범위 (기본 09:00 ~ 18:00)
      let earliest = 9 * 60
      let latest = 18 * 60
      parsedBlocks.forEach((b) => {
        if (b.startMin < earliest) earliest = Math.floor(b.startMin / 60) * 60
        if (b.endMin > latest) latest = Math.ceil(b.endMin / 60) * 60
      })

      const startH = Math.floor(earliest / 60)
      const endH = Math.ceil(latest / 60)

      // 요일별 수업 수 & 공강 요일
      const counts: Record<DayOfWeek, number> = { 월: 0, 화: 0, 수: 0, 목: 0, 금: 0, 토: 0 }
      parsedBlocks
        .filter((b) => !b.isPreview)
        .forEach((b) => {
          if (counts[b.slot.day] !== undefined) {
            counts[b.slot.day] += 1
          }
        })

      const noClassDays = activeDays.filter((d) => counts[d] === 0)

      return {
        blocks: parsedBlocks,
        unscheduledCourses: unscheduled,
        days: activeDays,
        minHour: startH,
        maxHour: endH,
        dayCounts: counts,
        emptyDays: noClassDays,
        totalCredits: creditsSum,
      }
    }, [standardItems, previewCourse])

  const totalMinutes = (maxHour - minHour) * 60
  const halfHourSteps = (maxHour - minHour) * 2

  // 1시간당 픽셀 높이
  const hourHeightPx = isCompactPreview ? 32 : isExpandedDialog ? 64 : 50
  const minuteHeightPx = hourHeightPx / 60
  const hasItems = standardItems.length > 0 || previewCourse !== null

  return (
    <div className={`flex flex-col w-full ${isCompactPreview ? 'gap-2' : 'gap-5'}`}>
      {/* 콤팩트 모드가 아닐 때 상단 바 노출 */}
      {!isCompactPreview && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-800">
            <Clock className="w-4 h-4 text-zinc-500" />
            <span>주간 수업 일정표</span>
            <span className="text-[11px] font-normal text-zinc-400">
              ({minHour}:00 ~ {maxHour}:00)
            </span>
          </div>

          {!isExpandedDialog && onOpenExpandDialog && (
            <button
              type="button"
              onClick={onOpenExpandDialog}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
              title="시간표 크게 보기"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>크게 보기</span>
            </button>
          )}
        </div>
      )}

      {/* 장바구니/목록이 완전히 비어있는 경우 */}
      {!hasItems ? (
        <div className="w-full bg-[#F8F9FA] border border-zinc-200/80 rounded-2xl p-8 flex flex-col items-center justify-center text-center">
          <div className="relative w-20 h-20 mb-2 flex items-center justify-center">
            <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
            <Image
              src="/Mascot.jpg"
              alt="INU 마스코트"
              width={76}
              height={76}
              className="object-contain relative z-10 opacity-80 drop-shadow-xs"
            />
          </div>
          <h4 className="text-xs font-bold text-zinc-800 tracking-tight mb-0.5">
            등록된 교과목이 없습니다
          </h4>
          <p className="text-[11px] text-zinc-400">
            시간표가 배정된 교과목이 있으면 주간 일정표가 자동으로 표시됩니다.
          </p>
        </div>
      ) : (
        /* 주간 시간표 그리드 */
        <div className="w-full bg-white border border-zinc-200/90 rounded-2xl overflow-hidden shadow-2xs">
          {/* 요일 헤더 */}
          <div
            className={`grid border-b border-zinc-200 bg-zinc-50/80 text-zinc-700 text-center font-bold ${
              isCompactPreview ? 'text-[10px]' : 'text-xs'
            }`}
            style={{
              gridTemplateColumns: `${isCompactPreview ? '36px' : '44px'} repeat(${days.length}, minmax(0, 1fr))`,
            }}
          >
            <div className={`border-r border-zinc-200 text-zinc-400 ${isCompactPreview ? 'py-1 text-[9px]' : 'py-2 text-[11px]'}`}>
              시간
            </div>
            {days.map((day) => (
              <div
                key={day}
                className={`border-r last:border-r-0 border-zinc-200 ${isCompactPreview ? 'py-1' : 'py-2'}`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 시간표 본체 그리드 */}
          <div
            className="relative grid"
            style={{
              gridTemplateColumns: `${isCompactPreview ? '36px' : '44px'} repeat(${days.length}, minmax(0, 1fr))`,
              height: `${totalMinutes * minuteHeightPx}px`,
            }}
          >
            {/* 시간 라벨 열 */}
            <div className="relative border-r border-zinc-200 select-none bg-zinc-50/30">
              {Array.from({ length: maxHour - minHour }).map((_, idx) => {
                const hour = minHour + idx
                return (
                  <div
                    key={hour}
                    className="absolute left-0 right-0 border-b border-zinc-200/70 flex items-start justify-center font-mono"
                    style={{
                      top: `${idx * 60 * minuteHeightPx}px`,
                      height: `${60 * minuteHeightPx}px`,
                    }}
                  >
                    <span
                      className={`-translate-y-2 bg-white px-0.5 text-zinc-400 ${
                        isCompactPreview ? 'text-[8px]' : 'text-[10px]'
                      }`}
                    >
                      {String(hour).padStart(2, '0')}:00
                    </span>
                  </div>
                )
              })}
            </div>

            {/* 각 요일별 열 */}
            {days.map((day) => (
              <div key={day} className="relative border-r last:border-r-0 border-zinc-200/80">
                {/* 수평 보조선 */}
                {Array.from({ length: halfHourSteps }).map((_, stepIdx) => (
                  <div
                    key={stepIdx}
                    className={`absolute left-0 right-0 ${
                      stepIdx % 2 === 0 ? 'border-b border-zinc-200/70' : 'border-b border-zinc-100'
                    }`}
                    style={{
                      top: `${stepIdx * 30 * minuteHeightPx}px`,
                      height: `${30 * minuteHeightPx}px`,
                    }}
                  />
                ))}

                {/* 해당 요일 수업 블록들 */}
                {blocks
                  .filter((b) => b.slot.day === day)
                  .map((b, blockIdx) => {
                    const topPx = (b.startMin - minHour * 60) * minuteHeightPx
                    const heightPx = b.durationMin * minuteHeightPx
                    const color = PASTEL_PALETTE[b.colorIndex]

                    return (
                      <div
                        key={blockIdx}
                        onClick={() => {
                          if (b.rawCourse && onCourseClick) {
                            onCourseClick(b.rawCourse)
                          }
                        }}
                        className={`absolute left-0.5 right-0.5 rounded-lg transition-all overflow-hidden flex flex-col justify-between ${
                          b.rawCourse && onCourseClick ? 'cursor-pointer hover:shadow-md' : 'cursor-default'
                        } ${isCompactPreview ? 'p-1' : 'p-2'} ${
                          b.isPreview
                            ? b.hasConflict
                              ? 'bg-rose-100/90 border-2 border-dashed border-rose-500 text-rose-950 ring-2 ring-rose-400/40 z-30 animate-pulse'
                              : 'bg-indigo-100/80 border-2 border-dashed border-indigo-500 text-indigo-950 ring-2 ring-indigo-400/30 z-30'
                            : b.hasConflict
                            ? 'bg-rose-50 border border-rose-500 text-rose-950 ring-2 ring-rose-400/30 z-20'
                            : `${color.bg} ${color.border} ${color.text} border shadow-xs z-10`
                        }`}
                        style={{
                          top: `${topPx}px`,
                          height: `${Math.max(heightPx - 2, isCompactPreview ? 18 : 24)}px`,
                        }}
                        title={`${b.courseName} (${b.slot.room}) ${b.slot.start} ~ ${b.slot.end}${
                          b.isPreview ? ' [미리보기]' : ''
                        }`}
                      >
                        {/* 상단: 과목명 */}
                        <div className="flex items-start justify-between gap-1">
                          <span
                            className={`font-bold leading-tight line-clamp-1 ${
                              isCompactPreview ? 'text-[9px]' : 'text-xs'
                            }`}
                          >
                            {b.isPreview ? `[미리보기] ${b.courseName}` : b.courseName}
                          </span>
                          {b.hasConflict && (
                            <span
                              className="shrink-0 p-0.5 rounded bg-rose-500 text-white"
                              title="시간표 충돌!"
                            >
                              <AlertTriangle className={isCompactPreview ? 'w-2 h-2' : 'w-2.5 h-2.5'} />
                            </span>
                          )}
                        </div>

                        {/* 하단: 강의실/시간 (콤팩트 뷰에서는 생략 또는 단순화) */}
                        {!isCompactPreview && (
                          <div className="mt-1 flex flex-col text-[10px] opacity-85 leading-tight">
                            <span className="truncate flex items-center gap-1 font-medium">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              {b.slot.room || '강의실'}
                            </span>
                            <span className="font-mono text-[9px] mt-0.5">
                              {b.slot.start}~{b.slot.end}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 콤팩트 뷰가 아니고 일반 화면일 때 하단 요약 및 시간 미정 표시 */}
      {!isCompactPreview && hasItems && (
        <div className="flex flex-col gap-4">
          {/* 요약 메트릭 카드 */}
          <div className="bg-[#F8F9FA] rounded-2xl p-4 border border-zinc-200/70 flex flex-col gap-3 text-xs">
            <h4 className="font-bold text-zinc-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>시간표 분석 요약</span>
            </h4>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="bg-white rounded-xl p-3 border border-zinc-200/60 flex flex-col">
                <span className="text-[11px] text-zinc-400">총 신청 학점</span>
                <span className="text-base font-extrabold text-zinc-900 mt-0.5">
                  {totalCredits}학점
                </span>
              </div>

              <div className="bg-white rounded-xl p-3 border border-zinc-200/60 flex flex-col">
                <span className="text-[11px] text-zinc-400">공강 요일</span>
                <span className="text-base font-extrabold text-emerald-600 mt-0.5">
                  {emptyDays.length > 0 ? emptyDays.join(', ') + '요일' : '공강 없음'}
                </span>
              </div>
            </div>

            {/* 요일별 수업 수 */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-200/60 text-[11px]">
              <span className="text-zinc-500 font-medium">요일별 수업 수:</span>
              <div className="flex items-center gap-2 text-zinc-700 font-semibold">
                {days.map((d) => (
                  <span
                    key={d}
                    className={`px-1.5 py-0.5 rounded ${
                      dayCounts[d] > 0 ? 'bg-zinc-200 text-zinc-900' : 'text-zinc-400'
                    }`}
                  >
                    {d} {dayCounts[d]}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 시간 미정 교과목 목록 */}
          {unscheduledCourses.length > 0 && (
            <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-800 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
                  <span>시간 미정 교과목 (원격/온라인)</span>
                </span>
                <span className="text-[11px] font-semibold text-zinc-500">
                  {unscheduledCourses.length}과목
                </span>
              </div>

              <div className="divide-y divide-zinc-200/60">
                {unscheduledCourses.map((c) => (
                  <div
                    key={c.courseId}
                    onClick={() => {
                      if (c.rawCourse && onCourseClick) {
                        onCourseClick(c.rawCourse)
                      }
                    }}
                    className={`py-2 first:pt-1 last:pb-0 flex items-center justify-between px-2 rounded-lg transition-colors ${
                      c.rawCourse && onCourseClick ? 'cursor-pointer hover:bg-zinc-100/60' : ''
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="font-semibold text-zinc-900">{c.courseName}</span>
                      <span className="text-[11px] text-zinc-400">
                        {c.professor ? `${c.professor} 교수` : '담당교수 미정'} ·{' '}
                        {c.category || '온라인'}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-zinc-700">{c.credits ?? 0}학점</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
