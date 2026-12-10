import { redirect } from "next/navigation";
import { getMe } from "@/lib/data";
import { MobileHeader } from "@/components/bits";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "로그인 / 가입" };
const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/");

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getMe()) redirect(next);
  return (
    <div className="inner">
      <MobileHeader title="로그인 / 가입" />
      <LoginForm next={next} kakao={process.env.NEXT_PUBLIC_KAKAO_LOGIN === "on"} failed={!!sp.error} />
    </div>
  );
}
