import { Empty } from "@/components/Brand";
import Link from "next/link";
import { db, getMe } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { IBell } from "@/components/Icons";
import { when } from "@/lib/labels";
import { MarkAllRead } from "./MarkAllRead";

export const metadata = { title: "알림" };

export default async function Alerts() {
  const me = await getMe();
  if (!me) return (
    <div className="inner"><MobileHeader title="알림" back={false} />
      <div className="card" style={{ textAlign: "center" }}><p>로그인하면 내 질문에 달린 답변과 관심 학교 새 글을 알려 드려요.</p><Link className="btn" href="/login?next=/alerts">로그인 / 가입</Link></div>
    </div>
  );
  const supabase = await db();
  const { data } = await supabase.from("my_notifications").select("*").order("created_at", { ascending: false }).limit(50);
  const list = data ?? [];
  return (
    <div className="inner">
      <MobileHeader title="알림" back={false} right={me.unread > 0 ? <MarkAllRead /> : null} />
      {list.map((a) => (
        <Link className={`al${a.read_at ? "" : " new"}`} key={a.id} href={a.href}>
          <span className="av" style={{ color: "var(--navyInk)" }}><IBell size={18} /></span>
          <span><span style={{ fontSize: 14 }}>{a.text}</span><small>{when(a.created_at)}</small></span>
        </Link>
      ))}
      {list.length === 0 && <Empty title="아직 알림이 없어요" pose="megaphone">질문을 올리면 답변이 달릴 때 알려 드려요.</Empty>}
    </div>
  );
}
