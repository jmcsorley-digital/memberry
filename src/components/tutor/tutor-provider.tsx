import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GENERAL_CONTEXT, type TutorContext } from "@/lib/tutor-context";
import type { ChatStatus } from "@/components/chat-window";

type TutorState = {
  open: boolean;
  everOpened: boolean;
  setOpen: (o: boolean) => void;
  threadId: string | null;
  setThreadId: (id: string | null) => void;
  threadScope: "agent" | "video";
  setThreadScope: (scope: "agent" | "video") => void;
  /** Topic the conversation is currently about. */
  activeContext: TutorContext;
  /** What the current page offers (may differ → "Switch to this topic"). */
  pageContext: TutorContext;
  setPageContext: (c: TutorContext | null) => void;
  switchToPage: () => void;
  openWith: (c: TutorContext) => void;
  /** Open with context and auto-send one prompt (e.g. "Give me a hint"). */
  ask: (c: TutorContext, text: string) => void;
  pendingPrompt: { id: number; text: string } | null;
  clearPendingPrompt: () => void;
  status: ChatStatus;
  setStatus: (s: ChatStatus) => void;
  getActiveContext: () => TutorContext;
};

const Ctx = createContext<TutorState | null>(null);

export function TutorProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  useEffect(() => { if (open) setEverOpened(true); }, [open]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threadScope, setThreadScope] = useState<"agent" | "video">("agent");
  const [activeContext, setActive] = useState<TutorContext>(GENERAL_CONTEXT);
  const [pageContext, setPage] = useState<TutorContext>(GENERAL_CONTEXT);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const activeRef = useRef(activeContext);
  activeRef.current = activeContext;

  const setPageContext = useCallback((c: TutorContext | null) => setPage(c ?? GENERAL_CONTEXT), []);

  // Same topic, fresher details (e.g. answer was revealed): keep in sync.
  useEffect(() => {
    if (pageContext.key === activeRef.current.key) setActive(pageContext);
  }, [pageContext]);

  const switchToPage = useCallback(() => setActive(pageContext), [pageContext]);
  const openWith = useCallback((c: TutorContext) => { setActive(c); setOpen(true); }, []);
  const getActiveContext = useCallback(() => activeRef.current, []);
  const [pendingPrompt, setPending] = useState<{ id: number; text: string } | null>(null);
  const ask = useCallback((c: TutorContext, text: string) => { activeRef.current = c; setActive(c); setOpen(true); setPending({ id: Date.now(), text }); }, []);
  const clearPendingPrompt = useCallback(() => setPending(null), []);

  const handleOpen = useCallback((o: boolean) => {
    // First open with no topic yet: adopt the page's context.
    if (o && activeRef.current.kind === "general") setActive((a) => (a.kind === "general" ? pageContextRef.current : a));
    setOpen(o);
  }, []);
  const pageContextRef = useRef(pageContext);
  pageContextRef.current = pageContext;

  const value = useMemo<TutorState>(() => ({
    open, everOpened, setOpen: handleOpen, threadId, setThreadId, threadScope, setThreadScope, activeContext, pageContext, setPageContext,
    switchToPage, openWith, status, setStatus, getActiveContext, ask, pendingPrompt, clearPendingPrompt,
  }), [ask, pendingPrompt, clearPendingPrompt, open, everOpened, handleOpen, threadId, threadScope, activeContext, pageContext, setPageContext, switchToPage, openWith, status, getActiveContext]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTutor() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTutor must be used inside TutorProvider");
  return v;
}

/** Optional variant for components that may render outside the provider. */
export function useTutorOptional() {
  return useContext(Ctx);
}

/** Pages call this to publish what they're showing. Cleared on unmount. */
export function useTutorPageContext(c: TutorContext | null) {
  const t = useTutorOptional();
  const set = t?.setPageContext;
  const json = c ? JSON.stringify(c) : "";
  useEffect(() => {
    if (!set) return;
    set(json ? (JSON.parse(json) as TutorContext) : null);
  }, [set, json]);
  useEffect(() => () => set?.(null), [set]);
}
