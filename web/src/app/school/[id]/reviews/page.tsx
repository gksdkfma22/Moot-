import { Empty } from "@/components/Brand";
import Link from "next/link";
import { db, getMe, getReviewSummary, getSchool } from "@/lib/data";
import type { Review } from "@/lib/types";
import { ITEMS } from "@/lib/labels";
import { ItemBars, ItemRatios, ReviewCard } from "@/components/reviews";

export default async function Reviews({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const supabase = await db();
  const [s, sum, me] = await Promise.all([getSchool(id), getReviewSummary(id), getMe()]);
  if (!s) return null;
  const { data } = me ? await supabase.from("reviews_public").select("*").eq("school_id", id).order("sort_month", { ascending: false }).order("helpful_count", { ascending: false }).limit(50) : { data: [] };
  const reviews = (data ?? []) as Review[];
  const mem = me?.memberships.find((m) => m.school_id === id);
  const year = new Date().getFullYear();
  const alumniTooOld = mem?.relation === "alumni" && (mem.grad_year ?? 0) < year - 3;
  const wroteThisYear = reviews.some((r) => r.is_mine && r.month.startsWith(String(year)));
  const view = sp.view === "summary" ? "summary" : "all";
  const enough = sum && sum.overall_avg != null && sum.items;

  const cta = !me ? (
    <Link className="btn w" href={`/login?next=/school/${id}/reviews`}>로그인하고 리뷰 보기</Link>
  ) : mem && !alumniTooOld && !wroteThisYear ? (
    <Link className="btn w" href={`/review/${id}`}>리뷰 작성하기</Link>
  ) : mem && wroteThisYear ? (
    <p className="hint" style={{ margin: 0, textAlign: "center" }}>올해 리뷰를 이미 남겼어요. 고마워요!</p>
  ) : mem ? (
    <p className="hint" style={{ margin: 0, textAlign: "center" }}>졸업 후 3년이 지나 리뷰를 쓸 수 없어요.</p>
  ) : (
    <>
      <p className="hint" style={{ margin: "0 0 10px", textAlign: "center" }}>리뷰는 이 학교 인증을 받은 학부모만 쓸 수 있어요.</p>
      <Link className="btn w g" href={`/me/verify?school=${id}`}>학교 인증하고 리뷰 쓰기</Link>
    </>
  );

  return (
    <>
      <nav className="utabs" style={{ position: "static" }} aria-label="리뷰 보기 방식">
        <Link href={`/school/${id}/reviews`} className={view === "all" ? "on" : ""}>전체 리뷰</Link>
        <Link href={`/school/${id}/reviews?view=summary`} className={view === "summary" ? "on" : ""}>항목별 요약</Link>
      </nav>
      <div className="card">
        {enough ? (
          <>
            <div className="hint">종합 만족도</div>
            <div className="score"><span className="star" style={{ fontSize: 24 }}>★</span><span className="big">{Number(sum.overall_avg).toFixed(1)}</span><span className="of">/ 5.0</span><span className="cnt">리뷰 {sum.review_count}개</span></div>
            {view === "summary" ? <ItemRatios items={sum.items!} /> : <ItemBars items={sum.items!} labels={ITEMS} />}
            {view === "summary" && sum.top_tags?.length ? <><h3 style={{ fontSize: 15, margin: "18px 0 8px" }}>많이 고른 키워드</h3><div className="tagr">{sum.top_tags.map((t) => <span className="tg" key={t}>{t}</span>)}</div></> : null}
            <p className="hint" style={{ margin: "12px 0 0" }}>항목 점수는 좋아요 5 · 보통 3 · 아쉬워요 1로 계산해요. &apos;잘 모름&apos;은 빼고 계산해요.</p>
          </>
        ) : (
          <p style={{ margin: 0 }}>{sum?.review_count ? `리뷰가 ${sum.review_count}개 있어요.` : "아직 리뷰가 없어요."}<br /><span className="hint">리뷰가 3개 이상 모이면 평균 점수와 항목별 요약을 보여드려요. 한두 개가 학교 전체 평가처럼 보이지 않게 하려는 거예요.</span></p>
        )}
        <div style={{ marginTop: 14 }}>{cta}</div>
      </div>
      {view === "all" && reviews.map((r) => <ReviewCard key={r.id} r={r} loggedIn={!!me} />)}
      {view === "all" && me && reviews.length === 0 && <Empty title="아직 남겨진 리뷰가 없어요" pose="think">이 학교에 자녀를 보내고 있다면 첫 리뷰를 남겨 주세요.</Empty>}
    </>
  );
}
