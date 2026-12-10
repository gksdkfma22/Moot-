"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Region } from "@/lib/types";
import { CATEGORIES } from "@/lib/labels";

export function PlazaFilters({ regions, sort }: { regions: Region[]; sort: string }) {
  const sp = useSearchParams(); const r = useRouter(); const path = usePathname();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    r.replace(`${path}?${n.toString()}`, { scroll: false });
  };
  return (
    <>
      <div className="chips" role="group" aria-label="필터">
        <select className="sel" aria-label="지역" value={sp.get("region") ?? ""} onChange={(e) => set("region", e.target.value)}>
          <option value="">지역 전체</option>{regions.map((g) => <option key={g.code} value={g.code}>{g.short_name}</option>)}
        </select>
        <select className="sel" aria-label="학교급" value={sp.get("level") ?? ""} onChange={(e) => set("level", e.target.value)}>
          <option value="">학교급</option><option value="el">초등</option><option value="mi">중학교</option><option value="hi">고등학교</option>
        </select>
        <select className="sel" aria-label="카테고리" value={sp.get("cat") ?? ""} onChange={(e) => set("cat", e.target.value)}>
          <option value="">카테고리</option>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="chips" style={{ paddingTop: 4 }}>
        <button className={`chip${sp.get("wait") ? " on" : ""}`} aria-pressed={!!sp.get("wait")} onClick={() => set("wait", sp.get("wait") ? "" : "1")}>답변 기다리는 질문만</button>
        <button className={`chip${sort === "hot" ? " on" : ""}`} aria-pressed={sort === "hot"} onClick={() => set("sort", "hot")}>인기순</button>
        <button className={`chip${sort === "new" ? " on" : ""}`} aria-pressed={sort === "new"} onClick={() => set("sort", "new")}>최신순</button>
      </div>
    </>
  );
}
