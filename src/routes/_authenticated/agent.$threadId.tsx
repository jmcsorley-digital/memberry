import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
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
    <TutorBody mobile={false} fullPage onClose={() => tutor.setOpen(false)} />
  );
}
