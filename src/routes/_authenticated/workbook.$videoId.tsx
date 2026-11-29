import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { WorkbookEditor } from "@/components/workbook/workbook-editor";

export const Route = createFileRoute("/_authenticated/workbook/$videoId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Action workbook — Memberry" },
      {
        name: "description",
        content: "Turn what you're learning into concrete action steps and reflections you can fill in.",
      },
      { property: "og:title", content: "Action workbook — Memberry" },
      {
        property: "og:description",
        content: "Turn what you're learning into concrete action steps and reflections you can fill in.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WorkbookPage,
});

function WorkbookPage() {
  const { videoId } = Route.useParams();
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link to="/workbooks" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Workbooks
        </Link>
        <Link to="/videos/$id" params={{ id: videoId }} search={{ tab: "workbook", from: "workbooks" }} className="text-sm text-muted-foreground hover:text-foreground">
          Open study pack →
        </Link>
      </div>
      <WorkbookEditor videoId={videoId} />
    </div>
  );
}
