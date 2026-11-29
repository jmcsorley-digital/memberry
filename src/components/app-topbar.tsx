import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Bell, LogOut, Plus, Settings as SettingsIcon, Tag, Clock, Search, Sparkles } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AddVideoFlow } from "@/components/add-video-flow";
import { todayISO, nextReviewDate } from "@/lib/sm2";

type Header = { title: string; subtitle?: string };

function useHeader(): Header {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  if (pathname.startsWith("/dashboard"))
    return { title: "Your study space", subtitle: "Turn what you’re learning into what you remember." };
  if (pathname.startsWith("/library"))
    return { title: "Library", subtitle: "Everything you've added to learn from" };
  if (pathname.startsWith("/map"))
    return { title: "Learning Map", subtitle: "How your learning adds up to real skills" };
  if (pathname.startsWith("/review"))
    return { title: "Review", subtitle: "Bring today's cards back to mind" };
  if (pathname.startsWith("/progress"))
    return { title: "Progress", subtitle: "Activity, recall, and what's coming up" };
  if (pathname.startsWith("/tags"))
    return { title: "Tags", subtitle: "Browse what you're learning by topic" };
  if (pathname.startsWith("/suggest"))
    return { title: "Leave feedback", subtitle: "Bugs, ideas, missing questions — goes straight to Josh" };
  if (pathname.startsWith("/extension"))
    return { title: "Chrome extension", subtitle: "Capture YouTube videos in one click" };
  if (pathname.startsWith("/settings"))
    return { title: "Settings", subtitle: "Account, reminders, and cadence" };
  if (pathname.startsWith("/videos/"))
    return { title: "Study pack", subtitle: "Learn from your saved material" };
  if (pathname === "/quizzes") return { title: "Quizzes" };
  if (pathname.startsWith("/flashcards")) return { title: "Flashcards" };
  if (pathname.startsWith("/workbook")) return { title: "Workbooks" };
  if (pathname.startsWith("/motivation")) return { title: "Motivation", subtitle: "A little spark, when you need it." };
  if (pathname.startsWith("/affirmations")) return { title: "Affirmations" };
  return { title: "Memberry" };
}

type Profile = {
  first_name: string | null;
  last_name: string | null;
  review_cadence_days: number;
  last_reviewed_on: string | null;
};

export function AppTopbar() {
  const header = useHeader();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dueCount, setDueCount] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [addGuard, setAddGuard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [addInit, setAddInit] = useState<{ url?: string; mode?: "youtube" | "pdf" | "file" | "text"; key: number }>({ key: 0 });
  const [q, setQ] = useState("");
  const topPath = useRouterState({ select: (r) => r.location.pathname });
  const collection = topPath === "/quizzes" ? "/quizzes" : topPath === "/flashcards" || topPath === "/flashcards/" ? "/flashcards" : topPath === "/workbooks" ? "/workbooks" : null;

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ url?: string; mode?: "youtube" | "pdf" | "file" | "text" }>).detail ?? {};
      setAddInit({ url: d.url, mode: d.mode, key: Date.now() });
      setAddOpen(true);
    };
    window.addEventListener("yu:add-source", h);
    return () => window.removeEventListener("yu:add-source", h);
  }, []);

  const refresh = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setEmail(user.email ?? null);
    const { data: p } = await supabase
      .from("profiles")
      .select("first_name, last_name, review_cadence_days, last_reviewed_on")
      .eq("user_id", user.id)
      .maybeSingle();
    if (p) setProfile(p as Profile);
    const today = todayISO();
    const { count } = await supabase
      .from("cards")
      .select("id", { count: "exact", head: true })
      .lte("next_review_date", today);
    setDueCount(count ?? 0);
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("yu:refresh", handler);
    return () => window.removeEventListener("yu:refresh", handler);
  }, []);

  const initials =
    ((profile?.first_name?.[0] ?? "") + (profile?.last_name?.[0] ?? "")).toUpperCase() ||
    (email?.[0]?.toUpperCase() ?? "U");

  const nextReview = profile
    ? nextReviewDate(profile.last_reviewed_on, profile.review_cadence_days ?? 1)
    : todayISO();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { mode: "login" }, replace: true });
  };

  return (
    <TooltipProvider delayDuration={200}>
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <SidebarTrigger className="h-10 w-10 md:hidden" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-bold">{header.title}</p>
            {header.subtitle && (
              <p className="hidden truncate text-xs text-muted-foreground lg:block">{header.subtitle}</p>
            )}
          </div>
          <form
            role="search"
            className="relative hidden md:block"
            onSubmit={(e) => {
              e.preventDefault();
              if (collection) navigate({ to: collection, search: { q: q.trim() || undefined } });
              else navigate({ to: "/library", search: { q: q.trim() || undefined } });
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={collection ? `Search ${collection.slice(1)}…` : "Search your content…"}
              aria-label="Search your content"
              className="h-10 w-56 rounded-xl bg-card pl-9 lg:w-72"
            />
          </form>
          <div className="flex items-center gap-2">
            <Dialog
              open={addOpen}
              onOpenChange={(o) => {
                if (!o && addGuard) { setConfirmClose(true); return; }
                setAddOpen(o);
              }}
            >
              <DialogTrigger asChild>
                <Button className="h-10 gap-1.5 rounded-xl px-4" onClick={() => setAddInit({ key: Date.now() })}>
                  <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Add source</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[680px] overflow-y-auto rounded-2xl bg-background p-5 shadow-xl sm:p-8">
                <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-auth-lavender sm:h-16 sm:w-16" aria-hidden>
                    <Sparkles className="h-6 w-6 text-primary sm:h-7 sm:w-7" />
                  </span>
                  <div>
                    <DialogTitle className="text-2xl font-extrabold sm:text-3xl">What are you learning?</DialogTitle>
                    <DialogDescription className="mt-1 text-base">
                      Bring your material. We'll help it stick.
                    </DialogDescription>
                  </div>
                </DialogHeader>
                <AddVideoFlow
                  key={addInit.key}
                  initialUrl={addInit.url}
                  initialMode={addInit.mode}
                  onGuardChange={setAddGuard}
                  onComplete={() => window.dispatchEvent(new CustomEvent("yu:refresh"))}
                  onLaunch={() => setAddOpen(false)}
                />
              </DialogContent>
            </Dialog>
            <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Close this window?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Anything you've pasted will be lost, and a study pack that's still building may not finish.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep working</AlertDialogCancel>
                  <AlertDialogAction onClick={() => { setAddGuard(false); setAddOpen(false); }}>Close</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
                  <Bell className="h-4 w-4" />
                  {dueCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72">
                <p className="text-sm font-semibold">Notifications</p>
                <div className="mt-2 space-y-2 text-sm">
                  <div className="flex items-start gap-2 rounded-md border p-2">
                    <Clock className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p>
                        {dueCount > 0
                          ? `${dueCount} card${dueCount === 1 ? "" : "s"} due today`
                          : "Nothing due right now"}
                      </p>
                      {dueCount > 0 && todayISO() >= nextReview && (
                        <Link to="/review" className="text-xs text-primary underline">
                          Start review
                        </Link>
                      )}
                      {todayISO() < nextReview && (
                        <p className="text-xs text-muted-foreground">Next review on {nextReview}</p>
                      )}
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Account">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex flex-col">
                  <span className="text-sm">
                    {[profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Your account"}
                  </span>
                  {email && (
                    <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/settings"><SettingsIcon className="mr-2 h-4 w-4" /> Account & reminders</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/tags"><Tag className="mr-2 h-4 w-4" /> Manage tags</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
    </TooltipProvider>
  );
}