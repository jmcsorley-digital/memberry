import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Sparkles, Lightbulb, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { suggestQuestion, addSuggestedQuestion } from "@/lib/quiz.functions";

export type SuggestedQ = {
  question_text: string;
  answer: string;
  talking_point: string;
  choices: string[];
  correct_index: number;
  distractor_kind: string;
};

export function SuggestQuestionCard({
  videoId,
  onAdded,
}: {
  videoId: string;
  onAdded?: () => void;
}) {
  const suggestFn = useServerFn(suggestQuestion);
  const addFn = useServerFn(addSuggestedQuestion);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<SuggestedQ | null>(null);

  const run = async () => {
    const h = hint.trim();
    if (h.length < 3) return toast.error("Give it a bit more to work with.");
    setBusy(true);
    try {
      const q = await suggestFn({ data: { video_id: videoId, hint: h } });
      setPreview(q);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      await addFn({ data: { video_id: videoId, question: preview } });
      toast.success("Question added.");
      setPreview(null);
      setHint("");
      onAdded?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-primary" />
        <h3 className="font-semibold">Suggest a question</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Missed a key point? Tell us what to test and we'll write a question from the transcript.
      </p>
      <Textarea
        value={hint}
        onChange={(e) => setHint(e.target.value)}
        placeholder="e.g. Why does he compare exiting a business to closing a loop for an athlete?"
        rows={3}
        className="mt-3"
        disabled={busy}
      />
      <div className="mt-2 flex justify-end">
        <Button onClick={run} disabled={busy || preview !== null} size="sm" className="gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          {busy && !preview ? "Generating…" : "Generate question"}
        </Button>
      </div>
      {preview && (
        <div className="mt-4 space-y-3 rounded-md border bg-muted/30 p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Preview</p>
          <p className="font-medium">{preview.question_text}</p>
          <ul className="space-y-1 text-sm">
            {preview.choices.map((c, i) => (
              <li
                key={i}
                className={cn(
                  "rounded border p-2",
                  i === preview.correct_index && "border-green-500 bg-green-500/10",
                )}
              >
                {c}
                {i === preview.correct_index && (
                  <Check className="ml-1 inline h-3.5 w-3.5 text-green-600" />
                )}
              </li>
            ))}
          </ul>
          <p className="text-sm"><span className="font-semibold">Answer:</span> {preview.answer}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={confirm} disabled={busy}>
              {busy ? "Adding…" : "Add to quiz"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={busy}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}