# MOOT(무트) 서비스 기획서 v0.1

> 이름 없이, 자유롭게.
> 상태: **검토용 초안**. 이 문서가 확정되기 전에는 코드 구현을 시작하지 않습니다.
> 작성일: 2026-12-10

---

## 0. 요약

- **무엇을 만드나:** 천안·아산부터 시작하는 학부모용 학교 정보 플랫폼이에요. 공식 학교 데이터 위에 학교별 익명 게시판, 인증된 학부모 리뷰, 통학 정보, 학교 비교를 얹습니다.
- **핵심 설계 원칙:**
  - **로그인 계정과 게시자 정체를 분리해요.** 게시글에는 작성자 ID가 화면에도 API 응답에도 나가지 않아요.
  - **공식 정보와 이용자 제보를 데이터 단계부터 분리해요.** 출처 컬럼을 따로 두고, 화면에도 다르게 표시합니다.
  - **인증은 관리자 승인 방식으로 해요.** 제출 서류는 비공개 저장소에 두고, 처리 후 자동 삭제합니다.
- **MVP 범위:** 다음 다섯 가지를 함께 출시해요. 신고·관리자 기능 없이는 익명 커뮤니티를 열 수 없어서 MVP에 넣었어요.
  - 학교 검색과 상세 페이지
  - 학교별 게시판
  - 학교 인증
  - 학부모 리뷰
  - 신고와 관리자 기능
- **출시 후로 미루는 것:**
  - 학교 비교: 리뷰가 쌓여야 의미가 있어요.
  - 통학·셔틀 상세 노선: MVP에는 게시판 카테고리와 셔틀 운영 여부만 넣어요.

---

## 1. 서비스 전체 구조

### 1-1. 서비스 구성도

```
┌──────────────────────── 이용자 (모바일 웹 우선 · PC 반응형) ────────────────────────┐
│  홈 · 학교 찾기 · 학교 상세(정보/게시판/리뷰/통학) · 비교 · MY · 인증 신청            │
└───────────────────────────────────────┬───────────────────────────────────────────┘
                                        │ HTTPS
┌───────────────────────────── Next.js (Vercel) ────────────────────────────────────┐
│  App Router · 서버 컴포넌트에서 데이터 조회 · Server Actions로 쓰기                │
│  /admin (관리자 전용 라우트, 서버에서 권한 재확인)                                  │
└──────────────┬──────────────────────────┬───────────────────────────┬─────────────┘
               │                          │                           │
     Supabase Auth                Supabase Postgres              Supabase Storage
     (이메일 OTP, 카카오)          (RLS로 권한 강제,              (verification 버킷:
                                    공개용 뷰/함수만 노출)          비공개, 관리자만)
               │                          │
               │                  Edge Function / Cron
               │                  - 인증 서류 자동 삭제
               │                  - 학교 공식 데이터 정기 동기화
               │                          │
               └──────────────── 외부 공공데이터 ────────────────┘
                     NEIS 교육정보 개방포털(학교 기본정보)
                     학교알리미(학생·교원 수 등 공시정보)
                     카카오 로컬 API(주소 → 좌표, 지도 표시용)
```

### 1-2. 정보 구조 (3개 층)

| 층 | 내용 | 출처 | 표시 |
|---|---|---|---|
| **공식 정보** | 학교명, 주소, 설립 구분, 남녀공학, 학생 수, 학급 수, 홈페이지 | 공공데이터 API | "공식 · 기준일 2026.03" 라벨 |
| **이용자 제보** | 셔틀 운영, 통학 팁, 학교 특징 | 인증 이용자 | "학부모 제보 · 확인 N명 · 최근 확인일" 라벨 |
| **커뮤니티** | 게시글, 댓글, 리뷰 | 이용자 | 익명 별칭 + 인증 배지 |

### 1-3. 지역 확장 구조

- 학교는 NEIS 학교 코드(`SD_SCHUL_CODE`)를 기준으로 저장해요. 지역은 시도교육청 코드와 시군구로 관리해요.
- 초기에는 `regions.is_open = true`인 지역(천안시, 아산시)만 노출해요. 확장할 때는 데이터를 적재하고 플래그만 켜면 됩니다.
- 지역 단위 게시판(예: "천안·아산 학부모 광장")도 `region_id`로 같은 구조를 씁니다.

---

## 2. 사용자 유형과 이용 흐름

### 2-1. 사용자 유형과 권한

| 구분 | 정의 | 읽기 | 글·댓글 | 리뷰 작성 | 통학 제보 |
|---|---|---|---|---|---|
| 비회원 | 로그인 안 함 | 학교 정보, 리뷰 요약, 글 제목 일부 | ✕ | ✕ | ✕ |
| 미인증 회원 (예비 학부모 포함) | 가입만 함 | 전체 | ○ ("미인증" 표시) | ✕ | ✕ |
| 재학생 학부모 (승인) | 해당 학교 인증 승인 | 전체 | ○ ("재학 학부모 인증" 배지) | ○ (해당 학교) | ○ |
| 졸업생 학부모 (승인) | 해당 학교 인증 승인 | 전체 | ○ ("졸업 학부모 인증" 배지) | ○ (졸업 3년 이내, 해당 학교) | ○ |
| 모더레이터 | 운영 보조 | 전체 + 숨김 글 | ○ | — | — |
| 관리자 | 운영자 | 전체 + 인증 서류 열람 | ○ | — | — |

- 한 회원이 여러 학교를 인증할 수 있어요. 형제가 각각 초등학교와 중학교에 다니는 경우를 생각했어요.
- 예비 학부모는 별도 인증 없이 "관심 학교"를 등록해요. 관심 학교 게시판에서는 질문을 쓸 수 있어요.
- 졸업생 학부모의 리뷰를 "졸업 3년 이내"로 제한하는 이유는 오래된 정보 때문에 평점이 왜곡되는 걸 막기 위해서예요. **확인 필요**

### 2-2. 흐름 A: 예비 학부모 (가장 큰 유입층)

```
검색/공유 링크로 유입 (가입 전)
 → 홈에서 "학교 찾기" → 지역(천안/아산)·학교급 필터 → 학교 상세
 → 공식 정보 + 리뷰 요약(평균은 리뷰 3개 이상일 때만) 확인
 → 게시글 본문/댓글을 보려면 로그인 유도
 → 가입(이메일 OTP 또는 카카오) → 관심 학교 등록
 → 학교 게시판 "진학·배정 질문"에 글 작성 ("미인증 · 예비" 표시)
 → 댓글 알림(이메일, 2단계)으로 재방문
```

### 2-3. 흐름 B: 재학생 학부모 (콘텐츠 공급층)

```
가입 → MY > 학교 인증 신청
 → 학교 선택 + 관계(재학/졸업) 선택 + 증빙 1장 업로드
   (가정통신문, 학교 알림장 앱 화면, 재학증명서 중 택1, 이름·생년월일 가리기 안내)
 → 상태 "신청" → 관리자 승인(목표: 24시간 내) → "승인" 또는 "반려(사유)"
 → 승인 즉시 서류 삭제 예약(7일 후) → 해당 학교 리뷰 작성 가능, 게시글에 인증 배지
 → 매년 3월 재학 상태 재확인 알림 (재학 → 졸업 전환 또는 갱신)
```

### 2-4. 흐름 C: 관리자

```
/admin 로그인 (관리자 계정 + 2단계 인증 필수)
 → 대시보드: 대기 중 인증 N건, 미처리 신고 N건, 자동 숨김 N건
 → 인증 큐: 서류 열람(열람 기록 자동 저장) → 승인/반려
 → 신고 큐: 원문 확인 → 유지/숨김/삭제 + 작성자 제재(경고/기간 정지/영구 정지)
 → 학교 데이터: 공식 데이터 동기화 상태, 제보 정보 검수
```

---

## 3. 주요 화면 구성과 메뉴 구조

### 3-1. 내비게이션

- **모바일:** 하단 탭 5개를 둬요. `홈`, `학교 찾기`, `커뮤니티`, `비교`, `MY`이고, 글쓰기는 각 게시판의 플로팅 버튼으로 해요.
  - MVP에서는 비교 탭 대신 `관심 학교`를 두고, 비교 기능을 출시할 때 교체해요. 동작하지 않는 탭은 만들지 않습니다.
- **PC:** 상단에 로고, 검색, 메뉴, MY를 둬요. 본문은 2단(콘텐츠 + 사이드 정보)이에요.

### 3-2. 화면 목록 (Next.js 라우트)

| 라우트 | 화면 | 주요 요소 | 단계 |
|---|---|---|---|
| `/` | 홈 | 학교 검색창(최상단), 내 학교/관심 학교 바로가기, 지역 인기글, 최근 학교별 새 글, 새 리뷰 | MVP |
| `/schools` | 학교 찾기 | 검색어, 지역(시/구), 학교급(초/중/고), 설립(공/사립), 고교 유형 필터 / 결과 리스트(리뷰 수, 평균) | MVP |
| `/schools/[id]` | 학교 상세 · 개요 | 공식 정보 카드(출처·기준일), 리뷰 요약, 최근 글, 통학 요약 | MVP |
| `/schools/[id]/board` · `?cat=` | 학교 게시판 | 카테고리 탭 7개, 인기/최신 정렬 | MVP |
| `/schools/[id]/reviews` | 학교 리뷰 | 항목별 평균(3개 이상일 때), 리뷰 목록, 리뷰 쓰기(권한자만 버튼 노출) | MVP |
| `/schools/[id]/commute` | 통학·셔틀 | 공식/제보 구분 카드, "아직 맞아요" 확인 버튼, 제보하기 | MVP(간단) → 2단계 확장 |
| `/posts/[id]` | 게시글 상세 | 본문, 공감, 댓글(스레드 내 별칭), 신고, 작성자 차단 | MVP |
| `/write` | 글쓰기 | 학교·카테고리 선택, 개인정보 경고 문구, 실명/전화번호 자동 감지 경고 | MVP |
| `/community` | 지역 광장 | 천안·아산 공통 게시판(학교 선택 전 질문용) | MVP |
| `/compare?ids=` | 학교 비교 | 최대 3개 학교 나란히 비교 | 1.1 |
| `/me` | MY | 인증 상태, 관심 학교, 내 글/댓글/리뷰, 차단 목록, 계정 삭제 | MVP |
| `/me/verify` | 학교 인증 신청 | 학교·관계 선택, 증빙 업로드, 진행 상태 | MVP |
| `/login` | 로그인/가입 | 이메일 OTP, 카카오, 약관·개인정보 동의, 만 19세 이상 확인 | MVP |
| `/policy/*` | 약관/개인정보처리방침/운영정책 | 정적 페이지 | MVP |
| `/admin/*` | 관리자 | 대시보드, 인증 큐, 신고 큐, 회원 제재, 학교 데이터, 감사 로그 | MVP |

### 3-3. 학교별 게시판 카테고리 (요청 반영)

`자유`, `학교 분위기`, `교육·학업`, `학교생활`, `통학·셔틀`, `진학·배정 질문`, `학부모 정보공유`

- 카테고리는 DB 테이블(`boards`)로 관리해요. 코드 수정 없이 추가하거나 숨길 수 있어요.
- **학교폭력:** 별도 게시판은 두지 않아요. 글에 관련 키워드가 들어가면 작성 전에 안내 화면을 보여줘요.
  - 안내 내용: 학교폭력 신고 117, 특정 학생을 식별할 수 있는 내용 금지.
  - 해당 글은 모더레이터 검토 대상으로 표시해요.

### 3-4. 디자인 방향 (3단계에서 시안 제작)

- **로고:** 워드마크 `MOOT`로 해요. 이름이 지워진 명찰처럼 빈 칸 모티프를 쓰는 방향을 제안하고, 시안 2~3개로 비교할게요.
- **색:** 신뢰감을 주는 짙은 단색 하나와 중립색, 포인트 1색으로 구성해요. 유아적인 파스텔이나 학교 홈페이지 같은 파랑·초록 일색은 피해요.
- **타이포:** Pretendard(한글 UI 표준, 무료)로 해요.
- **접근성:** 터치 영역 44px 이상, 본문 16px 이상, 다크모드를 지원해요.
- **참고:** 앞서 만든 '인사이드스쿨' 시안은 화면 흐름만 참고해요. 브랜드와 디자인은 새로 만듭니다.

---

## 4. 데이터베이스 설계 (Supabase / PostgreSQL)

### 4-1. ERD 개요

```
regions 1─n schools 1─n school_official_stats
                   │
                   ├─n memberships n─1 profiles(=auth.users)
                   │        └─1 verification_requests ─ storage(verification 버킷)
                   ├─n posts 1─n comments
                   │     └─ thread_aliases (글 단위 익명 번호, 비공개)
                   ├─n reviews
                   └─n commute_entries 1─n commute_confirmations
boards (카테고리) 1─n posts
reactions · reports · sanctions · user_blocks · interest_schools · admin_audit_logs
```

### 4-2. 테이블 정의 (핵심 컬럼)

```sql
-- 지역 / 학교 (공식 데이터)
regions(
  id serial pk,
  sido_code text,          -- 교육청 코드 (충남 N10)
  sido_name text,
  sigungu_name text,       -- 천안시 동남구 / 서북구, 아산시
  is_open boolean default false
)

schools(
  id uuid pk,
  neis_code text unique not null,      -- 외부 데이터 매칭 키
  name text not null,
  level text check (level in ('elementary','middle','high','special')),
  high_type text null,                 -- 일반/자율/특목/특성화
  founding text,                       -- 국립/공립/사립
  gender text,                         -- 남/여/남녀공학
  region_id int fk regions,
  road_address text, lat numeric, lng numeric,
  phone text, homepage text,
  source text default 'neis', synced_at timestamptz,
  is_active boolean default true
)

school_official_stats(
  school_id uuid fk, year int,
  students int, classes int, teachers int,
  source text default 'schoolinfo', synced_at timestamptz,
  primary key (school_id, year)
)

-- 회원 (실명 컬럼 없음)
profiles(
  id uuid pk fk auth.users,
  role text default 'user' check (role in ('user','moderator','admin')),
  status text default 'active' check (status in ('active','suspended','deleted')),
  terms_agreed_at timestamptz, adult_confirmed_at timestamptz,
  created_at timestamptz
)

-- 학교 소속 인증
memberships(
  id uuid pk, user_id uuid fk, school_id uuid fk,
  relation text check (relation in ('current','alumni')),
  status text check (status in ('pending','approved','rejected','revoked','expired')),
  graduated_year int null,             -- 졸업 학부모 리뷰 기한 판단용 (연도만)
  approved_at timestamptz, expires_at timestamptz,  -- 재학: 다음 해 3월 말 재확인
  unique (user_id, school_id)
)
-- '미인증'은 레코드가 없는 상태

verification_requests(
  id uuid pk, membership_id uuid fk,
  file_path text,                      -- 비공개 버킷 경로
  submitted_at, reviewed_by uuid, reviewed_at,
  reject_reason text,
  file_deleted_at timestamptz          -- 처리 후 7일 내 삭제, 기록만 남김
)

interest_schools(user_id, school_id, primary key(user_id, school_id))

-- 커뮤니티
boards(id serial pk, slug text unique, name text, scope text check (scope in ('school','region')), sort int, is_active bool)

posts(
  id bigserial pk,
  board_id int fk, school_id uuid null fk, region_id int null fk,
  author_id uuid fk,                   -- 공개 API에서 절대 반환하지 않음
  author_badge text,                   -- 작성 시점 스냅샷: 'unverified'|'current'|'alumni'
  title text, body text,
  status text default 'visible' check (status in ('visible','held','hidden','deleted')),
  like_count int, comment_count int, view_count int,
  created_at timestamptz, edited_at timestamptz
)

thread_aliases(                        -- 글마다 "글쓴이 / 익명1 / 익명2…"
  post_id bigint, user_id uuid, alias_no int,   -- 0 = 글쓴이
  primary key (post_id, user_id), unique (post_id, alias_no)
)

comments(
  id bigserial pk, post_id bigint fk, parent_id bigint null,
  author_id uuid, alias_no int, author_badge text,
  body text, status text, like_count int, created_at timestamptz
)

reactions(user_id, target_type text, target_id bigint, created_at, primary key(user_id, target_type, target_id))

-- 리뷰
reviews(
  id uuid pk, school_id uuid fk, author_id uuid fk, membership_id uuid fk,
  relation text,                       -- current/alumni (스냅샷)
  review_year int,                     -- 학년도. 1인 1학교 1년 1개
  overall smallint, academics smallint, communication smallint,
  facilities smallint, student_life smallint, commute smallint,  -- 1~5
  pros text, cons text, tip text null, -- 각 최소 20자
  status text, helpful_count int, created_at,
  unique (author_id, school_id, review_year)
)
review_helpful(user_id, review_id, primary key(user_id, review_id))

-- 통학
commute_entries(
  id uuid pk, school_id uuid fk,
  kind text check (kind in ('shuttle','public_transit','walk_bike','other')),
  source text check (source in ('official','user_report')),
  has_shuttle boolean null, title text, detail text, source_url text null,
  reported_by uuid null, status text,  -- visible/hidden
  confirm_count int, last_confirmed_at timestamptz, created_at
)
commute_confirmations(entry_id, user_id, still_valid boolean, created_at, primary key(entry_id, user_id))

-- 운영 / 안전
reports(
  id uuid pk, reporter_id uuid, target_type text, target_id text,
  reason text check (reason in ('personal_info','real_name','defamation','false_info','abuse','spam','school_violence','other')),
  detail text, status text check (status in ('open','actioned','dismissed')),
  handled_by uuid, handled_at, action text,
  unique (reporter_id, target_type, target_id)
)
sanctions(id, user_id, type text check (type in ('warning','mute','ban')), reason, until timestamptz null, created_by, created_at)
user_blocks(blocker_id, blocked_id, created_at, primary key(blocker_id, blocked_id))  -- blocked_id는 서버 함수가 글 ID로부터 채움
admin_audit_logs(id, admin_id, action, target_type, target_id, meta jsonb, created_at)  -- 서류 열람 포함
```

### 4-3. 권한 설계 (RLS 원칙)

- **기본 정책:** 모든 테이블에 RLS를 켜고 기본값은 거부예요.
- **익명성 보호:** `posts`, `comments`, `reviews` 원본 테이블은 클라이언트가 직접 SELECT할 수 없어요. 대신 공개용 뷰나 함수를 써요.
  - 대상: `posts_public`, `comments_public`, `reviews_public`.
  - `author_id`를 빼고 `alias_no`, `author_badge`, 그리고 `is_mine`(= `author_id = auth.uid()`)만 돌려줘요.
- **쓰기 경로:** 쓰기는 `security definer` 함수로만 처리해요. 함수 하나가 다음을 서버에서 함께 검사해요.
  - 권한: 인증 상태, 제재 여부
  - 도배 제한: 예) 1분 1글, 하루 20댓글
  - 금칙 패턴: 전화번호, 이메일, 주민번호 형식
  - 별칭 부여
- **리뷰 작성 조건:** 아래를 모두 만족해야 해요.
  - `memberships.status = 'approved'`
  - 재학생이거나, 졸업생이면 졸업 3년 이내
  - 같은 학년도에 아직 리뷰를 쓰지 않았음
- **인증 서류:** 비공개 Storage 버킷에 두고 `role in ('admin')`만 읽을 수 있어요. 열람할 때마다 감사 로그가 자동으로 남아요.
- **관리자 페이지:** 권한은 `profiles.role`로 판별해요. 서버에서 다시 확인하고, Supabase service key는 서버에서만 써요.

### 4-4. 임시 데이터와 실제 데이터 구분

- 개발용 시드 데이터는 `supabase/seed.sql`에만 둬요. 운영 DB에는 넣지 않아요.
- 시드 학교는 `neis_code`가 `TEST-` 접두사이고, 운영 빌드에서는 조회 조건으로 제외해요.
- 출시할 때 공식 학교 데이터만 실제로 적재해요. 커뮤니티 글을 가짜로 채우지 않아요.
- 초기 콘텐츠는 운영자 계정이 "MOOT 운영팀" 배지를 달고 공지·안내 글을 써서 채워요.

---

## 5. 핵심 기능별 개발 계획

요청하신 10단계를 따르되, 의존 관계 때문에 순서를 조금 묶었어요.

| 단계 | 내용 | 산출물 | 완료 기준 |
|---|---|---|---|
| 1 | 서비스 구조·흐름 (이 문서) | 기획서 확정 | 아래 '확인 필요' 항목 결정 |
| 2 | DB 설계 | Supabase 마이그레이션 SQL, RLS 정책, RLS 테스트 | 비인증·타인 계정으로 원본 테이블 접근이 막히는 것을 테스트로 확인 |
| 3 | UI/UX | 브랜드 시안 2~3안 → 선택 → 디자인 토큰과 핵심 화면 6개 | 모바일 360px / PC 1280px 화면 확정 |
| 4 | 가입·로그인 | 이메일 OTP, 카카오 로그인, 약관 동의, 탈퇴 | 탈퇴 시 계정 삭제와 게시물 처리 정책 동작 |
| 5 | 학교 검색·상세 | NEIS 적재 스크립트(천안·아산), 검색(한글 부분일치, `pg_trgm`), 상세 | 천안·아산 전 초·중·고 조회 가능 |
| 6 | 학교별 게시판 | 글/댓글/공감/신고/차단, 스레드 별칭, 개인정보 패턴 경고 | 작성자 ID가 어떤 응답에도 없음을 테스트로 확인 |
| 7 | 학부모 리뷰 | 6개 항목 별점 + 장점/단점/팁, 노출 기준(3개 이상일 때 평균) | 권한 없는 계정은 서버에서 거부 |
| 9 | 인증·관리자 (MVP에 포함) | 인증 신청/큐, 신고 큐, 제재, 감사 로그, 서류 자동 삭제 | 신고 3건 시 자동 임시 숨김, 관리자 처리 |
| — | **MVP 출시** | 도메인, 약관, 개인정보처리방침, 모니터링 | 출시 체크리스트 통과 |
| 8 | 학교 비교 | 최대 3개 학교 비교 | 리뷰가 일정 수 쌓인 뒤 공개 |
| 10 | 통학·셔틀 확장, 알림 | 셔틀 노선, 제보 확인 투표, 댓글 알림 이메일 | — |

- **각 단계의 진행 방식:** 구현 → 동작 확인 → 확인 요청 순으로 진행해요. 다음 단계는 승인 후에 시작해요.
- **테스트:**
  - RLS·권한 테스트를 SQL과 통합 테스트로 자동화해요. 익명성 깨짐은 출시를 막을 만한 결함이라 우선순위를 가장 높게 둬요.
  - 핵심 흐름(가입 → 인증 → 글 → 신고 → 관리자 처리)은 Playwright E2E 테스트로 확인해요.

---

## 6. MVP와 추후 기능 구분

### 6-1. MVP (출시에 반드시 필요)

- 가입과 로그인: 이메일 OTP, 카카오. 만 19세 이상 확인, 약관 동의, 회원 탈퇴
- 천안·아산 초·중·고 학교 검색, 필터, 상세 페이지(공식 정보에 출처와 기준일 표시)
- 학교별 게시판(카테고리 7개)과 지역 광장 게시판
- 글·댓글 작성, 수정, 삭제, 공감
- 스레드 내 익명 별칭
- 학교 인증 신청과 관리자 승인·반려. 상태는 미인증, 신청, 승인, 반려, 만료
- 학부모 리뷰: 인증자만 작성, 6개 항목, 평균은 3개 이상일 때 공개
- 통학 정보: 공식 정보, "셔틀 운영 여부" 제보, 확인 수. 통학·셔틀 게시판 카테고리
- 관심 학교 등록
- 신고, 자동 임시 숨김, 관리자 처리, 제재, 작성자 차단
- 개인정보 패턴 감지 경고, 학교폭력 키워드 안내
- 관리자 대시보드와 감사 로그
- 이용약관, 개인정보처리방침, 커뮤니티 운영정책, 권리침해 신고 창구(임시조치 처리)

### 6-2. 1.1 (출시 후 1~2개월)

- 학교 비교(최대 3개): 공식 정보, 항목별 리뷰 평균, 통학 정보, 특징 태그
- 셔틀 노선 상세와 "아직 맞아요" 확인 투표
- 댓글·답글 알림(이메일, 웹 푸시)
- 학교별 인기 키워드, 주간 인기글

### 6-3. 이후

- 전국 확장. 지역 데이터 적재와 지역 오픈 플래그만으로 확장할 수 있어요.
- 학교 이벤트 캘린더(설명회, 배정 일정)
- 앱 출시(PWA 먼저, 이후 네이티브 검토)
- 학생 커뮤니티: 별도 정책과 법적 검토가 필요해요. 만 14세 미만은 법정대리인 동의 대상이에요.
- 수익 모델(광고 등)은 신뢰도가 쌓인 뒤 검토해요.

### 6-4. 일부러 넣지 않는 것

- 1:1 쪽지: 익명 상태에서 개인 접촉이나 신상 캐기에 악용될 위험이 커요.
- 프로필 닉네임과 활동 내역 공개: 글을 모아 보면 사람이 특정될 수 있어요.
- 학교 순위 랭킹: 근거가 약한 서열화와 분쟁 소지가 있어요.

---

## 7. 개인정보 보호와 익명성 구현 방안

### 7-1. 수집 최소화

| 수집 | 목적 | 보관 |
|---|---|---|
| 이메일 또는 카카오 계정 식별자 | 로그인 | 탈퇴 시 삭제 |
| 만 19세 이상 확인, 약관 동의 시각 | 법적 근거 | 탈퇴 시 삭제(분쟁 대비 기록은 법정 기간) |
| 인증 학교, 관계(재학/졸업), 졸업 연도 | 배지, 리뷰 권한 | 탈퇴 시 삭제 |
| 인증 서류 이미지 | 소속 확인 | **처리 후 7일 내 자동 삭제** |

- **수집하지 않는 것:**
  - 실명, 전화번호(MVP 기준), 주소
  - 자녀 이름, 생년월일, 학년, 반
- **인증 화면 안내:** "이름, 생년월일 등은 가리고 올려 주세요"라고 안내해요. 관리자 반려 사유에도 "개인정보 미가림"을 넣어요.

### 7-2. 익명성을 기술적으로 보장하는 방법

1. **작성자 ID를 응답에서 빼요.** 공개용 뷰와 함수가 `author_id`를 반환하지 않아요. 프론트엔드 코드가 실수하더라도 DB 단에서 막혀요.
2. **스레드 단위 별칭을 써요.** 같은 글 안에서는 "익명2"가 같은 사람이에요. 다른 글에서는 번호가 달라서 여러 글을 엮어 사람을 추적할 수 없어요.
3. **시간 표시를 뭉개요.** 리뷰는 "2026년 3월"처럼 월 단위로 보여줘요. 게시글은 하루가 지나면 날짜만 보여줘요.
4. **작은 학교를 보호해요.** 인증 회원이 5명 미만인 학교는 배지를 "인증 학부모"로 합쳐 표시하고, 재학과 졸업을 구분하지 않아요. 리뷰 평균도 3개 미만이면 숨겨요.
5. **차단을 비공개로 처리해요.** 차단은 서버 함수가 글 ID를 받아 처리해요. 차단 대상이 누구인지는 클라이언트에 전달되지 않아요.
6. **관리자 접근을 통제해요.** 관리자가 볼 수 있는 범위는 서류, 그리고 신고 처리에 필요한 작성자 이력 요약(제재 이력 등)뿐이에요. 열람할 때마다 감사 로그가 남고, 관리자 계정에는 2단계 인증을 필수로 해요.
7. **로그를 최소화해요.** IP는 부정 이용 대응용으로만 단기 보관하고(예: 90일), 게시글 테이블에는 저장하지 않아요.

### 7-3. 운영·안전 장치

- **작성 전 개입:** 전화번호, 이메일, 주민번호 형식, "O학년 O반 OOO" 같은 패턴이 감지되면 등록 전에 경고하고 수정을 권해요.
- **신고:** 사유별로 신고를 받아요. 서로 다른 인증 회원 3명이 신고하면 자동으로 임시 숨김 처리하고 관리자 큐에 올려요.
- **제재:** 경고 → 7일 작성 정지 → 30일 정지 → 영구 정지 순으로 진행해요. 사안이 중대하면 바로 영구 정지해요.
- **권리침해 대응:** 정보통신망법상 임시조치 절차(요청 접수 → 최대 30일 블라인드 → 처리)를 운영정책과 신고 양식에 반영해요.
- **학교폭력:** 특정 학생을 식별할 수 있는 글은 즉시 숨겨요. 피해 상담은 117 안내로 연결해요.
- **법무 검토 권장 항목:**
  - 개인정보처리방침과 이용약관
  - 개인정보 보호책임자 지정
  - 사업자 정보 표시

### 7-4. 보안 기본값

- **Supabase 리전:** 서울(ap-northeast-2)
- **키 관리:** service role 키는 서버 환경변수에만 둬요.
- **가입 보호:** 가입과 글쓰기에 봇 방지(Cloudflare Turnstile)를 적용해요.
- **브라우저 보안:** CSP, 보안 헤더, 업로드 파일 형식·용량 제한(이미지 5MB)을 적용해요.
- **백업:** Supabase 자동 백업을 쓰고, 출시 전에 복구 절차를 리허설해요.

---

## 8. 확인이 필요한 결정 사항

| # | 질문 | 제안 |
|---|---|---|
| 1 | 비회원에게 게시글 본문을 보여줄까요? | 학교 정보와 리뷰 요약은 공개(검색 유입용), 글 본문은 로그인 후 |
| 2 | 졸업생 학부모 리뷰 허용 범위 | 졸업 3년 이내 허용 |
| 3 | 미인증 회원의 학교 게시판 글쓰기 | 허용하되 "미인증" 표시 (예비 학부모 질문 유입) |
| 4 | 로그인 수단 | 이메일 OTP + 카카오 (휴대폰 본인확인은 비용·사업자 필요, 추후) |
| 5 | 가입 연령 | 만 19세 이상 (학부모 서비스, 미성년자 정보 수집 방지) |
| 6 | 인증 증빙 종류 | 가정통신문, 학교 알림장 앱 화면, 재학/졸업증명서 중 1개 |
| 7 | 계정·인프라 소유 | Supabase·Vercel·도메인·카카오 개발자 계정은 운영 주체(대표님) 명의로 생성 |
| 8 | 도메인 | 후보 확인 필요 (예: moot.kr / moot.co.kr, 등록 가능 여부 미확인) |
| 9 | 운영 인력 | 초기 인증 승인·신고 처리 담당자, 목표 처리 시간(24시간) |

## 9. 구현 시작 전에 필요한 것

- **Supabase 프로젝트(서울 리전)와 Vercel 계정:** 연결은 구현 단계에서 안내할게요.
- **NEIS 교육정보 개방포털 API 키(무료):** 천안·아산 학교 목록 적재에 써요.
- **카카오 개발자 앱:** 카카오 로그인과 주소 → 좌표 변환에 써요.
- **저장소:** 코드를 올릴 GitHub 저장소가 필요해요(새로 만들지, 기존 것을 쓸지).
