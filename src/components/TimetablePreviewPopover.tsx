'use client'

import React, { useState, useRef, useMemo, useEffect } from 'react'
import { Course } from '@/types/course'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { parseTimetable, checkScheduleConflict } from '@/lib/timetable'
import TimetableGrid from './TimetableGrid'
import { AlertCircle, Calendar } from 'lucide-react'

interface TimetablePreviewPopoverProps {
  course: Course
  children: React.ReactNode
  className?: string
}

export default function TimetablePreviewPopover({
  course,
  children,
  className = '',
}: TimetablePreviewPopoverProps) {
  const { cartItems, enrolledItems } = useCart()
  const { user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [popoverPos, setPopoverPos] = useState<'top' | 'bottom'>('top')
  const triggerRef = useRef<HTMLDivElement>(null)

  // 현재 과목의 시간표 정보
  const courseSchedule = course['시간표(시간)'] || course['시간표(교시)']
  const parsedSlots = useMemo(() => parseTimetable(courseSchedule), [courseSchedule])
  const hasSchedule = parsedSlots.length > 0

  // 겹치는 과목 검사 (이미 결제완료된 수강신청 과목 + 현재 장바구니 과목 모두 검사)
  const conflictInfo = useMemo(() => {
    if (!user || !hasSchedule) return null

    // 1. 이미 결제완료된 수강신청 과목과의 충돌 확인
    if (enrolledItems && enrolledItems.length > 0) {
      for (const enrolled of enrolledItems) {
        if (enrolled.courseId === course.순번) continue
        const conflictDetail = checkScheduleConflict(enrolled.schedule, courseSchedule)
        if (conflictDetail) {
          return {
            conflictingCourseName: `[신청완료] ${enrolled.courseName}`,
            detail: conflictDetail,
          }
        }
      }
    }

    // 2. 장바구니 내 과목과의 충돌 확인
    if (cartItems.length > 0) {
      for (const item of cartItems) {
        if (item.courseId === course.순번) continue
        const existingSchedule = item.course['시간표(시간)'] || item.course['시간표(교시)']
        const conflictDetail = checkScheduleConflict(existingSchedule, courseSchedule)
        if (conflictDetail) {
          return {
            conflictingCourseName: item.course.교과목명,
            detail: conflictDetail,
          }
        }
      }
    }

    return null
  }, [user, cartItems, enrolledItems, course.순번, courseSchedule, hasSchedule])

  // 결제완료 과목 + 장바구니 과목 통합 리스트 (미리보기 그리드용)
  const combinedItemsForGrid = useMemo(() => {
    if (!user) return []

    const list: any[] = []

    // 1) 결제완료 과목들
    enrolledItems.forEach((enrolled) => {
      list.push({
        courseId: `enrolled-${enrolled.courseId}`,
        courseName: `${enrolled.courseName} (신청됨)`,
        professor: enrolled.professor,
        schedule: enrolled.schedule,
        credits: enrolled.credits,
        category: '신청완료',
      })
    })

    // 2) 장바구니 과목들
    cartItems.forEach((ci) => {
      list.push({
        courseId: ci.course.순번,
        courseName: ci.course.교과목명,
        professor: ci.course.담당교수,
        schedule: ci.course['시간표(시간)'] || ci.course['시간표(교시)'],
        credits: ci.course.학점,
        category: ci.course.이수영역 || ci.course.이수구분,
        rawCourse: ci.course,
      })
    })

    return list
  }, [user, enrolledItems, cartItems])

  // 화면 경계 계산 (상/하단 넘침 방지)
  const handleMouseEnter = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      // 상단 여유 공간이 360px보다 작으면 아래로 띄움
      if (rect.top < 360) {
        setPopoverPos('bottom')
      } else {
        setPopoverPos('top')
      }
    }
    setIsOpen(true)
  }

  const handleMouseLeave = () => {
    setIsOpen(false)
  }

  return (
    <div
      ref={triggerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative inline-block cursor-help ${className}`}
    >
      {children}

      {/* 미리보기 팝오버 */}
      {isOpen && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-50 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-zinc-200/95 p-3.5 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-150 ${
            popoverPos === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 팝오버 상단 타이틀 및 상태 안내 */}
          <div className="flex items-center justify-between pb-1.5 border-b border-zinc-100">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
              <Calendar className="w-3.5 h-3.5 text-zinc-600" />
              <span>시간표 미리보기</span>
            </div>
            <span className="text-[10px] font-medium text-zinc-400">
              {user ? '장바구니 기준' : '단일 과목 미리보기'}
            </span>
          </div>

          {/* 시간표 미정 과목 안내 */}
          {!hasSchedule ? (
            <div className="py-4 text-center text-xs text-zinc-500 bg-zinc-50 rounded-xl border border-zinc-100">
              시간표 정보가 없는 온라인·원격 강의입니다.
            </div>
          ) : (
            <>
              {/* 겹치는 과목 경고 메시지 */}
              {conflictInfo && (
                <div className="flex items-start gap-1.5 p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] leading-tight font-medium">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600 mt-0.5" />
                  <span>
                    <strong className="font-bold underline decoration-rose-300">
                      {conflictInfo.conflictingCourseName}
                    </strong>{' '}
                    과목과 시간이 겹칩니다 ({conflictInfo.detail})
                  </span>
                </div>
              )}

              {/* 주간 미니 그리드 (로그인 시 [기신청과목+장바구니] 위 점선 오버레이, 비로그인 시 해당 과목만) */}
              <div className="max-h-[220px] overflow-y-auto rounded-xl border border-zinc-100 p-1 bg-zinc-50/50">
                <TimetableGrid
                  items={user ? combinedItemsForGrid : []}
                  previewCourse={course}
                  isCompactPreview={true}
                />
              </div>

              {/* 하단 점선 블록 범례 안내 */}
              <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded border border-dashed border-indigo-500 bg-indigo-50 inline-block" />
                  미리보기 과목 (점선)
                </span>
                {conflictInfo ? (
                  <span className="text-rose-600 font-semibold">충돌 주의</span>
                ) : (
                  <span className="text-emerald-600 font-medium">수강 가능</span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
