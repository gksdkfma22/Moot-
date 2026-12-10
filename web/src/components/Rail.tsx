import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Me } from "@/lib/types";
import { Emblem } from "./Art";
import { badgeLabel } from "@/lib/labels";

export async function Rail({ me, supabase }: { me: Me | null; supabase: SupabaseClient }) {
  const [{ data: guides }, interests] = await Promise.all([
    supabase.from("posts_public").select("id, title").eq("kind", "guide").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(4),
    me ? supabase.from("schools_public").select("id, name, new_story_count").eq("is_interest", true).order("name").limit(6) : Promise.resolve({ data: [] as { id: string; name: string; new_story_count: number }[] }),
  ]);
  const m = me?.memberships[0];
  return (
    <>
      <div className="card">
        <div className="ch"><h3>내 인증 상태</h3></div>
        {!me ? (
          <><p className="hint" style={{ margin: "0 0 10px" }}>로그인하면 관심 학교와 알림을 쓸 수 있어요.</p><Link className="btn s w" href="/login">로그인 / 가입</Link></>
        ) : m ? (
          <><span className="tg g">{badgeLabel(m.relation)}</span><p className="hint">{m.school_name}{me.memberships.length > 1 ? ` 외 ${me.memberships.length - 1}개` : ""} 학교 인증 완료</p><Link href="/me" style={{ fontSize: 13, color: "var(--navyInk)" }}>인증 관리하기</Link></>
        ) : (
          <><p className="hint" style={{ margin: "0 0 10px" }}>{me.request?.status === "pending" ? "인증 검토 중이에요." : "아직 인증하지 않았어요. 인증하면 리뷰를 쓸 수 있어요."}</p>{me.request?.status !== "pending" && <Link className="btn s g w" href="/me/verify">인증 신청하기</Link>}</>
        )}
      </div>
      <div className="card">
        <div className="ch"><h3>관심 학교</h3>{me && <Link href="/me/interests">관리</Link>}</div>
        {!me ? <p className="hint" style={{ margin: 0 }}>로그인 후 사용할 수 있어요.</p>
          : interests.data?.length ? interests.data.map((s) => (
            <Link className="srow" key={s.id} href={`/school/${s.id}`}><Emblem name={s.name} size={30} /><span><b style={{ fontSize: 14 }}>{s.name}</b>{s.new_story_count > 0 && <small>이번 주 새 글 {s.new_story_count}개</small>}</span></Link>
          )) : <p className="hint" style={{ margin: 0 }}>학교 찾기에서 ♡로 추가해요.</p>}
      </div>
      {guides && guides.length > 0 && (
        <div className="card guidecard">
          <div className="ch"><h3>MOOT 이용 가이드</h3></div>
          <p className="hint" style={{ margin: "0 0 10px" }}>처음 오셨나요? 운영팀이 정리한 글이에요.</p>
          {guides.map((g) => <Link className="srow" key={g.id} href={`/post/${g.id}`}><span><b style={{ fontSize: 14 }}>{g.title}</b></span></Link>)}
        </div>
      )}
    </>
  );
}
