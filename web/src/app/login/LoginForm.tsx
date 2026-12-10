"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next, kakao, failed }: { next: string; kakao: boolean; failed: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState(failed ? "로그인에 실패했어요. 다시 시도해 주세요." : "");
  const [pending, start] = useTransition(); const r = useRouter();

  const send = () => start(async () => {
    setErr("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("이메일 주소를 확인해 주세요."); return; }
    const { error } = await createClient().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) { setErr(error.status === 429 ? "잠시 후 다시 요청해 주세요." : "인증 코드를 보내지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
    setSent(true);
  });
  const verify = () => start(async () => {
    setErr("");
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) { setErr("코드가 맞지 않거나 시간이 지났어요."); return; }
    r.replace(`/onboarding?next=${encodeURIComponent(next)}`); r.refresh();
  });

  return (
    <div className="formcard">
      <div className="wm" style={{ fontSize: 34, color: "var(--navyInk)", margin: "8px 0 6px" }}>MOOT</div>
      <p className="hint" style={{ marginTop: 0 }}>이름 없이, 자유롭게. 가입하면 바로 질문하고 답할 수 있어요.<br />실명, 전화번호, 자녀 정보는 받지 않아요. 이메일은 로그인에만 쓰고 다른 이용자에게 보이지 않아요.</p>
      {!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="f"><label htmlFor="le">이메일</label><input id="le" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn w" disabled={pending}>인증 코드 받기</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <p className="notice">{email}로 보낸 6자리 코드를 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요.</p>
          <div className="f"><label htmlFor="lc">인증 코드</label><input id="lc" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn w" disabled={pending || code.length < 6}>확인</button>
          <button type="button" className="linkbtn" onClick={() => { setSent(false); setCode(""); }}>이메일 다시 입력</button>
        </form>
      )}
      {kakao && (
        <>
          <p className="hint" style={{ textAlign: "center", margin: "18px 0 10px" }}>또는</p>
          <button className="btn w" style={{ background: "#FEE500", color: "#191600" }} disabled={pending} onClick={() => start(async () => {
            const { error } = await createClient().auth.signInWithOAuth({ provider: "kakao", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
            if (error) setErr("카카오 로그인을 시작하지 못했어요.");
          })}>카카오로 시작하기</button>
        </>
      )}
    </div>
  );
}
