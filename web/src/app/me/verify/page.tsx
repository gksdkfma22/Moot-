import { redirect } from "next/navigation";
import { getMe, getSchool } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import type { SchoolRef } from "@/lib/types";
import { VerifyForm } from "./VerifyForm";

export const metadata = { title: "학교 인증" };

export default async function Verify({ searchParams }: { searchParams: Promise<{ school?: string }> }) {
  const sp = await searchParams;
  const me = await getMe();
  if (!me) redirect("/login?next=/me/verify");
  const s = sp.school ? await getSchool(sp.school) : null;
  const pre: SchoolRef | null = s ? { id: s.id, name: s.name, level: s.level } : null;
  const pending = me.request?.status === "pending";
  return (
    <div className="inner">
      <MobileHeader title="학교 인증" />
      <div className="steps" style={{ padding: "0 14px" }} aria-label="인증 단계">
        <span className="on">신청</span><span className={pending ? "on" : ""}>검토</span><span className={me.memberships.length ? "on" : ""}>승인</span>
      </div>
      {pending ? (
        <div className="card"><p style={{ margin: 0 }}>{me.request!.school_name} 인증을 검토하고 있어요. 보통 1~2일 걸려요. 결과는 알림으로 알려 드려요.</p></div>
      ) : (
        <VerifyForm pre={pre} lastRejected={me.request?.status === "rejected" ? me.request.reject_reason : null} />
      )}
    </div>
  );
}
