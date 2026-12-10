import Link from "next/link";
import { db, getSchool } from "@/lib/data";
import type { Post } from "@/lib/types";
import { PostRow } from "@/components/bits";
import { IPen, IPin } from "@/components/Icons";
import { Emblem } from "@/components/Art";
import { CATEGORIES, ymd } from "@/lib/labels";

export default async function Board({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cat?: string; sort?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const supabase = await db();
  const s = await getSchool(id); if (!s) return null;
  const cat = CATEGORIES.some((c) => c[0] === sp.cat) ? sp.cat! : "";
  const sort = ["new", "hot", "cmt"].includes(sp.sort ?? "") ? sp.sort! : "new";
  let q = supabase.from("posts_public").select("*").contains("school_ids", [id]);
  if (cat) q = q.eq("category", cat);
  q = sort === "hot" ? q.order("like_count", { ascending: false }) : sort === "cmt" ? q.order("comment_count", { ascending: false }) : q;
  const [{ data }, { data: pinned }] = await Promise.all([
    q.order("created_at", { ascending: false }).limit(50),
    supabase.from("posts_public").select("id, title, created_at").eq("kind", "guide").eq("is_pinned", true).order("created_at", { ascending: false }).limit(1),
  ]);
  const posts = (data ?? []) as Post[];
  const href = (c: string, so: string) => `/school/${id}/board?${new URLSearchParams({ ...(c ? { cat: c } : {}), ...(so !== "new" ? { sort: so } : {}) })}`;

  return (
    <>
      <nav className="utabs" style={{ position: "static" }} aria-label="카테고리">
        <Link href={href("", sort)} className={!cat ? "on" : ""}>전체</Link>
        {CATEGORIES.map(([k, l]) => <Link key={k} href={href(k, sort)} className={cat === k ? "on" : ""}>{l}</Link>)}
      </nav>
      <div className="chips">
        {([["new", "최신순"], ["hot", "인기순"], ["cmt", "댓글순"]] as const).map(([k, l]) => <Link key={k} className={`chip${sort === k ? " on" : ""}`} href={href(cat, k)}>{l}</Link>)}
      </div>
      {pinned?.[0] && (
        <Link className="pin" href={`/post/${pinned[0].id}`}>
          <Emblem size={36} /><span style={{ flex: 1 }}><b>{pinned[0].title}</b><small>MOOT 운영팀 · {ymd(pinned[0].created_at)}</small></span><span style={{ color: "var(--navyInk)" }}><IPin /></span>
        </Link>
      )}
      <div className="list">
        {posts.map((p) => <PostRow key={p.id} p={p} showSchool={false} />)}
      </div>
      {posts.length === 0 && (
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ margin: "6px 0 12px" }}>{cat ? "이 카테고리에는 아직 글이 없어요." : `${s.name} 이야기가 아직 없어요.`}<br /><span className="hint">궁금한 걸 먼저 물어보면 이 학교 학부모가 답해 줄 거예요.</span></p>
          <Link className="btn" href={`/write?kind=question&school=${id}${cat ? `&cat=${cat}` : ""}`}>이 학교에 대해 질문하기</Link>
        </div>
      )}
      <Link className="fab" href={`/write?school=${id}${cat ? `&cat=${cat}` : ""}`} aria-label="글쓰기"><IPen /></Link>
    </>
  );
}
