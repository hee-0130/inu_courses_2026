'use client'

import React, { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import { User, LogOut, CheckCircle, ChevronDown, Receipt } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

interface UserProfileMenuProps {
  onOpenLoginModal: () => void
  onOpenOrderHistory: () => void
}

export default function UserProfileMenu({ onOpenLoginModal, onOpenOrderHistory }: UserProfileMenuProps) {
  const { user, profile, isLoading, signOut } = useAuth()
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsPopoverOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPopoverOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    }
  }, [])

  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setIsPopoverOpen(true)
  }

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setIsPopoverOpen(false)
    }, 250)
  }

  if (isLoading) {
    return (
      <div className="w-20 h-8 rounded-full bg-zinc-200/60 animate-pulse" />
    )
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenLoginModal}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-semibold text-zinc-700 hover:text-zinc-950 transition-colors shadow-2xs cursor-pointer"
      >
        <User className="w-3.5 h-3.5 text-zinc-400" />
        <span>로그인</span>
      </button>
    )
  }

  const displayName = profile?.name || user.email?.split('@')[0] || '사용자'
  const displayEmail = profile?.email || user.email || ''
  const avatarUrl = profile?.avatar_url

  return (
    <div
      ref={containerRef}
      className="relative select-none"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* 프로필 버튼 */}
      <button
        type="button"
        onClick={() => setIsPopoverOpen((prev) => !prev)}
        className={`flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-full border transition-all cursor-pointer ${
          isPopoverOpen
            ? 'bg-zinc-100 border-zinc-400 shadow-xs ring-2 ring-zinc-900/10'
            : 'bg-white hover:bg-zinc-50 border-zinc-200/90 shadow-2xs'
        }`}
        aria-expanded={isPopoverOpen}
        aria-haspopup="true"
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={displayName}
            width={28}
            height={28}
            className="w-7 h-7 rounded-full object-cover border border-zinc-200 shadow-2xs"
            unoptimized
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="text-xs font-semibold text-zinc-800 max-w-[100px] truncate">
          {displayName}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-zinc-400 transition-transform duration-200 ${
            isPopoverOpen ? 'rotate-180 text-zinc-800' : ''
          }`}
        />
      </button>

      {/* 사용자 프로필 팝오버 */}
      {isPopoverOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl border border-zinc-200/90 shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {/* 상단 프로필 정보 */}
          <div className="flex items-center gap-3 p-2 pb-3 border-b border-zinc-100">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={displayName}
                width={38}
                height={38}
                className="w-9 h-9 rounded-full object-cover border border-zinc-200 shrink-0 shadow-2xs"
                unoptimized
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-2xs">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-zinc-900 truncate">
                {displayName}
              </span>
              <span className="text-[11px] text-zinc-400 truncate">
                {displayEmail}
              </span>
            </div>
          </div>

          {/* 구글 계정 연동 뱃지 */}
          <div className="my-2 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-100/80 flex items-center gap-2">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-[11px] font-medium text-emerald-700">
              Google 계정 연동됨
            </span>
          </div>

          {/* 수강 신청 내역 메뉴 링크 (signout 위에 추가) */}
          <button
            type="button"
            onClick={() => {
              setIsPopoverOpen(false)
              onOpenOrderHistory()
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer group/history mb-1"
          >
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-zinc-400 group-hover/history:text-zinc-800 transition-colors" />
              <span>수강 신청 내역</span>
            </div>
            <span className="text-[10px] text-zinc-400 font-mono">VIEW</span>
          </button>

          {/* 로그아웃 (Sign Out) 버튼 */}
          <button
            type="button"
            onClick={async () => {
              setIsPopoverOpen(false)
              await signOut()
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50/40 hover:bg-rose-50 border border-rose-100/70 transition-colors cursor-pointer group/signout"
          >
            <div className="flex items-center gap-2">
              <LogOut className="w-4 h-4 text-rose-500 group-hover/signout:translate-x-0.5 transition-transform" />
              <span>로그아웃 (Sign Out)</span>
            </div>
            <span className="text-[10px] text-rose-400 font-mono font-medium">EXIT</span>
          </button>
        </div>
      )}
    </div>
  )
}
