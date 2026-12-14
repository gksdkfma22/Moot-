"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { signOut, unblock, withdraw } from "@/app/actions";
import { useToast } from "@/components/ui";
import { ymd } from "@/lib/labels";

export function AccountButtons() {
  const [pending, start] = useTransition(); const toast = useToast();
  return (
    <div className="row2">
      <button className="btn s g" disabled={pending} onClick={() => start(() => signOut())}>로그아웃</button>
      <button className="btn s g" style={{ color: "var(--red)" }} disabled={pending} onClick={() => {
        if (!confirm("탈퇴할까요? 이메일 등 로그인 정보와 인증·관심 학교·알림이 지워지고 되돌릴 수 없어요. 이미 쓴 글과 댓글은 익명 상태로 남아요. 지우고 싶은 글은 탈퇴 전에 직접 삭제해 주세요.")) return;
        start(async () => { const r = await withdraw(); if (r && !r.ok) toast(r.error); });
      }}>탈퇴하기</button>
    </div>
  );
}

export function BlockList({ blocks }: { blocks: { block_key: string; created_at: string }[] }) {
  const [pending, start] = useTransition(); const r = useRouter(); const toast = useToast();
  return (
    <>
      {blocks.map((b, i) => (
        <div className="srow" key={b.block_key} style={{ justifyContent: "space-between" }}>
          <span><b style={{ fontSize: 14 }}>차단 {i + 1}</b><small>{ymd(b.created_at)} 차단</small></span>
          <button className="btn s g" disabled={pending} onClick={() => start(async () => { const res = await unblock(b.block_key); if (!res.ok) toast(res.error); else { toast("차단을 풀었어요"); r.refresh(); } })}>해제</button>
        </div>
      ))}
    </>
  );
}
