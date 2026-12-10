import Link from "next/link";
export default function NotFound() {
  return (
    <div className="inner"><div className="card" style={{ textAlign: "center", marginTop: 40 }}>
      <p style={{ fontWeight: 700 }}>찾는 페이지가 없어요.</p><p className="hint">삭제됐거나 주소가 바뀌었을 수 있어요.</p>
      <Link className="btn" href="/">홈으로</Link>
    </div></div>
  );
}
