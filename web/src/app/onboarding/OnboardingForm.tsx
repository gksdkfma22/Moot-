"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { completeOnboarding } from "@/app/actions";

export function OnboardingForm({ minAge, next }: { minAge: number; next: string }) {
  const [age, setAge] = useState(false); const [terms, setTerms] = useState(false);
  const [err, setErr] = useState(""); const [pending, start] = useTransition(); const r = useRouter();
  return (
    <form className="formcard" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const res = await completeOnboarding(age, terms);
      if (!res.ok) { setErr(res.error); return; }
      r.replace(next); r.refresh();
    }); }}>
      <h2>MOOT에 오신 걸 환영해요</h2>
      <p className="hint">시작하기 전에 확인해 주세요. 생년월일은 받지 않고, 동의한 시각만 기록해요.</p>
      <label className="opt"><input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />만 {minAge}세 이상입니다 (필수)</label>
      <label className="opt"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span><Link href="/terms" target="_blank" style={{ textDecoration: "underline" }}>이용약관</Link>과 <Link href="/privacy" target="_blank" style={{ textDecoration: "underline" }}>개인정보처리방침</Link>, <Link href="/policy" target="_blank" style={{ textDecoration: "underline" }}>운영정책</Link>에 동의합니다 (필수)</span></label>
      <p className="notice" style={{ marginTop: 14 }}>MOOT의 약속: 작성자는 누구에게도 공개되지 않아요. 운영팀도 글쓴이 정보를 화면에서 볼 수 없어요. 아이 이름, 학년·반, 선생님 실명은 쓰지 말아 주세요.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn w" disabled={!age || !terms || pending}>시작하기</button>
    </form>
  );
}
