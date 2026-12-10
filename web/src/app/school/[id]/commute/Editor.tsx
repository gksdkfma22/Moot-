"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminUpsertCommute } from "@/app/actions";
import { useToast } from "@/components/ui";

type Init = { hasBus: boolean | null; summary: string; url: string; checked: string } | null;
export function CommuteEditor({ schoolId, init }: { schoolId: string; init: Init }) {
  const [open, setOpen] = useState(false);
  const [bus, setBus] = useState<string>(init?.hasBus == null ? "" : init.hasBus ? "y" : "n");
  const [summary, setSummary] = useState(init?.summary ?? "");
  const [url, setUrl] = useState(init?.url ?? "");
  const [checked, setChecked] = useState(init?.checked ?? new Date().toISOString().slice(0, 10));
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();
  if (!open) return <div style={{ padding: "0 14px" }}><button className="btn s g" onClick={() => setOpen(true)}>운영팀: 공식 통학 정보 {init ? "수정" : "입력"}</button></div>;
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const res = await adminUpsertCommute(schoolId, bus === "" ? null : bus === "y", summary, url, checked);
      if (!res.ok) { toast(res.error); return; }
      toast("저장했어요"); setOpen(false); r.refresh();
    }); }}>
      <div className="ch"><h3>공식 통학 정보 (운영팀)</h3></div>
      <div className="f"><label htmlFor="cb">통학버스</label><select id="cb" value={bus} onChange={(e) => setBus(e.target.value)}><option value="">확인 중</option><option value="y">운영</option><option value="n">없음</option></select></div>
      <div className="f"><label htmlFor="cs">요약</label><textarea id="cs" required maxLength={1000} value={summary} onChange={(e) => setSummary(e.target.value)} style={{ minHeight: 100 }} /></div>
      <div className="f"><label htmlFor="cu">출처 URL (학교 공지)</label><input id="cu" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} /></div>
      <div className="f"><label htmlFor="cd">확인일</label><input id="cd" type="date" required value={checked} onChange={(e) => setChecked(e.target.value)} /></div>
      <div className="row2"><button className="btn s" disabled={pending}>저장</button><button type="button" className="btn s g" onClick={() => setOpen(false)}>취소</button></div>
    </form>
  );
}
