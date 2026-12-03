-- 20261126000005_add_admin_role_and_functions.sql
-- 1. users 테이블에 role 컬럼 추가 및 'user' / 'admin' 체크 제약 조건
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check'
  ) THEN
    ALTER TABLE public.users 
    ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'));
  END IF;
END $$;

-- 2. admin_list_users 함수 생성 (last_active_at 및 total_count 포함)
DROP FUNCTION IF EXISTS public.admin_list_users(int4, int4);

CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_limit int4 DEFAULT 20,
  p_offset int4 DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  email text,
  name text,
  role text,
  created_at timestamptz,
  last_active_at timestamptz,
  cart_count bigint,
  paid_order_count bigint,
  total_paid_amount bigint,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_total_users bigint;
BEGIN
  SELECT u.role INTO v_caller_role
  FROM public.users u
  WHERE u.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION '관리자 권한이 필요합니다.';
  END IF;

  SELECT COUNT(*) INTO v_total_users FROM public.users;

  RETURN QUERY
  SELECT 
    u.id,
    u.email,
    u.name,
    u.role,
    u.created_at,
    COALESCE(act.last_active, u.created_at) AS last_active_at,
    COALESCE(c.cart_count, 0) AS cart_count,
    COALESCE(o.paid_order_count, 0) AS paid_order_count,
    COALESCE(o.total_paid_amount, 0) AS total_paid_amount,
    v_total_users AS total_count
  FROM public.users u
  LEFT JOIN (
    SELECT user_id, COUNT(*) AS cart_count
    FROM public.cart_items
    GROUP BY user_id
  ) c ON c.user_id = u.id
  LEFT JOIN (
    SELECT 
      user_id, 
      COUNT(*) AS paid_order_count, 
      SUM(total_price) AS total_paid_amount
    FROM public.orders
    WHERE status = 'paid'
    GROUP BY user_id
  ) o ON o.user_id = u.id
  LEFT JOIN (
    SELECT user_id, MAX(created_at) AS last_active
    FROM (
      SELECT user_id, created_at FROM public.orders
      UNION ALL
      SELECT user_id, created_at FROM public.cart_items
    ) all_act
    GROUP BY user_id
  ) act ON act.user_id = u.id
  ORDER BY u.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- 3. admin_list_orders 함수 생성 (o.total_price 컬럼 명시 해결)
DROP FUNCTION IF EXISTS public.admin_list_orders(text, timestamptz, int4, int4);

CREATE OR REPLACE FUNCTION public.admin_list_orders(
  p_status text DEFAULT NULL,
  p_from timestamptz DEFAULT NULL,
  p_limit int4 DEFAULT 10,
  p_offset int4 DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  order_no text,
  user_id uuid,
  user_email text,
  user_name text,
  total_credits int4,
  total_price int4,
  status text,
  payment_method text,
  toss_method text,
  payment_key text,
  created_at timestamptz,
  paid_at timestamptz,
  approved_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  items_count bigint,
  total_count bigint,
  total_sum_price bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_total_filtered_count bigint;
  v_total_filtered_sum bigint;
BEGIN
  SELECT u.role INTO v_caller_role
  FROM public.users u
  WHERE u.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION '관리자 권한이 필요합니다.';
  END IF;

  SELECT 
    COUNT(*),
    COALESCE(SUM(o.total_price), 0)
  INTO 
    v_total_filtered_count,
    v_total_filtered_sum
  FROM public.orders o
  WHERE (p_status IS NULL OR p_status = '' OR p_status = 'all' OR o.status = p_status)
    AND (p_from IS NULL OR o.created_at >= p_from);

  RETURN QUERY
  SELECT 
    o.id,
    o.order_no,
    o.user_id,
    u.email AS user_email,
    u.name AS user_name,
    o.total_credits,
    o.total_price,
    o.status,
    o.payment_method,
    o.toss_method,
    o.payment_key,
    o.created_at,
    o.paid_at,
    o.approved_at,
    o.cancelled_at,
    o.cancel_reason,
    COALESCE(it.items_count, 0) AS items_count,
    v_total_filtered_count AS total_count,
    v_total_filtered_sum AS total_sum_price
  FROM public.orders o
  LEFT JOIN public.users u ON u.id = o.user_id
  LEFT JOIN (
    SELECT order_id, COUNT(*) AS items_count
    FROM public.order_items
    GROUP BY order_id
  ) it ON it.order_id = o.id
  WHERE (p_status IS NULL OR p_status = '' OR p_status = 'all' OR o.status = p_status)
    AND (p_from IS NULL OR o.created_at >= p_from)
  ORDER BY o.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- 4. admin_order_detail 함수 생성
CREATE OR REPLACE FUNCTION public.admin_order_detail(
  p_order_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_result jsonb;
BEGIN
  SELECT u.role INTO v_caller_role
  FROM public.users u
  WHERE u.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION '관리자 권한이 필요합니다.';
  END IF;

  SELECT jsonb_build_object(
    'order', jsonb_build_object(
      'id', o.id,
      'order_no', o.order_no,
      'user_id', o.user_id,
      'user_email', u.email,
      'user_name', u.name,
      'total_credits', o.total_credits,
      'total_price', o.total_price,
      'status', o.status,
      'payment_method', o.payment_method,
      'toss_method', o.toss_method,
      'payment_key', o.payment_key,
      'toss_order_id', o.toss_order_id,
      'created_at', o.created_at,
      'paid_at', o.paid_at,
      'approved_at', o.approved_at,
      'cancelled_at', o.cancelled_at,
      'cancel_reason', o.cancel_reason,
      'toss_raw', o.toss_raw
    ),
    'items', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', oi.id,
          'course_id', oi.course_id,
          'course_name', oi.course_name,
          'professor', oi.professor,
          'schedule', oi.schedule,
          'credits', oi.credits,
          'price', oi.price
        )
      )
      FROM public.order_items oi
      WHERE oi.order_id = o.id
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.orders o
  LEFT JOIN public.users u ON u.id = o.user_id
  WHERE o.id = p_order_id;

  IF v_result IS NULL THEN
    RAISE EXCEPTION '주문을 찾을 수 없습니다: %', p_order_id;
  END IF;

  RETURN v_result;
END;
$$;

-- 5. admin_user_orders 함수 생성
CREATE OR REPLACE FUNCTION public.admin_user_orders(
  p_user_id uuid
)
RETURNS TABLE (
  id uuid,
  order_no text,
  user_id uuid,
  total_credits int4,
  total_price int4,
  status text,
  payment_method text,
  toss_method text,
  created_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  items_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
BEGIN
  SELECT u.role INTO v_caller_role
  FROM public.users u
  WHERE u.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION '관리자 권한이 필요합니다.';
  END IF;

  RETURN QUERY
  SELECT 
    o.id,
    o.order_no,
    o.user_id,
    o.total_credits,
    o.total_price,
    o.status,
    o.payment_method,
    o.toss_method,
    o.created_at,
    o.paid_at,
    o.cancelled_at,
    COUNT(oi.id) AS items_count
  FROM public.orders o
  LEFT JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.user_id = p_user_id
  GROUP BY o.id
  ORDER BY o.created_at DESC;
END;
$$;

-- 6. admin_stats 함수 생성 (일별 결제, 결제수단, 인기과목 담긴/결제횟수, 카테고리별 매출 포함)
CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_total_user_count bigint;
  v_total_paid_count bigint;
  v_total_paid_amount bigint;
  v_total_cancelled_count bigint;
  v_today_paid_count bigint;
  v_today_paid_amount bigint;
  v_today_cancelled_count bigint;
  v_daily_stats jsonb;
  v_payment_method_stats jsonb;
  v_popular_courses jsonb;
  v_category_stats jsonb;
BEGIN
  SELECT u.role INTO v_caller_role
  FROM public.users u
  WHERE u.id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin' AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION '관리자 권한이 필요합니다.';
  END IF;

  SELECT COUNT(*) INTO v_total_user_count FROM public.users;

  SELECT 
    COUNT(*) FILTER (WHERE status = 'paid'),
    COALESCE(SUM(total_price) FILTER (WHERE status = 'paid'), 0),
    COUNT(*) FILTER (WHERE status = 'cancelled')
  INTO 
    v_total_paid_count,
    v_total_paid_amount,
    v_total_cancelled_count
  FROM public.orders;

  SELECT 
    COUNT(*) FILTER (WHERE status = 'paid'),
    COALESCE(SUM(total_price) FILTER (WHERE status = 'paid'), 0),
    COUNT(*) FILTER (WHERE status = 'cancelled')
  INTO 
    v_today_paid_count,
    v_today_paid_amount,
    v_today_cancelled_count
  FROM public.orders
  WHERE created_at >= (CURRENT_DATE AT TIME ZONE 'Asia/Seoul');

  -- 일별 결제 건수 및 결제금액 (KST 기준)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', sub.dt,
        'paid_count', sub.cnt,
        'paid_amount', sub.amt
      ) ORDER BY sub.dt ASC
    ), '[]'::jsonb
  ) INTO v_daily_stats
  FROM (
    SELECT 
      TO_CHAR(COALESCE(approved_at, paid_at, created_at) AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS dt,
      COUNT(*) AS cnt,
      COALESCE(SUM(total_price), 0) AS amt
    FROM public.orders
    WHERE status = 'paid'
    GROUP BY dt
  ) sub;

  -- 결제수단 비율
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'method', sub.method_name,
        'count', sub.cnt,
        'total_amount', sub.amt
      ) ORDER BY sub.cnt DESC
    ), '[]'::jsonb
  ) INTO v_payment_method_stats
  FROM (
    SELECT 
      COALESCE(toss_method, payment_method, '카드') AS method_name,
      COUNT(*) AS cnt,
      COALESCE(SUM(total_price), 0) AS amt
    FROM public.orders
    WHERE status = 'paid'
    GROUP BY method_name
  ) sub;

  -- 인기 과목 상위 10개 (과목명, 담긴 횟수, 결제 횟수)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'course_id', pop.course_id,
        'course_name', pop.course_name,
        'professor', pop.professor,
        'cart_count', pop.cart_count,
        'paid_count', pop.paid_count,
        'total_revenue', pop.total_revenue
      )
    ), '[]'::jsonb
  ) INTO v_popular_courses
  FROM (
    SELECT 
      c."순번" AS course_id,
      c."교과목명" AS course_name,
      c."담당교수" AS professor,
      COALESCE(cart.cart_cnt, 0) AS cart_count,
      COALESCE(paid.paid_cnt, 0) AS paid_count,
      COALESCE(paid.tot_rev, 0) AS total_revenue
    FROM public.courses c
    LEFT JOIN (
      SELECT course_id, COUNT(*) AS cart_cnt
      FROM public.cart_items
      GROUP BY course_id
    ) cart ON cart.course_id = c."순번"
    LEFT JOIN (
      SELECT oi.course_id, COUNT(*) AS paid_cnt, SUM(oi.price) AS tot_rev
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE o.status = 'paid'
      GROUP BY oi.course_id
    ) paid ON paid.course_id = c."순번"
    WHERE COALESCE(cart.cart_cnt, 0) > 0 OR COALESCE(paid.paid_cnt, 0) > 0
    ORDER BY paid_count DESC, cart_count DESC, total_revenue DESC
    LIMIT 10
  ) pop;

  -- 학과/이수구분별 결제 금액 합계
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'category', cat.category_name,
        'sub_category', cat.sub_category_name,
        'paid_count', cat.paid_cnt,
        'total_amount', cat.tot_amt
      ) ORDER BY cat.tot_amt DESC
    ), '[]'::jsonb
  ) INTO v_category_stats
  FROM (
    SELECT 
      COALESCE(c."이수구분", '기타') AS category_name,
      COALESCE(c."이수영역", '일반') AS sub_category_name,
      COUNT(oi.id) AS paid_cnt,
      COALESCE(SUM(oi.price), 0) AS tot_amt
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    LEFT JOIN public.courses c ON c."순번" = oi.course_id
    WHERE o.status = 'paid'
    GROUP BY category_name, sub_category_name
  ) cat;

  RETURN jsonb_build_object(
    'total_user_count', v_total_user_count,
    'total_paid_count', v_total_paid_count,
    'total_paid_amount', v_total_paid_amount,
    'total_cancelled_count', v_total_cancelled_count,
    'today_paid_count', v_today_paid_count,
    'today_paid_amount', v_today_paid_amount,
    'today_cancelled_count', v_today_cancelled_count,
    'daily_stats', v_daily_stats,
    'payment_method_stats', v_payment_method_stats,
    'popular_courses', v_popular_courses,
    'category_stats', v_category_stats
  );
END;
$$;

-- 7. 함수 권한 설정 (authenticated 및 service_role에게만 GRANT, anon 및 public은 REVOKE)
REVOKE ALL ON FUNCTION public.admin_list_users(int4, int4) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(int4, int4) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_list_orders(text, timestamptz, int4, int4) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_orders(text, timestamptz, int4, int4) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_order_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_order_detail(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_user_orders(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_orders(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated, service_role;
