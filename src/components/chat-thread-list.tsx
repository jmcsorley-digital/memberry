import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { listThreads, createThread, deleteThread } from "@/lib/chat.functions";

type Thread = { id: string; title: string; scope: string; video_id: string | null; updated_at: string };

type Props = {
  scope: "learn" | "agent";
  activeId?: string;
  routeBase: "/learn" | "/agent";
  onCreated?: (id: string) => void;
};

export function ChatThreadList({ scope, activeId, routeBase, onCreated }: Props) {
  const list = useServerFn(listThreads);
  const create = useServerFn(createThread);
  const del = useServerFn(deleteThread);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await list({ data: { scope } });
      setThreads(rows as Thread[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load conversations");
    }
  }, [list, scope]);

  useEffect(() => { void load(); }, [load]);

  const newChat = async () => {
    setBusy(true);
    try {
      const r = await create({ data: { scope } });
      await load();
      onCreated?.(r.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this conversation?")) return;
    try {
      await del({ data: { thread_id: id } });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="flex max-h-44 w-full shrink-0 flex-col gap-2 border-b pb-3 sm:max-h-none sm:w-64 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3">
      <Button size="sm" className="gap-1.5" onClick={newChat} disabled={busy}>
        <Plus className="h-4 w-4" /> New chat
      </Button>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1">
        {threads.length === 0 && (
          <p className="text-xs text-muted-foreground px-2 py-4">No conversations yet.</p>
        )}
        {threads.map((t) => (
          <div
            key={t.id}
            className={cn(
              "group flex items-center rounded-md hover:bg-accent",
              activeId === t.id && "bg-accent",
            )}
          >
            <Link
              to={`${routeBase}/$threadId`}
              params={{ threadId: t.id }}
              activeProps={{ className: "bg-accent font-semibold" }}
              className="flex-1 min-w-0 px-2 py-1.5 text-sm truncate"
            >
              {t.title || "Untitled"}
            </Link>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={() => void remove(t.id)}
              className="mr-1 h-7 w-7 text-muted-foreground hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              aria-label="Delete conversation"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}