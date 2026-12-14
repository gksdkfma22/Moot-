import Link from "next/link";
import type { Post, School } from "@/lib/types";
import { badgeLabel, catName, LEVEL_FULL, FOUNDING, selfTagName, when } from "@/lib/labels";
import { Emblem } from "./Art";
import { BackButton } from "./buttons";

export function Badge({ b }: { b: string | null | undefined }) {
  const l = badgeLabel(b);
  if (!l) return null;
  return <span className={`tg ${b === "operator" ? "op" : "g"}`}>{l}</span>;
}
/** 익명 닉네임 옆 인증 학교 표시: (천안불당중학교) */
export function SchoolBadge({ name }: { name: string | null | undefined }) {
  return name ? <span className="tg g" title="학교 인증을 마친 회원이에요">({name})</span> : null;
}
export function SelfTag({ t }: { t: string | null }) {
  const n = selfTagName(t);
  return n ? <span className="hint" style={{ fontSize: 12 }}>{n} (본인 선택)</span> : null;
}
export function SampleTag({ on }: { on: boolean }) {
  return on ? <span className="sample" title="개발용 예시 데이터예요">예시 데이터</span> : null;
}

/** 모바일 상단 바 (뒤로 · 제목 · 오른쪽 버튼) */
export function MobileHeader({ title, right, back = true }: { title: string; right?: React.ReactNode; back?: boolean }) {
  return (
    <header className="mh">
      {back ? <BackButton /> : <span />}
      <h1>{title}</h1>
      <div className="r">{right}</div>
    </header>
  );
}

function countPill(p: Post) {
  if (p.kind === "question" && p.comment_count === 0) return <span className="pill wait">답변 대기</span>;
  return p.comment_count > 0 ? <span className="pill" aria-label={`댓글 ${p.comment_count}개`}>{p.comment_count}</span> : null;
}
function meta(p: Post, showSchool: boolean) {
  const bits = [];
  if (showSchool && p.schools[0]) bits.push(p.schools[0].name + (p.schools.length > 1 ? ` 외 ${p.schools.length - 1}` : ""));
  else bits.push(catName(p.category));
  bits.push(p.kind === "guide" ? "MOOT 운영팀" : "익명");
  bits.push(when(p.created_at));
  return bits.join(" · ");
}
function Title({ p }: { p: Post }) {
  return <>{p.kind === "question" && <span className="q">Q </span>}{p.title}{p.is_resolved && <span className="done"> · 해결됨</span>}</>;
}

/** 게시판·광장 목록 줄 */
export function PostRow({ p, showSchool = true }: { p: Post; showSchool?: boolean }) {
  return (
    <Link className="lrow" href={`/post/${p.id}`}>
      <span className="t"><b><Title p={p} /></b><small>{meta(p, showSchool)}</small></span>
      {countPill(p)}
    </Link>
  );
}
/** 홈 카드 안의 줄 (학교 엠블럼 포함) */
export function PostRowCompact({ p }: { p: Post }) {
  const s = p.schools[0];
  return (
    <Link className="prow" href={`/post/${p.id}`}>
      <Emblem name={s?.name ?? "M"} size={32} />
      <span className="t"><b><Title p={p} /></b><small>{s ? s.name : catName(p.category)} · {when(p.created_at)}</small></span>
      {countPill(p)}
    </Link>
  );
}

export function SchoolCard({ s, heart }: { s: School; heart: React.ReactNode }) {
  const perClass = s.students && s.classes ? (s.students / s.classes).toFixed(1) : null;
  return (
    <div className="scard">
      <Emblem name={s.name} size={44} />
      <Link href={`/school/${s.id}`} style={{ display: "block" }}>
        <h3>{s.name} <SampleTag on={s.is_sample} /></h3>
        <small>{s.region_name}{s.dong ? ` ${s.dong}` : ""} · {s.founding ? FOUNDING[s.founding] : ""} {LEVEL_FULL[s.level]}</small>
        <div className="nums">
          {s.overall_avg != null ? <span><span className="star">★</span> {Number(s.overall_avg).toFixed(1)}</span> : null}
          {s.review_count > 0 ? <span>리뷰 {s.review_count}</span> : null}
          {s.overall_avg == null && perClass ? <span>학급당 {perClass}명</span> : null}
          {s.story_count > 0 ? <span>이야기 {s.story_count}</span> : null}
          {s.new_story_count > 0 ? <span className="n">새글 {s.new_story_count}</span> : null}
        </div>
      </Link>
      {heart}
    </div>
  );
}
