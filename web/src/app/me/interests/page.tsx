import Link from "next/link";
import { redirect } from "next/navigation";
import { db, getMe } from "@/lib/data";
import type { School } from "@/lib/types";
import { MobileHeader, SchoolCard } from "@/components/bits";
import { InterestHeart } from "@/components/buttons";

export const metadata = { title: "관심 학교" };

export default async function Interests() {
  const me = await getMe();
  if (!me) redirect("/login?next=/me/interests");
  const supabase = await db();
  const { data } = await supabase.from("schools_public").select("*").eq("is_interest", true).order("name");
  const list = (data ?? []) as School[];
  return (
    <div className="inner">
      <MobileHeader title="관심 학교" />
      <p className="lbl">관심 학교에 새 글이 올라오면 알림으로 알려 드려요. 최대 20개.</p>
      {list.map((s) => <SchoolCard key={s.id} s={s} heart={<InterestHeart schoolId={s.id} on loggedIn />} />)}
      {list.length === 0 && <div className="card" style={{ textAlign: "center" }}><p>아직 관심 학교가 없어요.</p><Link className="btn" href="/find">학교 찾기</Link></div>}
    </div>
  );
}
