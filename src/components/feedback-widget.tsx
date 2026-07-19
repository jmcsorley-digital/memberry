import { useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquarePlus, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { submitFeedback } from "@/lib/feedback.functions";

export function FeedbackWidget() {
  const location = useLocation();
  const send = useServerFn(submitFeedback);
  const [open, setOpen] = useState(false);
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
      await send({ data: { page_path: location.pathname, message: trimmed } });
      toast.success("Thanks — feedback sent.");
      setMsg("");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send feedback");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button size="sm" className="gap-2 shadow-lg">
            <MessageSquarePlus className="h-4 w-4" />
            Feedback
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" side="top" className="w-80">
          <div className="space-y-2">
            <div>
              <p className="text-sm font-semibold">Send feedback</p>
              <p className="text-xs text-muted-foreground">
                Bug, missing question, idea — anything. Goes straight to Josh.
              </p>
            </div>
            <Textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              placeholder="What's on your mind?"
              rows={5}
              maxLength={4000}
              disabled={busy}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{location.pathname}</span>
              <Button size="sm" onClick={submit} disabled={busy} className="gap-1.5">
                <Send className="h-3.5 w-3.5" />
                {busy ? "Sending…" : "Send"}
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}