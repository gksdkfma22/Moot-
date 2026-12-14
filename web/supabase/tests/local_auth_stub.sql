-- 로컬 Postgres 에서 마이그레이션을 검증하기 위한 Supabase auth 흉내 (Supabase 에는 적용하지 않음)
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end $$;
grant usage on schema public to anon, authenticated;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users(id uuid primary key, email text, email_change text, phone text, raw_user_meta_data jsonb, banned_until timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
do $$ begin if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login password 'localtest' noinherit; end if; end $$;
grant anon, authenticated to authenticator;
