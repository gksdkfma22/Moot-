import { notFound } from "next/navigation";
import { getMe, getSchool } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { InterestHeart, ShareButton } from "@/components/buttons";
import { SchoolTabs } from "./Tabs";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = await getSchool((await params).id);
  return { title: s?.name ?? "학교" };
}

export default async function SchoolLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [s, me] = await Promise.all([getSchool(id), getMe()]);
  if (!s) notFound();
  return (
    <div className="inner">
      <MobileHeader title={s.name} right={<><InterestHeart schoolId={s.id} on={s.is_interest} loggedIn={!!me} className="ib" /><ShareButton title={s.name} /></>} />
      <SchoolTabs id={s.id} />
      {children}
    </div>
  );
}
