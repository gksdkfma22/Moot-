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
