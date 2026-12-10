import Link from "next/link";
import { db, getMe, isStaff } from "@/lib/data";
import type { Post } from "@/lib/types";
import { Badge, MobileHeader, PostRow } from "@/components/bits";
import { ymd } from "@/lib/labels";
import { AccountButtons, BlockList } from "./AccountButtons";

export const metadata = { title: "MY" };

export default async function MyPage() {
  const me = await getMe();
  if (!me) return (
    <div className="inner"><MobileHeader title="MY" back={false} />
      <div className="card" style={{ textAlign: "center" }}>
        <p style={{ margin: "6px 0 4px", fontWeight: 700 }}>이름 없이, 자유롭게.</p>
        <p className="hint" style={{ marginTop: 0 }}>가입하면 바로 질문하고 답할 수 있어요. 실명, 전화번호, 자녀 정보는 받지 않아요.</p>
        <Link className="btn w" href="/login?next=/me">로그인 / 가입</Link>
      </div>
      <p className="hint" style={{ textAlign: "center" }}><Link href="/terms">이용약관</Link> · <Link href="/privacy">개인정보처리방침</Link> · <Link href="/policy">운영정책</Link></p>
    </div>
  );
  const supabase = await db();
  const [{ data: mine }, { data: marks }, { data: blocks }] = await Promise.all([
    supabase.from("posts_public").select("*").eq("is_mine", true).order("created_at", { ascending: false }).limit(20),
    supabase.from("bookmarks").select("post_id").order("created_at", { ascending: false }).limit(20),
    supabase.rpc("my_blocks"),
  ]);
  const markIds = (marks ?? []).map((m) => m.post_id);
  const { data: saved } = markIds.length ? await supabase.from("posts_public").select("*").in("id", markIds) : { data: [] };
  const req = me.request;

  return (
    <div className="inner">
      <MobileHeader title="MY" back={false} />
      {me.status !== "active" && (
        <p className="warn" style={{ margin: 14 }}>{me.status === "suspended" ? `운영정책 위반으로 ${me.suspended_until ? ymd(me.suspended_until) + "까지 " : ""}글과 댓글을 쓸 수 없어요.` : "운영정책 위반으로 이용이 정지된 계정이에요."} 알림에서 사유를 확인할 수 있어요.</p>
      )}
      <div className="card">
        <div className="ch"><h3>내 인증 상태</h3><Link href="/me/verify">{me.memberships.length ? "학교 추가" : "인증 신청"}</Link></div>
        {me.memberships.map((m) => (
          <Link className="srow" key={m.school_id} href={`/school/${m.school_id}`}><span><b>{m.school_name}</b><small><Badge b={m.relation} /></small></span></Link>
        ))}
        {req && req.status !== "approved" && (
          <p className="hint" style={{ margin: "8px 0 0" }}>
            {req.status === "pending" ? `${req.school_name} 인증을 검토하고 있어요. 보통 1~2일 걸려요.` : `${req.school_name} 인증이 반려됐어요: ${req.reject_reason ?? ""}`}
          </p>
        )}
        {!me.memberships.length && !req && <p className="hint" style={{ margin: 0 }}>인증하지 않아도 글과 댓글을 쓸 수 있어요. 리뷰를 쓰거나, 인증한 학교 글에 배지를 달려면 학교 인증이 필요해요.</p>}
      </div>
      <div className="card">
        <div className="ch"><h3>관심 학교</h3><Link href="/me/interests">관리</Link></div>
        <p className="hint" style={{ margin: 0 }}>관심 학교에 새 글이 올라오면 알려 드려요.</p>
      </div>
      <div className="card"><div className="ch"><h3>내가 쓴 글</h3></div>
        {(mine as Post[] | null)?.map((p) => <PostRow key={p.id} p={p} />)}
        {!mine?.length && <p className="hint" style={{ margin: 0 }}>아직 쓴 글이 없어요.</p>}
      </div>
      <div className="card"><div className="ch"><h3>저장한 글</h3></div>
        {(saved as Post[] | null)?.map((p) => <PostRow key={p.id} p={p} />)}
        {!saved?.length && <p className="hint" style={{ margin: 0 }}>저장한 글이 없어요.</p>}
      </div>
      <div className="card"><div className="ch"><h3>차단한 작성자 {blocks?.length ?? 0}명</h3></div>
        <p className="hint" style={{ margin: "0 0 8px" }}>차단한 사람의 글과 댓글은 보이지 않아요. 상대에게는 알리지 않아요.</p>
        <BlockList blocks={(blocks ?? []) as { block_key: string; created_at: string }[]} />
      </div>
      {isStaff(me) && <div className="card"><Link className="btn w g" href="/admin">운영 도구</Link></div>}
      <div className="card">
        <p className="hint" style={{ margin: "0 0 10px" }}><Link href="/terms">이용약관</Link> · <Link href="/privacy">개인정보처리방침</Link> · <Link href="/policy">운영정책</Link></p>
        <AccountButtons />
      </div>
    </div>
  );
}
