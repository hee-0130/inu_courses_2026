'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { User, Session } from '@supabase/supabase-js'

export interface UserProfile {
  id: string
  email: string | null
  name: string | null
  avatar_url: string | null
}

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  isLoading: boolean
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  syncUserToDatabase: (currentUser: User) => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  isLoading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  syncUserToDatabase: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()

  // 세션 정보로부터 프로필 객체 생성
  const buildProfileFromUser = (currentUser: User | null): UserProfile | null => {
    if (!currentUser) return null
    return {
      id: currentUser.id,
      email: currentUser.email || null,
      name:
        currentUser.user_metadata?.full_name ||
        currentUser.user_metadata?.name ||
        currentUser.email?.split('@')[0] ||
        '사용자',
      avatar_url:
        currentUser.user_metadata?.avatar_url ||
        currentUser.user_metadata?.picture ||
        null,
    }
  }

  // Supabase Auth로 로그인된 사용자를 데이터베이스(users 테이블)에 즉시 저장/연결
  const syncUserToDatabase = async (currentUser: User) => {
    try {
      await fetch('/api/auth/sync-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: currentUser }),
      })
    } catch (e) {
      console.warn('User sync attempt note:', e)
    }
  }

  useEffect(() => {
    // 1. 초기 세션 확인 및 DB 동기화
    async function getInitialSession() {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession()

        setSession(initialSession)
        const currentUser = initialSession?.user ?? null
        setUser(currentUser)
        setProfile(buildProfileFromUser(currentUser))

        if (currentUser) {
          syncUserToDatabase(currentUser)
        }
      } catch (err) {
        console.error('Initial session fetch error:', err)
      } finally {
        setIsLoading(false)
      }
    }

    getInitialSession()

    // 2. 로그인/로그아웃 등 인증 상태 변경 리스너
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      setSession(currentSession)
      const currentUser = currentSession?.user ?? null
      setUser(currentUser)
      setProfile(buildProfileFromUser(currentUser))
      setIsLoading(false)

      // 로그인 이벤트(SIGNED_IN) 발생 시 즉시 DB로 사용자 정보 자동 연동
      if (event === 'SIGNED_IN' && currentUser) {
        await syncUserToDatabase(currentUser)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase])

  // Google OAuth 로그인
  const signInWithGoogle = async () => {
    try {
      const redirectUrl = `${window.location.origin}/auth/callback`
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      })
      if (error) {
        console.error('Google Sign-In Error:', error.message)
        alert(`로그인 오류: ${error.message}`)
      }
    } catch (err) {
      console.error('Google Sign-In Unexpected Error:', err)
    }
  }

  // 로그아웃
  const signOut = async () => {
    try {
      await supabase.auth.signOut()
      setUser(null)
      setSession(null)
      setProfile(null)
    } catch (err) {
      console.error('Sign-Out Error:', err)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isLoading,
        signInWithGoogle,
        signOut,
        syncUserToDatabase,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// 전역에서 로그인 상태를 간편하게 확인하기 위한 훅
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
