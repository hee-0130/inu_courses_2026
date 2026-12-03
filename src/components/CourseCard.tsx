'use client'

import React from 'react'
import { Course } from '@/types/course'
import { ArrowUpRight, ShoppingCart, Check, Clock, User, Award, Users, BookOpen, DollarSign } from 'lucide-react'
import { useCart } from '@/context/CartContext'
import TimetablePreviewPopover from './TimetablePreviewPopover'

interface CourseCardProps {
  course: Course
  onDetailClick?: (course: Course) => void
}

export default function CourseCard({ course, onDetailClick }: CourseCardProps) {
  const { isInCart, isEnrolled, addToCart, removeFromCart } = useCart()
  const inCart = isInCart(course.순번)
  const enrolled = isEnrolled(course)

  // 시간표 포맷 정제
  const rawSchedule = course['시간표(시간)'] || course['시간표(교시)'] || '시간표 정보 없음'
  const cleanSchedule = rawSchedule.trim()

  const handleCartButtonClick = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (enrolled) return
    if (inCart) {
      await removeFromCart(course.순번)
    } else {
      await addToCart(course)
    }
  }

  return (
    <div className="bg-white border border-zinc-200/90 rounded-[20px] p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
      
      {/* 1. 카드 상단: 라벨(이수영역/이수구분) & 자세히 버튼 */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-50 border border-zinc-200/80 text-[11px] font-medium text-zinc-700">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span className="truncate max-w-[130px]">
              {course.이수영역 || course.이수구분 || '교양'}
            </span>
          </div>

          {/* 오른쪽 상단 '자세히' 버튼 */}
          <button
            type="button"
            onClick={() => onDetailClick && onDetailClick(course)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:text-zinc-950 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200/80 transition-colors cursor-pointer"
            title="상세정보 보기"
          >
            <span>자세히</span>
            <ArrowUpRight className="w-3 h-3 text-zinc-400 group-hover:text-zinc-700" />
          </button>
        </div>

        {/* 2. 교과목명 & 담당교수 */}
        <div className="mb-4">
          <span className="text-[11px] text-zinc-400 font-medium block mb-0.5">
            {course.학수번호 || '과목코드'}
          </span>
          <h3 className="text-[17px] font-bold text-zinc-900 tracking-tight leading-snug line-clamp-1 group-hover:text-black">
            {course.교과목명 || '교과목명 없음'}
          </h3>
          <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-medium text-zinc-700">
              {course.담당교수 ? `${course.담당교수} 교수` : '담당교수 미정'}
            </span>
          </p>
        </div>

        {/* 3. 상세 메트릭 박스 (수강가격 포함) */}
        <div className="bg-[#F8F9FA] rounded-xl p-3.5 flex flex-col gap-2 text-xs border border-zinc-100 mb-4">
          
          {/* 수강가격 */}
          <div className="flex items-center justify-between pb-1.5 border-b border-zinc-200/60">
            <span className="text-zinc-500 font-medium flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
              수강가격
            </span>
            <span className="font-bold text-zinc-900 text-sm">
              {course.수강가격 !== undefined && course.수강가격 !== null
                ? `${course.수강가격.toLocaleString()}원`
                : '-'}
            </span>
          </div>

          {/* 학점 */}
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-zinc-400" />
              학점
            </span>
            <span className="font-semibold text-zinc-800">
              {course.학점 !== undefined && course.학점 !== null ? `${course.학점}학점` : '-'}
            </span>
          </div>

          {/* 수강 정원 */}
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-zinc-400" />
              수강정원
            </span>
            <span className="font-semibold text-zinc-800">
              {course.정원 !== undefined && course.정원 !== null ? `${course.정원}명` : '-'}
            </span>
          </div>

          {/* 성적평가 */}
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
              성적평가
            </span>
            <span className="font-semibold text-zinc-800">
              {course.성적평가 || '상대평가'}
            </span>
          </div>

          {/* 구분선 */}
          <div className="h-[1px] bg-zinc-200/70 my-0.5" />

          {/* 시간표 */}
          <div className="flex items-start justify-between gap-2">
            <span className="text-zinc-500 flex items-center gap-1.5 shrink-0 pt-0.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              시간표
            </span>
            <TimetablePreviewPopover course={course} className="text-right">
              <span className="font-medium text-zinc-700 text-[11px] line-clamp-2 underline decoration-zinc-300 decoration-dotted underline-offset-2 hover:text-zinc-950 transition-colors">
                {cleanSchedule}
              </span>
            </TimetablePreviewPopover>
          </div>
        </div>
      </div>

      {/* 4. 카드 하단: 장바구니 담기 버튼 / 신청 완료 버튼 */}
      <div className="pt-2">
        {enrolled ? (
          <button
            type="button"
            disabled
            className="w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed select-none"
            title="이미 결제 완료된 교과목입니다"
          >
            <Check className="w-4 h-4 text-zinc-400" />
            <span>신청 완료</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCartButtonClick}
            className={`w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-xs active:scale-[0.99] cursor-pointer ${
              inCart
                ? 'bg-zinc-200 hover:bg-zinc-300/90 text-zinc-700 border border-zinc-300'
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
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>장바구니 담기</span>
              </>
            )}
          </button>
        )}
      </div>

    </div>
  )
}
