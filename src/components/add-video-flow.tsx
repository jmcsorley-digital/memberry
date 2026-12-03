import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Check, FileText, FileUp, Layers, Link2, ListChecks, PenLine, Plus, X, Youtube } from "lucide-react";
import { useRef } from "react";
import { Label } from "@/components/ui/label";
import { TEXT_LIMITS, decodeUtf8Text, fileKind, validateSourceUrl, validateText, type TextKind } from "@/lib/text-source";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useGeneration } from "@/components/generation/generation-provider";
import { JobProgress } from "@/components/generation/job-progress";

type Props = {
  /** Called when the user clicks a launch button (e.g. to close a surrounding dialog). */
  onLaunch?: () => void;
  compact?: boolean;
  initialUrl?: string;
  initialMode?: "youtube" | "pdf" | "file" | "text";
  /** True while closing would lose work (substantial pasted text not yet submitted). */
  onGuardChange?: (guard: boolean) => void;
};

type Mode = "youtube" | "file" | "text";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

// The form for adding a source. Building happens app-wide in GenerationProvider, so this
// window only starts a job and shows its progress; it can close without stopping anything.
export function AddVideoFlow({ onLaunch, compact: _compact, initialUrl, initialMode, onGuardChange }: Props) {
  const { jobs, startYoutube, startText, startPdf } = useGeneration();

  const [mode, setMode] = useState<Mode>(
    initialMode === "pdf" ? "file" : initialMode ?? "youtube",
  );
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [jobId, setJobId] = useState<string | null>(null);
  const job = jobs.find((j) => j.id === jobId) ?? null;

  const resetForm = () => {
    setJobId(null);
    setUrl("");
    setPickedFile(null);
    setPasted("");
    setPasteTitle("");
    setPasteUrl("");
    setInputError(null);
  };

  const runText = (input: { kind: TextKind; content: string; title?: string; source_url?: string; filename?: string }) => {
    const err = validateText(input.content) ?? validateSourceUrl(input.source_url);
    if (err) return setInputError(err);
    setInputError(null);
    setJobId(startText(input));
  };

  const runPdf = (file: File) => {
    if (file.size > 20 * 1024 * 1024) return setInputError("PDFs must be 20 MB or smaller.");
    if (file.size === 0) return setInputError("This file is empty.");
    setInputError(null);
    setJobId(startPdf(file));
  };

  const runFile = async (file: File) => {
    const kind = fileKind(file.name);
    if (!kind) return setInputError("That file type isn't supported yet. Use PDF, Markdown (.md, .markdown) or TXT.");
    if (kind === "pdf") return runPdf(file);
    if (file.size === 0) return setInputError("This file is empty.");
    if (file.size > TEXT_LIMITS.maxFileBytes) return setInputError("Text files must be 2 MB or smaller.");
    let text: string | null = null;
    try {
      text = decodeUtf8Text(new Uint8Array(await file.arrayBuffer()));
    } catch {
      text = null;
    }
    if (text === null) return setInputError("This doesn't look like a text file. Save it as UTF-8 text and try again.");
    if (!text.trim()) return setInputError("This file is empty.");
    return runText({ kind, content: text, filename: file.name });
  };

  const fileInput = useRef<HTMLInputElement>(null);
  const over = pasted.length > TEXT_LIMITS.maxChars;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const guard = !job && pasted.trim().length > 200;
  useEffect(() => { onGuardChange?.(guard); }, [guard, onGuardChange]);

  const switchMode = (m: Mode) => { setMode(m); setInputError(null); };
  const canSubmit = mode === "youtube" ? !!url.trim() : mode === "file" ? !!pickedFile : !!pasted.trim() && !over;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    if (mode === "youtube") return void setJobId(startYoutube(url.trim()));
    if (mode === "file" && pickedFile) return void runFile(pickedFile);
    return runText({ kind: "text", content: pasted, title: pasteTitle.trim() || undefined, source_url: pasteUrl.trim() || undefined });
  };

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    setInputError(null);
    if (!fileKind(f.name)) {
      setPickedFile(null);
      return setInputError("That file type isn't supported yet. Use PDF, Markdown (.md, .markdown) or TXT.");
    }
    setPickedFile(f);
  };

  if (!job) {
    const tabs: { id: Mode; label: string; icon: React.ReactNode }[] = [
      { id: "youtube", label: "YouTube link", icon: <Youtube className="h-7 w-7 text-primary" aria-hidden /> },
      { id: "file", label: "Upload file", icon: <FileUp className="h-7 w-7" aria-hidden /> },
      { id: "text", label: "Paste text", icon: <FileText className="h-7 w-7" aria-hidden /> },
    ];
    const onTabKey = (e: React.KeyboardEvent, i: number) => {
      let n = i;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % 3;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i + 2) % 3;
      else if (e.key === "Home") n = 0;
      else if (e.key === "End") n = 2;
      else return;
      e.preventDefault();
      switchMode(tabs[n].id);
      tabRefs.current[n]?.focus();
    };

    return (
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div role="tablist" aria-label="How do you want to add content?" className="grid grid-cols-3 gap-2 sm:gap-3">
          {tabs.map((t, i) => {
            const sel = mode === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                type="button"
                role="tab"
                id={`src-tab-${t.id}`}
                aria-selected={sel}
                aria-controls={`src-panel-${t.id}`}
                tabIndex={sel ? 0 : -1}
                onClick={() => switchMode(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={`relative flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-[112px] sm:gap-3 sm:text-base ${
                  sel ? "border-primary bg-auth-blush text-foreground" : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {sel && (
                  <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                    <Check className="h-3 w-3" />
                  </span>
                )}
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`src-panel-${mode}`} aria-labelledby={`src-tab-${mode}`} className="space-y-3">
          {mode === "youtube" && (
            <>
              <h3 className="text-lg font-bold">Add a YouTube video</h3>
              <div className="space-y-1.5">
                <Label htmlFor="yt-url">Video link</Label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="yt-url"
                    className="h-12 pl-9"
                    placeholder="Paste a YouTube URL…"
                    value={url}
                    onChange={(e) => { setUrl(e.target.value); setInputError(null); }}
                    aria-invalid={!!inputError}
                    aria-describedby="yt-help"
                    autoFocus
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <p id="yt-help" className="text-muted-foreground">We'll use the available transcript to create your study pack.</p>
                <button
                  type="button"
                  onClick={() => switchMode("text")}
                  className="inline-flex min-h-[44px] items-center gap-1 self-start font-medium text-primary underline underline-offset-2 sm:min-h-0"
                >
                  Have a transcript? Paste it instead <ArrowRight className="h-3 w-3" aria-hidden />
                </button>
              </div>
            </>
          )}

          {mode === "file" && (
            <>
              <h3 className="text-lg font-bold">Upload a file</h3>
              {pickedFile ? (
                <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
                  <FileText className="h-6 w-6 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{pickedFile.name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(pickedFile.size)}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="min-h-[44px]" onClick={() => fileInput.current?.click()}>Replace</Button>
                  <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" aria-label="Remove file" onClick={() => { setPickedFile(null); setInputError(null); }}>
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-sm text-muted-foreground ${dragging ? "border-primary bg-auth-blush" : "border-border"}`}
                >
                  <FileUp className="h-7 w-7" aria-hidden />
                  <p className="font-medium text-foreground">Drag a file here, or</p>
                  <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => fileInput.current?.click()}>Browse files</Button>
                  <p className="text-xs">PDF up to 20 MB · Markdown (.md, .markdown) or UTF-8 TXT up to 2 MB</p>
                </div>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="application/pdf,.pdf,.md,.markdown,text/markdown,.txt,text/plain"
                className="hidden"
                aria-label="Choose a PDF, Markdown or TXT file"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pickFile(f); }}
              />
            </>
          )}

          {mode === "text" && (
            <>
              <h3 className="text-lg font-bold">Paste text</h3>
              <div className="space-y-1.5">
                <Label htmlFor="paste-title">Title (optional)</Label>
                <Input id="paste-title" className="h-11" value={pasteTitle} maxLength={300} onChange={(e) => setPasteTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="paste-body">Text to study</Label>
                <Textarea
                  id="paste-body"
                  className="h-40 sm:h-48"
                  placeholder="Paste your notes, an article, a transcript, or something you're learning."
                  value={pasted}
                  onChange={(e) => { setPasted(e.target.value); setInputError(null); }}
                  aria-invalid={over || undefined}
                  aria-describedby="paste-count"
                />
                <p id="paste-count" className={`text-right text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
                  {pasted.length.toLocaleString("en-US")} / {TEXT_LIMITS.maxChars.toLocaleString("en-US")}
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="paste-url" className="text-xs">Source link (optional)</Label>
                <Input id="paste-url" type="url" inputMode="url" className="h-10" placeholder="https://…" value={pasteUrl} onChange={(e) => setPasteUrl(e.target.value)} />
                <p className="text-xs text-muted-foreground">Saved for your reference only. Memberry never opens it.</p>
              </div>
            </>
          )}
        </div>

        {inputError && (
          <p role="alert" className="text-sm text-destructive">{inputError}</p>
        )}

        <div className="rounded-xl bg-auth-lavender p-4">
          <p className="text-sm font-medium">Your study pack includes</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {[
              { l: "Quiz", I: ListChecks },
              { l: "Summary", I: BookOpen },
              { l: "Flashcards", I: Layers },
              { l: "Workbook", I: PenLine },
            ].map(({ l, I }) => (
              <li key={l} className="flex items-center gap-2"><I className="h-4 w-4" aria-hidden />{l}</li>
            ))}
          </ul>
        </div>

        <Button type="submit" disabled={!canSubmit} className="h-12 w-full rounded-xl text-base">
          Build study pack <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <JobProgress job={job} onLaunch={onLaunch} />
      <div className="flex justify-end">
        <Button variant="outline" className="gap-1.5 rounded-xl" onClick={resetForm}>
          <Plus className="h-4 w-4" aria-hidden /> Add another source
        </Button>
      </div>
    </div>
  );
}
