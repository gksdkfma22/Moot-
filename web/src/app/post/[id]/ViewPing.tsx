"use client";
import { useEffect } from "react";
import { recordView } from "@/app/actions";

/** 조회 수: 같은 브라우저 세션에서 한 번만 센다 */
export function ViewPing({ id }: { id: number }) {
  useEffect(() => {
    const k = `moot.v.${id}`;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { /* 저장소 없음 */ }
    recordView(id);
  }, [id]);
  return null;
}
