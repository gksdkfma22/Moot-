// 임시 점검용: 학교 공지사항 수집 가능 여부 확인. 확인이 끝나면 삭제한다.
// 정해진 두 학교 홈페이지만 읽고, 같은 주소는 1시간 동안 다시 요청하지 않는다.
import { NextResponse, type NextRequest } from "next/server";

const ALLOWED = new Set(["buldang.caems.kr", "keosan.cnees.kr"]);
const UA = "Mozilla/5.0 (compatible; MOOT-check/1.0; +https://www.mootschool.com)";

async function get(url: string) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(10000), next: { revalidate: 3600 } });
    const buf = await res.arrayBuffer();
    const ct = res.headers.get("content-type") ?? "";
    let text = new TextDecoder("utf-8").decode(buf);
    if (/euc-kr|ks_c_5601/i.test(ct) || /charset=["']?euc-kr/i.test(text.slice(0, 2000))) text = new TextDecoder("euc-kr").decode(buf);
    return { status: res.status, finalUrl: res.url, contentType: ct, text };
  } catch (e) {
    return { status: 0, finalUrl: url, contentType: "", text: "", error: String(e) };
  }
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url") ?? "https://buldang.caems.kr/";
  let u: URL;
  try { u = new URL(raw); } catch { return NextResponse.json({ error: "bad url" }, { status: 400 }); }
  if (!ALLOWED.has(u.hostname)) return NextResponse.json({ error: "host not allowed" }, { status: 400 });
  const page = await get(u.toString());
  const robots = req.nextUrl.searchParams.get("robots") ? await get(`${u.protocol}//${u.host}/robots.txt`) : null;
  const links = [...page.text.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => ({ href: m[1], text: m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() }))
    .filter((l) => l.text || /board|bbs|ntt|notice|file|down/i.test(l.href))
    .slice(0, 400);
  const off = Math.max(0, Number(req.nextUrl.searchParams.get("off") ?? 0));
  return NextResponse.json({
    url: u.toString(), status: page.status, finalUrl: page.finalUrl, contentType: page.contentType, error: (page as { error?: string }).error,
    size: page.text.length,
    robots: robots ? { status: robots.status, text: robots.text.slice(0, 2000) } : undefined,
    links,
    html: req.nextUrl.searchParams.get("raw") ? page.text.slice(off, off + 40000) : undefined,
  });
}
