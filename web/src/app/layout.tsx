import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./globals.css";
import { db, getMe } from "@/lib/data";
import { ToastProvider } from "@/components/ui";
import { SideNav, TabBar } from "@/components/Nav";
import { IBell, ISearch, IUser } from "@/components/Icons";
import { Rail } from "@/components/Rail";
import { badgeLabel } from "@/lib/labels";
import { Logo, Mascot, MascotDefs } from "@/components/Brand";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.mootschool.com"),
  title: { default: "MOOT · 우리 아이의 학교생활, 함께 나눠요", template: "%s · MOOT" },
  description: "천안·아산 학부모가 익명으로 학교 정보를 묻고 나누는 커뮤니티",
  openGraph: { siteName: "MOOT", locale: "ko_KR", type: "website", url: "/" },
  // 구글 서치 콘솔·네이버 서치어드바이저 사이트 소유 확인용(공개 값)
  verification: { google: "vaUxog_wodr1YYY0fPK2wxirV-7TDLbfGChZ7Yb1wJc", other: { "naver-site-verification": "e0db081eca932ce21ee880e04928f297828a15b8" } },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#663fcb" };

const OPEN_PATHS = ["/onboarding", "/login", "/auth", "/terms", "/privacy", "/policy"];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get("x-pathname") ?? "/";
  const me = await getMe();
  if (me && !me.onboarded && !OPEN_PATHS.some((p) => path.startsWith(p))) redirect("/onboarding");
  const supabase = await db();
  const pending = !!me && me.memberships.length === 0 && me.request?.status === "pending";
  const top = me?.memberships[0];

  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body>
        <MascotDefs />
        <ToastProvider>
          <div className="shell">
            <header className="dtop">
              <Link className="wm" href="/" aria-label="MOOT 홈"><Logo height={30} /></Link>
              <form action="/find" role="search">
                <div className="sbox"><input name="q" type="search" placeholder="학교 이름을 검색해보세요" autoComplete="off" aria-label="학교 이름 검색" /><button aria-label="검색"><ISearch size={18} /></button></div>
              </form>
              <Link className="ib" href="/alerts" aria-label="알림"><IBell />{me && me.unread > 0 ? <i className="dot" /> : null}</Link>
              {me ? (
                <Link className="me" href="/me"><span className="av"><IUser /></span><span><b>익명님</b>{top ? <small>{badgeLabel(top.relation)}</small> : pending ? <small style={{ color: "var(--mute)" }}>인증 검토 중</small> : null}</span></Link>
              ) : (
                <Link className="me btn s" href="/login">로그인</Link>
              )}
            </header>
            <aside className="dside" aria-label="메뉴">
              <SideNav />
              <div className="cta">
                <span className="mascot"><Mascot size={64} pose="hi" /></span>
                <span>학교 인증하고<br />리뷰를 남겨 보세요</span>
                {top ? <p style={{ margin: "8px 0 0", fontWeight: 400, color: "#e9e1ff" }}>인증 완료</p> : pending ? <p style={{ margin: "8px 0 0", fontWeight: 400, color: "#e9e1ff" }}>검토 중이에요</p> : <Link className="btn" href={me ? "/me/verify" : "/login?next=/me/verify"}>인증 신청하기</Link>}
              </div>
              <div className="fl">
                <span><Link href="/terms">이용약관</Link> · <Link href="/privacy">개인정보처리방침</Link> · <Link href="/policy">운영정책</Link></span>
                <span>© {new Date().getFullYear()} MOOT</span>
              </div>
            </aside>
            <main className="view">{children}</main>
            <aside className="drail" aria-label="내 정보">
              <Rail me={me} supabase={supabase} />
            </aside>
          </div>
          <TabBar unread={!!me && me.unread > 0} />
        </ToastProvider>
      </body>
    </html>
  );
}
