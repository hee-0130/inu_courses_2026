-- ==============================================================================
-- 1. orders 테이블에 결제수단 및 취소 정보 컬럼 추가
-- ==============================================================================
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'card' CHECK (payment_method IN ('card', 'transfer', 'easy_pay')),
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cancel_reason TEXT;

-- ==============================================================================
-- 2. orders 테이블 RLS 정책 조정 (직접 UPDATE 방지: cancel_order RPC로만 상태 변경)
-- ==============================================================================
DROP POLICY IF EXISTS "Allow authenticated users access own orders" ON public.orders;
DROP POLICY IF EXISTS "Allow authenticated users select own orders" ON public.orders;
DROP POLICY IF EXISTS "Allow authenticated users insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Allow authenticated users delete own orders" ON public.orders;

-- SELECT(조회) 정책
CREATE POLICY "Allow authenticated users select own orders"
ON public.orders
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- INSERT(생성) 정책 (create_order 함수가 security invoker로 동작하므로 INSERT 권한 필요)
CREATE POLICY "Allow authenticated users insert own orders"
ON public.orders
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- DELETE(삭제) 정책
CREATE POLICY "Allow authenticated users delete own orders"
ON public.orders
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- ※ UPDATE 정책은 생성하지 않음 (사용자의 직접적인 상태/금액 임의 변경 차단)

-- ==============================================================================
-- 3. create_order(p_payment_method TEXT) RPC 함수 업데이트
-- ==============================================================================
DROP FUNCTION IF EXISTS public.create_order();

CREATE OR REPLACE FUNCTION public.create_order(p_payment_method TEXT DEFAULT 'card')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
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
  -- 현재 로그인된 유저 ID 확인
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '인증되지 않은 사용자입니다.';
  END IF;

  -- 결제수단 검증
  v_clean_payment_method := COALESCE(p_payment_method, 'card');
  IF v_clean_payment_method NOT IN ('card', 'transfer', 'easy_pay') THEN
    RAISE EXCEPTION '올바르지 않은 결제수단입니다: %', v_clean_payment_method;
  END IF;

  -- 장바구니 항목 존재 여부 확인
  SELECT COUNT(*) INTO v_cart_count
  FROM public.cart_items
  WHERE user_id = v_user_id;

  IF v_cart_count = 0 THEN
    RAISE EXCEPTION '장바구니가 비어 있습니다.';
  END IF;

  -- 고유 주문번호 생성 (예: INU-20261119-XXXXXX)
  v_random_suffix := UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 6));
  v_order_no := 'INU-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || v_random_suffix;

  -- DB의 courses 테이블 기준으로 학점 및 수강가격 재계산
  SELECT
    COALESCE(SUM(c.학점), 0)::INT4,
    COALESCE(SUM(c.수강가격), 0)::INT4
  INTO
    v_total_credits,
    v_total_price
  FROM public.cart_items ci
  JOIN public.courses c ON c.순번 = ci.course_id
  WHERE ci.user_id = v_user_id;

  -- 1) orders 레코드 생성 (결제 완료 status='paid', paid_at=NOW(), payment_method 저장)
  INSERT INTO public.orders (
    user_id,
    order_no,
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
    v_total_credits,
    v_total_price,
    'paid',
    v_clean_payment_method,
    NOW(),
    NOW()
  )
  RETURNING id INTO v_order_id;

  -- 2) order_items 스냅샷 생성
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

  -- 3) 장바구니 비우기
  DELETE FROM public.cart_items
  WHERE user_id = v_user_id;

  -- 결과 반환
  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'total_credits', v_total_credits,
    'total_price', v_total_price,
    'status', 'paid',
    'payment_method', v_clean_payment_method
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order(TEXT) TO authenticated;

-- ==============================================================================
-- 4. cancel_order(p_order_id UUID, p_reason TEXT) RPC 함수 생성
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.cancel_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_user_id UUID;
  v_order RECORD;
BEGIN
  -- 현재 로그인된 사용자 확인
  v_current_user_id := auth.uid();
  IF v_current_user_id IS NULL THEN
    RAISE EXCEPTION '인증되지 않은 사용자입니다.';
  END IF;

  -- 대상 주문 조회 (FOR UPDATE로 동시성 락)
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  -- 주문 존재 여부 확인
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION '존재하지 않는 주문입니다.';
  END IF;

  -- 주문 소유권 확인: orders.user_id = auth.uid()
  IF v_order.user_id <> v_current_user_id THEN
    RAISE EXCEPTION '본인의 주문만 취소할 수 있습니다.';
  END IF;

  -- 취소 가능 상태 확인: status = 'paid'만 취소 가능
  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION '이미 취소된 주문입니다.';
  ELSIF v_order.status <> 'paid' THEN
    RAISE EXCEPTION '결제 완료(paid) 상태인 주문만 취소할 수 있습니다.';
  END IF;

  -- 결제 후 7일 경과 여부 확인
  IF v_order.paid_at IS NOT NULL AND v_order.paid_at < (NOW() - INTERVAL '7 days') THEN
    RAISE EXCEPTION '결제 후 7일이 지난 주문은 취소할 수 없습니다.';
  END IF;

  -- 주문 취소 업데이트
  UPDATE public.orders
  SET
    status = 'cancelled',
    cancelled_at = NOW(),
    cancel_reason = p_reason
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_no', v_order.order_no,
    'status', 'cancelled',
    'cancelled_at', NOW(),
    'cancel_reason', p_reason
  );
END;
$$;

-- cancel_order 권한 설정: authenticated에게만 GRANT, anon 및 public은 REVOKE
REVOKE ALL ON FUNCTION public.cancel_order(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_order(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(UUID, TEXT) TO authenticated;
