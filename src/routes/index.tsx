import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Brain, Repeat, Youtube, Chrome, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "YouTube University — Remember what you watch" },
      {
        name: "description",
        content:
          "Turn passive YouTube watching into knowledge you actually keep. Active-recall quizzes plus spaced repetition.",
      },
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
        <div className="flex items-center gap-2 font-semibold">
          <Brain className="h-5 w-5 text-primary" />
          YouTube University
        </div>
        <div className="flex items-center gap-2">
          <Link to="/auth" search={{ mode: "login" }}>
            <Button variant="ghost">Log in</Button>
          </Link>
          <Link to="/auth" search={{ mode: "signup" }}>
            <Button>Create free account</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-6 pt-16 pb-24 text-center">
        <h1 className="text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          Turn YouTube into knowledge you actually keep.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Watch a video, get quizzed on the key points, and remember what matters through spaced
          repetition. Passive watching, retired.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth" search={{ mode: "signup" }}>
            <Button size="lg" className="gap-2">
              Create free account <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/auth" search={{ mode: "login" }}>
            <Button size="lg" variant="outline">
              Log in
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { icon: Youtube, title: "Watch", body: "Paste a YouTube URL or capture directly from the page with the extension." },
            { icon: Brain, title: "Get quizzed", body: "Active-recall questions surface the ideas that matter, so you engage instead of drift." },
            { icon: Repeat, title: "Remember", body: "Spaced repetition schedules the ideas you chose to keep — auto-tagged by topic so you can study just business, health, or whatever's on your mind this week." },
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
        <Card className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <Chrome className="h-8 w-8 text-primary" />
            <div>
              <h3 className="text-lg font-semibold">Capture videos from YouTube in one click</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                The Chrome extension pulls the transcript straight from the video page so quizzes
                generate reliably.
              </p>
            </div>
          </div>
          <Button variant="outline" asChild>
            <a href="#" onClick={(e) => e.preventDefault()}>
              Get the Chrome extension
            </a>
          </Button>
        </Card>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        Built for people who want to learn on purpose.
      </footer>
    </div>
  );
}
