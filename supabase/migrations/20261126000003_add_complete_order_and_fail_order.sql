-- ==============================================================================
-- Migration: Add complete_order and fail_order RPC functions for Toss Payments
-- File: 20261126000003_add_complete_order_and_fail_order.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. complete_order(p_order_id, p_payment_key, p_amount, p_method)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_order(
  p_order_id UUID,
  p_payment_key TEXT,
  p_amount INT4,
  p_method TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID;
  v_order RECORD;
  v_mapped_payment_method TEXT;
BEGIN
  -- 1) 사용자 인증 확인
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '인증되지 않은 사용자입니다.';
  END IF;

  -- 2) 주문 정보 조회 (FOR UPDATE 락으로 동시 처리 방지)
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '해당 주문을 찾을 수 없습니다: %', p_order_id;
  END IF;

  -- 3) 본인 주문 여부 확인
  IF v_order.user_id <> v_user_id THEN
    RAISE EXCEPTION '본인의 주문만 결제 완료 처리할 수 있습니다.';
  END IF;

  -- 4) 멱등성 보장: 이미 'paid' 상태인 경우 중복 처리 없이 기존 주문 정보 반환
  IF v_order.status = 'paid' THEN
    RETURN jsonb_build_object(
      'order_id', v_order.id,
      'order_no', v_order.order_no,
      'total_price', v_order.total_price,
      'status', 'paid',
      'payment_key', v_order.payment_key,
      'message', '이미 결제 완료된 주문입니다.'
    );
  END IF;

  -- 5) 상태가 'pending'인지 검증
  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION '결제 대기(pending) 상태의 주문만 결제 완료할 수 있습니다. 현재 상태: %', v_order.status;
  END IF;

  -- 6) 결제 금액 무결성 검증 (위변조 방지)
  IF v_order.total_price <> p_amount THEN
    RAISE EXCEPTION '주문 금액(%원)과 결제 요청 금액(%원)이 일치하지 않습니다.', v_order.total_price, p_amount;
  END IF;

  -- 7) 결제수단 매핑
  -- 토스 응답 method 기준 ('카드' -> 'card', '계좌이체' -> 'transfer', '간편결제' -> 'easy_pay')
  IF p_method ILIKE '%카드%' OR p_method ILIKE '%card%' THEN
    v_mapped_payment_method := 'card';
  ELSIF p_method ILIKE '%이체%' OR p_method ILIKE '%transfer%' THEN
    v_mapped_payment_method := 'transfer';
  ELSIF p_method ILIKE '%간편%' OR p_method ILIKE '%easy%' THEN
    v_mapped_payment_method := 'easy_pay';
  ELSE
    v_mapped_payment_method := COALESCE(v_order.payment_method, 'card');
  END IF;

  -- 8) orders 상태 업데이트 ('paid', paid_at, approved_at, payment_key, toss_method, payment_method)
  UPDATE public.orders
  SET status = 'paid',
      paid_at = NOW(),
      approved_at = NOW(),
      payment_key = p_payment_key,
      toss_method = p_method,
      payment_method = v_mapped_payment_method
  WHERE id = p_order_id;

  -- 9) 해당 주문에 포함된 과목을 cart_items에서 삭제
  DELETE FROM public.cart_items
  WHERE user_id = v_user_id
    AND course_id IN (
      SELECT course_id
      FROM public.order_items
      WHERE order_id = p_order_id
    );

  -- 10) 결과 반환
  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_no', v_order.order_no,
    'total_price', v_order.total_price,
    'status', 'paid',
    'payment_key', p_payment_key,
    'paid_at', NOW()
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. fail_order(p_order_id)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fail_order(
  p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID;
  v_order RECORD;
BEGIN
  -- 1) 사용자 인증 확인
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '인증되지 않은 사용자입니다.';
  END IF;

  -- 2) 주문 정보 조회
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '해당 주문을 찾을 수 없습니다: %', p_order_id;
  END IF;

  -- 3) 본인 주문 여부 확인
  IF v_order.user_id <> v_user_id THEN
    RAISE EXCEPTION '본인의 주문만 취소/실패 처리할 수 있습니다.';
  END IF;

  -- 4) pending 주문만 취소 처리 (이미 paid인 주문은 fail 처리 불가)
  IF v_order.status <> 'pending' THEN
    RETURN jsonb_build_object(
      'order_id', v_order.id,
      'order_no', v_order.order_no,
      'status', v_order.status,
      'message', '대기(pending) 상태가 아니므로 취소되지 않았습니다.'
    );
  END IF;

  -- 5) 상태를 'cancelled'로 변경하고 사유를 '결제 실패'로 기록
  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = NOW(),
      cancel_reason = '결제 실패'
  WHERE id = p_order_id;

  -- 6) 결과 반환
  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_no', v_order.order_no,
    'status', 'cancelled',
    'cancel_reason', '결제 실패'
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. 권한 설정 (EXECUTE 권한: authenticated만 허용, anon 및 public은 REVOKE)
-- ------------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.complete_order(UUID, TEXT, INT4, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_order(UUID, TEXT, INT4, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.fail_order(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fail_order(UUID) TO authenticated;
