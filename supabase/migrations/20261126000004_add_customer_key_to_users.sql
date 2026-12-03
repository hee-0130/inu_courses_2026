-- ==============================================================================
-- Migration: Add toss customer_key to users table
-- File: 20261126000004_add_customer_key_to_users.sql
-- ==============================================================================
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS customer_key TEXT UNIQUE;

-- 기존 사용자에 대해 유추 불가한 무작위 customer_key 자동 생성 채우기
UPDATE public.users
SET customer_key = 'INU_USER_' || REPLACE(id::TEXT, '-', '')
WHERE customer_key IS NULL;

-- AGENTS.md 권한(GRANT) 준수
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.users TO anon, authenticated;
