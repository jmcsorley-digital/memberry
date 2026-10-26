import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/feedback.functions";

export const Route = createFileRoute("/_authenticated/suggest")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Leave feedback — Memberry" }] }),
  component: FeedbackPage,
});

function FeedbackPage() {
  const send = useServerFn(submitFeedback);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const trimmed = msg.trim();
    if (trimmed.length < 3) {
      toast.error("Please write at least a few words.");
      return;
    }
    setBusy(true);
    try {
      await send({ data: { page_path: "/suggest", message: trimmed } });
      toast.success("Thanks — feedback sent.");
      setMsg("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send feedback");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <Card className="space-y-4 p-6">
        <div>
          <h2 className="text-lg font-semibold">Send feedback</h2>
          <p className="text-sm text-muted-foreground">
            Bug, missing question, idea — anything. Goes straight to Josh.
          </p>
        </div>
        <Textarea
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder="What's on your mind?"
          rows={8}
          maxLength={4000}
          disabled={busy}
        />
        <div className="flex justify-end">
          <Button onClick={submit} disabled={busy} className="gap-1.5">
            <Send className="h-4 w-4" />
            {busy ? "Sending…" : "Send feedback"}
          </Button>
        </div>
      </Card>
    </div>
  );
}