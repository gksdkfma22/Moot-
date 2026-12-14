# MOOT (무트)

이름 없이, 자유롭게. 천안·아산 학부모 익명 학교 커뮤니티.
기획: `../docs/MOOT_기획서_v0.2.md` · 디자인 시안: `../preview/index.html`

## 구성

- Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vercel 배포
- 모든 쓰기는 DB 함수(`supabase/migrations/*_functions.sql`)로만 한다. 테이블에 직접 쓰는 권한은 없다.
- 글·댓글·리뷰의 작성자 ID는 어떤 공개 뷰에서도 나오지 않는다. 운영 도구에서도 보이지 않는다.

| 폴더 | 내용 |
|---|---|
| `supabase/migrations` | 스키마, 함수·뷰·권한(RLS), 기준 데이터(지역·광장·설정·리뷰 키워드·인증 서류 저장소) |
| `supabase/seed.sql` | **개발용 예시 학교 12곳** (`is_sample = true`, 화면에 "예시 데이터" 표시). 운영 DB에 넣지 않는다 |
| `scripts/import-schools.mjs` | 실제 학교 정보를 NEIS에서 가져와 넣는다 |
| `src/app` | 화면과 서버 액션 |
| `supabase/tests`, `tests/local-stack` | DB 권한 테스트, 브라우저 통합 테스트 |

## 처음 설정

1. Supabase 프로젝트를 만들고 `supabase/migrations` 의 SQL 3개를 순서대로 실행한다 (`supabase db push` 또는 SQL Editor).
2. Supabase Auth → URL Configuration 에서 Site URL 을 배포 주소로, Redirect URLs 에 `https://배포주소/**` 를 넣는다. 로그인은 메일 링크 방식(기본 템플릿 그대로 사용). 정식 공개 전 Custom SMTP 를 연결해야 일반 이용자에게 메일이 간다.
3. `.env.example` 을 `.env.local` 로 복사하고 값을 채운다.
4. 실제 학교 정보 적재: NEIS 인증키를 받아 `node scripts/import-schools.mjs` 실행.
5. 운영자 지정: SQL Editor 에서 `update profiles set role = 'admin' where id = '<내 사용자 ID>';`
6. `npm install && npm run dev`

## 테스트

```bash
python3 supabase/tests/run_db_tests.py   # DB 권한·흐름 90여 항목 (로컬 Postgres)
sh tests/local-stack/run.sh              # 전체 화면 흐름 (Postgres + PostgREST + Playwright)
```

## 출시 전에 남은 일

- 약관·개인정보처리방침·운영정책: 초안. 운영 주체·연락처·시행일을 채우고 법무 검토 필요
- 가입 연령: 설정값 `min_age`(현재 19, 기획서 5장 보류 항목). 바꾸면 `age_policy_version` 을 올린다
- 학교 학생·학급·교원 수(`school_official_stats`): 학교알리미 공시 데이터 적재 스크립트 필요
- 카카오 로그인: Supabase 에 Kakao 공급자 설정 후 `NEXT_PUBLIC_KAKAO_LOGIN=on`
- 탈퇴 회원의 auth 계정 삭제: 서비스 키로 도는 정리 작업 필요 (현재는 비활성화 + 연결 정보 삭제)
