import { MobileHeader } from "./bits";

export function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="inner">
      <MobileHeader title={title} />
      <article className="legal">
        {children}
        <p className="hint" style={{ marginTop: 32 }}>운영: 포시즌(4season) · 사업자등록번호 756-17-00358<br />문의: gksdkfma22@gmail.com · 시행일 2026년 12월 20일</p>
      </article>
    </div>
  );
}
