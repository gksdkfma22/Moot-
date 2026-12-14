-- MOOT 데이터베이스 설치 (Supabase SQL Editor 에 통째로 붙여넣고 Run)
-- migrations 폴더의 파일을 순서대로 합친 것. 새 프로젝트에서 한 번만 실행하세요.

-- ===== migrations/20261210000001_schema.sql =====
-- MOOT 스키마 (기획서 v0.2 기준)
-- 원칙
--  * 모든 쓰기는 security definer 함수로만 한다. 테이블 직접 insert/update/delete 권한은 주지 않는다.
--  * 글·댓글·리뷰의 author_id 는 어떤 공개 뷰/함수에서도 반환하지 않는다.
--  * 지역(regions)·광장(plazas) 단위로 나눠 전국 확장이 가능하게 한다.
--  * is_sample = true 인 행은 개발용 임시 데이터다. 운영 DB에는 넣지 않는다.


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

-- ===== migrations/20261210000002_functions.sql =====
-- MOOT 함수 · 뷰 · 권한
-- 쓰기는 모두 여기 함수로만. 오류는 'MOOT:코드' 형식으로 올려서 앱이 한국어 문구로 바꾼다.

-- ───────────────────────── 공통 도우미 ─────────────────────────
create or replace function public.moot_err(code text) returns void
language plpgsql as $$ begin raise exception 'MOOT:%', code using errcode = 'P0001'; end $$;

create or replace function public.kst_year() returns int
language sql stable as $$ select extract(year from (now() at time zone 'Asia/Seoul'))::int $$;

create or replace function public.setting(k text) returns jsonb
language sql stable security definer set search_path = public as $$
  select value from public.app_settings where key = k
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('moderator','operator','admin') from public.profiles where id = auth.uid()), false)
$$;

-- 활동 가능한 회원인지 확인하고 profile 을 돌려준다.
create or replace function public.require_member() returns public.profiles
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if auth.uid() is null then perform moot_err('LOGIN_REQUIRED'); end if;
  select * into p from profiles where id = auth.uid();
  if p.id is null or p.terms_agreed_at is null or p.age_confirmed_at is null
     or p.age_policy_version is distinct from (setting('age_policy_version'))::int then
    perform moot_err('ONBOARDING_REQUIRED');
  end if;
  if p.status = 'suspended' and p.suspended_until is not null and p.suspended_until <= now() then
    update profiles set status = 'active', suspended_until = null where id = p.id;
    p.status := 'active';
  end if;
  if p.status <> 'active' then perform moot_err('ACCOUNT_RESTRICTED'); end if;
  return p;
end $$;

-- 개인정보 패턴: 발견되면 종류를 돌려준다 (차단)
create or replace function public.pii_kind(t text) returns text
language sql immutable as $$
  select case
    when t ~ '01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}' then 'phone'
    when t ~* '[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z0-9.]+' then 'email'
    when t ~ '[0-9]{6}[ ]?-[ ]?[1-4][0-9]{6}' then 'rrn'
    when t ~ '[0-9][ ]*학년[ ]*[0-9]+[ ]*반' then 'grade_class'
    else null end
$$;

-- 학교 태그 글의 실명 의심 표현 (경고, 확인하면 통과)
create or replace function public.nameish(t text) returns boolean
language sql immutable as $$
  select t ~ '담임[ ]*[가-힣]{3}([^가-힣]|$)' and t !~ '담임[ ]*(선생|쌤)'
      or t ~ '[0-9]+[ ]*반[ ]*[가-힣]{3}([^가-힣]|$)'
$$;

create or replace function public.check_text(t text) returns void
language plpgsql as $$
declare k text := pii_kind(t);
begin
  if k is not null then perform moot_err('PII_' || upper(k)); end if;
end $$;

-- 하루 작성 한도 (가입 24시간 이내: 글 3 · 댓글 20, 이후: 글 10 · 댓글 100)
create or replace function public.check_rate(p public.profiles, what text) returns void
language plpgsql security definer set search_path = public as $$
declare n int; lim int; fresh boolean := p.created_at > now() - interval '24 hours';
begin
  if what = 'post' then
    select count(*) into n from posts where author_id = p.id and created_at > now() - interval '24 hours';
    lim := case when fresh then 3 else 10 end;
  else
    select count(*) into n from comments where author_id = p.id and created_at > now() - interval '24 hours';
    lim := case when fresh then 20 else 100 end;
  end if;
  if n >= lim then perform moot_err('RATE_LIMIT'); end if;
end $$;

-- 인증 회원 수 (배지 합치기 판단용)
create or replace function public.school_member_count(sid uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from memberships where school_id = sid and status = 'approved'
$$;

-- 글/댓글 배지: 인증한 학교가 그 글에 태그된 경우만. 인증 회원 5명 미만이면 'verified'
create or replace function public.badge_for(uid uuid, school_ids uuid[]) returns text
language plpgsql stable security definer set search_path = public as $$
declare m record;
begin
  select ms.relation, ms.school_id into m
    from memberships ms
   where ms.user_id = uid and ms.status = 'approved' and ms.school_id = any(school_ids)
   order by ms.relation = 'current' desc limit 1;
  if m.school_id is null then return null; end if;
  if school_member_count(m.school_id) < 5 then return 'verified'; end if;
  return m.relation;
end $$;

-- ───────────────────────── 가입 ─────────────────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.complete_onboarding(p_age_ok boolean, p_terms_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then perform moot_err('LOGIN_REQUIRED'); end if;
  if not coalesce(p_age_ok, false) or not coalesce(p_terms_ok, false) then perform moot_err('CONSENT_REQUIRED'); end if;
  insert into profiles(id) values (auth.uid()) on conflict do nothing;
  update profiles set age_confirmed_at = now(), terms_agreed_at = now(),
         age_policy_version = (setting('age_policy_version'))::int
   where id = auth.uid();
end $$;

create or replace function public.me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p profiles; r jsonb;
begin
  if auth.uid() is null then return null; end if;
  select * into p from profiles where id = auth.uid();
  if p.id is null then return null; end if;
  select jsonb_build_object(
    'role', p.role, 'status', p.status, 'suspended_until', p.suspended_until,
    'onboarded', p.terms_agreed_at is not null and p.age_policy_version = (setting('age_policy_version'))::int,
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('school_id', m.school_id, 'school_name', s.name, 'relation', m.relation, 'grad_year', m.grad_year))
                    from memberships m join schools s on s.id = m.school_id where m.user_id = p.id and m.status = 'approved'), '[]'::jsonb),
    'request', (select jsonb_build_object('id', v.id, 'school_id', v.school_id, 'school_name', s.name, 'relation', v.relation, 'status', v.status, 'reject_reason', v.reject_reason, 'created_at', v.created_at)
                  from verification_requests v join schools s on s.id = v.school_id
                 where v.user_id = p.id order by v.created_at desc limit 1),
    'unread', (select count(*) from notifications where user_id = p.id and read_at is null),
    'blocks', (select count(*) from user_blocks where blocker_id = p.id)
  ) into r;
  return r;
end $$;

-- 탈퇴: 계정을 비활성화하고 개인 연결 정보를 지운다. 글·댓글은 익명 상태로 남고 "탈퇴한 회원"으로 보이지 않는다(익명 번호 유지).
-- auth.users 삭제는 서버(서비스 키)에서 이어서 처리한다.
create or replace function public.withdraw() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then perform moot_err('LOGIN_REQUIRED'); end if;
  update profiles set status = 'withdrawn' where id = auth.uid();
  delete from memberships where user_id = auth.uid();
  delete from interests where user_id = auth.uid();
  delete from bookmarks where user_id = auth.uid();
  delete from notifications where user_id = auth.uid();
  delete from user_blocks where blocker_id = auth.uid();
  update verification_requests set status = 'rejected', reject_reason = '탈퇴' where user_id = auth.uid() and status = 'pending';
end $$;

-- ───────────────────────── 글 ─────────────────────────
create or replace function public.create_post(
  p_title text, p_body text, p_category text, p_kind text,
  p_region text, p_level text, p_school_ids uuid[], p_self_tag text,
  p_ack_warning boolean default false, p_plaza_slug text default 'cheonan-asan'
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  p profiles := require_member();
  pl plazas; new_id bigint; lv text; lvs text[]; badge text; sids uuid[] := coalesce(p_school_ids, '{}');
begin
  select * into pl from plazas where slug = p_plaza_slug and is_open;
  if pl.id is null then perform moot_err('PLAZA_CLOSED'); end if;
  if p_kind = 'guide' and p.role not in ('operator','admin') then perform moot_err('FORBIDDEN'); end if;
  if p_kind not in ('question','info','guide') then perform moot_err('BAD_INPUT'); end if;
  if cardinality(sids) > 3 then perform moot_err('TOO_MANY_SCHOOLS'); end if;
  if p_region is not null and not exists (select 1 from regions where code = p_region and id = any(pl.region_ids)) then
    perform moot_err('BAD_INPUT');
  end if;
  if exists (select 1 from unnest(sids) x where not exists (
      select 1 from schools s where s.id = x and s.region_id = any(pl.region_ids))) then
    perform moot_err('BAD_INPUT');
  end if;
  perform check_rate(p, 'post');
  perform check_text(p_title || ' ' || p_body);
  if cardinality(sids) > 0 and nameish(p_title || ' ' || p_body) and not coalesce(p_ack_warning, false) then
    perform moot_err('NAMEISH_WARNING');
  end if;

  select array_agg(distinct level) into lvs from schools where id = any(sids);
  lv := case when cardinality(lvs) = 1 then lvs[1] else p_level end;
  badge := case when p_kind = 'guide' then 'operator' else badge_for(p.id, sids) end;

  insert into posts(plaza_id, region_tag, school_level, category, kind, self_tag, author_id, author_badge, title, body, is_pinned)
  values (pl.id, p_region, lv, p_category, p_kind,
          case when p_kind = 'guide' then null else p_self_tag end,
          p.id, badge, trim(p_title), trim(p_body), false)
  returning id into new_id;

  insert into post_schools(post_id, school_id) select new_id, unnest(sids) on conflict do nothing;
  insert into post_aliases(post_id, user_id, alias_no) values (new_id, p.id, 0);

  -- 관심 학교로 등록한 회원에게 알림 (작성자 제외, 학교당 하루 1번)
  insert into notifications(user_id, kind, text, href)
  select distinct on (i.user_id) i.user_id, 'interest_post',
         '관심 학교 ' || s.name || '에 새 글이 올라왔어요: ' || left(trim(p_title), 40), '/post/' || new_id
    from interests i join schools s on s.id = i.school_id
   where i.school_id = any(sids) and i.user_id <> p.id
     and not exists (select 1 from notifications n where n.user_id = i.user_id and n.kind = 'interest_post'
                      and n.created_at > now() - interval '24 hours' and n.text like '관심 학교 ' || s.name || '%');
  return new_id;
end $$;

create or replace function public.update_post(p_id bigint, p_title text, p_body text, p_ack_warning boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); po posts;
begin
  select * into po from posts where id = p_id;
  if po.id is null or po.status = 'deleted' then perform moot_err('NOT_FOUND'); end if;
  if po.author_id <> p.id then perform moot_err('FORBIDDEN'); end if;
  perform check_text(p_title || ' ' || p_body);
  if exists (select 1 from post_schools where post_id = p_id) and nameish(p_title || ' ' || p_body) and not coalesce(p_ack_warning, false) then
    perform moot_err('NAMEISH_WARNING');
  end if;
  update posts set title = trim(p_title), body = trim(p_body), edited_at = now() where id = p_id;
end $$;

create or replace function public.delete_post(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare po posts;
begin
  if auth.uid() is null then perform moot_err('LOGIN_REQUIRED'); end if;
  select * into po from posts where id = p_id;
  if po.id is null then perform moot_err('NOT_FOUND'); end if;
  if po.author_id <> auth.uid() and not is_staff() then perform moot_err('FORBIDDEN'); end if;
  update posts set status = 'deleted' where id = p_id;
  if po.author_id <> auth.uid() then
    insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'delete', 'post', p_id::text);
  end if;
end $$;

create or replace function public.set_resolved(p_id bigint, p_resolved boolean) returns void
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); po posts;
begin
  select * into po from posts where id = p_id and status = 'visible';
  if po.id is null then perform moot_err('NOT_FOUND'); end if;
  if po.author_id <> p.id or po.kind <> 'question' then perform moot_err('FORBIDDEN'); end if;
  update posts set is_resolved = p_resolved where id = p_id;
end $$;

create or replace function public.record_view(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update posts set view_count = view_count + 1 where id = p_id and status = 'visible'
$$;

-- ───────────────────────── 댓글 ─────────────────────────
create or replace function public.create_comment(p_post_id bigint, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); po posts; al int; new_id bigint; sids uuid[];
begin
  select * into po from posts where id = p_post_id and status = 'visible';
  if po.id is null then perform moot_err('NOT_FOUND'); end if;
  if exists (select 1 from user_blocks where blocker_id = po.author_id and blocked_id = p.id) then
    perform moot_err('FORBIDDEN');
  end if;
  perform check_rate(p, 'comment');
  perform check_text(p_body);

  select alias_no into al from post_aliases where post_id = po.id and user_id = p.id;
  if al is null then
    perform pg_advisory_xact_lock(po.id);
    select coalesce(max(alias_no), 0) + 1 into al from post_aliases where post_id = po.id;
    insert into post_aliases(post_id, user_id, alias_no) values (po.id, p.id, al);
  end if;
  select array_agg(school_id) into sids from post_schools where post_id = po.id;

  insert into comments(post_id, author_id, alias_no, author_badge, body)
  values (po.id, p.id, al,
          case when p.role in ('operator','admin') and po.kind = 'guide' then 'operator' else badge_for(p.id, coalesce(sids, '{}')) end,
          trim(p_body))
  returning id into new_id;
  update posts set comment_count = comment_count + 1 where id = po.id;

  if po.author_id <> p.id then
    insert into notifications(user_id, kind, text, href)
    values (po.author_id, 'comment',
            case when po.kind = 'question' then '내 질문에 답변이 달렸어요: ' else '내 글에 댓글이 달렸어요: ' end || left(po.title, 40),
            '/post/' || po.id);
  end if;
  return new_id;
end $$;

create or replace function public.delete_comment(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare c comments;
begin
  if auth.uid() is null then perform moot_err('LOGIN_REQUIRED'); end if;
  select * into c from comments where id = p_id;
  if c.id is null or c.status = 'deleted' then perform moot_err('NOT_FOUND'); end if;
  if c.author_id <> auth.uid() and not is_staff() then perform moot_err('FORBIDDEN'); end if;
  update comments set status = 'deleted' where id = p_id;
  update posts set comment_count = greatest(comment_count - 1, 0) where id = c.post_id;
  if c.author_id <> auth.uid() then
    insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'delete', 'comment', p_id::text);
  end if;
end $$;

-- ───────────────────────── 반응 · 저장 · 관심 ─────────────────────────
create or replace function public.toggle_reaction(p_type text, p_target text) returns boolean
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); owner uuid; on_now boolean; d int;
begin
  if p_type = 'post_like' then
    select author_id into owner from posts where id = p_target::bigint and status = 'visible';
  elsif p_type in ('comment_like','comment_helpful') then
    select author_id into owner from comments where id = p_target::bigint and status = 'visible';
  elsif p_type = 'review_helpful' then
    select author_id into owner from reviews where id = p_target::uuid and status = 'visible';
  else perform moot_err('BAD_INPUT'); end if;
  if owner is null then perform moot_err('NOT_FOUND'); end if;
  if owner = p.id and p_type in ('comment_helpful','review_helpful') then perform moot_err('OWN_CONTENT'); end if;

  delete from reactions where user_id = p.id and target_type = p_type and target_id = p_target;
  if found then on_now := false; d := -1;
  else insert into reactions(user_id, target_type, target_id) values (p.id, p_type, p_target); on_now := true; d := 1;
  end if;

  if p_type = 'post_like' then update posts set like_count = greatest(like_count + d, 0) where id = p_target::bigint;
  elsif p_type = 'comment_like' then update comments set like_count = greatest(like_count + d, 0) where id = p_target::bigint;
  elsif p_type = 'comment_helpful' then update comments set helpful_count = greatest(helpful_count + d, 0) where id = p_target::bigint;
  else update reviews set helpful_count = greatest(helpful_count + d, 0) where id = p_target::uuid;
  end if;
  return on_now;
end $$;

create or replace function public.toggle_bookmark(p_post_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member();
begin
  delete from bookmarks where user_id = p.id and post_id = p_post_id;
  if found then return false; end if;
  if not exists (select 1 from posts where id = p_post_id and status = 'visible') then perform moot_err('NOT_FOUND'); end if;
  insert into bookmarks(user_id, post_id) values (p.id, p_post_id);
  return true;
end $$;

create or replace function public.toggle_interest(p_school_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member();
begin
  delete from interests where user_id = p.id and school_id = p_school_id;
  if found then return false; end if;
  if (select count(*) from interests where user_id = p.id) >= 20 then perform moot_err('TOO_MANY_INTERESTS'); end if;
  insert into interests(user_id, school_id) values (p.id, p_school_id);
  return true;
end $$;

create or replace function public.mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null
$$;

-- ───────────────────────── 신고 · 차단 ─────────────────────────
create or replace function public.content_author(p_type text, p_target text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare a uuid;
begin
  if p_type = 'post' then select author_id into a from posts where id = p_target::bigint;
  elsif p_type = 'comment' then select author_id into a from comments where id = p_target::bigint;
  elsif p_type = 'review' then select author_id into a from reviews where id = p_target::uuid;
  end if;
  return a;
end $$;

create or replace function public.set_content_status(p_type text, p_target text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_type = 'post' then update posts set status = p_status where id = p_target::bigint and status <> 'deleted';
  elsif p_type = 'comment' then update comments set status = p_status where id = p_target::bigint and status <> 'deleted';
  elsif p_type = 'review' then update reviews set status = p_status where id = p_target::uuid and status <> 'deleted';
  end if;
end $$;
revoke execute on function public.set_content_status(text, text, text) from public;

create or replace function public.report_content(p_type text, p_target text, p_reason text, p_detail text default null) returns void
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); a uuid; w int; total int;
begin
  a := content_author(p_type, p_target);
  if a is null then perform moot_err('NOT_FOUND'); end if;
  if a = p.id then perform moot_err('OWN_CONTENT'); end if;
  w := case when exists (select 1 from memberships where user_id = p.id and status = 'approved') then 3
            when p.created_at <= now() - interval '7 days' then 2 else 0 end;
  insert into reports(reporter_id, target_type, target_id, reason, detail, weight)
  values (p.id, p_type, p_target, p_reason, nullif(trim(coalesce(p_detail, '')), ''), w)
  on conflict (reporter_id, target_type, target_id) do nothing;
  if not found then perform moot_err('ALREADY_REPORTED'); end if;

  select coalesce(sum(weight), 0) into total from reports where target_type = p_type and target_id = p_target and status = 'open';
  if total >= 6 then
    if p_type = 'post' then update posts set status = 'hidden_auto' where id = p_target::bigint and status = 'visible';
    elsif p_type = 'comment' then update comments set status = 'hidden_auto' where id = p_target::bigint and status = 'visible';
    else update reviews set status = 'hidden_auto' where id = p_target::uuid and status = 'visible';
    end if;
  end if;
end $$;

create or replace function public.block_author(p_type text, p_target text) returns void
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); a uuid;
begin
  a := content_author(p_type, p_target);
  if a is null then perform moot_err('NOT_FOUND'); end if;
  if a = p.id then perform moot_err('OWN_CONTENT'); end if;
  if (select role from profiles where id = a) in ('operator','admin','moderator') then perform moot_err('CANNOT_BLOCK_STAFF'); end if;
  insert into user_blocks(blocker_id, blocked_id) values (p.id, a) on conflict do nothing;
end $$;

-- 차단 목록은 상대를 알 수 없는 키로만 보여준다
create or replace function public.my_blocks() returns table(block_key text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to(blocker_id::text || ':' || blocked_id::text, 'UTF8')), 'hex'), created_at
    from user_blocks where blocker_id = auth.uid() order by created_at desc
$$;

create or replace function public.unblock(p_key text) returns void
language sql security definer set search_path = public as $$
  delete from user_blocks where blocker_id = auth.uid()
     and encode(sha256(convert_to(blocker_id::text || ':' || blocked_id::text, 'UTF8')), 'hex') = p_key
$$;

-- ───────────────────────── 인증 · 리뷰 ─────────────────────────
create or replace function public.request_verification(p_school_id uuid, p_relation text, p_grad_year int, p_doc_kind text, p_doc_path text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); new_id uuid;
begin
  if not exists (select 1 from schools where id = p_school_id) then perform moot_err('NOT_FOUND'); end if;
  if p_relation = 'alumni' and (p_grad_year is null or p_grad_year < kst_year() - 3 or p_grad_year > kst_year()) then
    perform moot_err('ALUMNI_TOO_OLD');
  end if;
  if p_doc_path is null or split_part(p_doc_path, '/', 1) <> p.id::text then perform moot_err('BAD_INPUT'); end if;
  if exists (select 1 from verification_requests where user_id = p.id and status = 'pending') then perform moot_err('REQUEST_PENDING'); end if;
  if exists (select 1 from memberships where user_id = p.id and school_id = p_school_id and status = 'approved') then perform moot_err('ALREADY_VERIFIED'); end if;
  insert into verification_requests(user_id, school_id, relation, grad_year, doc_kind, doc_path)
  values (p.id, p_school_id, p_relation, case when p_relation = 'alumni' then p_grad_year end, p_doc_kind, p_doc_path)
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.create_review(
  p_school_id uuid, p_overall int,
  p_academics text, p_communication text, p_facilities text, p_student_life text, p_commute text,
  p_one_liner text, p_tag_ids int[], p_pros text, p_cons text, p_detail text, p_tip text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare p profiles := require_member(); m memberships; new_id uuid; tags int[] := coalesce(p_tag_ids, '{}');
begin
  select * into m from memberships where user_id = p.id and school_id = p_school_id and status = 'approved';
  if m.id is null then perform moot_err('VERIFY_REQUIRED'); end if;
  if m.relation = 'alumni' and (m.grad_year is null or m.grad_year < kst_year() - 3) then perform moot_err('ALUMNI_TOO_OLD'); end if;
  if exists (select 1 from reviews where author_id = p.id and school_id = p_school_id and review_year = kst_year() and status <> 'deleted') then
    perform moot_err('REVIEW_EXISTS');
  end if;
  if cardinality(tags) > 5 then perform moot_err('TOO_MANY_TAGS'); end if;
  perform check_text(concat_ws(' ', p_one_liner, p_pros, p_cons, p_detail, p_tip));
  insert into reviews(school_id, author_id, membership_id, relation, review_year, overall,
                      academics, communication, facilities, student_life, commute,
                      one_liner, pros, cons, detail, tip)
  values (p_school_id, p.id, m.id, m.relation, kst_year(), p_overall,
          p_academics, p_communication, p_facilities, p_student_life, p_commute,
          trim(p_one_liner), nullif(trim(p_pros), ''), nullif(trim(p_cons), ''), nullif(trim(p_detail), ''), nullif(trim(p_tip), ''))
  returning id into new_id;
  insert into review_tags(review_id, tag_id)
  select new_id, t from unnest(tags) t where exists (select 1 from review_tag_defs d where d.id = t and d.is_active);
  return new_id;
end $$;

-- ───────────────────────── 운영 도구 ─────────────────────────
create or replace function public.require_staff() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then perform moot_err('FORBIDDEN'); end if;
end $$;

create or replace function public.admin_open_doc(p_request_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare path text;
begin
  perform require_staff();
  select doc_path into path from verification_requests where id = p_request_id;
  insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'view_doc', 'verification', p_request_id::text);
  return path;
end $$;

-- 승인/반려. 반환값은 지워야 할 서류 경로 (서버가 storage 에서 삭제)
create or replace function public.admin_review_verification(p_id uuid, p_approve boolean, p_reason text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v verification_requests; s schools;
begin
  perform require_staff();
  select * into v from verification_requests where id = p_id for update;
  if v.id is null or v.status <> 'pending' then perform moot_err('NOT_FOUND'); end if;
  select * into s from schools where id = v.school_id;
  update verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else coalesce(nullif(trim(p_reason), ''), '서류로 확인하기 어려워요') end,
         reviewed_by = auth.uid(), reviewed_at = now(), doc_path = null, doc_deleted_at = now()
   where id = p_id;
  if p_approve then
    insert into memberships(user_id, school_id, relation, grad_year)
    values (v.user_id, v.school_id, v.relation, v.grad_year)
    on conflict (user_id, school_id) do update set relation = excluded.relation, grad_year = excluded.grad_year, status = 'approved', approved_at = now();
    insert into notifications(user_id, kind, text, href)
    values (v.user_id, 'verification', '학교 인증이 승인됐어요. 이제 ' || s.name || ' 리뷰를 쓸 수 있어요', '/school/' || s.id || '/reviews');
  else
    insert into notifications(user_id, kind, text, href)
    values (v.user_id, 'verification', '학교 인증이 반려됐어요. 사유를 확인해 주세요', '/me/verify');
  end if;
  insert into admin_audit_logs(actor_id, action, target_type, target_id, meta)
  values (auth.uid(), case when p_approve then 'approve' else 'reject' end, 'verification', p_id::text, jsonb_build_object('reason', p_reason));
  return v.doc_path;
end $$;

create or replace function public.admin_handle_report(p_report_id bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  perform require_staff();
  select * into r from reports where id = p_report_id;
  if r.id is null then perform moot_err('NOT_FOUND'); end if;
  -- 같은 대상의 열린 신고를 한 번에 처리
  update reports set status = case when p_accept then 'accepted' else 'dismissed' end, handled_by = auth.uid(), handled_at = now()
   where target_type = r.target_type and target_id = r.target_id and status = 'open';
  if p_accept then
    perform set_content_status(r.target_type, r.target_id, 'hidden');
  else
    -- 자동 숨김이었다면 되돌린다
    if r.target_type = 'post' then update posts set status = 'visible' where id = r.target_id::bigint and status = 'hidden_auto';
    elsif r.target_type = 'comment' then update comments set status = 'visible' where id = r.target_id::bigint and status = 'hidden_auto';
    else update reviews set status = 'visible' where id = r.target_id::uuid and status = 'hidden_auto';
    end if;
  end if;
  insert into admin_audit_logs(actor_id, action, target_type, target_id)
  values (auth.uid(), case when p_accept then 'report_accept' else 'report_dismiss' end, r.target_type, r.target_id);
end $$;

create or replace function public.admin_set_status(p_type text, p_target text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_staff();
  if p_status not in ('visible','hidden','deleted') then perform moot_err('BAD_INPUT'); end if;
  perform set_content_status(p_type, p_target, p_status);
  insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'set_' || p_status, p_type, p_target);
end $$;

-- 제재는 콘텐츠를 기준으로 한다. 운영자도 작성자 ID 를 직접 보지 않는다.
create or replace function public.admin_sanction(p_type text, p_target text, p_kind text, p_days int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid; u timestamptz;
begin
  perform require_staff();
  a := content_author(p_type, p_target);
  if a is null then perform moot_err('NOT_FOUND'); end if;
  if p_kind not in ('warn','suspend','ban') then perform moot_err('BAD_INPUT'); end if;
  u := case when p_kind = 'suspend' then now() + make_interval(days => greatest(coalesce(p_days, 7), 1)) end;
  insert into sanctions(user_id, kind, until, reason, created_by) values (a, p_kind, u, p_reason, auth.uid());
  if p_kind = 'suspend' then update profiles set status = 'suspended', suspended_until = u where id = a;
  elsif p_kind = 'ban' then update profiles set status = 'banned' where id = a;
  end if;
  insert into notifications(user_id, kind, text, href)
  values (a, 'sanction',
          case p_kind when 'warn' then '운영정책 위반으로 경고를 받았어요: ' when 'suspend' then '운영정책 위반으로 이용이 ' || coalesce(p_days, 7) || '일 제한됐어요: ' else '운영정책 위반으로 이용이 정지됐어요: ' end || p_reason,
          '/me');
  insert into admin_audit_logs(actor_id, action, target_type, target_id, meta)
  values (auth.uid(), 'sanction_' || p_kind, p_type, p_target, jsonb_build_object('days', p_days, 'reason', p_reason));
end $$;

create or replace function public.admin_upsert_commute(p_school_id uuid, p_has_bus boolean, p_summary text, p_source_url text, p_checked date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('operator','admin') then perform moot_err('FORBIDDEN'); end if;
  if coalesce(trim(p_source_url), '') !~ '^https?://' or p_checked is null then perform moot_err('SOURCE_REQUIRED'); end if;
  insert into school_commute_official(school_id, has_school_bus, summary, source_url, source_checked_at, updated_by, updated_at)
  values (p_school_id, p_has_bus, trim(p_summary), trim(p_source_url), p_checked, auth.uid(), now())
  on conflict (school_id) do update set has_school_bus = excluded.has_school_bus, summary = excluded.summary,
     source_url = excluded.source_url, source_checked_at = excluded.source_checked_at, updated_by = excluded.updated_by, updated_at = now();
  insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'commute_upsert', 'school', p_school_id::text);
end $$;

create or replace function public.admin_pin_post(p_id bigint, p_pinned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('operator','admin') then perform moot_err('FORBIDDEN'); end if;
  update posts set is_pinned = p_pinned where id = p_id and kind = 'guide';
  insert into admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), case when p_pinned then 'pin' else 'unpin' end, 'post', p_id::text);
end $$;

-- ───────────────────────── 공개 뷰 ─────────────────────────
-- 비회원은 본문 앞 3줄(최대 200자)만 본다. author_id 는 내보내지 않는다.
create or replace view public.posts_public as
select po.id, pl.slug as plaza, po.region_tag, po.school_level, po.category, po.kind, po.is_resolved, po.is_pinned,
       po.self_tag, po.author_badge, po.title,
       case when auth.uid() is null
            then left(array_to_string((string_to_array(po.body, E'\n'))[1:(public.setting('guest_preview_lines'))::int], E'\n'), 200)
            else po.body end as body,
       (auth.uid() is null and (cardinality(string_to_array(po.body, E'\n')) > (public.setting('guest_preview_lines'))::int or char_length(po.body) > 200)) as body_truncated,
       po.like_count, po.comment_count, po.view_count, po.created_at, po.edited_at,
       (po.author_id = auth.uid()) as is_mine,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'post_like' and r.target_id = po.id::text) as liked,
       exists (select 1 from public.bookmarks b where b.user_id = auth.uid() and b.post_id = po.id) as bookmarked,
       coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'level', s.level) order by s.name)
                   from public.post_schools ps join public.schools s on s.id = ps.school_id where ps.post_id = po.id), '[]'::jsonb) as schools,
       coalesce((select array_agg(ps.school_id) from public.post_schools ps where ps.post_id = po.id), '{}') as school_ids
  from public.posts po join public.plazas pl on pl.id = po.plaza_id
 where po.status = 'visible'
   and not exists (select 1 from public.user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = po.author_id);

-- 댓글은 로그인한 회원만
create or replace view public.comments_public as
select c.id, c.post_id, c.alias_no, c.author_badge, c.body, c.like_count, c.helpful_count, c.created_at,
       (c.author_id = auth.uid()) as is_mine,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'comment_like' and r.target_id = c.id::text) as liked,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'comment_helpful' and r.target_id = c.id::text) as helped
  from public.comments c
 where c.status = 'visible' and auth.uid() is not null
   and not exists (select 1 from public.user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = c.author_id);

-- 리뷰: 작성 시기는 월 단위. 인증 회원 5명 미만 학교는 관계를 합쳐 표시
create or replace view public.reviews_public as
select rv.id, rv.school_id,
       case when public.school_member_count(rv.school_id) < 5 then 'verified' else rv.relation end as badge,
       rv.overall, rv.academics, rv.communication, rv.facilities, rv.student_life, rv.commute,
       rv.one_liner, rv.pros, rv.cons, rv.detail, rv.tip, rv.helpful_count,
       to_char(rv.created_at at time zone 'Asia/Seoul', 'YYYY.MM') as month,
       date_trunc('month', rv.created_at) as sort_month,
       coalesce((select jsonb_agg(d.label order by d.sort) from public.review_tags t join public.review_tag_defs d on d.id = t.tag_id where t.review_id = rv.id), '[]'::jsonb) as tags,
       (rv.author_id = auth.uid()) as is_mine,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'review_helpful' and r.target_id = rv.id::text) as helped
  from public.reviews rv
 where rv.status = 'visible'
   and not exists (select 1 from public.user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = rv.author_id);

-- 리뷰 요약: 3개 미만이면 평균·비율·키워드를 null 로
create or replace view public.school_review_summary as
with base as (
  select school_id, count(*)::int as n, avg(overall)::numeric(3,2) as avg_overall,
         jsonb_build_object(
           'academics', jsonb_build_object('good', count(*) filter (where academics='good'), 'ok', count(*) filter (where academics='ok'), 'bad', count(*) filter (where academics='bad'), 'unknown', count(*) filter (where academics='unknown')),
           'communication', jsonb_build_object('good', count(*) filter (where communication='good'), 'ok', count(*) filter (where communication='ok'), 'bad', count(*) filter (where communication='bad'), 'unknown', count(*) filter (where communication='unknown')),
           'facilities', jsonb_build_object('good', count(*) filter (where facilities='good'), 'ok', count(*) filter (where facilities='ok'), 'bad', count(*) filter (where facilities='bad'), 'unknown', count(*) filter (where facilities='unknown')),
           'student_life', jsonb_build_object('good', count(*) filter (where student_life='good'), 'ok', count(*) filter (where student_life='ok'), 'bad', count(*) filter (where student_life='bad'), 'unknown', count(*) filter (where student_life='unknown')),
           'commute', jsonb_build_object('good', count(*) filter (where commute='good'), 'ok', count(*) filter (where commute='ok'), 'bad', count(*) filter (where commute='bad'), 'unknown', count(*) filter (where commute='unknown'))
         ) as items
    from public.reviews where status = 'visible' group by school_id
)
select b.school_id, b.n as review_count,
       case when b.n >= 3 then b.avg_overall end as overall_avg,
       case when b.n >= 3 then b.items end as items,
       case when b.n >= 3 then (select jsonb_agg(x.label) from (
            select d.label from public.review_tags t join public.review_tag_defs d on d.id = t.tag_id
              join public.reviews r on r.id = t.review_id
             where r.school_id = b.school_id and r.status = 'visible'
             group by d.label order by count(*) desc, d.label limit 5) x) end as top_tags
  from base b;

create or replace view public.schools_public as
select s.id, s.name, s.level, s.founding, s.hs_type, s.coed, s.address, s.dong, s.homepage,
       s.is_sample, s.data_source, s.data_as_of, s.created_at,
       r.code as region_code, r.short_name as region_name,
       st.students, st.classes, st.teachers, st.source as stats_source, st.as_of as stats_as_of,
       coalesce(rs.review_count, 0) as review_count, rs.overall_avg,
       (select count(*)::int from public.post_schools ps join public.posts po on po.id = ps.post_id
         where ps.school_id = s.id and po.status = 'visible') as story_count,
       (select count(*)::int from public.post_schools ps join public.posts po on po.id = ps.post_id
         where ps.school_id = s.id and po.status = 'visible' and po.created_at > now() - interval '7 days') as new_story_count,
       exists (select 1 from public.interests i where i.user_id = auth.uid() and i.school_id = s.id) as is_interest
  from public.schools s
  join public.regions r on r.id = s.region_id
  left join public.school_official_stats st on st.school_id = s.id
  left join public.school_review_summary rs on rs.school_id = s.id;

create or replace view public.my_notifications as
select id, kind, text, href, read_at, created_at from public.notifications where user_id = auth.uid();

-- 운영용 뷰 (운영팀만 행이 보인다)
create or replace view public.admin_report_queue as
select min(r.id) as report_id, r.target_type, r.target_id, count(*)::int as report_count, sum(r.weight)::int as weight,
       array_agg(distinct r.reason) as reasons, max(r.created_at) as last_reported_at,
       case r.target_type
         when 'post' then (select po.status from public.posts po where po.id::text = r.target_id)
         when 'comment' then (select c.status from public.comments c where c.id::text = r.target_id)
         else (select rv.status from public.reviews rv where rv.id::text = r.target_id) end as target_status,
       case r.target_type
         when 'post' then (select po.title || E'\n' || left(po.body, 300) from public.posts po where po.id::text = r.target_id)
         when 'comment' then (select left(c.body, 300) from public.comments c where c.id::text = r.target_id)
         else (select left(rv.one_liner || ' ' || coalesce(rv.detail, ''), 300) from public.reviews rv where rv.id::text = r.target_id) end as preview,
       case r.target_type
         when 'post' then '/post/' || r.target_id
         when 'comment' then (select '/post/' || c.post_id from public.comments c where c.id::text = r.target_id)
         else (select '/school/' || rv.school_id || '/reviews' from public.reviews rv where rv.id::text = r.target_id) end as href
  from public.reports r
 where r.status = 'open' and public.is_staff()
 group by r.target_type, r.target_id;

create or replace view public.admin_verification_queue as
select v.id, v.relation, v.grad_year, v.doc_kind, v.created_at, s.name as school_name, s.id as school_id,
       (v.doc_path is not null) as has_doc
  from public.verification_requests v join public.schools s on s.id = v.school_id
 where v.status = 'pending' and public.is_staff();

create or replace view public.admin_unanswered as
select po.id, po.title, po.created_at
  from public.posts po
 where po.kind = 'question' and po.status = 'visible' and po.comment_count = 0
   and po.created_at < now() - interval '48 hours' and public.is_staff();

-- ───────────────────────── 권한 ─────────────────────────
alter table public.regions enable row level security;
alter table public.plazas enable row level security;
alter table public.schools enable row level security;
alter table public.school_official_stats enable row level security;
alter table public.school_commute_official enable row level security;
alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.verification_requests enable row level security;
alter table public.posts enable row level security;
alter table public.post_schools enable row level security;
alter table public.post_aliases enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.review_tag_defs enable row level security;
alter table public.reviews enable row level security;
alter table public.review_tags enable row level security;
alter table public.interests enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.sanctions enable row level security;
alter table public.admin_audit_logs enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- 공개 기본 데이터: 읽기만
create policy read_all on public.regions for select using (true);
create policy read_all on public.plazas for select using (true);
create policy read_all on public.schools for select using (true);
create policy read_all on public.school_official_stats for select using (true);
create policy read_all on public.school_commute_official for select using (true);
create policy read_active on public.review_tag_defs for select using (is_active);
create policy read_public on public.app_settings for select using (is_public);
grant select on public.regions, public.plazas, public.schools, public.school_official_stats,
  public.school_commute_official, public.review_tag_defs, public.app_settings to anon, authenticated;
-- interests/bookmarks 는 본인 것만 직접 읽는다 (관심 학교 목록, 저장한 글)
create policy own_rows on public.interests for select using (user_id = auth.uid());
create policy own_rows on public.bookmarks for select using (user_id = auth.uid());
grant select on public.interests, public.bookmarks to authenticated;

-- 뷰
grant select on public.posts_public, public.comments_public, public.reviews_public, public.school_review_summary, public.schools_public to anon, authenticated;
grant select on public.my_notifications, public.admin_report_queue, public.admin_verification_queue, public.admin_unanswered to authenticated;

-- 함수: 기본 실행 권한을 거두고 필요한 것만 연다
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.setting(text), public.is_staff(), public.school_member_count(uuid) to anon, authenticated;
grant execute on function
  public.me(), public.complete_onboarding(boolean, boolean), public.withdraw(),
  public.create_post(text, text, text, text, text, text, uuid[], text, boolean, text),
  public.update_post(bigint, text, text, boolean), public.delete_post(bigint), public.set_resolved(bigint, boolean),
  public.create_comment(bigint, text), public.delete_comment(bigint),
  public.toggle_reaction(text, text), public.toggle_bookmark(bigint), public.toggle_interest(uuid),
  public.mark_notifications_read(), public.report_content(text, text, text, text), public.block_author(text, text),
  public.my_blocks(), public.unblock(text),
  public.request_verification(uuid, text, int, text, text),
  public.create_review(uuid, int, text, text, text, text, text, text, int[], text, text, text, text),
  public.admin_open_doc(uuid), public.admin_review_verification(uuid, boolean, text), public.admin_handle_report(bigint, boolean),
  public.admin_set_status(text, text, text), public.admin_sanction(text, text, text, int, text),
  public.admin_upsert_commute(uuid, boolean, text, text, date), public.admin_pin_post(bigint, boolean)
to authenticated;
grant execute on function public.record_view(bigint) to anon, authenticated;

-- ===== migrations/20261210000003_base_data.sql =====
-- 기본 설정과 실제 운영에 쓰는 기준 데이터 (임시 데이터 아님)

insert into public.regions(code, sido, name, short_name, sort) values
  ('cheonan_dongnam', '충청남도', '천안시 동남구', '천안 동남구', 1),
  ('cheonan_seobuk',  '충청남도', '천안시 서북구', '천안 서북구', 2),
  ('asan',            '충청남도', '아산시',        '아산',        3);

insert into public.plazas(slug, name, region_ids, is_open)
select 'cheonan-asan', '천안·아산 학부모 광장', array_agg(id order by sort), true from public.regions;

-- 가입 연령 기준은 결정 보류 상태(기획서 5장). 기준이 바뀌면 값과 버전만 올린다.
insert into public.app_settings(key, value, is_public) values
  ('min_age', '19', true),
  ('age_policy_version', '1', true),
  ('guest_preview_lines', '3', true);

-- 리뷰 키워드 (기획서 4-2 예시에서 출발. 운영팀이 관리)
insert into public.review_tag_defs(label, sort) values
  ('공부 분위기 좋음', 1), ('동아리 활발', 2), ('선생님 소통 빠름', 3), ('생활지도 꼼꼼', 4), ('급식 만족', 5),
  ('셔틀 편리', 6), ('학원가 가까움', 7), ('행사 많음', 8), ('숙제·수행 많음', 9), ('규정 엄격', 10);

-- 인증 서류 저장소 (비공개). Supabase 에서만 실행된다.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
    values ('verification-docs', 'verification-docs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
    on conflict (id) do nothing;

    execute $p$create policy "verify docs: upload own folder" on storage.objects for insert to authenticated
      with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "verify docs: staff read" on storage.objects for select to authenticated
      using (bucket_id = 'verification-docs' and public.is_staff())$p$;
    execute $p$create policy "verify docs: staff delete" on storage.objects for delete to authenticated
      using (bucket_id = 'verification-docs' and public.is_staff())$p$;
  end if;
end $$;

-- ===== migrations/20261214000001_school_badge.sql =====
-- MOOT: 학교 인증을 마친 회원은 글·댓글의 익명 닉네임 옆에 인증 학교 이름을 표시한다.
-- 글을 쓴 뒤에 인증이 승인되어도 바로 표시된다(조회할 때 계산). author_id 는 여전히 내보내지 않는다.
-- 학교가 여러 곳이면: 글에 태그한 학교 → 재학 중(current) → 최근 승인 순으로 하나만 고른다.

create or replace function public.author_school(uid uuid, prefer uuid[]) returns text
language sql stable security definer set search_path = public as $$
  select s.name
    from memberships ms join schools s on s.id = ms.school_id
   where ms.user_id = uid and ms.status = 'approved'
   order by (ms.school_id = any(coalesce(prefer, '{}'))) desc, (ms.relation = 'current') desc, ms.approved_at desc
   limit 1
$$;
revoke all on function public.author_school(uuid, uuid[]) from public;

-- 공개 뷰에서 부르는 함수. 글·댓글 id 만 받으므로 뷰에 보이는 것 이상은 알려 주지 않는다.
create or replace function public.post_author_school(p_post_id bigint) returns text
language sql stable security definer set search_path = public as $$
  select case when po.kind = 'guide' then null
              else author_school(po.author_id, (select array_agg(ps.school_id) from post_schools ps where ps.post_id = po.id)) end
    from posts po where po.id = p_post_id and po.status = 'visible'
$$;
create or replace function public.comment_author_school(p_comment_id bigint) returns text
language sql stable security definer set search_path = public as $$
  select case when c.author_badge = 'operator' then null
              else author_school(c.author_id, (select array_agg(ps.school_id) from post_schools ps where ps.post_id = c.post_id)) end
    from comments c where c.id = p_comment_id and c.status = 'visible'
$$;
revoke all on function public.post_author_school(bigint), public.comment_author_school(bigint) from public;
grant execute on function public.post_author_school(bigint), public.comment_author_school(bigint) to anon, authenticated;

create or replace view public.posts_public as
select po.id, pl.slug as plaza, po.region_tag, po.school_level, po.category, po.kind, po.is_resolved, po.is_pinned,
       po.self_tag, po.author_badge, po.title,
       case when auth.uid() is null
            then left(array_to_string((string_to_array(po.body, E'\n'))[1:(public.setting('guest_preview_lines'))::int], E'\n'), 200)
            else po.body end as body,
       (auth.uid() is null and (cardinality(string_to_array(po.body, E'\n')) > (public.setting('guest_preview_lines'))::int or char_length(po.body) > 200)) as body_truncated,
       po.like_count, po.comment_count, po.view_count, po.created_at, po.edited_at,
       (po.author_id = auth.uid()) as is_mine,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'post_like' and r.target_id = po.id::text) as liked,
       exists (select 1 from public.bookmarks b where b.user_id = auth.uid() and b.post_id = po.id) as bookmarked,
       coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'level', s.level) order by s.name)
                   from public.post_schools ps join public.schools s on s.id = ps.school_id where ps.post_id = po.id), '[]'::jsonb) as schools,
       coalesce((select array_agg(ps.school_id) from public.post_schools ps where ps.post_id = po.id), '{}') as school_ids,
       public.post_author_school(po.id) as author_school
  from public.posts po join public.plazas pl on pl.id = po.plaza_id
 where po.status = 'visible'
   and not exists (select 1 from public.user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = po.author_id);

create or replace view public.comments_public as
select c.id, c.post_id, c.alias_no, c.author_badge, c.body, c.like_count, c.helpful_count, c.created_at,
       (c.author_id = auth.uid()) as is_mine,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'comment_like' and r.target_id = c.id::text) as liked,
       exists (select 1 from public.reactions r where r.user_id = auth.uid() and r.target_type = 'comment_helpful' and r.target_id = c.id::text) as helped,
       public.comment_author_school(c.id) as author_school
  from public.comments c
 where c.status = 'visible' and auth.uid() is not null
   and not exists (select 1 from public.user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = c.author_id);

-- ===== migrations/20261215000001_school_neis_code.sql =====
-- MOOT: 급식정보(NEIS) 조회에 필요한 학교 코드를 공개 뷰에 추가한다. 공개된 공식 코드라 노출돼도 괜찮다.
-- 기존 열은 그대로 두고 맨 뒤에만 덧붙인다.
create or replace view public.schools_public as
select s.id, s.name, s.level, s.founding, s.hs_type, s.coed, s.address, s.dong, s.homepage,
       s.is_sample, s.data_source, s.data_as_of, s.created_at,
       r.code as region_code, r.short_name as region_name,
       st.students, st.classes, st.teachers, st.source as stats_source, st.as_of as stats_as_of,
       coalesce(rs.review_count, 0) as review_count, rs.overall_avg,
       (select count(*)::int from public.post_schools ps join public.posts po on po.id = ps.post_id
         where ps.school_id = s.id and po.status = 'visible') as story_count,
       (select count(*)::int from public.post_schools ps join public.posts po on po.id = ps.post_id
         where ps.school_id = s.id and po.status = 'visible' and po.created_at > now() - interval '7 days') as new_story_count,
       exists (select 1 from public.interests i where i.user_id = auth.uid() and i.school_id = s.id) as is_interest,
       s.neis_code, s.edu_office_code
  from public.schools s
  join public.regions r on r.id = s.region_id
  left join public.school_official_stats st on st.school_id = s.id
  left join public.school_review_summary rs on rs.school_id = s.id;

-- ===== migrations/20261215000002_withdraw_erase_account.sql =====
-- MOOT: 탈퇴 시 로그인 계정 정보(이메일·카카오 연결·세션)를 지운다.
-- 글·댓글·리뷰는 author_id 로 연결돼 있어 계정 행 자체는 남기되, 사람을 알아볼 수 있는 값은 모두 없앤다.
create or replace function public.withdraw() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform moot_err('LOGIN_REQUIRED'); end if;
  update profiles set status = 'withdrawn' where id = uid;
  delete from memberships where user_id = uid;
  delete from interests where user_id = uid;
  delete from bookmarks where user_id = uid;
  delete from notifications where user_id = uid;
  delete from user_blocks where blocker_id = uid;
  update verification_requests set status = 'rejected', reject_reason = '탈퇴' where user_id = uid and status = 'pending';
  -- 로그인 계정 정보 삭제 (Supabase Auth). 같은 이메일로 다시 가입하면 새 계정이 된다.
  update auth.users set email = 'withdrawn-' || uid::text || '@deleted.invalid', email_change = '', phone = null,
         raw_user_meta_data = '{}'::jsonb, banned_until = 'infinity'
   where id = uid;
  if to_regclass('auth.identities') is not null then execute 'delete from auth.identities where user_id = $1' using uid; end if;
  if to_regclass('auth.sessions') is not null then execute 'delete from auth.sessions where user_id = $1' using uid; end if;
  if to_regclass('auth.refresh_tokens') is not null then execute 'delete from auth.refresh_tokens where user_id = $1::text' using uid; end if;
end $$;
