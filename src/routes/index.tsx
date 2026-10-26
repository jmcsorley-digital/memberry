import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BrandMark } from "@/components/brand-mark";
import { Brain, Repeat, FileText, Youtube, Chrome, ArrowRight, Heart } from "lucide-react";

const TITLE = "Memberry — Remember what you learn";
const DESC =
  "Turn videos, PDFs, and more into knowledge you actually keep. Free active-recall quizzes plus spaced repetition.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
      else setChecking(false);
    });
  }, [navigate]);

  if (checking) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-display text-xl font-semibold">
          <BrandMark className="h-7 w-7" />
          Memberry
        </div>
        <div className="flex items-center gap-2">
          <Link to="/auth" search={{ mode: "login" }}>
            <Button variant="ghost">Log in</Button>
          </Link>
          <Link to="/auth" search={{ mode: "signup" }}>
            <Button>Start free</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-6 pt-16 pb-20 text-center">
        <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <Heart className="h-3.5 w-3.5" /> Free for everyone
        </p>
        <h1 className="text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          Turn what you watch and read into knowledge you keep.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Add a YouTube video or a PDF, get quizzed on the ideas that matter, and let spaced
          repetition bring them back right before you'd forget.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth" search={{ mode: "signup" }}>
            <Button size="lg" className="gap-2">
              Create free account <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/auth" search={{ mode: "login" }}>
            <Button size="lg" variant="outline">Log in</Button>
          </Link>
        </div>
        <div className="mt-6 flex items-center justify-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Youtube className="h-4 w-4" /> YouTube</span>
          <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4" /> PDFs</span>
          <span>More soon</span>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { icon: FileText, title: "1. Add a source", body: "Paste a YouTube link or drop in a PDF. Memberry reads it and pulls out the key ideas." },
            { icon: Brain, title: "2. Get quizzed", body: "Thoughtful multiple-choice questions make you recall, not just reread." },
            { icon: Repeat, title: "3. Remember", body: "Spaced repetition schedules what you chose to keep, auto-tagged by topic so you can study what matters this week." },
          ].map((s) => (
            <Card key={s.title} className="p-6">
              <s.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 pb-24">
        <Card className="flex items-start gap-4 p-8">
          <Chrome className="h-8 w-8 shrink-0 text-primary" />
          <div>
            <h3 className="text-lg font-semibold">Optional: capture YouTube videos in one click</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              The Chrome extension sends the video you're watching straight to your library.
              You'll find it inside the app after you sign up.
            </p>
          </div>
        </Card>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        Memberry · Built for people who want to learn on purpose.
      </footer>
    </div>
  );
}
