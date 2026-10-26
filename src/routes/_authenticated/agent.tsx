import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChatThreadList } from "@/components/chat-thread-list";

export const Route = createFileRoute("/_authenticated/agent")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Ask Memberry — your study tutor" },
      { name: "description", content: "A friendly AI tutor that gives hints, explains ideas, and checks your understanding of your own sources." },
      { property: "og:title", content: "Ask Memberry — your study tutor" },
      { property: "og:description", content: "Hints, explanations, and understanding checks grounded in your sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgentLayout,
});

function AgentLayout() {
  return (
    <div className="flex h-[calc(100vh-10rem)] min-h-0">
      <ChatThreadList scope="agent" routeBase="/agent" />
      <div className="flex-1 min-w-0 pl-4">
        <Outlet />
      </div>
    </div>
  );
}