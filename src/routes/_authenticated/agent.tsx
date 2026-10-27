import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SourceTools } from "@/components/source-tools";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";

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
    <div className="grid h-[calc(100dvh-10rem)] min-h-80 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-1">
      <div className="min-h-0 min-w-0">
        <Outlet />
      </div>
      <Collapsible className="min-w-0 space-y-2 overflow-auto">
        <CollapsibleTrigger asChild><Button variant="outline" size="sm" className="w-full justify-between">Source tools <ChevronDown className="h-4 w-4" /></Button></CollapsibleTrigger>
        <CollapsibleContent><SourceTools /></CollapsibleContent>
      </Collapsible>
    </div>
  );
}