import Link from "next/link";
import { db, getMe, getSchool, isOperator } from "@/lib/data";
import type { Post } from "@/lib/types";
import { PostRow } from "@/components/bits";
import { ymd } from "@/lib/labels";
import { CommuteEditor } from "./Editor";

export default async function Commute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await db();
  const [s, me] = await Promise.all([getSchool(id), getMe()]);
  if (!s) return null;
  const [{ data: off }, { data: posts }] = await Promise.all([
    supabase.from("school_commute_official").select("*").eq("school_id", id).maybeSingle(),
    supabase.from("posts_public").select("*").contains("school_ids", [id]).eq("category", "commute").order("created_at", { ascending: false }).limit(10),
  ]);
  return (
    <>
      <div className="card">
        <div className="ch"><h3>공식 통학 정보</h3></div>
        {off ? (
          <>
            <div className="tagr">{off.has_school_bus === true ? <span className="tg g">통학버스 운영</span> : off.has_school_bus === false ? <span className="tg">통학버스 없음</span> : <span className="tg">통학버스 확인 중</span>}</div>
            <p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{off.summary}</p>
            <p className="hint" style={{ margin: 0 }}>출처: <a href={off.source_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--navyInk)" }}>학교 공지 ↗</a> · {ymd(off.source_checked_at)} 확인 · 노선과 시간은 학기마다 바뀔 수 있어요.</p>
          </>
        ) : (
          <p className="hint" style={{ margin: 0 }}>학교 공지에서 확인된 정보가 아직 없어요. 운영팀이 확인하면 출처와 함께 올려 둘게요.</p>
        )}
      </div>
      {isOperator(me) && <CommuteEditor schoolId={id} init={off ? { hasBus: off.has_school_bus, summary: off.summary, url: off.source_url, checked: off.source_checked_at } : null} />}
      <div className="card">
        <div className="ch"><h3>학부모들의 통학 이야기</h3></div>
        {(posts as Post[] | null)?.map((p) => <PostRow key={p.id} p={p} showSchool={false} />)}
        {!posts?.length && <p className="hint" style={{ margin: "0 0 10px" }}>아직 통학 이야기가 없어요.</p>}
        <Link className="btn w g" style={{ marginTop: 8 }} href={`/write?kind=question&cat=commute&school=${id}`}>통학 질문하기</Link>
      </div>
    </>
  );
}
