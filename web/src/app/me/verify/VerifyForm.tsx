"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { requestVerification } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui";
import type { SchoolRef } from "@/lib/types";
import { DOC_KINDS, LEVEL } from "@/lib/labels";

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function VerifyForm({ pre, lastRejected }: { pre: SchoolRef | null; lastRejected: string | null }) {
  const [school, setSchool] = useState<SchoolRef | null>(pre);
  const [q, setQ] = useState(""); const [sugg, setSugg] = useState<SchoolRef[]>([]);
  const [relation, setRelation] = useState("current");
  const [grad, setGrad] = useState("");
  const [docKind, setDocKind] = useState("notice");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();
  const year = new Date().getFullYear();

  useEffect(() => {
    const t = q.trim(); if (!t) return;
    const h = setTimeout(async () => {
      const { data } = await createClient().from("schools").select("id, name, level").ilike("name", `%${t.replace(/[%_\\]/g, "")}%`).order("name").limit(8);
      setSugg(data ?? []);
    }, 200);
    return () => clearTimeout(h);
  }, [q]);

  const submit = () => {
    setErr("");
    if (!school) return setErr("학교를 골라 주세요.");
    if (relation === "alumni" && !grad) return setErr("졸업 연도를 골라 주세요.");
    if (!file) return setErr("서류 사진이나 PDF를 올려 주세요.");
    if (!TYPES.includes(file.type)) return setErr("JPG, PNG, WEBP, PDF 파일만 올릴 수 있어요.");
    if (file.size > MAX) return setErr("5MB 이하 파일만 올릴 수 있어요.");
    start(async () => {
      const supabase = createClient();
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { r.push("/login?next=/me/verify"); return; }
      const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
      const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("verification-docs").upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) { setErr("파일을 올리지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
      const res = await requestVerification(school.id, relation, relation === "alumni" ? Number(grad) : null, docKind, path);
      if (!res.ok) { setErr(res.error); return; }
      toast("인증을 신청했어요. 결과는 알림으로 알려 드려요");
      r.replace("/me");
    });
  };

  return (
    <form className="formcard" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {lastRejected && <p className="warn">지난 신청이 반려됐어요: {lastRejected}</p>}
      <p className="notice">
        서류는 운영팀만 확인하고, 승인·반려를 결정하면 바로 삭제해요. <b>자녀 이름과 얼굴, 주소 등은 가리고</b> 학교 이름과 날짜가 보이게 올려 주세요.
        인증 정보는 다른 이용자에게 보이지 않아요.
      </p>
      <div className="f"><span className="lab">학교</span>
        {school ? (
          <div className="tagpick"><button type="button" className="on" onClick={() => setSchool(null)} aria-label={`${school.name} 다시 고르기`}>{school.name} ✕</button></div>
        ) : (
          <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학교 이름으로 찾기" aria-label="학교 이름으로 찾기" />
            {q.trim() && sugg.length > 0 && <div className="sugg">{sugg.map((s) => <button type="button" key={s.id} onClick={() => { setSchool(s); setQ(""); setSugg([]); }}>{s.name} <span className="hint">{LEVEL[s.level]}</span></button>)}</div>}
          </>
        )}
      </div>
      <div className="f"><span className="lab">관계</span>
        <div className="seg" role="radiogroup">
          {([["current", "재학생 학부모"], ["alumni", "졸업생 학부모"]] as const).map(([k, l]) => <button type="button" key={k} role="radio" aria-checked={relation === k} className={relation === k ? "on" : ""} onClick={() => setRelation(k)}>{l}</button>)}
        </div>
      </div>
      {relation === "alumni" && (
        <div className="f"><label htmlFor="vg">졸업 연도 (3년 이내만 리뷰 가능)</label>
          <select id="vg" value={grad} onChange={(e) => setGrad(e.target.value)}><option value="">골라 주세요</option>{[0, 1, 2, 3].map((d) => <option key={d} value={year - d}>{year - d}년</option>)}</select>
        </div>
      )}
      <div className="f"><label htmlFor="vk">서류 종류</label>
        <select id="vk" value={docKind} onChange={(e) => setDocKind(e.target.value)}>{DOC_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <div className="f"><label htmlFor="vf">서류 파일 (JPG·PNG·PDF, 5MB 이하)</label><input id="vf" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn w" disabled={pending}>{pending ? "올리는 중…" : "인증 신청"}</button>
    </form>
  );
}
