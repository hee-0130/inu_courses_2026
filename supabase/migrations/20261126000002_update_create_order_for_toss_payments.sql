-- ==============================================================================
-- Migration: Update create_order RPC function for Toss Payments integration
-- File: 20261126000002_update_create_order_for_toss_payments.sql
-- ==============================================================================
-- 변경 사항:
-- 1. status를 'paid'가 아닌 'pending'으로 orders 및 order_items 생성
-- 2. 이 단계에서는 cart_items를 삭제하지 않음 (토스 승인 완료 시점에 삭제)
-- 3. 금액은 기존처럼 courses 테이블의 수강가격으로 다시 계산
-- 4. toss_order_id에 order_no와 동일한 값 저장
-- 5. 반환값으로 order_id, order_no, total_price 반환
-- 6. 동일 사용자의 기존 'pending' 주문이 있는 경우:
--    과거에 생성된 지 30분 이상 경과한 pending 주문은 만료('cancelled', cancel_reason='결제 대기 시간 만료') 처리하고,
--    새로운 결제 시도를 위해 이전 pending 주문을 정리(cancelled)하고 새로운 pending 주문 생성.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.create_order(p_payment_method TEXT DEFAULT 'card')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID;
  v_order_id UUID;
  v_order_no TEXT;
  v_total_credits INT4;
  v_total_price INT4;
  v_cart_count INT4;
  v_random_suffix TEXT;
  v_clean_payment_method TEXT;
BEGIN
  -- 1. 현재 로그인된 유저 ID 확인
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '인증되지 않은 사용자입니다.';
  END IF;

  -- 2. 결제수단 검증
  v_clean_payment_method := COALESCE(p_payment_method, 'card');
  IF v_clean_payment_method NOT IN ('card', 'transfer', 'easy_pay') THEN
    RAISE EXCEPTION '올바르지 않은 결제수단입니다: %', v_clean_payment_method;
  END IF;

  -- 3. 장바구니 항목 존재 여부 확인
  SELECT COUNT(*) INTO v_cart_count
  FROM public.cart_items
  WHERE user_id = v_user_id;

  IF v_cart_count = 0 THEN
    RAISE EXCEPTION '장바구니가 비어 있습니다.';
  END IF;

  -- 4. 이미 결제완료(paid)된 과목 중복 신청 방지 검증
  IF EXISTS (
    SELECT 1
    FROM public.cart_items ci
    JOIN public.courses c ON c.순번 = ci.course_id
    JOIN public.order_items oi ON oi.course_id = c.순번 OR TRIM(oi.course_name) = TRIM(c.교과목명)
    JOIN public.orders o ON o.id = oi.order_id
    WHERE ci.user_id = v_user_id AND o.user_id = v_user_id AND o.status = 'paid'
  ) THEN
    RAISE EXCEPTION '이미 수강 신청 완료된 교과목이 장바구니에 포함되어 있습니다.';
  END IF;

  -- 5. 기존 pending 주문 정리 (동일 사용자의 기존 pending 주문 만료 처리)
  -- 30분 이상 지났거나 새 주문 생성을 위해 기존 미완료 pending 주문은 만료(cancelled) 처리
  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = NOW(),
      cancel_reason = '새로운 주문 요청으로 인한 기존 대기 주문 만료'
  WHERE user_id = v_user_id
    AND status = 'pending';

  -- 6. 고유 주문번호 생성 (예: INU-20261126-XXXXXX)
  v_random_suffix := UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 6));
  v_order_no := 'INU-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || v_random_suffix;

  -- 7. DB의 courses 테이블 기준으로 학점 및 수강가격 정확히 재계산
  SELECT
    COALESCE(SUM(c.학점), 0)::INT4,
    COALESCE(SUM(c.수강가격), 0)::INT4
  INTO
    v_total_credits,
    v_total_price
  FROM public.cart_items ci
  JOIN public.courses c ON c.순번 = ci.course_id
  WHERE ci.user_id = v_user_id;

  -- 8. orders 레코드 생성 (status='pending', toss_order_id=order_no, paid_at=NULL)
  -- ※ 장바구니(cart_items)는 토스 최종 승인 시점까지 비우지 않음
  INSERT INTO public.orders (
    user_id,
    order_no,
    toss_order_id,
    total_credits,
    total_price,
    status,
    payment_method,
    created_at,
    paid_at
  )
  VALUES (
    v_user_id,
    v_order_no,
    v_order_no,
    v_total_credits,
    v_total_price,
    'pending',
    v_clean_payment_method,
    NOW(),
    NULL
  )
  RETURNING id INTO v_order_id;

  -- 9. order_items 스냅샷 생성
  INSERT INTO public.order_items (
    order_id,
    course_id,
    course_name,
    professor,
    schedule,
    credits,
    price
  )
  SELECT
    v_order_id,
    c.순번,
    c.교과목명,
    c.담당교수,
    COALESCE(c."시간표(시간)", c."시간표(교시)", ''),
    COALESCE(c.학점, 0)::INT4,
    COALESCE(c.수강가격, 0)::INT4
  FROM public.cart_items ci
  JOIN public.courses c ON c.순번 = ci.course_id
  WHERE ci.user_id = v_user_id;

  -- 10. 결과 반환: order_id, order_no, total_price, total_credits, status
  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'total_price', v_total_price,
    'total_credits', v_total_credits,
    'status', 'pending'
  );
END;
$$;

-- 권한 부여 (AGENTS.md 규칙 준수)
GRANT EXECUTE ON FUNCTION public.create_order(TEXT) TO authenticated, anon;
