import type { Metadata } from "next";
import Link from "next/link";
import { db, getRegions } from "@/lib/data";
import type { Post } from "@/lib/types";
import { MobileHeader, PostRow } from "@/components/bits";
import { IPen } from "@/components/Icons";
import { CATEGORIES, daysAgo } from "@/lib/labels";
import { PlazaFilters } from "./Filters";

export const metadata: Metadata = { title: "천안·아산 학부모 광장" };
const FEW = 20;

export default async function Plaza({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await db();
  const regions = await getRegions();
  const { count: total } = await supabase.from("posts_public").select("id", { count: "exact", head: true }).neq("kind", "guide");
  const sort = sp.sort === "hot" || sp.sort === "new" ? sp.sort : (total ?? 0) < FEW ? "new" : "hot";
  let q = supabase.from("posts_public").select("*").neq("kind", "guide");
  if (sp.region) q = q.or(`region_tag.eq.${sp.region.replace(/[^a-z_]/g, "")},region_tag.is.null`);
  if (sp.level && ["el", "mi", "hi"].includes(sp.level)) q = q.eq("school_level", sp.level);
  if (sp.cat && CATEGORIES.some((c) => c[0] === sp.cat)) q = q.eq("category", sp.cat);
  if (sp.wait) q = q.eq("kind", "question").eq("comment_count", 0);
  if (sort === "hot") q = q.gte("created_at", daysAgo(14).toISOString()).order("comment_count", { ascending: false }).order("like_count", { ascending: false });
  const [{ data }, { data: guides }] = await Promise.all([
    q.order("created_at", { ascending: false }).limit(60),
    supabase.from("posts_public").select("*").eq("kind", "guide").eq("is_pinned", true).order("created_at", { ascending: false }).limit(3),
  ]);
  const posts = (data ?? []) as Post[];
  const filtered = !!(sp.region || sp.level || sp.cat || sp.wait);

  return (
    <div className="inner">
      <MobileHeader title="천안·아산 학부모 광장" back={false} />
      <PlazaFilters regions={regions} sort={sort} />
      {!filtered && (guides as Post[] | null)?.map((g) => (
        <Link className="pin" key={g.id} href={`/post/${g.id}`}><span style={{ flex: 1 }}><b>{g.title}</b><small>MOOT 운영팀 가이드</small></span></Link>
      ))}
      <div className="list">{posts.map((p) => <PostRow key={p.id} p={p} />)}</div>
      {posts.length === 0 && (
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ margin: "6px 0 12px" }}>{filtered ? "조건에 맞는 글이 없어요." : "광장의 첫 질문을 남겨 보세요."}<br /><span className="hint">예: 서북구 중학교 배정은 어떻게 되나요? / ○○초 돌봄교실 분위기 어떤가요?</span></p>
          <Link className="btn" href="/write?kind=question">질문하기</Link>
        </div>
      )}
      <Link className="fab" href="/write" aria-label="글쓰기"><IPen /></Link>
    </div>
  );
}
