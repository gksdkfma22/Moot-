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
