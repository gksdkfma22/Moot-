// 시안의 선 아이콘 세트
type P = { size?: number; on?: boolean };
const s = { fill: "none", stroke: "currentColor" } as const;
export const IBack = () => <svg width="22" height="22" viewBox="0 0 24 24" {...s} strokeWidth="2.2" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>;
export const IHeart = ({ on, size = 22 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
export const IShare = () => <svg width="22" height="22" viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>;
export const IBell = ({ size = 22 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>;
export const ISearch = ({ size = 20 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" {...s} strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></svg>;
export const IPen = () => <svg width="22" height="22" viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>;
export const IChat = ({ size = 18 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>;
export const IMark = ({ on }: P) => <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>;
export const IThumb = () => <svg width="14" height="14" viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7" /></svg>;
export const IDots = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>;
export const ISend = () => <svg width="22" height="22" viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z" /></svg>;
export const IUser = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--navyInk)" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
export const IPin = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 3l7 7-3 1-4 4 1 5-2 1-4-5-5 5-1-1 5-5-5-4 1-2 5 1 4-4z" /></svg>;
export const IHome = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
export const IMe = () => <svg width="24" height="24" viewBox="0 0 24 24" {...s} strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
