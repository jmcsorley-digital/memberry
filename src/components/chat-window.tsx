import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { getThreadMessages, createThread } from "@/lib/chat.functions";

type Msg = { id: string; role: "user" | "assistant"; content: string };

type Props = {
  threadId: string | null;
  // Called when the component lazily creates a thread (e.g. video chat panel).
  onThreadCreated?: (id: string) => void;
  // Used to lazily create a thread on first send when threadId is null.
  lazyCreate?: { scope: "learn" | "agent" | "video"; video_id?: string | null };
  placeholder?: string;
  emptyHint?: string;
  className?: string;
};

export function ChatWindow({ threadId, onThreadCreated, lazyCreate, placeholder, emptyHint, className }: Props) {
  const loadMessages = useServerFn(getThreadMessages);
  const create = useServerFn(createThread);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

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
          .map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content })),
      );
      scrollToBottom();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversation");
    } finally {
      setLoading(false);
    }
  }, [loadMessages]);

  useEffect(() => {
    if (threadId) {
      void refresh(threadId);
    } else {
      setMessages([]);
    }
  }, [threadId, refresh]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    let tid = threadId;
    if (!tid) {
      if (!lazyCreate) return;
      try {
        const created = await create({
          data: { scope: lazyCreate.scope, video_id: lazyCreate.video_id ?? null },
        });
        tid = created.id;
        onThreadCreated?.(tid);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to start chat");
        return;
      }
    }

    setSending(true);
    const userMsg: Msg = { id: `local-u-${Date.now()}`, role: "user", content: text };
    const assistantId = `local-a-${Date.now()}`;
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: "assistant", content: "" }]);
    setInput("");
    scrollToBottom();

    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Not signed in");

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ thread_id: tid, message: text }),
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `Chat failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m)),
        );
        scrollToBottom();
      }
      // Sync with persisted server state so IDs & any trimming match.
      await refresh(tid!);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chat failed");
      // remove the empty assistant placeholder
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={cn("flex flex-col h-full min-h-0", className)}>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-1 py-3 space-y-3">
        {messages.length === 0 && !loading && (
          <p className="text-sm text-muted-foreground px-2">
            {emptyHint ?? "Ask a question to get started."}
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            {m.role === "user" ? (
              <div className="max-w-[80%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground whitespace-pre-wrap">
                {m.content}
              </div>
            ) : (
              <div className="max-w-[85%] text-sm">
                {m.content ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <Card className="p-2 mt-2 flex gap-2 items-end">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={placeholder ?? "Ask anything…"}
          rows={2}
          disabled={sending}
          className="resize-none border-0 focus-visible:ring-0 shadow-none"
        />
        <Button size="icon" onClick={() => void send()} disabled={sending || !input.trim()}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </Card>
    </div>
  );
}