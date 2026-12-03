import React from 'react'
import CourseCard from '@/components/CourseCard'
import { getRandomGroupedCourses } from '@/lib/courses'
import { Compass, Layers, BookOpen } from 'lucide-react'

export default async function CourseListSection() {
  const { basicCourses, coreCourses, advancedCourses } = await getRandomGroupedCourses()

  return (
    <div className="flex flex-col gap-10">
      {/* 섹션 1: 학문의 기초 (4개씩 2줄 = 8개) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
              <BookOpen className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                학문의 기초
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                  기초교양
                </span>
              </h2>
              <p className="text-xs text-zinc-500">인천대학교 기초교양 추천 교과목</p>
            </div>
          </div>
          <span className="text-xs font-medium text-zinc-400">총 8개 추천</span>
        </div>

        {/* 4열 그리드 (4개씩 2줄) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {basicCourses.map((course) => (
            <CourseCard key={course.순번} course={course} />
          ))}
        </div>
      </section>

      {/* 섹션 2: 핵심교양 (4개씩 2줄 = 8개) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
              <Compass className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                핵심교양
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                  핵심교양
                </span>
              </h2>
              <p className="text-xs text-zinc-500">다양한 학문 분야의 핵심적 지식과 소양</p>
            </div>
          </div>
          <span className="text-xs font-medium text-zinc-400">총 8개 추천</span>
        </div>

        {/* 4열 그리드 (4개씩 2줄) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {coreCourses.map((course) => (
            <CourseCard key={course.순번} course={course} />
          ))}
        </div>
      </section>

      {/* 섹션 3: 심화교양 (4개씩 2줄 = 8개) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-xs">
              <Layers className="w-4 h-4 text-purple-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 tracking-tight flex items-center gap-2">
                심화교양
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/60">
                  심화교양
                </span>
              </h2>
              <p className="text-xs text-zinc-500">전문적 이해와 융합적 사고를 넓히는 교양</p>
            </div>
          </div>
          <span className="text-xs font-medium text-zinc-400">총 8개 추천</span>
        </div>

        {/* 4열 그리드 (4개씩 2줄) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {advancedCourses.map((course) => (
            <CourseCard key={course.순번} course={course} />
          ))}
        </div>
      </section>
    </div>
  )
}

export function CourseListSkeleton() {
  return (
    <div className="flex flex-col gap-10 animate-pulse">
      {[1, 2, 3].map((section) => (
        <div key={section} className="flex flex-col gap-4">
          <div className="h-10 bg-zinc-200/80 rounded-xl w-64" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
              <div key={card} className="h-64 bg-zinc-200/60 rounded-[20px]" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
