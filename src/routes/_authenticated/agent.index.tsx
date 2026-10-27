import { createFileRoute } from "@tanstack/react-router";
import { TutorBody } from "@/components/tutor/tutor-panel";
import { useTutor } from "@/components/tutor/tutor-provider";

export const Route = createFileRoute("/_authenticated/agent/")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Ask Memberry — library tutor" },
    { name: "description", content: "Continue your Memberry conversations with library-wide or source-focused assistance." },
    { property: "og:title", content: "Ask Memberry — library tutor" },
    { property: "og:description", content: "Study with your library and continue saved conversations." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AgentIndex,
});

function AgentIndex() {
  const tutor = useTutor();
  return <TutorBody mobile={false} fullPage onClose={() => tutor.setOpen(false)} />;
}