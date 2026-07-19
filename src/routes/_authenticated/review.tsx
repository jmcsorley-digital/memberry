import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { sm2, addDaysISO } from "@/lib/sm2";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Review — YouTube University" }] }),
  component: Review,
});

type DueCard = {
  id: string;
  ease_factor: number;
  interval: number;
  question: { id: string; question_text: string; answer: string; talking_point: string | null };
};

function Review() {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [reveal, setReveal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from("cards")
      .select("id, ease_factor, interval, questions!inner(id, question_text, answer, talking_point)")
      .lte("next_review_date", today)
      .order("next_review_date", { ascending: true });
    if (error) toast.error(error.message);
    const mapped: DueCard[] = (data ?? []).map((c: any) => ({
      id: c.id,
      ease_factor: Number(c.ease_factor),
      interval: c.interval,
      question: c.questions,
    }));
    setQueue(mapped);
    setReveal(false);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const grade = async (result: "got_it" | "missed_it") => {
    const current = queue[0];
    if (!current) return;
    const next = sm2({ easeFactor: current.ease_factor, interval: current.interval, result });
    const { error: uErr } = await supabase
      .from("cards")
      .update({
        ease_factor: next.easeFactor,
        interval: next.interval,
        next_review_date: addDaysISO(next.interval),
        status: next.status,
      })
      .eq("id", current.id);
    if (uErr) { toast.error(uErr.message); return; }
    await supabase.from("reviews").insert({ card_id: current.id, result });
    setQueue((q) => q.slice(1));
    setReveal(false);
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (queue.length === 0) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-xl font-semibold">You're all caught up 🎉</h2>
        <p className="mt-2 text-sm text-muted-foreground">No cards due right now. Come back tomorrow.</p>
        <Link to="/dashboard"><Button className="mt-4">Back to dashboard</Button></Link>
      </Card>
    );
  }

  const current = queue[0];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <p className="text-sm text-muted-foreground">{queue.length} card{queue.length === 1 ? "" : "s"} left</p>
      <Card className="p-6">
        <p className="text-lg font-medium">{current.question.question_text}</p>
        {reveal ? (
          <div className="mt-4 space-y-2 rounded-md bg-muted p-4 text-sm">
            <p><span className="font-semibold">Answer:</span> {current.question.answer}</p>
            {current.question.talking_point && (
              <p className="text-muted-foreground">{current.question.talking_point}</p>
            )}
          </div>
        ) : (
          <Button variant="outline" className="mt-4" onClick={() => setReveal(true)}>
            Reveal answer
          </Button>
        )}
      </Card>
      {reveal && (
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => grade("missed_it")}>
            Missed it
          </Button>
          <Button className="flex-1" onClick={() => grade("got_it")}>
            Got it
          </Button>
        </div>
      )}
    </div>
  );
}
