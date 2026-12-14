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
