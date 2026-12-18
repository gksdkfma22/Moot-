"use client";
import { Empty } from "@/components/Brand";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="inner"><div className="card" style={{ marginTop: 40 }}>
      <Empty title="잠시 문제가 생겼어요" pose="think" action={<button className="btn" onClick={reset}>다시 시도</button>}>잠시 후 다시 시도해 주세요.</Empty>
    </div></div>
  );
}
