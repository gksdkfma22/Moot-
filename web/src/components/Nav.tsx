"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IBell, IChat, IHome, IMe, ISearch } from "./Icons";

function section(path: string) {
  if (path === "/") return "home";
  if (path.startsWith("/find") || path.startsWith("/school")) return "find";
  if (path.startsWith("/plaza") || path.startsWith("/post") || path.startsWith("/write")) return "plaza";
  if (path.startsWith("/alerts")) return "alerts";
  if (path.startsWith("/me/interests")) return "fav";
  if (path.startsWith("/me") || path.startsWith("/login") || path.startsWith("/admin")) return "me";
  return "";
}

export function TabBar({ unread }: { unread: boolean }) {
  const t = section(usePathname());
  const items: [string, string, string, React.ReactNode][] = [
    ["home", "/", "홈", <IHome key="h" />],
    ["find", "/find", "학교찾기", <ISearch key="s" size={24} />],
    ["plaza", "/plaza", "광장", <IChat key="c" size={24} />],
    ["alerts", "/alerts", "알림", <IBell key="b" size={24} />],
    ["me", "/me", "MY", <IMe key="m" />],
  ];
  return (
    <nav className="tab" aria-label="주요 메뉴">
      {items.map(([k, href, label, icon]) => (
        <Link key={k} href={href} className={t === k || (k === "me" && t === "fav") ? "on" : ""} aria-current={t === k ? "page" : undefined}>
          {icon}{label}{k === "alerts" && unread ? <i className="dot" aria-label="새 알림" /> : null}
        </Link>
      ))}
    </nav>
  );
}

export function SideNav() {
  const t = section(usePathname());
  const items: [string, string, string][] = [["home", "/", "홈"], ["find", "/find", "학교 찾기"], ["plaza", "/plaza", "학부모 광장"], ["fav", "/me/interests", "관심 학교"], ["me", "/me", "MY"]];
  return (
    <>
      {items.map(([k, href, label]) => (
        <Link key={k} href={href} className={t === k ? "on" : ""} aria-current={t === k ? "page" : undefined}>{label}</Link>
      ))}
      <span className="x">비교하기 · 출시 후 추가</span>
    </>
  );
}
