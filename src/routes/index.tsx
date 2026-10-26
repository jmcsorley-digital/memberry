import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HomeNav, Hero, HowItWorks, ReviewSpotlight, AskSpotlight, Features, Habit, Faq, FinalCta, HomeFooter } from "@/components/home/sections";

const TITLE = "Memberry — Remember what you learn";
const DESC =
  "Turn YouTube videos, PDFs, and notes into quizzes, flashcards, and spaced reviews that help you remember. Free, no credit card.";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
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
    <div className="min-h-screen bg-auth-cream font-sans text-auth-ink motion-safe:scroll-smooth">
      <HomeNav />
      <main>
        <Hero />
        <HowItWorks />
        <ReviewSpotlight />
        <AskSpotlight />
        <Features />
        <Habit />
        <Faq />
        <FinalCta />
      </main>
      <HomeFooter />
    </div>
  );
}
