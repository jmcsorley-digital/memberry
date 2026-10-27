import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { SourceTools } from "@/components/source-tools";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { TutorBody } from "@/components/tutor/tutor-panel";
import { useTutor } from "@/components/tutor/tutor-provider";

export const Route = createFileRoute("/_authenticated/agent/$threadId")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Study conversation — Ask Memberry" },
    { name: "description", content: "Continue your saved Ask Memberry study conversation." },
    { property: "og:title", content: "Study conversation — Ask Memberry" },
    { property: "og:description", content: "Your saved study conversation and source tools." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AgentThread,
});

function AgentThread() {
  const { threadId } = Route.useParams();
  const tutor = useTutor();
  useEffect(() => { tutor.setThreadScope("agent"); tutor.setThreadId(threadId); }, [threadId, tutor.setThreadId, tutor.setThreadScope]);
  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex min-h-0 flex-col">
        <TutorBody mobile={false} fullPage onClose={() => tutor.setOpen(false)} />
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
