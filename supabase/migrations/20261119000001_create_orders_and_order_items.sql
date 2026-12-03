-- ==============================================================================
-- 1. orders 테이블 생성
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  order_no TEXT NOT NULL UNIQUE,
  total_credits INT4 NOT NULL DEFAULT 0,
  total_price INT4 NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

-- ==============================================================================
-- 2. order_items 테이블 생성 (결제 시점 스냅샷 보관용)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  course_id INT8 NOT NULL REFERENCES public.courses("순번"),
  course_name TEXT NOT NULL,
  professor TEXT,
  schedule TEXT,
  credits INT4 NOT NULL DEFAULT 0,
  price INT4 NOT NULL DEFAULT 0
);

-- ==============================================================================
-- 3. 명시적 권한 부여 (AGENTS.md 규칙: anon, authenticated 역할에 GRANT)
-- ==============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_items TO anon, authenticated;

-- ==============================================================================
-- 4. RLS(Row Level Security) 활성화 및 정책 작성 (AGENTS.md 규칙 준수)
-- ==============================================================================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- orders 정책: authenticated 사용자는 자기 주문(user_id = auth.uid())만 조회·생성 가능
CREATE POLICY "Allow authenticated users access own orders"
ON public.orders
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- order_items 정책: 자기 주문에 속한 항목만 조회·생성 가능
CREATE POLICY "Allow authenticated users access own order items"
ON public.order_items
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.user_id = auth.uid()
  )
);

-- ==============================================================================
-- 5. 결제 처리 단일 트랜잭션 함수: create_order() (SECURITY INVOKER)
--    - cart_items 를 읽어 DB courses 수강가격/학점을 직접 재계산
--    - orders, order_items 생성 후 status='paid' 처리
--    - cart_items 비우기
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.create_order()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID;
  v_order_id UUID;
  v_order_no TEXT;
  v_total_credits INT4 := 0;
  v_total_price INT4 := 0;
  v_cart_count INT4;
  v_random_suffix TEXT;
BEGIN
  -- 현재 로그인한 사용자 ID 취득
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '로그인이 필요합니다.';
  END IF;

  -- 장바구니 품목 수 확인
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

  -- 1) orders 레코드 생성 (결제 완료 status='paid', paid_at=NOW())
  INSERT INTO public.orders (
    user_id,
    order_no,
    total_credits,
    total_price,
    status,
    created_at,
    paid_at
  )
  VALUES (
    v_user_id,
    v_order_no,
    v_total_credits,
    v_total_price,
    'paid',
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
    'status', 'paid'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order() TO authenticated;
