import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { ChatThreadList } from "@/components/chat-thread-list";
import { ChatWindow } from "@/components/chat-window";
import { createThread, listThreads } from "@/lib/chat.functions";

export const Route = createFileRoute("/_authenticated/learn")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Learn — Memberry" },
      { name: "description", content: "Chat with an AI assistant that helps reinforce what you've been learning." },
    ],
  }),
  component: LearnLayout,
});

function LearnLayout() {
  return (
    <div className="flex h-[calc(100vh-10rem)] min-h-0">
      <ChatThreadList scope="learn" routeBase="/learn" />
      <div className="flex-1 min-w-0 pl-4">
        <Outlet />
      </div>
    </div>
  );
}

export function LearnIndex() {
  const create = useServerFn(createThread);
  const list = useServerFn(listThreads);
  const navigate = useNavigate();
  const didInit = useRef(false);

  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      const rows = await list({ data: { scope: "learn" } });
      if (rows.length > 0) {
        navigate({ to: "/learn/$threadId", params: { threadId: rows[0].id }, replace: true });
      } else {
        const r = await create({ data: { scope: "learn" } });
        navigate({ to: "/learn/$threadId", params: { threadId: r.id }, replace: true });
      }
    })();
  }, [create, list, navigate]);

  return (
    <div className="flex items-center justify-center h-full">
      <ChatWindow threadId={null} emptyHint="Starting a new conversation…" />
    </div>
  );
}