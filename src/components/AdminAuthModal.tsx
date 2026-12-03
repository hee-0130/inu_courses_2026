'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { X, Lock, KeyRound, Loader2, AlertCircle } from 'lucide-react'

interface AdminAuthModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const MAX_FAIL_COUNT = 5
const LOCKOUT_DURATION_MS = 60 * 1000 // 1분 (60초)

export default function AdminAuthModal({
  isOpen,
  onClose,
  onSuccess,
}: AdminAuthModalProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [password, setPassword] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [failCount, setFailCount] = useState(0)
  const [lockedUntil, setLockedUntil] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  // 1분 카운트다운 타이머 관리
  useEffect(() => {
    if (!lockedUntil) {
      setRemainingSeconds(0)
      return
    }

    const updateCountdown = () => {
      const diff = Math.ceil((lockedUntil - Date.now()) / 1000)
      if (diff <= 0) {
        setLockedUntil(null)
        setFailCount(0)
        setErrorMsg('')
        setRemainingSeconds(0)
      } else {
        setRemainingSeconds(diff)
      }
    }

    updateCountdown()
    const timer = setInterval(updateCountdown, 1000)
    return () => clearInterval(timer)
  }, [lockedUntil])

  // 모달 열릴 때 초기화 및 배경 스크롤/상호작용 완전 차단
  useEffect(() => {
    if (isOpen) {
      setPassword('')
      if (!lockedUntil) {
        setErrorMsg('')
      }
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, lockedUntil])

  // ESC 키 닫기
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !mounted) return null

  const isLocked = !!lockedUntil && remainingSeconds > 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLocked) return

    if (!password.trim()) {
      setErrorMsg('비밀번호를 입력해 주세요.')
      return
    }

    setIsLoading(true)
    setErrorMsg('')

    try {
      // POST /api/admin/login 호출
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: password.trim() }),
      })

      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        // 성공 시 초기화 및 모달 닫기 -> /admin 페이지로 이동
        setFailCount(0)
        setLockedUntil(null)
        if (onSuccess) onSuccess()
        onClose()
        router.push('/admin')
      } else {
        // 실패 처리 및 실패 카운트 증가
        const newFailCount = failCount + 1
        setFailCount(newFailCount)

        if (newFailCount >= MAX_FAIL_COUNT) {
          const lockTime = Date.now() + LOCKOUT_DURATION_MS
          setLockedUntil(lockTime)
          setErrorMsg('비밀번호를 5회 연속 잘못 입력하셨습니다. 1분간 입력을 제한합니다.')
        } else {
          setErrorMsg(data.error || '비밀번호가 올바르지 않습니다.')
        }
      }
    } catch {
      const newFailCount = failCount + 1
      setFailCount(newFailCount)
      if (newFailCount >= MAX_FAIL_COUNT) {
        setLockedUntil(Date.now() + LOCKOUT_DURATION_MS)
        setErrorMsg('비밀번호를 5회 연속 잘못 입력하셨습니다. 1분간 입력을 제한합니다.')
      } else {
        setErrorMsg('비밀번호가 올바르지 않습니다.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm bg-[#141416] text-zinc-100 rounded-3xl border border-zinc-800/90 shadow-2xl p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* 상단 헤더 */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <h3 className="text-sm font-bold text-zinc-100 tracking-tight">
              관리자 인증
            </h3>
            <span className="text-[11px] text-zinc-500">
              관리자 모드 접근을 위해 비밀번호를 입력하세요.
            </span>
          </div>
        </div>

        {/* 입력 폼 */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">
                관리자 비밀번호
              </label>
              {failCount > 0 && !isLocked && (
                <span className="text-[10px] text-zinc-500">
                  실패 횟수: {failCount}/{MAX_FAIL_COUNT}
                </span>
              )}
            </div>

            <div className="relative">
              <input
                type="password"
                value={password}
                disabled={isLocked || isLoading}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (!isLocked) setErrorMsg('')
                }}
                placeholder={isLocked ? `1분 잠금 중 (${remainingSeconds}초)` : '비밀번호 입력'}
                autoFocus
                className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-400 focus:border-zinc-400 transition-all font-mono disabled:opacity-40 disabled:cursor-not-allowed"
              />
              <KeyRound className="w-3.5 h-3.5 text-zinc-500 absolute right-3.5 top-3" />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-1.5 pt-0.5 text-[11px] text-rose-400 font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-800 hover:bg-zinc-800 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isLocked || isLoading}
              className="px-5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>확인 중...</span>
                </>
              ) : isLocked ? (
                <span>입력 제한 ({remainingSeconds}s)</span>
              ) : (
                <span>확인</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
