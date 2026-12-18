import Link from "next/link";
import { Empty } from "@/components/Brand";
export default function NotFound() {
  return (
    <div className="inner"><div className="card" style={{ marginTop: 40 }}>
      <Empty title="찾는 페이지가 없어요" pose="think" action={<Link className="btn" href="/">홈으로</Link>}>삭제됐거나 주소가 바뀌었을 수 있어요.</Empty>
    </div></div>
  );
}
