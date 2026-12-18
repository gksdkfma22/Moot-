import { Empty } from "@/components/Brand";
import type { Metadata } from "next";
import { db, getMe, getRegions } from "@/lib/data";
import type { School } from "@/lib/types";
import { MobileHeader, SchoolCard } from "@/components/bits";
import { InterestHeart } from "@/components/buttons";
import { ISearch } from "@/components/Icons";
import { FindFilters } from "./Filters";

export const metadata: Metadata = { title: "학교 찾기" };
const LIMIT = 50;

export default async function Find({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await db();
  const [me, regions] = await Promise.all([getMe(), getRegions()]);
  const q = (sp.q ?? "").trim().slice(0, 30);
  let query = supabase.from("schools_public").select("*", { count: "exact" });
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, "")}%`);
  if (sp.region) query = query.eq("region_code", sp.region);
  if (sp.level && ["el", "mi", "hi"].includes(sp.level)) query = query.eq("level", sp.level);
  if (sp.founding) query = query.eq("founding", sp.founding);
  if (sp.hs) query = query.eq("hs_type", sp.hs);
  const { data, count, error } = await query.order("name").limit(LIMIT);
  const schools = (data ?? []) as School[];

  return (
    <div className="inner">
      <MobileHeader title="학교 찾기" />
      <form action="/find" role="search" style={{ padding: "14px 14px 0" }}>
        <div className="sbox"><input name="q" type="search" defaultValue={q} placeholder="학교 이름을 검색해보세요" aria-label="학교 이름 검색" />
          {sp.region && <input type="hidden" name="region" value={sp.region} />}
          {sp.level && <input type="hidden" name="level" value={sp.level} />}
          <button aria-label="검색"><ISearch /></button></div>
      </form>
      <FindFilters regions={regions} />
      <p className="lbl">{error ? "학교 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." : `검색 결과 ${count ?? 0}개`}</p>
      {schools.map((s) => <SchoolCard key={s.id} s={s} heart={<InterestHeart schoolId={s.id} on={s.is_interest} loggedIn={!!me} />} />)}
      {!error && schools.length === 0 && <Empty title="조건에 맞는 학교가 없어요" pose="think">검색어나 조건을 바꿔 보세요.</Empty>}
      {(count ?? 0) > LIMIT && <p className="empty">결과가 많아요. 지역이나 학교급을 골라 좁혀 보세요.</p>}
      {schools.length > 0 && <p className="hint" style={{ padding: "4px 16px 16px" }}>학교 기본 정보 출처: {schools[0].data_source === "NEIS" ? "나이스 교육정보 개방 포털" : "예시 데이터"} · {schools[0].data_as_of} 기준</p>}
    </div>
  );
}
