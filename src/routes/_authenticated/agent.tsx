import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChatThreadList } from "@/components/chat-thread-list";

export const Route = createFileRoute("/_authenticated/agent")({
  head: () => ({
    meta: [
      { title: "Video Agent — YouTube University" },
      { name: "description", content: "An AI agent that helps you manage tags, regenerate questions, and re-process videos." },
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