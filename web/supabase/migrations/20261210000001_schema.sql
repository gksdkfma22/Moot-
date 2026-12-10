-- MOOT 스키마 (기획서 v0.2 기준)
-- 원칙
--  * 모든 쓰기는 security definer 함수로만 한다. 테이블 직접 insert/update/delete 권한은 주지 않는다.
--  * 글·댓글·리뷰의 author_id 는 어떤 공개 뷰/함수에서도 반환하지 않는다.
--  * 지역(regions)·광장(plazas) 단위로 나눠 전국 확장이 가능하게 한다.
--  * is_sample = true 인 행은 개발용 임시 데이터다. 운영 DB에는 넣지 않는다.

create extension if not exists pgcrypto;

-- ───────────────────────── 기본 데이터 ─────────────────────────
create table public.regions (
  id serial primary key,
  code text not null unique,            -- 예: 'cheonan_dongnam'
  sido text not null,                   -- 예: '충청남도'
  name text not null,                   -- 예: '천안시 동남구'
  short_name text not null,             -- 예: '천안 동남구'
  sort int not null default 0
);

create table public.plazas (
  id serial primary key,
  slug text not null unique,            -- 예: 'cheonan-asan'
  name text not null,                   -- 예: '천안·아산 학부모 광장'
  region_ids int[] not null,
  is_open boolean not null default false
);

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  neis_code text unique,                -- 표준학교코드 (NEIS). 샘플은 null
  edu_office_code text,                 -- 시도교육청 코드
  region_id int not null references public.regions(id),
  name text not null,
  level text not null check (level in ('el','mi','hi')),
  founding text check (founding in ('public','private','national')),
  hs_type text,                          -- 일반고/특목고/특성화고/자율고 (고등만)
  coed text check (coed in ('coed','boys','girls')),
  address text,
  dong text,                             -- 동·읍·면 (목록 표시용)
  homepage text,
  is_sample boolean not null default false,
  data_source text not null,             -- 'NEIS' | 'SAMPLE'
  data_as_of date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index schools_region_level on public.schools(region_id, level);
create index schools_name_trgm on public.schools using btree (name text_pattern_ops);

create table public.school_official_stats (
  school_id uuid primary key references public.schools(id) on delete cascade,
  students int, classes int, teachers int,
  source text not null,                  -- '학교알리미' 등
  as_of date not null
);

create table public.school_commute_official (
  school_id uuid primary key references public.schools(id) on delete cascade,
  has_school_bus boolean,
  summary text not null check (char_length(summary) <= 1000),
  source_url text not null,
  source_checked_at date not null,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── 회원 ─────────────────────────
-- 실명, 전화번호, 생년월일, 자녀 정보는 저장하지 않는다.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','moderator','operator','admin')),
  status text not null default 'active' check (status in ('active','suspended','banned','withdrawn')),
  suspended_until timestamptz,
  age_policy_version int,
  age_confirmed_at timestamptz,
  terms_agreed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  relation text not null check (relation in ('current','alumni')),
  grad_year int,                          -- 졸업 학부모만
  status text not null default 'approved' check (status in ('approved','revoked')),
  approved_at timestamptz not null default now(),
  unique (user_id, school_id)
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  relation text not null check (relation in ('current','alumni')),
  grad_year int,
  doc_kind text not null check (doc_kind in ('notice','app_screen','certificate')),
  doc_path text,                          -- storage 경로. 처리 후 삭제하고 null 로 바꾼다
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  doc_deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_request on public.verification_requests(user_id) where status = 'pending';

-- ───────────────────────── 광장 · 글 ─────────────────────────
create table public.posts (
  id bigserial primary key,
  plaza_id int not null references public.plazas(id),
  region_tag text,                        -- regions.code 또는 null(지역 전체)
  school_level text check (school_level in ('el','mi','hi')),
  category text not null check (category in ('admit','mood','commute','study','life','free')),
  kind text not null check (kind in ('question','info','guide')),
  is_resolved boolean not null default false,
  is_pinned boolean not null default false,
  self_tag text check (self_tag in ('pre','el','mi','hi')),
  author_id uuid not null references public.profiles(id),
  author_badge text check (author_badge in ('current','alumni','verified','operator')),
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 5 and 5000),
  status text not null default 'visible' check (status in ('visible','hidden_auto','hidden','deleted')),
  like_count int not null default 0,
  comment_count int not null default 0,
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index posts_feed on public.posts(plaza_id, status, created_at desc);
create index posts_author on public.posts(author_id);

create table public.post_schools (
  post_id bigint not null references public.posts(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  primary key (post_id, school_id)
);
create index post_schools_school on public.post_schools(school_id);

-- 글 단위 익명 번호: 글쓴이 = 0, 댓글 작성자 = 1,2,3…
create table public.post_aliases (
  post_id bigint not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  alias_no int not null,
  primary key (post_id, user_id),
  unique (post_id, alias_no)
);

create table public.comments (
  id bigserial primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  alias_no int not null,
  author_badge text check (author_badge in ('current','alumni','verified','operator')),
  body text not null check (char_length(body) between 1 and 1000),
  status text not null default 'visible' check (status in ('visible','hidden_auto','hidden','deleted')),
  like_count int not null default 0,
  helpful_count int not null default 0,
  created_at timestamptz not null default now()
);
create index comments_post on public.comments(post_id, created_at);

create table public.reactions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post_like','comment_like','comment_helpful','review_helpful')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id bigint not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- ───────────────────────── 리뷰 ─────────────────────────
create table public.review_tag_defs (
  id serial primary key,
  label text not null,
  school_level text check (school_level in ('el','mi','hi')),  -- null = 공통
  is_active boolean not null default true,
  sort int not null default 0
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  author_id uuid not null references public.profiles(id),
  membership_id uuid not null references public.memberships(id),
  relation text not null check (relation in ('current','alumni')),
  review_year int not null,
  overall smallint not null check (overall between 1 and 5),
  academics text not null check (academics in ('good','ok','bad','unknown')),
  communication text not null check (communication in ('good','ok','bad','unknown')),
  facilities text not null check (facilities in ('good','ok','bad','unknown')),
  student_life text not null check (student_life in ('good','ok','bad','unknown')),
  commute text not null check (commute in ('good','ok','bad','unknown')),
  one_liner text not null check (char_length(one_liner) between 10 and 100),
  pros text check (char_length(pros) <= 500),
  cons text check (char_length(cons) <= 500),
  detail text check (char_length(detail) <= 1000),
  tip text check (char_length(tip) <= 100),
  status text not null default 'visible' check (status in ('visible','hidden_auto','hidden','deleted')),
  helpful_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (author_id, school_id, review_year)
);
create index reviews_school on public.reviews(school_id, status, created_at desc);

create table public.review_tags (
  review_id uuid not null references public.reviews(id) on delete cascade,
  tag_id int not null references public.review_tag_defs(id),
  primary key (review_id, tag_id)
);

-- ───────────────────────── 관심 · 알림 ─────────────────────────
create table public.interests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, school_id)
);

create table public.notifications (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,                     -- comment | resolved_helpful | verification | sanction | interest_post
  text text not null,
  href text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications(user_id, created_at desc);

-- ───────────────────────── 안전 · 운영 ─────────────────────────
create table public.reports (
  id bigserial primary key,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','review')),
  target_id text not null,
  reason text not null check (reason in ('privacy','real_name','defamation','false_info','abuse','spam','school_violence','etc')),
  detail text check (char_length(detail) <= 500),
  weight int not null default 0,          -- 가입 7일 미만 = 0, 7일 이상 = 2, 인증 학부모 = 3. 합계 6 이상이면 자동 임시 숨김
  status text not null default 'open' check (status in ('open','accepted','dismissed')),
  handled_by uuid,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open on public.reports(status, created_at);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table public.sanctions (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('warn','suspend','ban','lift')),
  until timestamptz,
  reason text not null,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.admin_audit_logs (
  id bigserial primary key,
  actor_id uuid not null,
  action text not null,
  target_type text,
  target_id text,
  meta jsonb,
  created_at timestamptz not null default now()
);
