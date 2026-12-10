import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { db, getMe, getRegions, getSchool, isOperator } from "@/lib/data";
import type { Post, SchoolRef } from "@/lib/types";
import { MobileHeader } from "@/components/bits";
import { WriteForm } from "./WriteForm";

export const metadata: Metadata = { title: "글쓰기" };

export default async function Write({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent("/write" + (sp.school ? `?school=${sp.school}` : ""))}`);
  const regions = await getRegions();
  let edit: Post | null = null;
  if (sp.edit) {
    const supabase = await db();
    const { data } = await supabase.from("posts_public").select("*").eq("id", Number(sp.edit) || 0).maybeSingle();
    edit = data as Post | null;
    if (!edit || !edit.is_mine) notFound();
  }
  const pre: SchoolRef[] = [];
  if (sp.school) { const s = await getSchool(sp.school); if (s) pre.push({ id: s.id, name: s.name, level: s.level }); }
  return (
    <div className="inner">
      <MobileHeader title={edit ? "글 수정" : "글쓰기"} />
      <WriteForm regions={regions} operator={isOperator(me)} preSchools={edit ? edit.schools : pre}
        init={edit ? { id: edit.id, title: edit.title, body: edit.body, category: edit.category, kind: edit.kind } : { kind: sp.kind === "question" ? "question" : sp.kind === "guide" ? "guide" : "info", category: sp.cat ?? "" }} />
    </div>
  );
}
