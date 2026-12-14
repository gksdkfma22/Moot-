import Link from "next/link";
import { getSchool } from "@/lib/data";
import { ALLERGENS, MEAL_TYPES, getMeals, kstNow, type Meal } from "@/lib/neis";

export const metadata = { title: "급식정보" };

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const ymd8 = (d: Date) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
const fromYmd8 = (s: string) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
const label = (s: string) => { const d = fromYmd8(s); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${DOW[d.getUTCDay()]})`; };
const dotted = (s: string) => `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;

function MealBlock({ m }: { m: Meal }) {
  return (
    <div style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
        <span className="tg">{MEAL_TYPES[m.type] ?? "급식"}</span>
        {m.kcal && <span className="hint" style={{ fontSize: 12 }}>{m.kcal}</span>}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, lineHeight: 1.75 }}>
        {m.dishes.map((d, i) => (
          <li key={i}>
            {d.name}
            {d.allergens.length > 0 && <small className="hint" style={{ marginLeft: 6, fontSize: 11 }} title={d.allergens.map((n) => ALLERGENS[n]).join(", ")}>{d.allergens.join(".")}</small>}
          </li>
        ))}
      </ul>
      {m.nutrition.length > 0 && (
        <details style={{ marginTop: 4 }}>
          <summary className="hint" style={{ fontSize: 12, cursor: "pointer" }}>영양 정보</summary>
          <p className="hint" style={{ fontSize: 12, margin: "4px 0 0", lineHeight: 1.6 }}>{m.nutrition.join(" · ")}</p>
        </details>
      )}
    </div>
  );
}

export default async function Meals({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await getSchool(id);
  if (!s) return null;

  // 한국 시간 기준 오늘과, 보여줄 주의 월요일
  const now = kstNow();
  const today = ymd8(now);
  const thisMon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const offset = Math.max(-8, Math.min(8, parseInt(sp.week ?? "0", 10) || 0));
  const mon = new Date(thisMon.getTime() + offset * 7 * 86400e3);
  const days = Array.from({ length: 5 }, (_, i) => ymd8(new Date(mon.getTime() + i * 86400e3)));
  const weekHref = (o: number) => `/school/${id}/meals${o ? `?week=${o}` : ""}`;

  if (!s.neis_code || !s.edu_office_code) {
    return <div className="card"><div className="ch"><h3>급식정보</h3></div><p className="hint" style={{ margin: 0 }}>이 학교는 나이스(NEIS) 학교 코드가 등록되어 있지 않아 급식정보를 불러올 수 없어요.</p></div>;
  }

  const [week, todayRes] = await Promise.all([
    getMeals(s.edu_office_code, s.neis_code, days[0], days[4]),
    offset === 0 ? null : getMeals(s.edu_office_code, s.neis_code, today, today),
  ]);
  const todayMeals = offset === 0 ? (week.ok ? week.meals.filter((m) => m.date === today) : null) : (todayRes?.ok ? todayRes.meals : null);
  const loaded = week.ok ? week.meals.map((m) => m.loadedAt).filter(Boolean).sort().pop() : null;
  const weekend = [0, 6].includes(now.getUTCDay());

  return (
    <>
      <div className="card">
        <div className="ch"><h3>오늘의 급식</h3><span className="hint" style={{ fontSize: 13 }}>{label(today)}</span></div>
        {todayMeals === null ? (
          <p className="hint" style={{ margin: 0 }}>급식 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
        ) : todayMeals.length ? (
          todayMeals.map((m) => <MealBlock key={m.type} m={m} />)
        ) : (
          <p className="hint" style={{ margin: 0 }}>{weekend ? "오늘은 주말이라 급식이 없어요." : "오늘은 등록된 급식이 없어요. 공휴일·방학·재량휴업일이거나 학교에서 아직 올리지 않았을 수 있어요."}</p>
        )}
      </div>

      <div className="card">
        <div className="ch">
          <h3>주간 급식표</h3>
          <span style={{ display: "flex", gap: 10, fontSize: 13 }}>
            {offset > -8 && <Link href={weekHref(offset - 1)} style={{ color: "var(--navyInk)" }}>‹ 지난 주</Link>}
            {offset !== 0 && <Link href={weekHref(0)} style={{ color: "var(--navyInk)" }}>이번 주</Link>}
            {offset < 8 && <Link href={weekHref(offset + 1)} style={{ color: "var(--navyInk)" }}>다음 주 ›</Link>}
          </span>
        </div>
        <p className="hint" style={{ margin: "0 0 6px" }}>{label(days[0])} ~ {label(days[4])}</p>
        {!week.ok ? (
          <p className="hint" style={{ margin: 0 }}>급식 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
        ) : !week.meals.length ? (
          <p className="hint" style={{ margin: 0 }}>이 주에는 등록된 급식이 없어요. 방학이거나 학교에서 아직 식단을 올리지 않았을 수 있어요.</p>
        ) : (
          days.map((d) => {
            const ms = week.meals.filter((m) => m.date === d);
            return (
              <section key={d} style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}>
                <b style={{ fontSize: 14, color: d === today ? "var(--navyInk)" : undefined }}>{label(d)}{d === today && " · 오늘"}</b>
                {ms.length ? ms.map((m) => <MealBlock key={m.type} m={m} />) : <p className="hint" style={{ margin: "6px 0 0" }}>등록된 급식이 없어요.</p>}
              </section>
            );
          })
        )}
      </div>

      <div className="card">
        <details>
          <summary style={{ fontWeight: 700, cursor: "pointer" }}>알레르기 번호 안내</summary>
          <p className="hint" style={{ margin: "8px 0 0", lineHeight: 1.7 }}>{Object.entries(ALLERGENS).map(([n, v]) => `${n}.${v}`).join("  ")}</p>
        </details>
        <p className="hint" style={{ margin: "12px 0 0" }}>공식 정보 · 출처: 나이스 교육정보 개방 포털(급식식단정보){loaded && ` · ${dotted(loaded)} 갱신`}. 학교 사정에 따라 식단이 바뀔 수 있어요.</p>
      </div>
    </>
  );
}
