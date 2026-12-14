# NEIS 학교기본정보 엑셀(전국학교정보.xls) → 천안·아산 schools upsert SQL
# 사용: pip install pandas xlrd && python3 web/scripts/neis-xls-to-sql.py 전국학교정보.xls web/supabase/data/schools_cheonan_asan.sql
import sys, re, pandas as pd
src, out = sys.argv[1], sys.argv[2]
df = pd.read_excel(src, engine='xlrd', dtype=str).fillna('')
df = df.apply(lambda c: c.str.strip())
LEVEL={'초등학교':'el','중학교':'mi','고등학교':'hi'}
FOUND={'공립':'public','사립':'private','국립':'national'}
COED={'남여공학':'coed','남':'boys','여':'girls'}
def region(a):
    if '천안시 동남구' in a: return 'cheonan_dongnam'
    if '천안시 서북구' in a: return 'cheonan_seobuk'
    if '아산시' in a: return 'asan'
def dong(a, d):
    m = re.search(r'\s([가-힣0-9]+[읍면])\s', a)
    if m: return m.group(1)
    m = re.search(r'\(([가-힣0-9]+동)', d)
    return m.group(1) if m else None
def q(v): return 'null' if v in (None,'') else "'" + str(v).replace("'", "''") + "'"
rows=[]; skipped=[]
for _, r in df.iterrows():
    a = r['도로명주소']; reg = region(a)
    if r['시도교육청코드']!='N10' or not reg: continue
    lv = LEVEL.get(r['학교종류명'])
    if not lv or not re.fullmatch(r'\d{7}', r['행정표준코드']):
        skipped.append(f"{r['학교명']}({r['학교종류명']})"); continue
    hp = r['홈페이지주소']; hp = hp if re.match(r'https?://[^/\s]+\.', hp) else ''
    rows.append((r['행정표준코드'], r['시도교육청코드'], reg, r['학교명'], lv, FOUND.get(r['설립명']),
                 r['고등학교구분명'] if lv=='hi' else '', COED.get(r['남녀공학구분명']), a, dong(a, r['도로명상세주소']), hp))
asof = max(df.loc[df['시도교육청코드']=='N10','수정일자'])
asof = f"{asof[:4]}-{asof[4:6]}-{asof[6:]}"
from collections import Counter
print(len(rows), Counter((x[2],x[4]) for x in rows), 'skipped:', skipped, 'asof', asof, file=sys.stderr)
with open(out,'w') as f:
    f.write(f"""-- MOOT(무트) · 천안·아산 학교 기본정보 {len(rows)}곳
-- 출처: NEIS 학교기본정보(전국학교정보.xls), 기준일 {asof}
-- 실행 위치: Supabase 프로젝트 'Moot무트' → SQL Editor. 여러 번 실행해도 안전(같은 학교는 갱신).
-- 제외: 특수학교·각종학교·방송통신학교·코드 미부여(가칭) 학교
begin;
insert into public.schools (neis_code, edu_office_code, region_id, name, level, founding, hs_type, coed, address, dong, homepage, is_sample, data_source, data_as_of)
select v.neis_code, v.edu, r.id, v.name, v.level, v.founding, v.hs_type, v.coed, v.address, v.dong, v.homepage, false, 'NEIS', date '{asof}'
from (values
""")
    f.write(',\n'.join('  (' + ', '.join(q(x) for x in (c, e, rg, n, l)) + ', ' + ', '.join(q(x) for x in (fo, hs, co, ad, dg, hp)) + ')'
                       for c,e,rg,n,l,fo,hs,co,ad,dg,hp in rows))
    f.write(f"""
) as v(neis_code, edu, region_code, name, level, founding, hs_type, coed, address, dong, homepage)
join public.regions r on r.code = v.region_code
on conflict (neis_code) do update set
  edu_office_code = excluded.edu_office_code, region_id = excluded.region_id, name = excluded.name,
  level = excluded.level, founding = excluded.founding, hs_type = excluded.hs_type, coed = excluded.coed,
  address = excluded.address, dong = excluded.dong, homepage = excluded.homepage,
  is_sample = false, data_source = 'NEIS', data_as_of = excluded.data_as_of, updated_at = now();
commit;

-- 확인용: 지역·학교급별 개수 (총 {len(rows)}곳이 나와야 합니다)
select r.name as 지역, s.level as 학교급, count(*) as 학교수
from public.schools s join public.regions r on r.id = s.region_id
where s.data_source = 'NEIS' group by 1, 2 order by 1, 2;
""")
