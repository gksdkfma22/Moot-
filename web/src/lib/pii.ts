// 서버(DB 함수)와 같은 규칙. 화면에서는 미리 알려주기만 하고, 최종 판단은 서버가 한다.
export const PII: [RegExp, string][] = [
  [/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/, "전화번호"],
  [/[\w.%+-]+@[\w-]+\.[\w.]+/, "이메일 주소"],
  [/\d{6} ?- ?[1-4]\d{6}/, "주민등록번호"],
  [/\d\s*학년\s*\d+\s*반/, "학년·반"],
];
export const piiHit = (t: string) => PII.find(([r]) => r.test(t))?.[1] ?? null;
export const SCHOOL_VIOLENCE = /학폭|학교\s*폭력|괴롭힘|따돌림|왕따/;
