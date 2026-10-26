import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { ChatWindow } from "@/components/chat-window";
import { createThread, listThreads } from "@/lib/chat.functions";

export const Route = createFileRoute("/_authenticated/agent/")({
  staticData: { sitemap: false },
  component: AgentIndex,
});

function AgentIndex() {
  const create = useServerFn(createThread);
  const list = useServerFn(listThreads);
  const navigate = useNavigate();
  const didInit = useRef(false);

  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      const rows = await list({ data: { scope: "agent" } });
      if (rows.length > 0) {
        navigate({ to: "/agent/$threadId", params: { threadId: rows[0].id }, replace: true });
      } else {
        const r = await create({ data: { scope: "agent" } });
        navigate({ to: "/agent/$threadId", params: { threadId: r.id }, replace: true });
      }
    })();
  }, [create, list, navigate]);

  return <ChatWindow threadId={null} emptyHint="Starting a new conversation…" />;
}