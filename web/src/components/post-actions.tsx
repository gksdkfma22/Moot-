"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IChat, IDots, IHeart, IMark, ISend, IThumb } from "./Icons";
import { Sheet, useToast } from "./ui";
import { blockAuthor, createComment, deleteComment, deletePost, report, setResolved, toggleBookmark, toggleReaction } from "@/app/actions";
import { REPORT_REASONS } from "@/lib/labels";
import { piiHit, SCHOOL_VIOLENCE } from "@/lib/pii";

type T = "post" | "comment" | "review";

/** ⋮ 메뉴: 신고, 작성자 차단, (내 글) 삭제 */
export function ContentMenu({ type, target, mine = false, postId, editHref }: { type: T; target: string; mine?: boolean; postId?: number; editHref?: string }) {
  const [open, setOpen] = useState<"" | "menu" | "report">("");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast(); const r = useRouter();
  const close = () => { setOpen(""); setReason(""); setDetail(""); };
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string, after?: () => void) => start(async () => {
    const res = await fn();
    if (!res.ok) { toast(res.error ?? "잠시 후 다시 시도해 주세요."); return; }
    toast(done); close(); after?.(); r.refresh();
  });
  return (
    <>
      <button className="ib" style={{ width: 36, height: 36 }} aria-label="더보기" onClick={() => setOpen("menu")}><IDots /></button>
      <Sheet open={open === "menu"} onClose={close} label="메뉴">
        <div className="menu-sheet">
          {mine ? (
            <>
              {editHref && <button onClick={() => { close(); r.push(editHref); }}>수정하기</button>}
              <button disabled={pending} onClick={() => {
                if (!confirm("삭제할까요? 되돌릴 수 없어요.")) return;
                if (type === "post") run(() => deletePost(Number(target)), "삭제했어요", () => r.push("/plaza"));
                else if (type === "comment" && postId) run(() => deleteComment(Number(target), postId), "댓글을 삭제했어요");
              }}>삭제하기</button>
            </>
          ) : (
            <>
              <button onClick={() => setOpen("report")}>신고하기</button>
              <button disabled={pending} onClick={() => {
                if (!confirm("이 작성자를 차단할까요? 차단한 사람의 글과 댓글이 보이지 않아요. 상대에게는 알리지 않아요.")) return;
                run(() => blockAuthor(type, target), "차단했어요");
              }}>작성자 차단하기</button>
            </>
          )}
          <button onClick={close}>닫기</button>
        </div>
      </Sheet>
      <Sheet open={open === "report"} onClose={close} label="신고하기">
        <h3>신고하기</h3>
        <p className="sub">신고한 사람은 공개되지 않아요. 여러 명이 신고하면 운영팀 확인 전까지 임시로 가려져요.</p>
        {REPORT_REASONS.map(([k, l]) => (
          <label className="opt" key={k}><input type="radio" name="reason" checked={reason === k} onChange={() => setReason(k)} />{l}</label>
        ))}
        {reason === "school_violence" && (
          <p className="warn" style={{ marginTop: 12 }}>학교폭력은 <b>117</b>(학교폭력 신고·상담, 24시간)에 바로 알려 주세요. 긴급한 상황이면 112에 신고해 주세요.</p>
        )}
        <div className="f" style={{ marginTop: 12 }}><label htmlFor="rd">자세한 내용 (선택)</label><textarea id="rd" maxLength={500} style={{ minHeight: 80 }} value={detail} onChange={(e) => setDetail(e.target.value)} /></div>
        <button className="btn w" disabled={!reason || pending} onClick={() => run(() => report(type, target, reason, detail), "신고가 접수됐어요")}>신고 접수</button>
      </Sheet>
    </>
  );
}

export function HelpfulButton({ type, target, on, count, disabled, label }: { type: string; target: string; on: boolean; count: number; disabled?: boolean; label: string }) {
  const [v, setV] = useState(on); const [n, setN] = useState(count);
  const [pending, start] = useTransition(); const toast = useToast();
  return (
    <span className="mt" style={{ display: "flex", fontSize: 12, color: "var(--mute)" }}>
      <button className={v ? "on" : ""} aria-pressed={v} disabled={pending || disabled} style={{ border: 0, background: "none", color: v ? "var(--navyInk)" : "inherit", display: "inline-flex", gap: 4, alignItems: "center", padding: "6px 0", fontWeight: v ? 700 : 400 }}
        onClick={() => start(async () => {
          const res = await toggleReaction(type, target, location.pathname);
          if (!res.ok) { toast(res.error); return; }
          setV(res.data); setN((x) => x + (res.data ? 1 : -1));
        })}><IThumb /> {label}{n > 0 ? ` ${n}` : ""}</button>
    </span>
  );
}

export function PostActions({ id, liked, likes, comments, bookmarked, loggedIn, title }: { id: number; liked: boolean; likes: number; comments: number; bookmarked: boolean; loggedIn: boolean; title: string }) {
  const [l, setL] = useState(liked); const [n, setN] = useState(likes); const [b, setB] = useState(bookmarked);
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();
  const guard = () => { if (!loggedIn) { r.push(`/login?next=/post/${id}`); return false; } return true; };
  return (
    <div className="acts">
      <button className={l ? "on" : ""} aria-pressed={l} aria-label="공감" disabled={pending} onClick={() => guard() && start(async () => {
        const res = await toggleReaction("post_like", String(id), `/post/${id}`);
        if (!res.ok) { toast(res.error); return; }
        setL(res.data); setN((x) => x + (res.data ? 1 : -1));
      })}><IHeart on={l} size={20} /> {n >= 10 ? n : "공감"}</button>
      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><IChat /> {comments > 0 ? comments : "댓글"}</span>
      <span className="sp" />
      <button aria-pressed={b} aria-label={b ? "저장 취소" : "저장"} style={b ? { color: "var(--navyInk)" } : undefined} disabled={pending} onClick={() => guard() && start(async () => {
        const res = await toggleBookmark(id);
        if (!res.ok) { toast(res.error); return; }
        setB(res.data); toast(res.data ? "저장했어요. MY에서 볼 수 있어요" : "저장을 취소했어요");
      })}><IMark on={b} /></button>
      <button aria-label="공유" onClick={async () => {
        try { if (navigator.share) await navigator.share({ title, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast("링크를 복사했어요"); } } catch { /* 취소 */ }
      }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></button>
    </div>
  );
}

export function ResolveButton({ id, resolved }: { id: number; resolved: boolean }) {
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();
  return (
    <button className="btn s g" disabled={pending} onClick={() => start(async () => {
      const res = await setResolved(id, !resolved);
      if (!res.ok) { toast(res.error); return; }
      toast(resolved ? "해결됨을 취소했어요" : "해결됨으로 표시했어요"); r.refresh();
    })}>{resolved ? "해결됨 취소" : "해결됐어요"}</button>
  );
}

export function CommentForm({ postId, loggedIn }: { postId: number; loggedIn: boolean }) {
  const [v, setV] = useState(""); const [pending, start] = useTransition();
  const [sv, setSv] = useState(false);
  const toast = useToast(); const r = useRouter();
  if (!loggedIn) {
    return <div className="cin"><a className="btn w" href={`/login?next=/post/${postId}`}>로그인하고 댓글 보기·쓰기</a></div>;
  }
  const submit = () => {
    const t = v.trim(); if (!t) return;
    const hit = piiHit(t); if (hit) { toast(`${hit}가 들어 있어요. 지우고 다시 올려 주세요.`); return; }
    if (SCHOOL_VIOLENCE.test(t) && !sv) { setSv(true); return; }
    start(async () => {
      const res = await createComment(postId, t);
      if (!res.ok) { toast(res.error); return; }
      setV(""); setSv(false); toast("댓글을 남겼어요"); r.refresh();
    });
  };
  return (
    <>
      {sv && <p className="warn" style={{ margin: "10px 14px" }}>학교폭력 관련 내용이면 <b>117</b>(24시간 상담·신고)에 먼저 알려 주세요. 아이가 특정되지 않게 써 주세요. 그대로 올리려면 다시 보내기를 눌러 주세요.</p>}
      <form className="cin" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input value={v} onChange={(e) => setV(e.target.value)} maxLength={1000} placeholder="댓글을 입력하세요..." aria-label="댓글" />
        <button className="ib" aria-label="보내기" disabled={pending || !v.trim()} style={{ color: "var(--navyInk)" }}><ISend /></button>
      </form>
    </>
  );
}
