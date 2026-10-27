import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Send, Loader2, Square, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { getThreadMessages, createThread } from "@/lib/chat.functions";
import { parseActions, actionKey, type CitedSource } from "@/lib/tutor-actions";
import { ActionCard, CitationChips } from "@/components/tutor/tutor-action-card";

type Msg = { id: string; role: "user" | "assistant"; content: string; failed?: boolean; ungrounded?: boolean; sources?: CitedSource[]; kind?: "action_result"; actionKey?: string };
export type ChatStatus = "idle" | "thinking" | "responding";

type Props = {
  threadId: string | null;
  onThreadCreated?: (id: string) => void;
  lazyCreate?: { scope: "learn" | "agent" | "video"; video_id?: string | null };
  placeholder?: string;
  emptyHint?: string;
  className?: string;
  /** Called at send time to get structured context for this request. */
  getContext?: () => unknown;
  /** Real request/stream events drive this. */
  onStatus?: (s: ChatStatus) => void;
  suggestions?: string[];
  compact?: boolean;
  /** Ask Memberry: show citation chips and proposal cards. */
  actions?: boolean;
  /** One-shot prompt to send automatically once ready. */
  autoPrompt?: { id: number; text: string } | null;
  onAutoPromptSent?: () => void;
};

export function ChatWindow({
  threadId, onThreadCreated, lazyCreate, placeholder, emptyHint, className, getContext, onStatus, suggestions, compact, actions, autoPrompt, onAutoPromptSent,
}: Props) {
  const loadMessages = useServerFn(getThreadMessages);
  const create = useServerFn(createThread);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);
  const sendingRef = useRef(false);
  const createdRef = useRef<string | null>(null);
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  };

  const refresh = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await loadMessages({ data: { thread_id: id } });
      setMessages(
        res.messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, sources: m.sources, kind: m.kind, actionKey: m.action_key })),
      );
      scrollToBottom();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversation");
    } finally {
      setLoading(false);
    }
  }, [loadMessages]);

  useEffect(() => {
    // A thread we just created ourselves already has the right local messages.
    if (threadId && threadId === createdRef.current) return;
    abortRef.current?.abort();
    if (threadId) void refresh(threadId);
    else setMessages([]);
  }, [threadId, refresh]);

  useEffect(() => () => { abortRef.current?.abort(); statusRef.current?.("idle"); }, []);

  const send = async (override?: string, retryOf?: string, ctxOverride?: unknown) => {
    const text = (override ?? input).trim();
    if (!text || sendingRef.current) return;
    sendingRef.current = true;
    const myReq = ++reqIdRef.current;
    const mine = () => reqIdRef.current === myReq;

    let tid = threadId;
    if (!tid) {
      if (!lazyCreate) { sendingRef.current = false; return; }
      try {
        const created = await create({ data: { scope: lazyCreate.scope, video_id: lazyCreate.video_id ?? null } });
        tid = created.id;
        createdRef.current = tid;
        onThreadCreated?.(tid);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to start chat");
        sendingRef.current = false;
        return;
      }
    }

    setSending(true);
    statusRef.current?.("thinking");
    const userId = retryOf ?? `local-u-${Date.now()}`;
    const assistantId = `local-a-${Date.now()}`;
    setMessages((prev) => {
      const base = retryOf
        ? prev.filter((m) => !(m.role === "assistant" && m.failed)).map((m) => (m.id === retryOf ? { ...m, failed: false } : m))
        : [...prev, { id: userId, role: "user" as const, content: text }];
      return [...base, { id: assistantId, role: "assistant" as const, content: "" }];
    });
    if (!override) setInput("");
    scrollToBottom();

    const ac = new AbortController();
    abortRef.current = ac;
    let acc = "";
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Not signed in");
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: ac.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ thread_id: tid, message: text, context: ctxOverride ?? getContext?.() }),
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `Chat failed (${res.status})`);
      }
      if (res.headers.get("X-Memberry-Grounded") === "none" && mine()) {
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, ungrounded: true } : m)));
      }
      const srcHeader = res.headers.get("X-Memberry-Sources");
      if (srcHeader && mine()) {
        try {
          const sources = JSON.parse(decodeURIComponent(srcHeader)) as CitedSource[];
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, sources } : m)));
        } catch { /* ignore */ }
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;
        if (!acc && mine()) statusRef.current?.("responding");
        acc += chunk;
        if (!mine()) continue;
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m)));
        scrollToBottom();
      }
      if (!acc) throw new Error("Memberry didn't reply. Try again.");
    } catch (err) {
      if (!mine()) return;
      const aborted = ac.signal.aborted;
      if (!aborted) toast.error(err instanceof Error ? err.message : "Chat failed");
      // Keep any partial text, mark the user message retryable.
      setMessages((prev) =>
        prev
          .filter((m) => m.id !== assistantId || acc)
          .map((m) =>
            m.id === assistantId ? { ...m, failed: true, content: acc + (aborted ? "\n\n_Stopped — this reply is incomplete._" : "\n\n_Interrupted — this reply is incomplete._") }
              : m.id === userId ? { ...m, failed: true } : m),
      );
    } finally {
      if (mine()) {
        setSending(false);
        statusRef.current?.("idle");
        abortRef.current = null;
      }
      sendingRef.current = false;
    }
  };

  const stop = () => abortRef.current?.abort();

  // Outcomes of approved actions, keyed by the proposal they answer.
  const resolved = new Map<string, string>();
  const titles = new Map<string, string>();
  for (const m of messages) {
    if (m.kind === "action_result" && m.actionKey) resolved.set(m.actionKey, m.content.replace(/^Action result:\s*/, ""));
    for (const s of m.sources ?? []) titles.set(s.id, s.title);
  }
  const hint = (questionText: string, sourceId: string, sourceTitle: string | null) =>
    void send("Give me a hint for this question.", undefined, {
      kind: "source", source_id: sourceId, question_label: sourceTitle ? `Practice · ${sourceTitle}` : "Practice",
      question_text: questionText, correct_answer: null, student_answer: null, revealed: false,
    });

  const autoSentRef = useRef<number | null>(null);
  useEffect(() => {
    if (!autoPrompt || loading || sendingRef.current || autoSentRef.current === autoPrompt.id) return;
    autoSentRef.current = autoPrompt.id;
    onAutoPromptSent?.();
    void send(autoPrompt.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrompt, loading]);

  return (
    <div className={cn("flex flex-col h-full min-h-0", className)}>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-1 py-3 space-y-3" aria-live="off">
        {messages.length === 0 && !loading && (
          <p className="text-sm text-muted-foreground px-2">{emptyHint ?? "Ask a question to get started."}</p>
        )}
        {messages.map((m) => m.kind === "action_result" ? (
          <p key={m.id} className="self-start rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
            ✓ {m.content.replace(/^Action result:\s*/, "")}
          </p>
        ) : (
          <div key={m.id} className={cn("flex flex-col", m.role === "user" ? "items-end" : "items-start")}>
            {m.role === "user" ? (
              <div className="max-w-[85%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground whitespace-pre-wrap">
                {m.content}
              </div>
            ) : (
              <Card className={cn("max-w-[95%] rounded-2xl px-3 py-2 text-sm", compact && "shadow-none")}>
                {m.content ? (() => {
                  const parsed = actions ? parseActions(m.content) : { text: m.content, actions: [] };
                  return (
                    <>
                      <div className="prose prose-sm max-w-none dark:prose-invert">
                        <ReactMarkdown>{parsed.text}</ReactMarkdown>
                      </div>
                      {m.ungrounded && (
                        <p className="mt-1 text-xs text-muted-foreground">No matching material was found in your sources, so this answer isn't based on them.</p>
                      )}
                      {actions && m.sources && m.sources.length > 0 && <CitationChips sources={m.sources} text={parsed.text} />}
                      {parsed.actions.map((a) => (
                        <ActionCard
                          key={actionKey(a)}
                          action={a}
                          threadId={threadId ?? createdRef.current}
                          titles={titles}
                          resolved={resolved.get(actionKey(a)) ?? null}
                          onResult={(summary) => setMessages((prev) => [...prev, { id: `local-r-${Date.now()}`, role: "assistant", content: `Action result: ${summary}`, kind: "action_result", actionKey: actionKey(a) }])}
                          onHint={hint}
                        />
                      ))}
                    </>
                  );
                })() : (
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" /> Thinking…
                  </span>
                )}
              </Card>
            )}
            {m.role === "user" && m.failed && !sending && (
              <Button variant="ghost" size="sm" className="mt-1 h-7 gap-1 text-xs" onClick={() => void send(m.content, m.id)}>
                <RotateCcw className="h-3 w-3" /> Retry
              </Button>
            )}
          </div>
        ))}
      </div>
      {suggestions && suggestions.length > 0 && !sending && (
        <div className="flex flex-wrap gap-1.5 pb-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void send(s)}
              className="rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <Card className="flex items-end gap-2 p-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          aria-label="Message"
          placeholder={placeholder ?? "Ask anything…"}
          rows={2}
          className="resize-none border-0 focus-visible:ring-0 shadow-none"
        />
        {sending ? (
          <Button size="icon" variant="outline" onClick={stop} aria-label="Stop response">
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="icon" onClick={() => void send()} disabled={!input.trim()} aria-label="Send">
            <Send className="h-4 w-4" />
          </Button>
        )}
      </Card>
    </div>
  );
}
