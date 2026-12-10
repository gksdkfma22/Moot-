import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getMe, isOperator, isStaff } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { DOC_KINDS, REPORT_REASONS, when } from "@/lib/labels";
import { ReportActions, VerificationActions } from "./AdminActions";

export const metadata = { title: "운영 도구" };
const reasonName = (k: string) => REPORT_REASONS.find((r) => r[0] === k)?.[1] ?? k;
const STATUS: Record<string, string> = { visible: "공개 중", hidden_auto: "자동 숨김", hidden: "숨김", deleted: "삭제됨" };

export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await getMe();
  if (!isStaff(me)) notFound();
  const tab = (await searchParams).tab ?? "reports";
  const supabase = await db();
  const [{ data: reports }, { data: verifs }, { data: unanswered }] = await Promise.all([
    supabase.from("admin_report_queue").select("*").order("weight", { ascending: false }).order("last_reported_at", { ascending: false }).limit(50),
    supabase.from("admin_verification_queue").select("*").order("created_at").limit(50),
    supabase.from("admin_unanswered").select("*").order("created_at").limit(50),
  ]);
  const tabs: [string, string, number][] = [["reports", "신고", reports?.length ?? 0], ["verify", "인증", verifs?.length ?? 0], ["unanswered", "답변 없는 질문", unanswered?.length ?? 0]];

  return (
    <div className="inner">
      <MobileHeader title="운영 도구" />
      <nav className="utabs" style={{ position: "static" }}>
        {tabs.map(([k, l, n]) => <Link key={k} href={`/admin?tab=${k}`} className={tab === k ? "on" : ""}>{l}{n ? ` ${n}` : ""}</Link>)}
      </nav>
      <p className="lbl">모든 처리는 감사 로그에 기록돼요. 작성자 신원은 이 화면에 나오지 않아요.{isOperator(me) && <> 운영팀 가이드는 <Link href="/write?kind=guide" style={{ color: "var(--navyInk)" }}>글쓰기</Link>에서, 공식 통학 정보는 각 학교의 통학정보 탭에서 입력해요.</>}</p>

      {tab === "reports" && (reports ?? []).map((r) => (
        <div className="admin-item" key={`${r.target_type}-${r.target_id}`}>
          <div className="tagr" style={{ margin: 0 }}>
            <span className="tg">{r.target_type === "post" ? "글" : r.target_type === "comment" ? "댓글" : "리뷰"}</span>
            <span className={`tg ${r.target_status === "hidden_auto" ? "r" : ""}`}>{STATUS[r.target_status] ?? r.target_status}</span>
            <span className="tg r">신고 {r.report_count} · 가중치 {r.weight}</span>
          </div>
          <p className="hint" style={{ margin: "6px 0 0" }}>{(r.reasons as string[]).map(reasonName).join(", ")} · 최근 {when(r.last_reported_at)}</p>
          <pre>{r.preview}</pre>
          {r.href && <Link href={r.href} style={{ fontSize: 13, color: "var(--navyInk)" }}>원문 보기</Link>}
          <ReportActions reportId={r.report_id} type={r.target_type} target={r.target_id} />
        </div>
      ))}
      {tab === "reports" && !reports?.length && <p className="empty">처리할 신고가 없어요.</p>}

      {tab === "verify" && (verifs ?? []).map((v) => (
        <div className="admin-item" key={v.id}>
          <b>{v.school_name}</b>
          <p className="hint" style={{ margin: "4px 0 0" }}>{v.relation === "alumni" ? `졸업생 학부모 (${v.grad_year}년 졸업)` : "재학생 학부모"} · {DOC_KINDS.find((d) => d[0] === v.doc_kind)?.[1]} · {when(v.created_at)} 신청</p>
          <VerificationActions id={v.id} hasDoc={v.has_doc} />
        </div>
      ))}
      {tab === "verify" && !verifs?.length && <p className="empty">검토할 인증 신청이 없어요.</p>}

      {tab === "unanswered" && (
        <div className="list">{(unanswered ?? []).map((p) => <Link className="lrow" key={p.id} href={`/post/${p.id}`}><span className="t"><b>{p.title}</b><small>{when(p.created_at)} · 48시간 넘게 답변 없음</small></span></Link>)}</div>
      )}
      {tab === "unanswered" && !unanswered?.length && <p className="empty">48시간 넘게 답변이 없는 질문이 없어요.</p>}
    </div>
  );
}
