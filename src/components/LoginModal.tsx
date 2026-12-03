'use client'

import React, { useEffect } from 'react'
import Image from 'next/image'
import { X, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

interface LoginModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const { signInWithGoogle } = useAuth()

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

  if (!isOpen) return null

  const handleGoogleLogin = async () => {
    await signInWithGoogle()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      {/* 팝업 컨테이너 (메인 페이지 다크/미니멀 카드 컨셉 유지) */}
      <div
        className="relative w-full max-w-[380px] bg-white rounded-[28px] border border-zinc-200/90 shadow-2xl p-6 sm:p-7 overflow-hidden flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-400 hover:text-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
          title="닫기"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 1. 상단 Mascot.jpg 마스코트 이미지 */}
        <div className="relative w-28 h-28 mb-3 flex items-center justify-center">
          <div className="absolute inset-0 bg-blue-50/60 rounded-full scale-105" />
          <Image
            src="/Mascot.jpg"
            alt="INU 마스코트"
            width={112}
            height={112}
            priority
            className="object-contain relative z-10 drop-shadow-xs"
          />
        </div>

        {/* 2. 타이틀 & 설명 (메인 디자인 타이포그래피 유지) */}
        <div className="mb-6 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 text-[11px] font-semibold mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
            인천대학교 교양 장바구니
          </div>
          <h3 className="text-xl font-bold text-zinc-900 tracking-tight">
            로그인 및 시작하기
          </h3>
          <p className="text-xs text-zinc-500 mt-1.5 max-w-[260px] leading-relaxed">
            Google 계정 하나로 별도의 회원가입 절차 없이 빠르고 안전하게 시작하세요.
          </p>
        </div>

        {/* 3. 단일 Google 로그인 버튼 */}
        <div className="w-full flex flex-col gap-3">
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full h-12 rounded-2xl bg-white hover:bg-zinc-50 text-zinc-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-3 border border-zinc-300/90 shadow-2xs hover:shadow-xs transition-all active:scale-[0.99] cursor-pointer group"
          >
            {/* 공식 Google 'G' 로고 SVG */}
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span className="text-zinc-700 font-medium group-hover:text-zinc-950">
              Google 계정으로 로그인
            </span>
          </button>
        </div>

        {/* 4. 하단 신뢰 및 보안 안내 */}
        <div className="mt-6 pt-4 border-t border-zinc-100 w-full flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>안전한 Google OAuth 2.0 인증이 제공됩니다</span>
        </div>

      </div>
    </div>
  )
}
