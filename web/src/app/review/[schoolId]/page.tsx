import { notFound, redirect } from "next/navigation";
import { db, getMe, getSchool } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { ReviewForm } from "./ReviewForm";

export const metadata = { title: "리뷰 쓰기" };

export default async function ReviewNew({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  const [s, me] = await Promise.all([getSchool(schoolId), getMe()]);
  if (!s) notFound();
  if (!me) redirect(`/login?next=/review/${schoolId}`);
  const mem = me.memberships.find((m) => m.school_id === schoolId);
  if (!mem) redirect(`/me/verify?school=${schoolId}`);
  const supabase = await db();
  const { data: tags } = await supabase.from("review_tag_defs").select("id, label, school_level").order("sort");
  return (
    <div className="inner">
      <MobileHeader title={`${s.name} 리뷰`} />
      <ReviewForm schoolId={schoolId} relation={mem.relation} tags={(tags ?? []).filter((t) => !t.school_level || t.school_level === s.level)} />
    </div>
  );
}
