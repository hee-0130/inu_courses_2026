import { createClient as createSupabaseClient } from '@supabase/supabase-js'

/**
 * 관리자 전용 Supabase 서비스 롤 클라이언트
 * requireAdmin()으로 관리자 세션이 검증된 서버 환경(Route Handler, Server Component)에서만 사용됩니다.
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase admin configuration missing')
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
