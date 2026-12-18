import type { MetadataRoute } from "next";

// 개인 화면·관리자·작성 화면은 검색엔진이 수집하지 않게 한다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/me", "/write", "/review/", "/alerts", "/onboarding", "/auth/", "/login", "/api/"],
    },
    sitemap: "https://www.mootschool.com/sitemap.xml",
    host: "https://www.mootschool.com",
  };
}
