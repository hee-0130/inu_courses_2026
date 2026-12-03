<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Supabase Database & Table Guidelines

데이터베이스 테이블을 생성하거나 관련 마이그레이션/SQL을 작성할 때 반드시 아래 규칙을 준수해야 합니다:

1. **명시적 권한 부여 (GRANT SQL)**:
   - `anon` 및 `authenticated` 역할(Role)이 PostgREST API를 통해 테이블에 접근할 수 있도록 명시적인 GRANT 문(SELECT, INSERT, UPDATE, DELETE 등 필요 권한)을 반드시 포함합니다.
   - 예시:
     ```sql
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.<table_name> TO anon, authenticated;
     -- 시퀀스가 있는 경우 (id BIGSERIAL 등):
     -- GRANT USAGE, SELECT ON SEQUENCE <sequence_name> TO anon, authenticated;
     ```

2. **RLS(Row Level Security) 활성화 및 정책(Policy) 작성**:
   - 테이블 생성 후 항상 RLS를 활성화합니다.
   - 원칙적으로 인증된 사용자(`authenticated`)만 데이터를 읽고 쓸 수 있도록 정책을 설정합니다 (비인증/공개 조회가 필요한 경우 명시적 요구에 따라 정책 분리).
   - 예시:
     ```sql
     ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;

     -- 인증된 유저(authenticated)만 조회/수정/삽입/삭제 가능 정책
     CREATE POLICY "Allow authenticated users full access"
     ON public.<table_name>
     FOR ALL
     TO authenticated
     USING (true)
     WITH CHECK (true);
     ```
