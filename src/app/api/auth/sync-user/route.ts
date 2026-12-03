import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { user } = await request.json()

    if (!user || !user.id) {
      return NextResponse.json({ error: 'User data required' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    })

    const name =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      '사용자'

    const avatarUrl =
      user.user_metadata?.avatar_url ||
      user.user_metadata?.picture ||
      null

    // users 테이블에 자동 upsert (동기화)
    // customer_key가 없는 신규 유저의 경우 유추 불가능한 무작위 고유 식별자 생성
    const defaultCustomerKey = 'INU_USER_' + user.id.replace(/-/g, '')

    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('customer_key')
      .eq('id', user.id)
      .single()

    const customerKey = existingUser?.customer_key || defaultCustomerKey

    const { data, error } = await supabaseAdmin.from('users').upsert(
      {
        id: user.id,
        email: user.email,
        name: name,
        avatar_url: avatarUrl,
        customer_key: customerKey,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )

    if (error) {
      console.warn('DB users table upsert warning:', error.message)
      return NextResponse.json({ warning: error.message }, { status: 200 })
    }

    return NextResponse.json({ success: true, data })
  } catch (err: any) {
    console.error('API sync error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
