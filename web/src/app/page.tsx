import Link from "next/link";
import { db, getMe, getRegions } from "@/lib/data";
import type { Post, School } from "@/lib/types";
import { Emblem } from "@/components/Art";
import { Empty, Logo, Mascot } from "@/components/Brand";
import { IBell, ISearch } from "@/components/Icons";
import { PostRowCompact } from "@/components/bits";
import { daysAgo, LEVEL } from "@/lib/labels";

const FEW = 20; // 글이 이보다 적으면 인기순 대신 최신순 (기획서 9-2)

export default async function Home({ searchParams }: { searchParams: Promise<{ withdrawn?: string }> }) {
  const sp = await searchParams;
  const supabase = await db();
  const me = await getMe();
  const [recentQ, waitQ, guideQ, hotSchoolsQ, topQ, schoolsQ, regions] = await Promise.all([
    supabase.from("posts_public").select("*", { count: "exact" }).neq("kind", "guide").order("created_at", { ascending: false }).limit(60),
    supabase.from("posts_public").select("*").eq("kind", "question").eq("comment_count", 0).order("created_at", { ascending: false }).limit(4),
    supabase.from("posts_public").select("*").eq("kind", "guide").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(3),
    supabase.from("schools_public").select("id, name, story_count, new_story_count").gt("story_count", 0).order("new_story_count", { ascending: false }).order("story_count", { ascending: false }).limit(3),
    supabase.from("schools_public").select("id, name, review_count, overall_avg").gte("review_count", 3).order("review_count", { ascending: false }).limit(5),
    supabase.from("schools").select("region_id, level"),
    getRegions(),
  ]);
  const recent = (recentQ.data ?? []) as Post[];
  const total = recentQ.count ?? 0;
  const waiting = (waitQ.data ?? []) as Post[];
  const guides = (guideQ.data ?? []) as Post[];
  const hot = (hotSchoolsQ.data ?? []) as Pick<School, "id" | "name" | "story_count" | "new_story_count">[];
  const top = (topQ.data ?? []) as Pick<School, "id" | "name" | "review_count" | "overall_avg">[];
  const waitIds = new Set(waiting.map((p) => p.id));

  const popularMode = total >= FEW;
  const weekAgo = daysAgo(7).getTime();
  const feed = (popularMode
    ? recent.filter((p) => new Date(p.created_at).getTime() > weekAgo).sort((a, b) => (b.like_count + b.comment_count * 2) - (a.like_count + a.comment_count * 2))
    : recent
  ).filter((p) => !waitIds.has(p.id)).slice(0, 5);

  const counts = new Map<number, Record<string, number>>();
  for (const s of schoolsQ.data ?? []) {
    const c = counts.get(s.region_id) ?? { el: 0, mi: 0, hi: 0 };
    c[s.level] = (c[s.level] ?? 0) + 1; counts.set(s.region_id, c);
  }
  const Neighborhood = (
    <div className="card">
      <div className="ch"><h3>우리 동네 학교</h3><Link href="/find">학교 찾기</Link></div>
      {regions.map((r) => {
        const c = counts.get(r.id);
        return (
          <Link className="srow" key={r.code} href={`/find?region=${r.code}`}>
            <span><b>{r.short_name}</b><small>{c ? (["el", "mi", "hi"] as const).filter((l) => c[l]).map((l) => `${LEVEL[l]} ${c[l]}`).join(" · ") : "학교 정보 준비 중"}</small></span>
          </Link>
        );
      })}
    </div>
  );
  const feedTitle = popularMode ? "실시간 인기글" : "광장 새 글";
  const Feed = feed.length > 0 && (
    <div className="card">
      <div className="ch"><h3>{feedTitle}</h3><Link href="/plaza">더보기</Link></div>
      {feed.map((p) => <PostRowCompact key={p.id} p={p} />)}
    </div>
  );
  const Waiting = (
    <div className="card">
      <div className="ch"><h3>답변을 기다리는 질문</h3><Link href="/plaza?wait=1">더보기</Link></div>
      {waiting.length ? waiting.map((p) => <PostRowCompact key={p.id} p={p} />) : <Empty title="답변을 기다리는 질문이 없어요" pose="hi">궁금한 게 있다면 먼저 물어보세요. 이웃 학부모가 답해 줄 거예요.</Empty>}
      <Link className="btn w g" href="/write?kind=question" style={{ marginTop: 8 }}>천안·아산 학부모에게 질문하기</Link>
    </div>
  );
  const Guides = guides.length > 0 && (
    <div className="card guidecard">
      <div className="ch"><h3>운영팀 가이드</h3></div>
      {guides.map((g) => <Link className="srow" key={g.id} href={`/post/${g.id}`}><span><b>{g.title}</b><small>MOOT 운영팀</small></span></Link>)}
    </div>
  );

  return (
    <>
      {sp.withdrawn && <p className="notice" style={{ margin: 14 }}>탈퇴가 처리됐어요. 그동안 고마웠어요.</p>}
      <div className="m-only">
        <section className="mhero">
          <Link className="ib bell" href="/alerts" aria-label="알림" style={{ color: "#fff" }}><IBell />{me && me.unread > 0 ? <i className="dot" /> : null}</Link>
          <i className="bub" style={{ width: 120, height: 120, left: -40, top: 60 }} /><i className="bub" style={{ width: 60, height: 60, right: 40, top: 24 }} />
          <div className="logo"><Logo height={52} face="#6a45d0" /></div>
          <span className="eyebrow">천안·아산 학부모 커뮤니티</span>
          <p>우리 아이의 학교생활, MOOT에서 함께 나눠요</p>
          <span className="mascot"><Mascot size={70} pose="hi" /></span>
          <form action="/find" role="search"><div className="sbox"><input name="q" type="search" placeholder="학교 이름을 검색해보세요" aria-label="학교 이름 검색" /><button aria-label="검색"><ISearch /></button></div></form>
        </section>
        {hot.length > 0 ? (
          <div className="card lift">
            <div className="ch"><h3>천안·아산 인기 학교</h3><Link href="/find">더보기</Link></div>
            {hot.map((s) => (
              <Link className="srow" key={s.id} href={`/school/${s.id}`}><Emblem name={s.name} /><span><b>{s.name}</b><small>{s.new_story_count > 0 ? `이번 주 ${s.new_story_count}개의 새로운 이야기` : `${s.story_count}개의 이야기`}</small></span></Link>
            ))}
          </div>
        ) : <div className="lift card" style={{ marginTop: -56, position: "relative" }}><div className="ch"><h3>천안·아산 학부모 광장</h3></div><p className="hint" style={{ margin: 0 }}>학교 선택 전 궁금한 모든 것을 이름 없이 물어보세요.</p></div>}
        {Feed}
        {Waiting}
        {Guides}
        {hot.length === 0 && Neighborhood}
      </div>

      <div className="d-only">
        <section className="dhero">
          <div>
            <span className="eyebrow">천안·아산 학부모 커뮤니티</span>
            <h1>우리 아이의 학교생활,<br /><em>MOOT</em>에서 함께 나눠요</h1>
            <p>이름 없이, 자유롭게. 실제 학부모들의 솔직한 이야기로<br />내 아이의 학교를 더 현명하게 선택하세요.</p>
            <form action="/find" role="search"><div className="sbox dark"><input name="q" type="search" placeholder="학교 이름을 검색해보세요" aria-label="학교 이름 검색" /><button aria-label="검색"><ISearch /></button></div></form>
          </div>
          <div className="art2">
            <span className="bubble" style={{ left: 0, top: 18 }}>불당중 분위기 어때요?</span>
            <span className="bubble" style={{ right: 0, top: 70 }}>급식 메뉴 공유해요 🍚</span>
            <Mascot size={200} pose="megaphone" label="MOOT 마스코트" />
          </div>
        </section>
        <div className="dgrid">
          {Waiting}
          {Feed || Guides}
          {top.length >= 3 ? (
            <div className="card">
              <div className="ch"><h3>리뷰가 많은 학교 TOP 5</h3><Link href="/find">더보기</Link></div>
              {top.map((s, i) => (
                <Link className="rk" key={s.id} href={`/school/${s.id}`}><b>{i + 1}</b><span>{s.name}</span><small><span className="star">★</span> {s.overall_avg != null ? Number(s.overall_avg).toFixed(1) : "-"}</small><small>리뷰 {s.review_count}</small></Link>
              ))}
            </div>
          ) : Feed ? Guides : null}
          {Neighborhood}
        </div>
      </div>
    </>
  );
}
