"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPost, updatePost } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui";
import type { Region, SchoolRef } from "@/lib/types";
import { CATEGORIES, LEVEL, SELF_TAGS } from "@/lib/labels";
import { piiHit, SCHOOL_VIOLENCE } from "@/lib/pii";

type Init = { id?: number; title?: string; body?: string; category?: string; kind?: string };

export function WriteForm({ regions, operator, preSchools, init }: { regions: Region[]; operator: boolean; preSchools: SchoolRef[]; init: Init }) {
  const editing = !!init.id;
  const [kind, setKind] = useState(init.kind ?? "info");
  const [category, setCategory] = useState(init.category ?? "");
  const [title, setTitle] = useState(init.title ?? "");
  const [body, setBody] = useState(init.body ?? "");
  const [schools, setSchools] = useState<SchoolRef[]>(preSchools);
  const [region, setRegion] = useState("");
  const [level, setLevel] = useState("");
  const [selfTag, setSelfTag] = useState("");
  const [q, setQ] = useState("");
  const [sugg, setSugg] = useState<SchoolRef[]>([]);
  const [err, setErr] = useState("");
  const [warn, setWarn] = useState<"" | "name" | "sv">("");
  const [pending, start] = useTransition();
  const toast = useToast(); const r = useRouter();

  useEffect(() => {
    const t = q.trim(); if (!t) return;
    const h = setTimeout(async () => {
      const { data } = await createClient().from("schools").select("id, name, level").ilike("name", `%${t.replace(/[%_\\]/g, "")}%`).order("name").limit(8);
      setSugg((data ?? []).filter((s) => !schools.some((x) => x.id === s.id)));
    }, 200);
    return () => clearTimeout(h);
  }, [q, schools]);

  const submit = (ack: boolean) => {
    setErr("");
    if (!editing && !category) return setErr("카테고리를 골라 주세요.");
    if (title.trim().length < 2) return setErr("제목을 2자 이상 써 주세요.");
    if (body.trim().length < 5) return setErr("내용을 5자 이상 써 주세요.");
    const hit = piiHit(title + " " + body);
    if (hit) return setErr(`${hit}가 들어 있어요. 지우고 다시 올려 주세요. 아이가 특정될 수 있는 정보는 올릴 수 없어요.`);
    if (!ack && SCHOOL_VIOLENCE.test(title + body) && warn !== "sv") { setWarn("sv"); return; }
    start(async () => {
      const res = editing
        ? await updatePost(init.id!, title, body, ack)
        : await createPost({ title, body, category, kind, region: region || null, level: schools.length ? null : level || null, schoolIds: schools.map((s) => s.id), selfTag: selfTag || null, ack });
      if (!res.ok) {
        if (res.code === "NAMEISH_WARNING") { setWarn("name"); return; }
        setErr(res.error); return;
      }
      toast(editing ? "수정했어요" : "글을 올렸어요");
      r.replace(`/post/${editing ? init.id : res.data}`);
    });
  };

  return (
    <form className="formcard" onSubmit={(e) => { e.preventDefault(); submit(warn === "name"); }}>
      <p className="notice">이름 없이 올라가요. 아이 이름, 학년·반, 선생님 실명, 연락처는 쓰지 말아 주세요.</p>
      {!editing && (
        <>
          <div className="f"><span className="lab">글 유형</span>
            <div className="seg" role="radiogroup">
              {([["question", "질문"], ["info", "정보·이야기"], ...(operator ? [["guide", "운영팀 가이드"]] : [])] as [string, string][]).map(([k, l]) => (
                <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="f"><label htmlFor="wc">카테고리</label>
            <select id="wc" value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="">골라 주세요</option>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <div className="f"><span className="lab">학교 태그 (선택, 최대 3개)</span>
            {schools.length > 0 && <div className="tagpick">{schools.map((s) => <button type="button" key={s.id} className="on" onClick={() => setSchools(schools.filter((x) => x.id !== s.id))} aria-label={`${s.name} 태그 빼기`}>{s.name} ✕</button>)}</div>}
            {schools.length < 3 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학교 이름으로 찾기" aria-label="학교 이름으로 찾기" />}
            {q.trim() && sugg.length > 0 && <div className="sugg">{sugg.map((s) => <button type="button" key={s.id} onClick={() => { setSchools([...schools, s]); setQ(""); setSugg([]); }}>{s.name} <span className="hint">{LEVEL[s.level]}</span></button>)}</div>}
          </div>
          <div className="row2">
            <div className="f" style={{ flex: 1 }}><label htmlFor="wr">지역</label>
              <select id="wr" value={region} onChange={(e) => setRegion(e.target.value)}><option value="">천안·아산 전체</option>{regions.map((g) => <option key={g.code} value={g.code}>{g.short_name}</option>)}</select>
            </div>
            {schools.length === 0 && (
              <div className="f" style={{ flex: 1 }}><label htmlFor="wl">학교급</label>
                <select id="wl" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">선택 안 함</option><option value="el">초등</option><option value="mi">중</option><option value="hi">고등</option></select>
              </div>
            )}
          </div>
        </>
      )}
      <div className="f"><label htmlFor="wt">제목</label><input id="wt" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={kind === "question" ? "예: 서북구 중학교 배정은 어떻게 되나요?" : "제목"} /></div>
      <div className="f"><label htmlFor="wb">내용</label><textarea id="wb" value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} /></div>
      {!editing && kind !== "guide" && (
        <div className="f"><label htmlFor="ws">나는 (선택)</label>
          <select id="ws" value={selfTag} onChange={(e) => setSelfTag(e.target.value)}><option value="">표시 안 함</option>{SELF_TAGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <span className="hint">이 글에만 &quot;(본인 선택)&quot;으로 표시돼요. 회원 정보에는 저장하지 않아요.</span>
        </div>
      )}
      {warn === "name" && <p className="warn">선생님이나 학생 이름처럼 보이는 표현이 있어요. 특정인이 드러나면 신고로 가려질 수 있어요. 이름이 아니라면 아래 버튼을 한 번 더 눌러 올려 주세요.</p>}
      {warn === "sv" && <p className="warn">학교폭력 관련 내용이면 <b>117</b>(24시간 상담·신고)에 먼저 알려 주세요. 긴급하면 112예요. 아이가 특정되지 않게 써 주세요. 그대로 올리려면 다시 눌러 주세요.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn w" disabled={pending}>{pending ? "올리는 중…" : warn ? "확인했어요, 올리기" : editing ? "수정하기" : "올리기"}</button>
    </form>
  );
}
