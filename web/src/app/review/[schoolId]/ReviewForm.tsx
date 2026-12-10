"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createReview } from "@/app/actions";
import { useToast } from "@/components/ui";
import { CHOICES, ITEMS } from "@/lib/labels";
import { piiHit } from "@/lib/pii";

export function ReviewForm({ schoolId, relation, tags }: { schoolId: string; relation: string; tags: { id: number; label: string }[] }) {
  const [overall, setOverall] = useState(0);
  const [items, setItems] = useState<Record<string, string>>({});
  const [one, setOne] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [pros, setPros] = useState(""); const [cons, setCons] = useState(""); const [detail, setDetail] = useState(""); const [tip, setTip] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();

  const submit = () => {
    setErr("");
    if (!overall) return setErr("종합 만족도 별점을 골라 주세요.");
    if (ITEMS.some(([k]) => !items[k])) return setErr('항목별 평가 5개를 모두 골라 주세요. 모르면 "잘 모름"을 고르세요.');
    const t = one.trim();
    if (t.length < 10 || t.length > 100) return setErr("한 줄 후기는 10자 이상 100자 이하로 써 주세요.");
    const hit = piiHit([one, pros, cons, detail, tip].join(" "));
    if (hit) return setErr(`${hit}가 들어 있어요. 지우고 다시 올려 주세요.`);
    start(async () => {
      const res = await createReview({ schoolId, overall, items, oneLiner: t, tagIds: picked, pros, cons, detail, tip });
      if (!res.ok) { setErr(res.error); return; }
      toast("리뷰가 등록됐어요. 고마워요!");
      r.replace(`/school/${schoolId}/reviews`);
    });
  };

  return (
    <form className="formcard" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="notice">{relation === "alumni" ? "졸업" : "재학"} 학부모 인증 배지로 익명 등록돼요. 작성 시기는 월 단위로만 보여요. 1년에 한 번 쓸 수 있어요.</p>
      <div className="f"><span className="lab">종합 만족도 *</span>
        <div className="stars" role="radiogroup" aria-label="종합 만족도">
          {[1, 2, 3, 4, 5].map((v) => <button type="button" key={v} role="radio" aria-checked={overall === v} aria-label={`${v}점`} className={v <= overall ? "on" : ""} onClick={() => setOverall(v)}>★</button>)}
        </div>
      </div>
      <div className="f"><span className="lab">항목별 평가 *</span>
        {ITEMS.map(([k, l]) => (
          <div className="choice" key={k}><span id={`it-${k}`}>{l}</span>
            <div className="seg" role="radiogroup" aria-labelledby={`it-${k}`}>
              {CHOICES.map(([v, cl]) => <button type="button" key={v} role="radio" aria-checked={items[k] === v} className={items[k] === v ? "on" : ""} onClick={() => setItems({ ...items, [k]: v })}>{cl}</button>)}
            </div>
          </div>
        ))}
      </div>
      <div className="f"><label htmlFor="ro">한 줄 후기 * (10~100자)</label><input id="ro" value={one} onChange={(e) => setOne(e.target.value)} maxLength={100} placeholder="예: 선생님 소통이 빠르고 공부 분위기가 좋아요" /><span className="hint" style={{ textAlign: "right" }}>{one.trim().length}/100</span></div>
      <div className="f"><span className="lab">이런 학교예요 (선택, 최대 5개)</span>
        <div className="tagpick">{tags.map((t) => {
          const on = picked.includes(t.id);
          return <button type="button" key={t.id} aria-pressed={on} className={on ? "on" : ""} onClick={() => {
            if (on) setPicked(picked.filter((x) => x !== t.id));
            else if (picked.length >= 5) toast("키워드는 5개까지예요");
            else setPicked([...picked, t.id]);
          }}>{t.label}</button>;
        })}</div>
      </div>
      <details className="more2"><summary>더 자세히 쓰기 (모두 선택)</summary>
        <div className="f"><label htmlFor="rp">좋은 점</label><textarea id="rp" maxLength={500} style={{ minHeight: 80 }} value={pros} onChange={(e) => setPros(e.target.value)} /></div>
        <div className="f"><label htmlFor="rc">아쉬운 점</label><textarea id="rc" maxLength={500} style={{ minHeight: 80 }} value={cons} onChange={(e) => setCons(e.target.value)} /></div>
        <div className="f"><label htmlFor="rd">상세 경험</label><textarea id="rd" maxLength={1000} style={{ minHeight: 80 }} value={detail} onChange={(e) => setDetail(e.target.value)} /></div>
        <div className="f"><label htmlFor="rt">예비 학부모에게 팁</label><input id="rt" maxLength={100} value={tip} onChange={(e) => setTip(e.target.value)} /></div>
      </details>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn w" disabled={pending}>{pending ? "등록 중…" : "리뷰 등록"}</button>
    </form>
  );
}
