-- ==============================================================================
-- 1. cart_items 테이블 생성
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  course_id INT8 NOT NULL REFERENCES public.courses("순번") ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT cart_items_user_course_unique UNIQUE (user_id, course_id)
);

-- ==============================================================================
-- 2. 명시적 권한 부여 (AGENTS.md 규칙 준수: anon, authenticated 권한 부여)
-- ==============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cart_items TO anon, authenticated;

-- ==============================================================================
-- 3. RLS(Row Level Security) 활성화 및 정책 작성 (AGENTS.md 규칙 준수)
-- ==============================================================================
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

-- authenticated 사용자만 자신의 장바구니 데이터에 대해 전체 권한 (SELECT, INSERT, UPDATE, DELETE) 수행 가능
CREATE POLICY "Allow authenticated users access their own cart items"
ON public.cart_items
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
