"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="inner"><div className="card" style={{ textAlign: "center", marginTop: 40 }}>
      <p style={{ fontWeight: 700 }}>잠시 문제가 생겼어요.</p><p className="hint">잠시 후 다시 시도해 주세요.</p>
      <button className="btn" onClick={reset}>다시 시도</button>
    </div></div>
  );
}
