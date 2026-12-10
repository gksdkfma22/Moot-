"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Region } from "@/lib/types";
import { HS_TYPES } from "@/lib/labels";

export function FindFilters({ regions }: { regions: Region[] }) {
  const sp = useSearchParams(); const r = useRouter(); const path = usePathname();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    if (k === "level" && v !== "hi") n.delete("hs");
    r.replace(`${path}?${n.toString()}`, { scroll: false });
  };
  const level = sp.get("level") ?? "";
  return (
    <div className="chips" role="group" aria-label="검색 조건">
      <select className="sel" aria-label="지역" value={sp.get("region") ?? ""} onChange={(e) => set("region", e.target.value)}>
        <option value="">지역</option>{regions.map((g) => <option key={g.code} value={g.code}>{g.short_name}</option>)}
      </select>
      <select className="sel" aria-label="학교급" value={level} onChange={(e) => set("level", e.target.value)}>
        <option value="">학교급</option><option value="el">초등학교</option><option value="mi">중학교</option><option value="hi">고등학교</option>
      </select>
      <select className="sel" aria-label="설립" value={sp.get("founding") ?? ""} onChange={(e) => set("founding", e.target.value)}>
        <option value="">설립</option><option value="public">공립</option><option value="private">사립</option><option value="national">국립</option>
      </select>
      {(level === "hi" || level === "") && (
        <select className="sel" aria-label="고교 유형" value={sp.get("hs") ?? ""} onChange={(e) => set("hs", e.target.value)}>
          <option value="">고교유형</option>{HS_TYPES.map((h) => <option key={h}>{h}</option>)}
        </select>
      )}
    </div>
  );
}
