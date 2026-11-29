import { useEffect, useMemo, useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { useTutorOptional } from "@/components/tutor/tutor-provider";
import { PdfViewer } from "@/components/pdf-viewer";
import { TextSourceView } from "@/components/text-source-view";
import { SaveStatus } from "@/components/save-status";
import type { SaveState } from "@/hooks/use-autosave";
import { youtubeEmbedUrl } from "@/lib/sm2";
import { sourceType } from "@/lib/text-source";
import { highlightText, searchTranscript, splitTranscript } from "@/lib/study-pack";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, ExternalLink, FileText, Info, Pencil, PlaySquare, Search, X } from "lucide-react";
import readingMascot from "@/assets/memberry-reading.png.asset.json";
import { cn } from "@/lib/utils";
import type { StudyVideo } from "./types";

export function SourceTab({
  video,
  onSaveNotes,
}: {
  video: StudyVideo;
  onSaveNotes: (val: string) => Promise<void>;
}) {
  const tutor = useTutorOptional();
  const isPdf = Boolean(video.storage_path || video.video_id.startsWith("pdf:"));
  const kind = sourceType(video.video_id);
  const isText = !isPdf && (kind === "text" || kind === "markdown");
  const isYoutube = !isPdf && !isText && kind === "video";

  const openTutor = () => {
    tutor?.openWith({
      key: `source:${video.id}`,
      kind: "source",
      sourceId: video.id,
      sourceTitle: video.title ?? null,
    });
  };

  return (
    <div className="space-y-5">
      {isYoutube && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <Card className="overflow-hidden rounded-3xl p-3">
              <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                <iframe
                  src={youtubeEmbedUrl(video.video_id)}
                  title={video.title ?? "YouTube video"}
                  className="h-full w-full"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-3 pb-1 text-sm">
                <span className="font-semibold text-foreground">
                  {video.channel || "YouTube video"}
                </span>
                {video.youtube_url && (
                  <a
                    href={video.youtube_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Open on YouTube <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Card>

            <NotesCard value={video.notes ?? ""} onSave={onSaveNotes} />

            <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
              <PlaySquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-semibold text-foreground">YouTube</span>
              <span>· Original material</span>
            </div>
          </div>

          <TranscriptPanel transcript={video.transcript} title="Transcript" subtitle="Extracted from this source" />
        </div>
      )}

      {isPdf && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            {video.storage_path ? (
              <Card className="overflow-hidden rounded-3xl p-3">
                <PdfViewer storagePath={video.storage_path} title={video.title ?? "Document"} />
              </Card>
            ) : (
              <Card className="rounded-3xl p-6 text-sm text-muted-foreground">
                The original PDF file isn't available to preview.
              </Card>
            )}
            <NotesCard value={video.notes ?? ""} onSave={onSaveNotes} />
          </div>
          <TranscriptPanel transcript={video.transcript} title="Extracted text" subtitle="Text read from this PDF" />
        </div>
      )}

      {isText && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)]">
          <div className="min-w-0 space-y-3">
            {video.transcript ? (
              <TextSourceView content={video.transcript} markdown={kind === "markdown"} />
            ) : (
              <Card className="rounded-3xl p-6 text-sm text-muted-foreground">
                No text content is stored for this source.
              </Card>
            )}
            {video.source_url && (
              <p className="text-xs text-muted-foreground">
                Reference link:{" "}
                <a
                  href={video.source_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary underline"
                >
                  {video.source_url}
                </a>
              </p>
            )}
          </div>
          <div className="min-w-0 space-y-4">
            <NotesCard value={video.notes ?? ""} onSave={onSaveNotes} />
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-semibold text-foreground">{kind === "markdown" ? "Markdown" : "Text"}</span>
              <span>· Original material</span>
            </div>
          </div>
        </div>
      )}

      {/* Ask Memberry banner opening the persistent tutor scoped to this source */}
      {tutor && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-review-panel px-5 py-4">
          <div className="flex items-center gap-3.5">
            <img
              src={readingMascot.url}
              alt=""
              aria-hidden="true"
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div>
              <p className="font-bold text-foreground">A question about this source?</p>
              <p className="text-sm text-muted-foreground">
                Get help understanding, studying, or reviewing this material.
              </p>
            </div>
          </div>
          <Button className="gap-1.5 rounded-xl" onClick={openTutor}>
            Ask Memberry <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function TranscriptPanel({
  transcript,
  title,
  subtitle,
}: {
  transcript: string | null;
  title: string;
  subtitle: string;
}) {
  const [query, setQuery] = useState("");
  const paragraphs = useMemo(() => (transcript ? splitTranscript(transcript) : []), [transcript]);
  const { results, matchCount } = useMemo(() => searchTranscript(paragraphs, query), [paragraphs, query]);
  const trimmed = query.trim();

  return (
    <Card className="flex min-w-0 flex-col rounded-3xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 shrink-0 text-foreground" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        {paragraphs.length > 0 && (
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find in transcript…"
              aria-label="Find in transcript"
              className="h-9 rounded-full bg-background/70 pl-8 pr-8 text-sm"
            />
            {trimmed && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {trimmed && paragraphs.length > 0 && (
        <p className="mt-2.5 text-xs text-muted-foreground" role="status" aria-live="polite">
          {matchCount > 0
            ? `${matchCount} match${matchCount === 1 ? "" : "es"} in ${results.length} section${results.length === 1 ? "" : "s"}`
            : `No matches for "${trimmed}"`}
        </p>
      )}

      <div className="mt-4 max-h-[540px] flex-1 space-y-2.5 overflow-y-auto pr-1">
        {paragraphs.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/40 p-5 text-sm text-muted-foreground">
            No transcript is stored for this source yet. You can still watch or view the source and keep your own notes on the left.
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/40 p-5 text-center text-sm text-muted-foreground">
            <p>No parts of the transcript match "{trimmed}".</p>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </div>
        ) : (
          results.map((p) => (
            <div
              key={p.index}
              className={cn(
                "flex items-start gap-3 rounded-2xl p-3 text-sm leading-relaxed transition-colors",
                trimmed ? "bg-auth-blush/50" : "hover:bg-muted/40",
              )}
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                {p.timestamp ?? String(p.index + 1).padStart(2, "0")}
              </span>
              <p className="min-w-0 flex-1 text-foreground">
                {highlightText(p.text, trimmed).map((part, idx) =>
                  part.match ? (
                    <mark key={idx} className="rounded bg-primary/20 px-0.5 font-semibold text-foreground">
                      {part.text}
                    </mark>
                  ) : (
                    <span key={idx}>{part.text}</span>
                  ),
                )}
              </p>
            </div>
          ))
        )}
      </div>

      {paragraphs.length > 0 && (
        <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Source text may contain transcription errors.
        </p>
      )}
    </Card>
  );
}

function NotesCard({ value, onSave }: { value: string; onSave: (val: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const unsaved = editing && draft.trim() !== value.trim();
  useBlocker({
    shouldBlockFn: () => unsaved && !window.confirm("Your notes haven't been saved. Leave anyway?"),
    enableBeforeUnload: () => unsaved,
  });

  const save = async () => {
    setBusy(true);
    setSaveState("saving");
    try {
      await onSave(draft.trim());
      setEditing(false);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-foreground">Your notes</h2>
        <div className="flex items-center gap-2">
          {!editing && saveState === "saved" && <SaveStatus state="saved" />}
          {!editing && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 rounded-xl"
              onClick={() => { setEditing(true); setSaveState("idle"); }}
            >
              <Pencil className="h-3.5 w-3.5" />
              {value ? "Edit notes" : "Add notes"}
            </Button>
          )}
        </div>
      </div>
      {editing ? (
        <div className="mt-3 space-y-2.5">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder="Jot down your own thoughts, takeaways, or reminders about this source…"
            className="rounded-2xl"
            disabled={busy}
            autoFocus
          />
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto">
              <SaveStatus
                state={saveState === "saving" ? "saving" : saveState === "error" ? "error" : "idle"}
                onRetry={() => void save()}
              />
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setDraft(value); setEditing(false); setSaveState("idle"); }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" className="rounded-xl" onClick={() => void save()} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      ) : value ? (
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{value}</p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">No private notes yet.</p>
      )}
    </Card>
  );
}