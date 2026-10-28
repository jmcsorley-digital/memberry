import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { X, Plus, ArrowLeft, Maximize2, ArrowRightLeft, Trash2, MoreHorizontal, History, Archive, Check } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChatWindow } from "@/components/chat-window";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { listThreads, deleteThread } from "@/lib/chat.functions";
import { toast } from "sonner";
import { GENERAL_CONTEXT, contextLabel, suggestedActions, toWireContext } from "@/lib/tutor-context";
import { useTutor } from "./tutor-provider";
import { TutorMascot, STATUS_TEXT } from "./tutor-mascot";

type ThreadRow = { id: string; title: string | null; scope: string; video_id: string | null };

export function TutorBody({ onClose, mobile, fullPage = false }: { onClose: () => void; mobile: boolean; fullPage?: boolean }) {
  const t = useTutor();
  const list = useServerFn(listThreads);
  const remove = useServerFn(deleteThread);
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Load the picker once per open; pick the latest conversation if none chosen yet.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [agentRows, sourceRows] = await Promise.all([
          list({ data: { scope: "agent" } }), list({ data: { scope: "video" } }),
        ]);
        const rows = [...agentRows, ...sourceRows] as ThreadRow[];
        if (cancelled) return;
        setThreads(rows);
        if (!loaded && !t.threadId && agentRows[0]) t.setThreadId(agentRows[0].id);
      } catch {
        // Keep the current conversation usable if history cannot be loaded.
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.threadId]);

  const differs = t.pageContext.kind !== "general" && t.pageContext.key !== t.activeContext.key && !t.activeContext.key.startsWith(t.pageContext.key + ":");

  const pickThread = (thread: ThreadRow) => {
    t.setThreadScope(thread.scope === "video" ? "video" : "agent");
    t.setThreadId(thread.id);
    if (thread.video_id) t.openWith({ key: `source:${thread.video_id}`, kind: "source", sourceId: thread.video_id, sourceTitle: thread.title });
    else if (thread.scope === "video") t.openWith(GENERAL_CONTEXT);
  };
  const startNew = () => { t.setThreadScope("agent"); t.setThreadId(null); };
  const confirmDelete = async () => {
    const id = t.threadId;
    if (!id) return;
    try {
      await remove({ data: { thread_id: id } });
      setThreads((rows) => rows.filter((row) => row.id !== id));
      startNew();
    } catch { toast.error("Could not delete conversation"); }
  };
  const agentThreads = threads.filter((th) => th.scope === "agent");
  const sourceThreads = threads.filter((th) => th.scope === "video");
  const helping = t.activeContext.sourceId ? contextLabel(t.activeContext) : "your whole library";
  const canSource = !!(t.pageContext.sourceId || t.activeContext.sourceId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
        {mobile && !fullPage && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <TutorMascot status={t.status} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Ask Memberry</p>
          <p className="truncate text-xs text-muted-foreground" title={helping}>Helping with: {helping}</p>
        </div>
        <span className="sr-only" role="status">{t.status === "idle" ? "" : STATUS_TEXT[t.status]}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Conversation options"><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem onSelect={startNew}><Plus className="mr-2 h-4 w-4" /> New conversation</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger><History className="mr-2 h-4 w-4" /> Conversation history</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-80 w-64 overflow-y-auto">
                {!loaded && <DropdownMenuItem disabled>Loading…</DropdownMenuItem>}
                {loaded && threads.length === 0 && <DropdownMenuItem disabled>No saved conversations yet</DropdownMenuItem>}
                {agentThreads.length > 0 && <DropdownMenuLabel className="text-xs">Ask Memberry</DropdownMenuLabel>}
                {agentThreads.map((th) => (
                  <DropdownMenuItem key={th.id} onSelect={() => pickThread(th)} aria-current={th.id === t.threadId ? "true" : undefined}>
                    <span className="truncate">{th.title ?? "Conversation"}</span>
                    {th.id === t.threadId && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                ))}
                {sourceThreads.length > 0 && <><DropdownMenuSeparator /><DropdownMenuLabel className="text-xs">Source conversations</DropdownMenuLabel></>}
                {sourceThreads.map((th) => (
                  <DropdownMenuItem key={th.id} onSelect={() => pickThread(th)} aria-current={th.id === t.threadId ? "true" : undefined}>
                    <span className="truncate">{th.title ?? "Conversation"}</span>
                    {th.id === t.threadId && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem asChild><Link to="/learn" onClick={onClose}><Archive className="mr-2 h-4 w-4" /> Earlier Learn conversations</Link></DropdownMenuItem>
            {t.threadId && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirmOpen(true)}>
                  <Trash2 className="mr-2 h-4 w-4" /> Delete conversation
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {!fullPage && <Button asChild variant="ghost" size="icon" aria-label="Open full page">
          {t.threadId && t.threadScope === "agent" ? <Link to="/agent/$threadId" params={{ threadId: t.threadId }} onClick={onClose}><Maximize2 className="h-4 w-4" /></Link> : <Link to="/agent" onClick={onClose}><Maximize2 className="h-4 w-4" /></Link>}
        </Button>}
        {!mobile && !fullPage && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close Ask Memberry">
            <X className="h-4 w-4" />
          </Button>
        )}
      </header>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5">
        <span id="tutor-scope-label" className="text-xs text-muted-foreground">Scope</span>
        <div role="group" aria-labelledby="tutor-scope-label" className="inline-flex rounded-md border border-border p-0.5">
          {canSource && (
            <Button variant={t.activeContext.sourceId ? "secondary" : "ghost"} size="sm" className="h-6 px-2 text-xs" aria-pressed={!!t.activeContext.sourceId}
              disabled={t.threadScope === "video" || (!t.pageContext.sourceId && !t.activeContext.sourceId)}
              onClick={t.pageContext.sourceId ? t.switchToPage : undefined}>This source</Button>
          )}
          <Button variant={!t.activeContext.sourceId ? "secondary" : "ghost"} size="sm" className="h-6 px-2 text-xs" aria-pressed={!t.activeContext.sourceId}
            disabled={t.threadScope === "video"} onClick={() => t.openWith(GENERAL_CONTEXT)}>My library</Button>
        </div>
        <Button variant="ghost" size="sm" className="ml-auto h-6 gap-1 px-2 text-xs" onClick={startNew}>
          <Plus className="h-3 w-3" /> New conversation
        </Button>
      </div>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>Its messages will be removed. Your sources, quizzes and reviews stay as they are.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void confirmDelete()}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {differs && (
        <div className="flex shrink-0 items-center justify-between gap-2 bg-secondary/60 px-3 py-1.5 text-xs">
          <span className="truncate">You're now viewing: {contextLabel(t.pageContext)}</span>
          <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={t.switchToPage}>
            <ArrowRightLeft className="h-3 w-3" /> Switch to this topic
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1 px-3 pb-3">
        <ChatWindow
          threadId={t.threadId}
          onThreadCreated={(id) => { t.setThreadScope("agent"); t.setThreadId(id); setThreads((p) => [{ id, title: "New conversation", scope: "agent", video_id: null }, ...p]); }}
          lazyCreate={{ scope: "agent" }}
          getContext={() => toWireContext(t.getActiveContext())}
          onStatus={t.setStatus}
          suggestions={suggestedActions(t.activeContext)}
          autoPrompt={t.pendingPrompt}
          onAutoPromptSent={t.clearPendingPrompt}
          placeholder="Ask Memberry…"
          emptyHint="Hi! I can give hints, explain ideas, and check your understanding. What are you working on?"
          compact
          actions={t.threadScope === "agent"}
        />
      </div>
    </div>
  );
}

export function TutorPanel() {
  const t = useTutor();
  const mobile = useIsMobile();
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path.startsWith("/agent")) return null;
  if (mobile) {
    return (
      <Sheet open={t.open} onOpenChange={t.setOpen}>
        <SheetContent side="right" className="h-[100dvh] w-full max-w-none p-0 sm:max-w-none [&>button]:hidden">
          <SheetTitle className="sr-only">Ask Memberry</SheetTitle>
          <SheetDescription className="sr-only">Study tutor</SheetDescription>
          <TutorBody mobile onClose={() => t.setOpen(false)} />
        </SheetContent>
      </Sheet>
    );
  }
  if (!t.everOpened) return null;
  return (
    <aside
      aria-label="Ask Memberry"
      hidden={!t.open}
      className="fixed inset-y-0 right-0 z-40 w-[400px] border-l border-border bg-background shadow-lg"
      onKeyDown={(e) => { if (e.key === "Escape") t.setOpen(false); }}
    >
      <TutorBody mobile={false} onClose={() => t.setOpen(false)} />
    </aside>
  );
}

export function TutorLauncher() {
  const t = useTutor();
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (t.open || path.startsWith("/agent")) return null;
  return (
    <button
      type="button"
      onClick={() => t.setOpen(true)}
      className="fixed bottom-4 right-4 z-40 hidden md:flex items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-4 text-sm font-medium text-foreground shadow-md hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TutorMascot status={t.status} className="h-9 w-9" />
      Ask Memberry
    </button>
  );
}

/** Contextual entry point placed near quiz/review content. */
export function AskMemberryButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onClick} className={className ?? "h-7 gap-1.5 text-xs"}>
      <TutorMascot status="idle" className="h-5 w-5" /> Ask Memberry
    </Button>
  );
}
