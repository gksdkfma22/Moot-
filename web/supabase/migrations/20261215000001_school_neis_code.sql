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
