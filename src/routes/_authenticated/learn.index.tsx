import { createFileRoute } from "@tanstack/react-router";
import { LearnIndex } from "./learn";

export const Route = createFileRoute("/_authenticated/learn/")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Learn chat history — Memberry" }, { name: "description", content: "Open your saved Learn conversations." },
    { property: "og:title", content: "Learn chat history — Memberry" }, { property: "og:description", content: "Your original Learn chat history remains available." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: LearnIndex,
});