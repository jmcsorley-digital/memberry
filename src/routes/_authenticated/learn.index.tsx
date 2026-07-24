import { createFileRoute } from "@tanstack/react-router";
import { LearnIndex } from "./learn";

export const Route = createFileRoute("/_authenticated/learn/")({
  component: LearnIndex,
});