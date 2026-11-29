import { Link } from "@tanstack/react-router";
import { sourceType } from "@/lib/text-source";
import { resolveBackTarget } from "@/lib/study-pack";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowLeft,
  FileText,
  MoreHorizontal,
  Pencil,
  PlaySquare,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { StudyTag, StudyVideo } from "./types";

function sourceTypeLabel(video: StudyVideo): { label: string; isYoutube: boolean } {
  if (video.storage_path || video.video_id.startsWith("pdf:")) return { label: "PDF", isYoutube: false };
  const kind = sourceType(video.video_id);
  if (kind === "markdown") return { label: "Markdown", isYoutube: false };
  if (kind === "text") return { label: "Text", isYoutube: false };
  return { label: "YouTube", isYoutube: true };
}

export function StudyPackHeader({
  video,
  tags,
  from,
  hasSummary,
  summarizing,
  generating,
  onEditDetails,
  onSummarize,
  onRegenerateQuestions,
  onDelete,
}: {
  video: StudyVideo | null;
  tags: StudyTag[];
  from?: string;
  hasSummary: boolean;
  summarizing: boolean;
  generating: boolean;
  onEditDetails: () => void;
  onSummarize: () => void;
  onRegenerateQuestions: () => void;
  onDelete: () => void;
}) {
  const back = resolveBackTarget(from);
  const kind = video ? sourceTypeLabel(video) : null;

  return (
    <div className="space-y-3">
      <Link
        to={back.to}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {back.label}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-3xl">
              {video?.title || "Untitled study pack"}
            </h1>
            {video?.channel && (
              <span className="text-sm font-medium text-muted-foreground">
                {video.channel}
              </span>
            )}
            {kind && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
                {kind.isYoutube ? (
                  <PlaySquare className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                )}
                {kind.label}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs font-medium text-muted-foreground">Category</span>
            <Badge variant="outline" className="rounded-full bg-card px-3 py-0.5 text-xs font-semibold text-foreground">
              {video?.category || "Uncategorized"}
            </Badge>
            {tags.length > 0 && (
              <>
                <span className="ml-1 text-xs font-medium text-muted-foreground">Topics</span>
                {tags.map((t) => (
                  <Badge
                    key={t.id}
                    variant="secondary"
                    className="rounded-full bg-auth-blush px-3 py-0.5 text-xs font-medium text-foreground"
                  >
                    {t.label}
                  </Badge>
                ))}
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-full bg-card px-3.5"
            onClick={onEditDetails}
            disabled={!video}
          >
            <Pencil className="h-3.5 w-3.5" /> Edit details
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-full bg-card" aria-label="More actions">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!video?.transcript || summarizing} onSelect={onSummarize}>
                <FileText className="mr-2 h-4 w-4" />
                {hasSummary ? "Regenerate summary" : "Generate summary"}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!video?.transcript || generating} onSelect={onRegenerateQuestions}>
                <Sparkles className="mr-2 h-4 w-4" /> Regenerate questions
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={onDelete}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete source
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}