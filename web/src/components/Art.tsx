// 학교 엠블럼(이름 첫 글자), 학교 건물, 학부모 일러스트 — 시안 그대로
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
        <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bcd3ee" /><stop offset="1" stopColor="#eef3fa" /></linearGradient>
        <linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4d6c99" /><stop offset="1" stopColor="#8fb0d8" /></linearGradient>
      </defs>
      <rect width="480" height="200" fill="url(#sk)" /><rect x="70" y="64" width="340" height="120" fill="#d9cfc1" /><rect x="70" y="64" width="340" height="8" fill="#b9ab98" /><rect x="70" y="64" width="6" height="120" fill="#efe8de" />
      <rect x="210" y="40" width="70" height="144" fill="#c9bda9" /><rect x="210" y="40" width="70" height="7" fill="#a8997f" /><rect x="226" y="54" width="38" height="16" rx="2" fill="#f4efe6" />
      <text x="245" y="66" textAnchor="middle" fontSize="9" fontWeight="700" fill="#5b4b37">SCHOOL</text>
      {windows}
      <rect x="232" y="150" width="26" height="34" fill="#4d6c99" /><rect x="0" y="182" width="480" height="18" fill="#c7d0c3" /><rect x="0" y="182" width="480" height="3" fill="#aeb9aa" />
      {trees}
      <rect x="440" y="96" width="2" height="88" fill="#8a8a8a" /><rect x="442" y="98" width="20" height="13" fill="#e5484d" />
    </svg>
  );
}

export function People() {
  return (
    <svg viewBox="0 0 340 200" aria-hidden="true">
      <ellipse cx="170" cy="190" rx="150" ry="8" fill="var(--navySoft)" />
      <g><path d="M40 190c0-40 18-62 44-62s44 22 44 62z" fill="#3a5fa8" /><circle cx="84" cy="98" r="24" fill="#f2c9a8" /><path d="M60 98c0-20 12-32 26-32s26 12 24 30c-6-10-20-14-34-10-8 2-12 8-16 12z" fill="#2b2b3a" /></g>
      <g><path d="M130 190c0-46 18-70 42-70s42 24 42 70z" fill="#ff7a6b" /><circle cx="172" cy="90" r="23" fill="#f6d3b6" /><path d="M148 92c-2-22 10-34 24-34 16 0 28 12 24 36-6-14-16-18-26-18-10 0-16 6-22 16z" fill="#4a3226" /><rect x="186" y="80" width="10" height="34" rx="5" fill="#4a3226" /></g>
      <g><path d="M214 190c0-40 18-62 44-62s44 22 44 62z" fill="#7aa0e0" /><circle cx="258" cy="98" r="24" fill="#eebf9a" /><path d="M234 96c0-18 12-30 26-30 14 0 26 10 24 30-8-10-20-12-30-10-10 2-16 6-20 10z" fill="#1f1f2a" /></g>
      <g transform="translate(64 20)"><rect width="44" height="34" rx="10" fill="#fff" stroke="var(--line)" /><path d="M14 34l-4 10 12-10z" fill="#fff" /><path d="M22 25s-9-5-9-11a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 11-9 11z" fill="#e5484d" /></g>
      <g transform="translate(140 6)"><rect width="50" height="34" rx="10" fill="var(--navy)" /><path d="M18 34l-2 10 10-10z" fill="var(--navy)" /><circle cx="15" cy="17" r="3" fill="#fff" /><circle cx="25" cy="17" r="3" fill="#fff" /><circle cx="35" cy="17" r="3" fill="#fff" /></g>
      <g transform="translate(226 24)"><rect width="44" height="34" rx="10" fill="#fff" stroke="var(--line)" /><path d="M30 34l4 10-12-10z" fill="#fff" /><rect x="15" y="15" width="14" height="11" rx="2" fill="var(--navy)" /><path d="M18 15v-3a4 4 0 0 1 8 0v3" fill="none" stroke="var(--navy)" strokeWidth="2.2" /></g>
      <g transform="translate(296 60)"><rect width="30" height="26" rx="8" fill="#5b7fd1" /><path d="M9 13h12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></g>
    </svg>
  );
}
