import { createFileRoute } from "@tanstack/react-router";
import { ChatWindow } from "@/components/chat-window";

export const Route = createFileRoute("/_authenticated/learn/$threadId")({
  staticData: { sitemap: false },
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