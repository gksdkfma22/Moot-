import { redirect } from "next/navigation";
import { db, getMe } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { OnboardingForm } from "./OnboardingForm";

export const metadata = { title: "가입 동의" };

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/";
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.onboarded) redirect(next);
  const supabase = await db();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "min_age").maybeSingle();
  const minAge = Number(data?.value ?? 19);
  return (
    <div className="inner">
      <MobileHeader title="가입 동의" back={false} />
      <OnboardingForm minAge={minAge} next={next} />
    </div>
  );
}
