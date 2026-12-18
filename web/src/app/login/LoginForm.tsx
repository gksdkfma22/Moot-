"use client";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo, Mascot } from "@/components/Brand";

export function LoginForm({ next, kakao, failed }: { next: string; kakao: boolean; failed: boolean }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState(failed ? "로그인에 실패했어요. 다시 시도해 주세요." : "");
  const [pending, start] = useTransition();

  const send = () => start(async () => {
    setErr("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("이메일 주소를 확인해 주세요."); return; }
    const { error } = await createClient().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error) { setErr(error.status === 429 ? "잠시 후 다시 요청해 주세요." : "로그인 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
    setSent(true);
  });
  return (
    <div className="formcard">
      <div className="loginbrand"><Mascot size={84} pose="hi" /><Logo height={34} /></div>
      <p className="hint" style={{ marginTop: 0 }}>이름 없이, 자유롭게. 가입하면 바로 질문하고 답할 수 있어요.<br />실명, 전화번호, 자녀 정보는 받지 않아요. 이메일은 로그인에만 쓰고 다른 이용자에게 보이지 않아요.</p>
      {!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="f"><label htmlFor="le">이메일</label><input id="le" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn w" disabled={pending}>로그인 메일 받기</button>
        </form>
      ) : (
        <div>
          <p className="notice"><b>{email}</b>로 로그인 메일을 보냈어요. 메일의 <b>로그인 링크</b>를 눌러 주세요.</p>
          <p className="hint">링크는 <b>지금 이 브라우저</b>에서 열어야 해요. 다른 기기나 앱에서 열면 로그인이 안 될 수 있어요. 메일이 안 보이면 스팸함도 확인해 주세요.</p>
          <button type="button" className="linkbtn" onClick={() => setSent(false)}>이메일 다시 입력</button>
        </div>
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
