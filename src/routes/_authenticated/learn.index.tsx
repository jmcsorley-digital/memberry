import { createFileRoute } from "@tanstack/react-router";
import { LearnIndex } from "./learn";

export const Route = createFileRoute("/_authenticated/learn/")({
  staticData: { sitemap: false },
  component: LearnIndex,
});