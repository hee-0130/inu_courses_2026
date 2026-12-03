-- ==============================================================================
-- courses 테이블에 대한 SELECT 권한 및 RLS 정책 부여
-- (일반 사용자 및 비로그인 사용자가 과목 정보를 조회할 수 있도록 보장)
-- ==============================================================================
GRANT SELECT ON TABLE public.courses TO anon, authenticated;

DROP POLICY IF EXISTS "Allow anon and authenticated to read courses" ON public.courses;
CREATE POLICY "Allow anon and authenticated to read courses"
ON public.courses
FOR SELECT
TO anon, authenticated
USING (true);

-- ==============================================================================
-- create_order 함수를 SECURITY DEFINER로 수정하여
-- 결제 트랜잭션 수행 시 RLS 권한 제약 없이 안전하게 courses를 조인하고
-- orders, order_items를 생성하도록 보장
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.create_order(p_payment_method TEXT DEFAULT 'card')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

  -- DB의 courses 테이블 기준으로 학점 및 수강가격 정확히 재계산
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

  -- 결과 반환 (주문 정보)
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
