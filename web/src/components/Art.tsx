// 학교 엠블럼(이름 첫 글자), 학교 건물 (브랜드 보라색). 마스코트·로고는 Brand.tsx
export function Emblem({ name, size = 36 }: { name?: string; size?: number }) {
  const ch = name ? name[0] : "M";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18.5" fill="var(--card)" stroke="var(--navyInk)" strokeWidth="2" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--navyInk)" strokeWidth="1" strokeDasharray="2 2" />
      <path d="M11 25c3-2 6-2 9 0 3-2 6-2 9 0" fill="none" stroke="var(--navyInk)" strokeWidth="1.4" />
      <text x="20" y="21.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--navyInk)">{ch}</text>
    </svg>
  );
}

export function Building() {
  const windows = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 11; c++) windows.push(<rect key={`${r}-${c}`} x={92 + c * 27} y={78 + r * 30} width="17" height="18" rx="1.5" fill="url(#gl)" />);
  const trees = ([[30, 150, 26], [62, 158, 18], [450, 150, 28], [418, 160, 18]] as const).map(([x, y, r]) => (
    <g key={x}><circle cx={x} cy={y} r={r} fill="#5f8f5a" /><circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.55} fill="#78a86f" /><rect x={x - 2} y={y + r - 6} width="4" height="14" fill="#6a5440" /></g>
  ));
  return (
    <svg viewBox="0 0 480 200" preserveAspectRatio="xMidYMax slice" role="img" aria-label="학교 건물 그림">
      <defs>
        <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dccfff" /><stop offset="1" stopColor="#f8f4ff" /></linearGradient>
        <linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6a4cc4" /><stop offset="1" stopColor="#b9a6f0" /></linearGradient>
      </defs>
      <rect width="480" height="200" fill="url(#sk)" /><rect x="70" y="64" width="340" height="120" fill="#f4ece0" /><rect x="70" y="64" width="340" height="8" fill="#7d63c8" /><rect x="70" y="64" width="6" height="120" fill="#efe8de" />
      <rect x="210" y="40" width="70" height="144" fill="#ece2d3" /><rect x="210" y="40" width="70" height="7" fill="#663fcb" /><rect x="226" y="54" width="38" height="16" rx="2" fill="#f4efe6" />
      <text x="245" y="66" textAnchor="middle" fontSize="9" fontWeight="700" fill="#663fcb">SCHOOL</text>
      {windows}
      <rect x="232" y="150" width="26" height="34" rx="3" fill="#6a4cc4" /><rect x="0" y="182" width="480" height="18" fill="#cfe3c0" /><rect x="0" y="182" width="480" height="3" fill="#b2cf9f" />
      {trees}
      <rect x="440" y="96" width="2" height="88" fill="#8a8a8a" /><rect x="442" y="98" width="20" height="13" fill="#e5484d" />
    </svg>
  );
}
