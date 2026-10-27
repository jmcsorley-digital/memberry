import { createFileRoute, Outlet } from "@tanstack/react-router";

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
    <div className="flex h-[calc(100dvh-10rem)] min-h-80 min-w-0">
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}