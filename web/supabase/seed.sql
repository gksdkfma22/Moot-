-- 개발용 임시 데이터 (로컬 `supabase db reset` 에서만 적용. 운영 DB 에 넣지 않는다)
-- 모든 학교는 가상의 학교이고 is_sample = true 로 표시된다. 화면에 "예시 데이터" 표시가 붙는다.
-- 실제 학교는 scripts/import-schools.mjs 로 NEIS 에서 가져온다.
with r as (select id, code from public.regions)
insert into public.schools(name, level, founding, hs_type, coed, region_id, dong, address, is_sample, data_source, data_as_of)
select v.name, v.level, v.founding, v.hs_type, v.coed, r.id, v.dong, '충청남도 ' || v.addr, true, 'SAMPLE', date '2026-03-01'
from (values
  ('다온중학교','mi','public',null,'coed','cheonan_seobuk','불당동','천안시 서북구 불당동'),
  ('가람고등학교','hi','public','일반고','coed','cheonan_seobuk','쌍용동','천안시 서북구 쌍용동'),
  ('청솔중학교','mi','public',null,'coed','cheonan_dongnam','신방동','천안시 동남구 신방동'),
  ('해솔초등학교','el','public',null,'coed','cheonan_dongnam','청당동','천안시 동남구 청당동'),
  ('새빛초등학교','el','public',null,'coed','cheonan_seobuk','백석동','천안시 서북구 백석동'),
  ('서림여자고등학교','hi','private','일반고','girls','cheonan_dongnam','원성동','천안시 동남구 원성동'),
  ('온누리초등학교','el','public',null,'coed','asan','배방읍','아산시 배방읍'),
  ('여울중학교','mi','public',null,'coed','asan','탕정면','아산시 탕정면'),
  ('한울고등학교','hi','public','일반고','coed','asan','용화동','아산시 용화동'),
  ('솔빛초등학교','el','public',null,'coed','cheonan_dongnam','청수동','천안시 동남구 청수동'),
  ('누리중학교','mi','public',null,'coed','cheonan_seobuk','두정동','천안시 서북구 두정동'),
  ('바른고등학교','hi','private','자율고','boys','asan','모종동','아산시 모종동')
) as v(name, level, founding, hs_type, coed, rcode, dong, addr)
join r on r.code = v.rcode;

insert into public.school_official_stats(school_id, students, classes, teachers, source, as_of)
select id, 300 + (abs(hashtext(name)) % 900), 12 + (abs(hashtext(name)) % 30), 20 + (abs(hashtext(name)) % 60), '예시 데이터', date '2026-03-01'
from public.schools where is_sample;
