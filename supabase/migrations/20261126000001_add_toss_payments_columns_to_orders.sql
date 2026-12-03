-- ==============================================================================
-- Migration: Add Toss Payments Columns to Orders Table
-- File: 20261126000001_add_toss_payments_columns_to_orders.sql
-- ==============================================================================
-- [토스페이먼츠 결제수단 매핑 표]
-- ------------------------------------------------------------------------------
-- | 토스 응답 method (toss_method) | 당사 payment_method | 비고                         |
-- |--------------------------------|---------------------|------------------------------|
-- | '카드' (CARD)                   | 'card'              | 신용/체크카드 결제           |
-- | '계좌이체' (TRANSFER)           | 'transfer'          | 실시간 계좌이체             |
-- | '간편결제' (EASY_PAY)           | 'easy_pay'          | 카카오페이, 네이버페이, 토스페이 등 |
-- | 기타 (가상계좌, 휴대폰 등)       | (필요 시 확장)       | 현재 card, transfer, easy_pay 유지 |
-- ------------------------------------------------------------------------------

-- 1. orders 테이블에 토스페이먼츠 연동용 신규 컬럼 추가
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS toss_order_id TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS payment_key TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS toss_method TEXT,
ADD COLUMN IF NOT EXISTS toss_raw JSONB;

-- 2. 기존 레코드의 toss_order_id를 order_no 값으로 채우기 (unique 충족)
UPDATE public.orders
SET toss_order_id = order_no
WHERE toss_order_id IS NULL;

-- 3. AGENTS.md 권한 부여 (GRANT) 규칙 준수
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orders TO anon, authenticated;

-- 4. RLS 활성화 확인 및 정책 유지 (AGENTS.md 규칙 준수)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
