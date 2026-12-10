"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IBack, IHeart, IShare } from "./Icons";
import { useToast } from "./ui";
import { toggleInterest } from "@/app/actions";

export function BackButton() {
  const r = useRouter();
  return <button className="ib" aria-label="뒤로" onClick={() => (history.length > 1 ? r.back() : r.push("/"))}><IBack /></button>;
}

export function ShareButton({ title }: { title: string }) {
  const toast = useToast();
  return (
    <button className="ib" aria-label="공유" onClick={async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title, url });
        else { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); }
      } catch { /* 공유 창을 닫은 경우 */ }
    }}><IShare /></button>
  );
}

export function InterestHeart({ schoolId, on, loggedIn, size = 22, className = "heart" }: { schoolId: string; on: boolean; loggedIn: boolean; size?: number; className?: string }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const toast = useToast(); const r = useRouter();
  return (
    <button className={`${className}${v ? " on" : ""}`} aria-pressed={v} aria-label={v ? "관심 학교에서 빼기" : "관심 학교로 추가"} disabled={pending}
      style={className === "ib" && v ? { color: "var(--red)" } : undefined}
      onClick={() => {
        if (!loggedIn) { r.push("/login?next=" + encodeURIComponent(location.pathname)); return; }
        start(async () => {
          const res = await toggleInterest(schoolId);
          if (!res.ok) { toast(res.error); return; }
          setV(res.data); toast(res.data ? "관심 학교에 추가했어요" : "관심 학교에서 뺐어요");
        });
      }}><IHeart on={v} size={size} /></button>
  );
}
