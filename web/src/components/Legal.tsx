import { MobileHeader } from "./bits";

export function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="inner">
      <MobileHeader title={title} />
      <article className="legal">
        <p className="draft">초안이에요. 운영 주체, 연락처, 시행일을 채우고 법무 검토를 마친 뒤 출시해야 해요.</p>
        {children}
      </article>
    </div>
  );
}
