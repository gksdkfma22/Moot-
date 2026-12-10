"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m); setOn(true); clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), 2800);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className={`toast${on ? " on" : ""}`} role="status" aria-live="polite">{msg}</div>
    </ToastCtx.Provider>
  );
}

/** 아래에서 올라오는 시트. open 이 바뀌면 열고 닫는다 */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // 코드로 닫은 경우가 아니라 Esc·바깥 클릭으로 닫힌 경우에만 onClose 를 부른다
  return (
    <dialog ref={ref} aria-label={label} onClose={() => { if (openRef.current) onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sh">{children}</div>
    </dialog>
  );
}
