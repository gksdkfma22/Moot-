// 화면 문구와 코드값 매핑 (DB check 제약과 같은 값)
export const LEVEL: Record<string, string> = { el: "초등", mi: "중", hi: "고등" };
export const LEVEL_FULL: Record<string, string> = { el: "초등학교", mi: "중학교", hi: "고등학교" };
export const FOUNDING: Record<string, string> = { public: "공립", private: "사립", national: "국립" };
export const COED: Record<string, string> = { coed: "남녀공학", boys: "남학교", girls: "여학교" };
export const HS_TYPES = ["일반고", "특목고", "특성화고", "자율고"];
export const CATEGORIES: [string, string][] = [
  ["admit", "배정·진학"], ["mood", "학교 분위기"], ["commute", "통학·셔틀"],
  ["study", "학업·학원"], ["life", "학교생활"], ["free", "자유"],
];
export const catName = (k: string) => CATEGORIES.find((c) => c[0] === k)?.[1] ?? "";
export const SELF_TAGS: [string, string][] = [["pre", "예비 학부모"], ["el", "초등 학부모"], ["mi", "중등 학부모"], ["hi", "고등 학부모"]];
export const selfTagName = (k: string | null) => SELF_TAGS.find((s) => s[0] === k)?.[1] ?? null;
export const ITEMS: [string, string][] = [
  ["academics", "학업 분위기"], ["communication", "교사 소통"], ["facilities", "시설·환경"],
  ["student_life", "생활 분위기"], ["commute", "통학 편의"],
];
export const CHOICES: [string, string][] = [["good", "좋아요"], ["ok", "보통"], ["bad", "아쉬워요"], ["unknown", "잘 모름"]];
export const REPORT_REASONS: [string, string][] = [
  ["privacy", "개인정보 노출"], ["real_name", "학생·교사 실명 언급"], ["defamation", "근거 없는 비방"],
  ["false_info", "허위 사실"], ["abuse", "욕설·혐오"], ["spam", "광고·도배"],
  ["school_violence", "학교폭력 관련"], ["etc", "기타"],
];
export const DOC_KINDS: [string, string][] = [["notice", "가정통신문"], ["app_screen", "알림장 앱 화면"], ["certificate", "재학·졸업증명서"]];

export function badgeLabel(b: string | null | undefined): string | null {
  switch (b) {
    case "current": return "재학 학부모 인증";
    case "alumni": return "졸업 학부모 인증";
    case "verified": return "인증 학부모";
    case "operator": return "MOOT 운영팀";
    default: return null;
  }
}
export function aliasName(n: number) { return n === 0 ? "글쓴이" : `익명${n}`; }

export function when(iso: string) {
  const t = new Date(iso).getTime(), d = Date.now() - t;
  if (d < 3600e3) return `${Math.max(1, Math.round(d / 60e3))}분 전`;
  if (d < 86400e3) return `${Math.round(d / 3600e3)}시간 전`;
  const x = new Date(iso);
  const kst = new Date(x.getTime() + 9 * 3600e3);
  const sameYear = kst.getUTCFullYear() === new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
  const md = `${kst.getUTCMonth() + 1}.${String(kst.getUTCDate()).padStart(2, "0")}`;
  return sameYear ? md : `${kst.getUTCFullYear()}.${md}`;
}
export function ymd(iso: string) {
  const k = new Date(new Date(iso).getTime() + 9 * 3600e3);
  return `${k.getUTCFullYear()}.${String(k.getUTCMonth() + 1).padStart(2, "0")}.${String(k.getUTCDate()).padStart(2, "0")}`;
}
/** 공감·조회는 10 이상일 때만 보여준다 (기획서 9-1) */
export const n10 = (n: number) => (n >= 10 ? n.toLocaleString() : null);
/** n일 전 시각 (ISO) */
export function daysAgo(n: number) { return new Date(Date.now() - n * 86400e3); }
