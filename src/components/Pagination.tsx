'use client'

import React from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null

  // 페이지 버튼 번호 범위 계산 (최대 5개씩 노출)
  const maxButtons = 5
  let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2))
  let endPage = startPage + maxButtons - 1

  if (endPage > totalPages) {
    endPage = totalPages
    startPage = Math.max(1, endPage - maxButtons + 1)
  }

  const pageNumbers: number[] = []
  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i)
  }

  return (
    <div className="flex items-center justify-center gap-1.5 py-8 select-none">
      {/* 첫 페이지로 이동 */}
      <button
        type="button"
        onClick={() => onPageChange(1)}
        disabled={currentPage === 1}
        className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center text-zinc-600 transition-colors shadow-2xs"
        title="첫 페이지"
      >
        <ChevronsLeft className="w-4 h-4" />
      </button>

      {/* 이전 페이지 */}
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center text-zinc-600 transition-colors shadow-2xs"
        title="이전 페이지"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* 페이지 번호 목록 */}
      <div className="flex items-center gap-1 mx-1">
        {pageNumbers.map((page) => {
          const isActive = page === currentPage
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={`w-9 h-9 rounded-xl text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {page}
            </button>
          )
        })}
      </div>

      {/* 다음 페이지 */}
      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center text-zinc-600 transition-colors shadow-2xs"
        title="다음 페이지"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* 마지막 페이지로 이동 */}
      <button
        type="button"
        onClick={() => onPageChange(totalPages)}
        disabled={currentPage === totalPages}
        className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center text-zinc-600 transition-colors shadow-2xs"
        title="마지막 페이지"
      >
        <ChevronsRight className="w-4 h-4" />
      </button>
    </div>
  )
}
