import { Empty } from "@/components/Brand";
import Link from "next/link";
import { db, getMe, getReviewSummary, getSchool } from "@/lib/data";
import type { Post } from "@/lib/types";
import { Building } from "@/components/Art";
import { PostRow, SampleTag } from "@/components/bits";
import { COED, FOUNDING, ITEMS, LEVEL_FULL, ymd } from "@/lib/labels";
import { ItemBars } from "@/components/reviews";

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await db();
  const [s, sum, me] = await Promise.all([getSchool(id), getReviewSummary(id), getMe()]);
  if (!s) return null;
  const { data: posts } = await supabase.from("posts_public").select("*").contains("school_ids", [id]).order("created_at", { ascending: false }).limit(4);
  let near: Post[] = [];
  if (!posts?.length) {
    const { data: ns } = await supabase.from("schools_public").select("id").eq("region_code", s.region_code).eq("level", s.level).neq("id", id).limit(30);
    if (ns?.length) {
      const { data } = await supabase.from("posts_public").select("*").overlaps("school_ids", ns.map((x) => x.id)).order("created_at", { ascending: false }).limit(3);
      near = (data ?? []) as Post[];
    }
  }
  const verifiedHere = !!me?.memberships.some((m) => m.school_id === id);

  return (
    <>
      <div className="fig"><Building /></div>
      <section className="ov">
        <p className="hint" style={{ margin: 0, textAlign: "right" }}>공식 정보 · {ymd(s.stats_as_of ?? s.data_as_of)} 기준 <SampleTag on={s.is_sample} /></p>
        <h2>{s.name}</h2>
        <p className="hint" style={{ margin: 0 }}>{s.address ?? s.region_name}</p>
        <div className="tagr">
          {s.founding && <span className="tg">{FOUNDING[s.founding]}</span>}
          {s.coed && <span className="tg">{COED[s.coed]}</span>}
          <span className="tg">{LEVEL_FULL[s.level]}</span>
          {s.hs_type && <span className="tg">{s.hs_type}</span>}
        </div>
        {(s.students || s.classes || s.teachers) ? (
          <div className="stats3">
            <div><small>학생 수</small><b>{s.students?.toLocaleString() ?? "-"}명</b></div>
            <div><small>학급 수</small><b>{s.classes ?? "-"}학급</b></div>
            <div><small>교원 수</small><b>{s.teachers ?? "-"}명</b></div>
          </div>
        ) : null}
        {s.homepage && <p className="hint" style={{ marginBottom: 0 }}><a href={s.homepage} target="_blank" rel="noopener noreferrer" style={{ color: "var(--navyInk)" }}>학교 홈페이지 ↗</a></p>}
        {s.stats_source && <p className="hint" style={{ margin: "8px 0 0" }}>출처: {s.stats_source}</p>}
      </section>

      <div className="card">
        <div className="ch"><h3>리뷰 요약</h3><Link href={`/school/${id}/reviews`}>전체 보기</Link></div>
        {sum && sum.overall_avg != null && sum.items ? (
          <>
            <div className="score"><span className="star" style={{ fontSize: 24 }}>★</span><span className="big">{Number(sum.overall_avg).toFixed(1)}</span><span className="of">/ 5.0</span><span className="cnt">리뷰 {sum.review_count}개</span></div>
            <ItemBars items={sum.items} labels={ITEMS} />
          </>
        ) : sum && sum.review_count > 0 ? (
          <p className="hint" style={{ margin: 0 }}>리뷰가 {sum.review_count}개 있어요. 3개가 모이면 평균과 항목별 요약을 보여드려요.</p>
        ) : (
          <p className="hint" style={{ margin: 0 }}>{verifiedHere ? "이 학교 첫 리뷰를 남겨 주세요." : "아직 리뷰가 모이지 않았어요. 이 학교에 자녀를 보내고 있다면 인증 후 첫 리뷰를 남겨 주세요."}</p>
        )}
      </div>

      <div className="card">
        <div className="ch"><h3>{posts?.length ? "최근 게시글" : "근처 학교 이야기"}</h3><Link href={`/school/${id}/board`}>게시판</Link></div>
        {(posts?.length ? (posts as Post[]) : near).map((p) => <PostRow key={p.id} p={p} />)}
        {!posts?.length && !near.length && <Empty title="아직 이 학교 이야기가 없어요" pose="hi">첫 질문을 남기면 이 학교 학부모가 답해 줄 거예요.</Empty>}
        <Link className="btn w g" style={{ marginTop: 8 }} href={`/write?kind=question&school=${id}`}>이 학교에 대해 질문하기</Link>
      </div>
    </>
  );
}
