import "server-only";

/** NEIS 교육정보 개방 포털 Open API (급식식단정보). 서버에서만 호출한다. */
const HUB = "https://open.neis.go.kr/hub";
const REVALIDATE = 3600; // 같은 학교·같은 주는 1시간 동안 캐시해서 호출 수를 줄인다

/** 한국 시간 기준 현재 시각 (UTC 필드로 읽는다) */
export function kstNow() { return new Date(Date.now() + 9 * 3600e3); }

export const MEAL_TYPES: Record<string, string> = { "1": "조식", "2": "중식", "3": "석식" };
export const ALLERGENS: Record<number, string> = {
  1: "난류", 2: "우유", 3: "메밀", 4: "땅콩", 5: "대두", 6: "밀", 7: "고등어", 8: "게", 9: "새우", 10: "돼지고기",
  11: "복숭아", 12: "토마토", 13: "아황산류", 14: "호두", 15: "닭고기", 16: "쇠고기", 17: "오징어", 18: "조개류(굴·전복·홍합 포함)", 19: "잣",
};

export type Dish = { name: string; allergens: number[] };
export type Meal = { date: string; type: string; dishes: Dish[]; kcal: string | null; nutrition: string[]; loadedAt: string | null };
export type MealResult = { ok: true; meals: Meal[] } | { ok: false };

/** "마파두부 (5.6.10)" / "닭강정1.5.6." → 이름과 알레르기 번호 */
export function parseDish(raw: string): Dish {
  let s = raw.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  let nums: number[] = [];
  const m = s.match(/\s*\(([\d.\s]+)\)\s*$/) ?? s.match(/((?:\d{1,2}\.)+\d{0,2})$/);
  if (m) {
    nums = m[1].split(".").map((x) => parseInt(x, 10)).filter((n) => n >= 1 && n <= 19);
    if (nums.length) s = s.slice(0, m.index).trim();
  }
  return { name: s.replace(/^[*#]+|[*#]+$/g, "").trim() || raw.trim(), allergens: [...new Set(nums)] };
}

const lines = (v: unknown) => (typeof v === "string" ? v.split(/<br\s*\/?>/i).map((x) => x.trim()).filter(Boolean) : []);

type Page = { ok: true; rows: Record<string, unknown>[]; total: number } | { ok: false };

async function fetchPage(params: Record<string, string>, size: number, key?: string): Promise<Page> {
  const q = new URLSearchParams({ Type: "json", pIndex: "1", pSize: String(size), ...params });
  if (key) q.set("KEY", key);
  try {
    const res = await fetch(`${HUB}/mealServiceDietInfo?${q}`, { next: { revalidate: REVALIDATE } });
    if (!res.ok) return { ok: false };
    const d = await res.json();
    if (d?.RESULT?.CODE === "INFO-200") return { ok: true, rows: [], total: 0 }; // 해당 기간 데이터 없음
    const body = d?.mealServiceDietInfo;
    if (!Array.isArray(body) || body[0]?.head?.[1]?.RESULT?.CODE !== "INFO-000") return { ok: false };
    return { ok: true, rows: body[1]?.row ?? [], total: Number(body[0].head[0]?.list_total_count ?? 0) };
  } catch {
    return { ok: false };
  }
}

const addDays = (ymd: string, n: number) => {
  const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8) + n));
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
};

/**
 * 기간(YYYYMMDD~YYYYMMDD, 최대 7일) 급식. 데이터가 없으면 ok:true, meals:[] / 호출 실패는 ok:false.
 * 인증키가 있으면 한 번에 받고, 없으면 NEIS 가 5건까지만 주고 다음 페이지도 주지 않으므로 하루씩(하루 최대 3끼) 나눠 받는다.
 */
export async function getMeals(office: string, code: string, from: string, to: string): Promise<MealResult> {
  const key = process.env.NEIS_API_KEY || undefined;
  const base = { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: code };
  let pages: Page[];
  if (key) {
    pages = [await fetchPage({ ...base, MLSV_FROM_YMD: from, MLSV_TO_YMD: to }, 100, key)];
  } else {
    const days: string[] = [];
    for (let d = from; d <= to && days.length < 7; d = addDays(d, 1)) days.push(d);
    pages = await Promise.all(days.map((d) => fetchPage({ ...base, MLSV_YMD: d }, 5)));
  }
  if (pages.some((p) => !p.ok)) return { ok: false };
  const seen = new Set<string>();
  const rows = pages.flatMap((p) => (p.ok ? p.rows : [])).filter((r) => {
    const k = `${r.MLSV_YMD}-${r.MMEAL_SC_CODE}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const meals: Meal[] = rows.map((r) => ({
    date: String(r.MLSV_YMD),
    type: String(r.MMEAL_SC_CODE),
    dishes: lines(r.DDISH_NM).map(parseDish),
    kcal: typeof r.CAL_INFO === "string" ? r.CAL_INFO.replace(/\s*kcal/i, " kcal").trim() : null,
    nutrition: lines(r.NTR_INFO),
    loadedAt: typeof r.LOAD_DTM === "string" ? r.LOAD_DTM : null,
  }));
  meals.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
  return { ok: true, meals };
}
