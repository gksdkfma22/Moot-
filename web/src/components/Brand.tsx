// MOOT 브랜드 요소: 말풍선 O 로고, 보라색 마스코트, 마스코트가 있는 빈 화면 안내.
// 모두 SVG 로 그려 글꼴·이미지 파일 없이 어디서나 선명하게 보인다.

function Bubble({ cx, tail, face }: { cx: number; tail: string; face: string }) {
  return (
    <g>
      <circle cx={cx} cy="34" r="25" fill="currentColor" />
      <path d={tail} fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <circle cx={cx - 8} cy="30" r="3.4" fill={face} />
      <circle cx={cx + 8} cy="30" r="3.4" fill={face} />
      <path d={`M${cx - 7} 40q7 6 14 0`} fill="none" stroke={face} strokeWidth="3.4" strokeLinecap="round" />
    </g>
  );
}

/** 마스코트 그라데이션. layout 에 한 번만 둔다(숨겨진 화면 안에 두면 다른 마스코트의 몸통이 사라지므로 화면 밖 0 크기 SVG 에 둔다). */
export function MascotDefs() {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
      <defs>
        <radialGradient id="mootBody" cx="36%" cy="30%" r="75%">
          <stop offset="0" stopColor="#a892f0" />
          <stop offset=".55" stopColor="#8366d9" />
          <stop offset="1" stopColor="#6847c2" />
        </radialGradient>
        <linearGradient id="mootHorn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd75e" /><stop offset="1" stopColor="#f5a524" /></linearGradient>
      </defs>
    </svg>
  );
}

/** MOOT 로고. 두 개의 O 는 웃는 얼굴의 말풍선. 글자색은 currentColor, 얼굴색은 face */
export function Logo({ height = 28, face = "#fff", title = "MOOT" }: { height?: number; face?: string; title?: string }) {
  return (
    <svg height={height} viewBox="0 0 226 66" role="img" aria-label={title} style={{ display: "block" }}>
      <path d="M11 57V12l20 27 20-27v45" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <Bubble cx={89} tail="M70 50l-8 12 17-6z" face={face} />
      <Bubble cx={147} tail="M128 50l-8 12 17-6z" face={face} />
      <path d="M180 12h37M198.5 12v45" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
    </svg>
  );
}

type Pose = "hi" | "megaphone" | "plain" | "think";

/** 보라색 마스코트 무티. pose: hi(손 흔들기) · megaphone(소식 알림) · plain · think(빈 화면) */
export function Mascot({ size = 120, pose = "hi", label }: { size?: number; pose?: Pose; label?: string }) {
  const armL = pose === "megaphone" ? "translate(30 82) rotate(-35)" : "translate(24 88) rotate(-18)";
  const armR = pose === "hi" ? "translate(116 50) rotate(28)" : pose === "think" ? "translate(100 92) rotate(40)" : "translate(116 88) rotate(18)";
  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ display: "block", overflow: "visible" }}>
      <ellipse cx="70" cy="134" rx="36" ry="5" fill="#5b3fb8" opacity=".14" />
      <ellipse cx="54" cy="124" rx="12" ry="8" fill="#6a4cc4" />
      <ellipse cx="86" cy="124" rx="12" ry="8" fill="#6a4cc4" />
      <ellipse rx="11" ry="15" transform={armL} fill="#7458cf" />
      {pose !== "think" && <ellipse rx="11" ry="15" transform={armR} fill="#7a5ed3" />}
      <path d="M93 34c6-12 18-17 25-12-6 2-9 8-10 16z" fill="url(#mootBody)" />
      <circle cx="70" cy="74" r="50" fill="url(#mootBody)" />
      {pose === "think" && <ellipse rx="10" ry="13" transform={armR} fill="#8a70de" />}
      <ellipse cx="52" cy="46" rx="17" ry="9" transform="rotate(-24 52 46)" fill="#fff" opacity=".2" />
      <ellipse cx="54" cy="68" rx="5.2" ry="6.6" fill="#241433" />
      <ellipse cx="86" cy="68" rx="5.2" ry="6.6" fill="#241433" />
      <circle cx="55.8" cy="65.6" r="1.8" fill="#fff" />
      <circle cx="87.8" cy="65.6" r="1.8" fill="#fff" />
      <ellipse cx="42" cy="82" rx="7.5" ry="4.6" fill="#ff9db4" opacity=".85" />
      <ellipse cx="98" cy="82" rx="7.5" ry="4.6" fill="#ff9db4" opacity=".85" />
      {pose === "think" ? (
        <path d="M63 86q7 4 14 0" fill="none" stroke="#3b1f4f" strokeWidth="3.4" strokeLinecap="round" />
      ) : (
        <g><path d="M58 80q12 17 24 0q-12 4-24 0z" fill="#3b1f4f" /><path d="M63.5 87.5q6.5-4 13 0q-6.5 4-13 0z" fill="#ff8aa6" /></g>
      )}
      {pose === "megaphone" && (
        <g transform="translate(4 60) rotate(-24)">
          <path d="M26 10L2 0v30l24-10z" fill="url(#mootHorn)" />
          <rect x="24" y="8" width="10" height="14" rx="4" fill="#f5a524" />
          <ellipse cx="2" cy="15" rx="4" ry="15" fill="#ffe08a" />
        </g>
      )}
      {pose === "megaphone" && <g stroke="#7d63c8" strokeWidth="4" strokeLinecap="round"><path d="M-4 58l-8-8" /><path d="M-3 74h-12" /><path d="M2 89l-8 7" /></g>}
      {pose === "hi" && <g stroke="#7d63c8" strokeWidth="4" strokeLinecap="round"><path d="M128 22l6-9" /><path d="M134 34l10-4" /></g>}
    </svg>
  );
}

/** 마스코트가 함께 나오는 빈 화면 안내 */
export function Empty({ title, children, pose = "think", action }: { title: string; children?: React.ReactNode; pose?: Pose; action?: React.ReactNode }) {
  return (
    <div className="empty2">
      <Mascot size={88} pose={pose} />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
