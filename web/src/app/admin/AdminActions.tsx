"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminHandleReport, adminOpenDoc, adminReviewVerification, adminSanction } from "@/app/actions";
import { useToast } from "@/components/ui";

function useRun() {
  const [pending, start] = useTransition(); const toast = useToast(); const r = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string) => start(async () => {
    const res = await fn(); if (!res.ok) { toast(res.error ?? "실패했어요"); return; } toast(done); r.refresh();
  });
  return { pending, run };
}

export function ReportActions({ reportId, type, target }: { reportId: number; type: string; target: string }) {
  const { pending, run } = useRun();
  const [sanction, setSanction] = useState(false);
  const [kind, setKind] = useState("warn"); const [days, setDays] = useState(7); const [reason, setReason] = useState("");
  return (
    <>
      <div className="row2" style={{ marginTop: 10 }}>
        <button className="btn s" disabled={pending} onClick={() => run(() => adminHandleReport(reportId, true), "숨김 처리했어요")}>숨기기</button>
        <button className="btn s g" disabled={pending} onClick={() => run(() => adminHandleReport(reportId, false), "기각하고 다시 공개했어요")}>기각</button>
        <button className="btn s g" disabled={pending} onClick={() => setSanction(!sanction)}>작성자 제재</button>
      </div>
      {sanction && (
        <div style={{ marginTop: 10 }}>
          <div className="row2">
            <select className="sel" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="제재 종류"><option value="warn">경고</option><option value="suspend">기간 정지</option><option value="ban">영구 정지</option></select>
            {kind === "suspend" && <select className="sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="정지 기간">{[1, 3, 7, 30].map((d) => <option key={d} value={d}>{d}일</option>)}</select>}
          </div>
          <div className="f" style={{ marginTop: 8 }}><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="사유 (작성자에게 알림으로 전달돼요)" aria-label="제재 사유" /></div>
          <button className="btn s" disabled={pending || !reason.trim()} onClick={() => run(() => adminSanction(type, target, kind, days, reason.trim()), "제재했어요")}>제재 적용</button>
        </div>
      )}
    </>
  );
}

export function VerificationActions({ id, hasDoc }: { id: string; hasDoc: boolean }) {
  const { pending, run } = useRun(); const toast = useToast();
  const [reason, setReason] = useState("");
  return (
    <>
      <div className="row2" style={{ marginTop: 10 }}>
        {hasDoc && <button className="btn s g" disabled={pending} onClick={async () => {
          const w = window.open("", "_blank");
          const res = await adminOpenDoc(id);
          if (!res.ok) { w?.close(); toast(res.error); return; }
          if (w) w.location.href = res.data as string;
        }}>서류 보기 (1분)</button>}
        <button className="btn s" disabled={pending} onClick={() => run(() => adminReviewVerification(id, true, ""), "승인했어요. 서류를 삭제했어요")}>승인</button>
      </div>
      <div className="row2" style={{ marginTop: 8 }}>
        <input className="sel" style={{ flex: 1, paddingRight: 14, backgroundImage: "none" }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="반려 사유" aria-label="반려 사유" />
        <button className="btn s g" disabled={pending} onClick={() => run(() => adminReviewVerification(id, false, reason), "반려했어요. 서류를 삭제했어요")}>반려</button>
      </div>
    </>
  );
}
