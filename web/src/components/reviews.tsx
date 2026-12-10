import type { Review } from "@/lib/types";
import { badgeLabel, CHOICES, ITEMS } from "@/lib/labels";
import { IUser } from "./Icons";
import { ContentMenu, HelpfulButton } from "./post-actions";

type Counts = Record<"good" | "ok" | "bad" | "unknown", number>;
/** 좋아요=5, 보통=3, 아쉬워요=1 로 환산한 평균 (잘 모름 제외). 응답이 없으면 null */
export function itemScore(c: Counts) {
  const n = c.good + c.ok + c.bad;
  return n ? (c.good * 5 + c.ok * 3 + c.bad) / n : null;
}

export function ItemBars({ items, labels }: { items: Record<string, Counts>; labels: [string, string][] }) {
  return (
    <div className="bars">
      {labels.map(([k, l]) => {
        const v = itemScore(items[k]);
        return (
          <div className="bar" key={k}>
            <span>{l}</span>
            <span className="trk" aria-hidden="true"><i style={{ width: `${((v ?? 0) / 5) * 100}%` }} /></span>
            <span>{v == null ? "-" : v.toFixed(1)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ItemRatios({ items }: { items: Record<string, Counts> }) {
  return (
    <div className="bars">
      {ITEMS.map(([k, l]) => {
        const c = items[k]; const n = c.good + c.ok + c.bad + c.unknown;
        return (
          <div key={k}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 4 }}><b style={{ fontWeight: 600 }}>{l}</b><span className="hint">{CHOICES.map(([ck, cl]) => `${cl} ${c[ck as keyof Counts]}`).join(" · ")}</span></div>
            <div className="trk" style={{ display: "flex", height: 8 }} aria-hidden="true">
              <i style={{ width: `${(c.good / n) * 100}%`, borderRadius: 0 }} />
              <i style={{ width: `${(c.ok / n) * 100}%`, background: "#8fa6d1", borderRadius: 0 }} />
              <i style={{ width: `${(c.bad / n) * 100}%`, background: "var(--red)", borderRadius: 0 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const choiceName = (v: string) => CHOICES.find((c) => c[0] === v)?.[1] ?? "";

export function ReviewCard({ r, loggedIn }: { r: Review; loggedIn: boolean }) {
  return (
    <article className="rv">
      <div className="who">
        <span className="av"><IUser /></span>
        <span style={{ flex: 1 }}><b>익명 학부모 <span className="tg g" style={{ marginLeft: 4 }}>{badgeLabel(r.badge)}</span></b><small><span className="star">★</span> {r.overall.toFixed(1)} · {r.month}</small></span>
        {loggedIn && !r.is_mine && <ContentMenu type="review" target={r.id} />}
      </div>
      <p style={{ fontWeight: 600 }}>{r.one_liner}</p>
      {r.tags.length > 0 && <div className="tagr">{r.tags.map((t) => <span className="tg" key={t}>{t}</span>)}</div>}
      <p className="hint" style={{ margin: "4px 0" }}>{ITEMS.map(([k, l]) => `${l} ${choiceName(r[k as keyof Review] as string)}`).join(" · ")}</p>
      {(r.pros || r.cons || r.detail || r.tip) && (
        <dl>
          {r.pros && <><dt>좋은 점</dt><dd>{r.pros}</dd></>}
          {r.cons && <><dt>아쉬운 점</dt><dd>{r.cons}</dd></>}
          {r.detail && <><dt>경험</dt><dd>{r.detail}</dd></>}
          {r.tip && <><dt>팁</dt><dd>{r.tip}</dd></>}
        </dl>
      )}
      {loggedIn && <HelpfulButton type="review_helpful" target={r.id} on={r.helped} count={r.helpful_count} disabled={r.is_mine} label="도움돼요" />}
    </article>
  );
}
