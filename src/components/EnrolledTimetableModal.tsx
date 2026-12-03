'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import { useAuth } from '@/context/AuthContext'
import TimetableGrid from '@/components/TimetableGrid'
import { Course } from '@/types/course'
import {
  X,
  Calendar,
  Sparkles,
  BookOpen,
  CheckCircle,
  Loader2,
  Printer,
  Maximize2,
} from 'lucide-react'

interface EnrolledTimetableModalProps {
  isOpen: boolean
  onClose: () => void
  onCourseClick?: (course: Course) => void
}

export default function EnrolledTimetableModal({
  isOpen,
  onClose,
  onCourseClick,
}: EnrolledTimetableModalProps) {
  const { user } = useAuth()
  const [enrolledItems, setEnrolledItems] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!isOpen || !user) return

    let isCancelled = false
    async function loadEnrolledSchedule() {
      try {
        setIsLoading(true)
        const res = await fetch(`/api/orders/enrolled?userId=${user!.id}`)
        if (!res.ok) return
        const data = await res.json()
        if (!isCancelled) {
          setEnrolledItems(data.enrolledItems || [])
        }
      } catch (err) {
        console.error('Failed to load enrolled schedule:', err)
      } finally {
        if (!isCancelled) setIsLoading(false)
      }
    }

    loadEnrolledSchedule()

    return () => {
      isCancelled = true
    }
  }, [isOpen, user])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  // 총 학점 계산
  const totalCredits = enrolledItems.reduce(
    (acc, item) => acc + (Number(item.credits) || 0),
    0
  )

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 select-none print:p-0 print:bg-white print:fixed print:inset-0">
      <div
        className="relative w-full max-w-4xl bg-white rounded-3xl border border-zinc-200/90 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150 print:max-w-full print:border-none print:shadow-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 헤더 */}
        <div className="px-6 py-4 border-b border-zinc-100 bg-zinc-50/80 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-zinc-900 tracking-tight">
                  내 최종 수강신청 시간표
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[11px] font-bold">
                  확정 {enrolledItems.length}과목 ({totalCredits}학점)
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                결제 완료된 모든 수강신청 교과목의 주간 종합 시간표입니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
              title="시간표 인쇄"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>인쇄</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 인쇄 전용 헤더 (화면에서는 숨김) */}
        <div className="hidden print:flex flex-col items-center justify-center text-center p-6 border-b border-zinc-200">
          <h2 className="text-xl font-bold text-zinc-900">
            인천대학교 2026학년도 수강신청 최종 시간표
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            신청 과목: {enrolledItems.length}과목 | 총 신청 학점: {totalCredits}학점
          </p>
        </div>

        {/* 모달 바디 (시간표 그리드) */}
        <div className="p-6 overflow-y-auto">
          {isLoading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
              <span className="text-xs font-semibold text-zinc-400">
                시간표 데이터를 불러오는 중...
              </span>
            </div>
          ) : enrolledItems.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <div className="relative w-24 h-24 mb-3 flex items-center justify-center">
                <div className="absolute inset-0 bg-blue-50/70 rounded-full scale-105" />
                <Image
                  src="/Mascot.jpg"
                  alt="INU 마스코트"
                  width={84}
                  height={84}
                  className="object-contain relative z-10 opacity-80"
                />
              </div>
              <h4 className="text-sm font-bold text-zinc-800 tracking-tight mb-1">
                신청 완료된 교과목이 없습니다
              </h4>
              <p className="text-xs text-zinc-400 max-w-xs">
                장바구니에서 원하는 과목을 결제하시면 최종 수강신청 시간표가 자동으로 완성됩니다.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <TimetableGrid
                items={enrolledItems.map((item) => ({
                  courseId: item.courseId,
                  courseName: item.courseName,
                  professor: item.professor,
                  schedule: item.schedule,
                  credits: item.credits,
                }))}
                isExpandedDialog={true}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
