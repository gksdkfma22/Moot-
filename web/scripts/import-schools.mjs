// 천안·아산 초·중·고 공식 기본 정보를 NEIS(나이스 교육정보 개방 포털)에서 가져와 schools 에 넣는다.
// 사용: NEIS_API_KEY=... NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-schools.mjs
// 서비스 키는 이 스크립트에서만 쓰고 앱에는 넣지 않는다. 같은 학교는 neis_code 기준으로 갱신한다.
import { createClient } from "@supabase/supabase-js";

const { NEIS_API_KEY, NEXT_PUBLIC_SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: SRK } = process.env;
if (!NEIS_API_KEY || !URL_ || !SRK) { console.error("NEIS_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 가 필요해요."); process.exit(1); }
const db = createClient(URL_, SRK, { auth: { persistSession: false } });

const OFFICE = "N10"; // 충청남도교육청
const LEVEL = { "초등학교": "el", "중학교": "mi", "고등학교": "hi" };
const FOUND = { "공립": "public", "사립": "private", "국립": "national" };
const COED = { "남여공학": "coed", "남": "boys", "여": "girls" };
const regionOf = (addr) => addr.includes("천안시 동남구") ? "cheonan_dongnam" : addr.includes("천안시 서북구") ? "cheonan_seobuk" : addr.includes("아산시") ? "asan" : null;

async function fetchAll() {
  const rows = [];
  for (let page = 1; ; page++) {
    const u = `https://open.neis.go.kr/hub/schoolInfo?KEY=${NEIS_API_KEY}&Type=json&pIndex=${page}&pSize=1000&ATPT_OFCDC_SC_CODE=${OFFICE}`;
    const j = await (await fetch(u)).json();
    const list = j.schoolInfo?.[1]?.row ?? [];
    rows.push(...list);
    if (list.length < 1000) break;
  }
  return rows;
}

const { data: regions, error: rErr } = await db.from("regions").select("id, code");
if (rErr) throw rErr;
const regionId = Object.fromEntries(regions.map((r) => [r.code, r.id]));
const today = new Date().toISOString().slice(0, 10);

const rows = (await fetchAll())
  .map((s) => ({ s, region: regionOf(s.ORG_RDNMA ?? ""), level: LEVEL[s.SCHUL_KND_SC_NM] }))
  .filter((x) => x.region && x.level)
  .map(({ s, region, level }) => ({
    neis_code: s.SD_SCHUL_CODE,
    edu_office_code: s.ATPT_OFCDC_SC_CODE,
    region_id: regionId[region],
    name: s.SCHUL_NM,
    level,
    founding: FOUND[s.FOND_SC_NM] ?? null,
    hs_type: level === "hi" ? (s.HS_SC_NM?.trim() || null) : null,
    coed: COED[s.COEDU_SC_NM] ?? null,
    address: s.ORG_RDNMA?.trim() || null,
    dong: (s.ORG_RDNMA?.match(/([가-힣]+[동읍면])(?=\s|$)/) ?? [])[1] ?? null,
    homepage: s.HMPG_ADRES && /^https?:\/\//.test(s.HMPG_ADRES) ? s.HMPG_ADRES : null,
    is_sample: false,
    data_source: "NEIS",
    data_as_of: today,
    updated_at: new Date().toISOString(),
  }));

const { error } = await db.from("schools").upsert(rows, { onConflict: "neis_code" });
if (error) throw error;
console.log(`천안·아산 학교 ${rows.length}곳을 넣었어요. (초 ${rows.filter((r) => r.level === "el").length} · 중 ${rows.filter((r) => r.level === "mi").length} · 고 ${rows.filter((r) => r.level === "hi").length})`);
