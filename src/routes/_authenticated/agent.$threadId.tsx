import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChatWindow, type ChatStatus } from "@/components/chat-window";
import { SourceTools } from "@/components/source-tools";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { TutorMascot, STATUS_TEXT } from "@/components/tutor/tutor-mascot";
import { GENERAL_CONTEXT, suggestedActions, toWireContext } from "@/lib/tutor-context";

export const Route = createFileRoute("/_authenticated/agent/$threadId")({
  staticData: { sitemap: false },
  component: AgentThread,
});

function AgentThread() {
  const { threadId } = Route.useParams();
  const [status, setStatus] = useState<ChatStatus>("idle");
  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex min-h-0 flex-col">
        <div className="mb-2 flex items-center gap-2">
          <TutorMascot status={status} className="h-10 w-10" />
          <div>
            <p className="text-sm font-semibold">Ask Memberry</p>
            <p className="text-xs text-muted-foreground">Helping with: General question</p>
          </div>
          <span className="sr-only" role="status">{status === "idle" ? "" : STATUS_TEXT[status]}</span>
        </div>
        <ChatWindow
          key={threadId}
          threadId={threadId}
          getContext={() => toWireContext(GENERAL_CONTEXT)}
          onStatus={setStatus}
          actions
          suggestions={suggestedActions(GENERAL_CONTEXT)}
          placeholder="Ask Memberry about anything you're learning…"
          emptyHint="Hi! Ask about anything in your library. I'll search it, cite what I use, and can quiz you right here."
        />
      </div>
      <Collapsible className="min-w-0 space-y-2">
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between">
            More tools <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SourceTools />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
