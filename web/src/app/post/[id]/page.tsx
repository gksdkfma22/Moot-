import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getMe } from "@/lib/data";
import type { Comment, Post } from "@/lib/types";
import { Badge, MobileHeader, SchoolBadge, SelfTag } from "@/components/bits";
import { Emblem } from "@/components/Art";
import { IUser } from "@/components/Icons";
import { CommentForm, ContentMenu, HelpfulButton, PostActions, ResolveButton } from "@/components/post-actions";
import { aliasName, catName, n10, when } from "@/lib/labels";
import { ViewPing } from "./ViewPing";

async function load(id: number) {
  const supabase = await db();
  const { data } = await supabase.from("posts_public").select("*").eq("id", id).maybeSingle();
  return data as Post | null;
}
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await load(Number((await params).id) || 0);
  return { title: p?.title ?? "게시글" };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const supabase = await db();
  const [p, me] = await Promise.all([load(id), getMe()]);
  if (!p) notFound();
  const { data } = me ? await supabase.from("comments_public").select("*").eq("post_id", id).order("created_at") : { data: [] };
  const comments = (data ?? []) as Comment[];
  const best = p.kind === "question" ? [...comments].filter((c) => c.helpful_count > 0 && c.alias_no !== 0).sort((a, b) => b.helpful_count - a.helpful_count)[0] : undefined;
  const isGuide = p.kind === "guide";

  const commentView = (c: Comment, inBest = false) => (
    <div className="cm" key={(inBest ? "b" : "") + c.id}>
      <span className="av"><IUser /></span>
      <div className="t">
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}><b style={{ fontSize: 14 }}>{aliasName(c.alias_no)}</b>{c.author_badge === "operator" ? <Badge b="operator" /> : <SchoolBadge name={c.author_school} />}</div>
        <p>{c.body}</p>
        <div className="mt">
          <span>{when(c.created_at)}</span>
          {p.kind === "question" && c.alias_no !== 0
            ? <HelpfulButton type="comment_helpful" target={String(c.id)} on={c.helped} count={c.helpful_count} disabled={c.is_mine} label="도움돼요" />
            : <HelpfulButton type="comment_like" target={String(c.id)} on={c.liked} count={c.like_count} disabled={false} label="공감" />}
        </div>
      </div>
      {!inBest && <ContentMenu type="comment" target={String(c.id)} mine={c.is_mine} postId={id} />}
    </div>
  );

  return (
    <div className="inner">
      <ViewPing id={id} />
      <MobileHeader title="게시글" />
      <article className="art">
        <div className="tagr" style={{ margin: 0 }}>
          {isGuide ? <span className="tg op">운영팀 가이드</span> : <span className="tg">{catName(p.category)}</span>}
          {p.kind === "question" && <span className="tg">질문</span>}
          {p.is_resolved && <span className="tg g">해결됨</span>}
          {p.schools.map((s) => <Link className="tg" key={s.id} href={`/school/${s.id}`}>{s.name}</Link>)}
        </div>
        <h2>{p.title}</h2>
        <div className="who">
          {isGuide ? <Emblem size={36} /> : <span className="av"><IUser /></span>}
          <span style={{ flex: 1 }}>
            <b style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>{isGuide ? "MOOT 운영팀" : "익명"} {!isGuide && <SchoolBadge name={p.author_school} />}</b>
            <small>{when(p.created_at)}{p.edited_at ? " · 수정됨" : ""}{n10(p.view_count) ? ` · 조회 ${n10(p.view_count)}` : ""}</small>
          </span>
          {me && <ContentMenu type="post" target={String(id)} mine={p.is_mine} editHref={`/write?edit=${id}`} />}
        </div>
        <SelfTag t={p.self_tag} />
        <div className="body">{p.body}{p.body_truncated && "…"}</div>
        {p.body_truncated && <p className="notice">전체 글과 답변은 로그인하면 볼 수 있어요. <Link href={`/login?next=/post/${id}`} style={{ color: "var(--navyInk)", fontWeight: 700 }}>로그인 / 가입</Link></p>}
        {p.is_mine && p.kind === "question" && <div style={{ margin: "0 0 12px" }}><ResolveButton id={id} resolved={p.is_resolved} /></div>}
        <PostActions id={id} liked={p.liked} likes={p.like_count} comments={p.comment_count} bookmarked={p.bookmarked} loggedIn={!!me} title={p.title} />
      </article>
      {me && (
        <section className="cms" aria-label="댓글">
          {best && <div className="best"><span className="tg g">가장 도움된 답변</span>{commentView(best, true)}</div>}
          <h3>{p.kind === "question" ? "답변" : "댓글"} {comments.length > 0 ? comments.length : ""}</h3>
          {comments.map((c) => commentView(c))}
          {comments.length === 0 && <p className="hint">{p.kind === "question" ? "첫 답변을 남겨 주세요. 경험 한 줄도 큰 도움이 돼요." : "첫 댓글을 남겨 보세요."}</p>}
        </section>
      )}
      <CommentForm postId={id} loggedIn={!!me} />
    </div>
  );
}
