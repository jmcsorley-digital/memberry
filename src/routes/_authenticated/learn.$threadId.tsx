import { createFileRoute } from "@tanstack/react-router";
import { ChatWindow } from "@/components/chat-window";

export const Route = createFileRoute("/_authenticated/learn/$threadId")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Saved Learn chat — Memberry" }, { name: "description", content: "Read and continue your earlier Learn conversation." },
    { property: "og:title", content: "Saved Learn chat — Memberry" }, { property: "og:description", content: "Your earlier Learn conversation, preserved in Memberry." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: LearnThread,
});

function LearnThread() {
  const { threadId } = Route.useParams();
  return (
    <ChatWindow
      key={threadId}
      threadId={threadId}
      placeholder="Ask about what you've been learning…"
      emptyHint="Ask about a source, a concept, or how ideas across your library connect."
    />
  );
}