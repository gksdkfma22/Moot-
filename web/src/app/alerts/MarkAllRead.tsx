"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markAllRead } from "@/app/actions";

export function MarkAllRead() {
  const [pending, start] = useTransition(); const r = useRouter();
  return <button className="linkbtn" style={{ padding: "0 10px" }} disabled={pending} onClick={() => start(async () => { await markAllRead(); r.refresh(); })}>모두 읽음</button>;
}
