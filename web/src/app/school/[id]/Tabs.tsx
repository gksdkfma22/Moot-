"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SchoolTabs({ id }: { id: string }) {
  const p = usePathname();
  const tabs: [string, string][] = [["", "개요"], ["/board", "게시판"], ["/reviews", "리뷰"], ["/commute", "통학정보"], ["/meals", "급식정보"]];
  return (
    <nav className="utabs" aria-label="학교 메뉴">
      {tabs.map(([suf, label]) => {
        const href = `/school/${id}${suf}`;
        const on = suf ? p.startsWith(href) : p === href;
        return <Link key={label} href={href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
