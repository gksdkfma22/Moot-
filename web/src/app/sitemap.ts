import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";

const SITE = "https://www.mootschool.com";

// 검색엔진용 사이트맵. 누구나 볼 수 있는 페이지만 넣는다(로그인·관리자·작성 화면은 제외).
// 학교 목록은 공개 뷰(schools_public)에서 읽고 하루에 한 번 새로 만든다.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/find`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/plaza`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/policy`, changeFrequency: "yearly", priority: 0.2 },
  ];
  try {
    const { url, key } = supabaseEnv();
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { data } = await supabase.from("schools_public").select("id").order("name").limit(5000);
    for (const s of data ?? []) {
      pages.push({ url: `${SITE}/school/${s.id}`, changeFrequency: "weekly", priority: 0.6 });
      pages.push({ url: `${SITE}/school/${s.id}/reviews`, changeFrequency: "weekly", priority: 0.5 });
    }
  } catch {
    // 학교 목록을 못 읽어도 기본 페이지는 내보낸다
  }
  return pages;
}
