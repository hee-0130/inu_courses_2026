'use client'

import React, { useEffect } from 'react'
import { Course } from '@/types/course'
import { X, Check, ShoppingCart, Calendar } from 'lucide-react'
import { useCart } from '@/context/CartContext'
import TimetablePreviewPopover from './TimetablePreviewPopover'

interface CourseDetailModalProps {
  course: Course | null
  isOpen: boolean
  onClose: () => void
}

export default function CourseDetailModal({
  course,
  isOpen,
  onClose,
}: CourseDetailModalProps) {
  const { isInCart, isEnrolled, addToCart, removeFromCart } = useCart()
  const inCart = course ? isInCart(course.순번) : false
  const enrolled = course ? isEnrolled(course) : false

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen || !course) return null

  const handleCartToggle = async () => {
    if (enrolled) return
    if (inCart) {
      await removeFromCart(course.순번)
    } else {
      await addToCart(course)
    }
  }

  const detailFields: { label: string; value: React.ReactNode; fullWidth?: boolean }[] = [
    { label: '이수구분', value: course.이수구분 || '-' },
    { label: '이수영역', value: course.이수영역 || '-' },
    { label: '학수번호', value: course.학수번호 || '-' },
    { label: '교과목명', value: course.교과목명 || '-', fullWidth: true },
    { label: '교과목명(영문)', value: course['교과목명(영문)'] || '-', fullWidth: true },
    { label: '담당교수', value: course.담당교수 ? `${course.담당교수} 교수` : '-' },
    { label: '강의실', value: course.강의실 || '-' },
    { label: '교시유형', value: course.교시유형 || '-' },
    { label: '학점', value: course.학점 !== undefined && course.학점 !== null ? `${course.학점}학점` : '-' },
    { label: '시수', value: course.시수 !== undefined && course.시수 !== null ? `${course.시수}시간` : '-' },
    { label: '이론', value: course.이론 !== undefined && course.이론 !== null ? `${course.이론}시간` : '-' },
    { label: '실습', value: course.실습 !== undefined && course.실습 !== null ? `${course.실습}시간` : '-' },
    { label: '단가', value: course.단가 ? `${course.단가.toLocaleString()}원` : '-' },
    {
      label: '수강가격',
      value: course.수강가격 ? (
        <span className="font-bold text-zinc-900">
          {course.수강가격.toLocaleString()}원
        </span>
      ) : (
        '-'
      ),
    },
    { label: '정원', value: course.정원 ? `${course.정원}명` : '-' },
    { label: '수업구분', value: course.수업구분 || '-' },
    { label: '수업유형', value: course.수업유형 || '-' },
    { label: '성적평가', value: course.성적평가 || '-' },
    { label: '원어강의', value: course.원어강의 || 'N' },
    {
      label: '시간표(교시)',
      value: course['시간표(교시)'] || '-',
      fullWidth: true,
    },
    {
      label: '시간표(시간)',
      value: (
        <div className="flex items-center justify-between gap-2">
          <span>{course['시간표(시간)'] || '-'}</span>
          {course['시간표(시간)'] && (
            <TimetablePreviewPopover course={course}>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-200/80 hover:bg-zinc-300 text-zinc-800 text-[10px] font-semibold transition-colors cursor-pointer">
                <Calendar className="w-3 h-3 text-zinc-600" />
                시간표에 미리 보기
              </span>
            </TimetablePreviewPopover>
          )}
        </div>
      ),
      fullWidth: true,
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-[24px] border border-zinc-200/90 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 헤더 */}
        <div className="px-6 py-5 border-b border-zinc-100 flex items-start justify-between bg-zinc-50/70">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-900 text-white">
                {course.이수구분 || '교양'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-200/80 text-zinc-700">
                {course.이수영역 || '일반'}
              </span>
              <span className="text-xs text-zinc-400 font-mono">
                #{course.학수번호}
              </span>
            </div>
            <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
              {course.교과목명 || '교과목명 없음'}
            </h2>
            {course['교과목명(영문)'] && (
              <p className="text-xs text-zinc-500 font-medium mt-0.5">
                {course['교과목명(영문)']}
              </p>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors"
            title="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 모달 바디 */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#F8F9FA] border border-zinc-100 rounded-xl p-3.5 flex flex-col">
              <span className="text-[11px] font-medium text-zinc-400">수강가격</span>
              <span className="text-lg font-bold text-zinc-900 mt-0.5">
                {course.수강가격 ? `${course.수강가격.toLocaleString()}원` : '무료 / 미정'}
              </span>
            </div>
            <div className="bg-[#F8F9FA] border border-zinc-100 rounded-xl p-3.5 flex flex-col">
              <span className="text-[11px] font-medium text-zinc-400">담당교수</span>
              <span className="text-base font-bold text-zinc-800 mt-0.5">
                {course.담당교수 ? `${course.담당교수} 교수` : '미정'}
              </span>
            </div>
            <div className="bg-[#F8F9FA] border border-zinc-100 rounded-xl p-3.5 flex flex-col">
              <span className="text-[11px] font-medium text-zinc-400">학점 / 시수</span>
              <span className="text-base font-bold text-zinc-800 mt-0.5">
                {course.학점 ?? '-'}학점 ({course.시수 ?? '-'}시간)
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
              강의 종합 상세 정보
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {detailFields.map((field) => (
                <div
                  key={field.label}
                  className={`bg-zinc-50/80 border border-zinc-200/60 rounded-xl p-3 flex flex-col justify-between ${
                    field.fullWidth ? 'sm:col-span-2' : ''
                  }`}
                >
                  <span className="text-[11px] text-zinc-500 font-medium mb-1">
                    {field.label}
                  </span>
                  <span className="text-zinc-800 font-semibold break-words">
                    {field.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 모달 풋터: 장바구니 담기 토글 버튼 / 신청 완료 버튼 */}
        <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
          >
            닫기
          </button>
          {enrolled ? (
            <button
              type="button"
              disabled
              className="px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 bg-zinc-200/80 text-zinc-400 border border-zinc-300 cursor-not-allowed select-none"
            >
              <Check className="w-4 h-4 text-zinc-400" />
              <span>신청 완료</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCartToggle}
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold shadow-xs flex items-center gap-2 transition-all cursor-pointer ${
                inCart
                  ? 'bg-zinc-200 hover:bg-zinc-300 text-zinc-700 border border-zinc-300'
                  : 'bg-zinc-900 hover:bg-black text-white'
              }`}
            >
              {inCart ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>담기 완료 (클릭 시 취소)</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4" />
                  <span>장바구니 담기</span>
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  )
}
