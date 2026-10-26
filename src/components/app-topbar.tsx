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
import { Bell, LogOut, Plus, Settings as SettingsIcon, Tag, Clock } from "lucide-react";
import { AddVideoFlow } from "@/components/add-video-flow";
import { todayISO, nextReviewDate } from "@/lib/sm2";

type Header = { title: string; subtitle?: string };

function useHeader(): Header {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  if (pathname.startsWith("/dashboard"))
    return { title: "Dashboard", subtitle: "Turn what you watch into what you remember" };
  if (pathname.startsWith("/library"))
    return { title: "Library", subtitle: "Every video you've captured" };
  if (pathname.startsWith("/map"))
    return { title: "Learning Map", subtitle: "How your viewing adds up to real skills" };
  if (pathname.startsWith("/review"))
    return { title: "Review", subtitle: "Bring today's cards back to mind" };
  if (pathname.startsWith("/progress"))
    return { title: "Progress", subtitle: "Activity, retention, and what's coming up" };
  if (pathname.startsWith("/tags"))
    return { title: "Tags", subtitle: "Browse what you're learning by topic" };
  if (pathname.startsWith("/suggest"))
    return { title: "Leave feedback", subtitle: "Bugs, ideas, missing questions — goes straight to Josh" };
  if (pathname.startsWith("/extension"))
    return { title: "Chrome extension", subtitle: "Capture videos from YouTube in one click" };
  if (pathname.startsWith("/settings"))
    return { title: "Settings", subtitle: "Account, reminders, and cadence" };
  if (pathname.startsWith("/videos/"))
    return { title: "Video", subtitle: "Quiz, tags, and details" };
  return { title: "YouTube University" };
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
      <header className="border-b bg-background">
        <div className="flex items-start gap-4 px-6 py-4">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-semibold sm:text-2xl">{header.title}</h1>
            {header.subtitle && (
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{header.subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Add source</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Add source</DialogTitle>
                  <DialogDescription>
                    Paste a URL. We'll pull the transcript, write questions, and auto-tag it.
                  </DialogDescription>
                </DialogHeader>
                <AddVideoFlow
                  onComplete={(id) => {
                    setAddOpen(false);
                    window.dispatchEvent(new CustomEvent("yu:refresh"));
                    navigate({ to: "/videos/$id", params: { id } });
                  }}
                />
              </DialogContent>
            </Dialog>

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