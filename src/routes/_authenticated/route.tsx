import { useStudyCacheSync } from "@/lib/query-invalidation";
import { TutorProvider, useTutor } from "@/components/tutor/tutor-provider";
import { TutorPanel, TutorLauncher } from "@/components/tutor/tutor-panel";
import type React from "react";
import { createFileRoute, Outlet, redirect, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { ThemeProvider } from "@/components/theme-provider";
import { GenerationProvider } from "@/components/generation/generation-provider";
import { needsPolicyAcceptance } from "@/lib/legal/config";
import { useFocusMode, setFocusMode } from "@/lib/focus-mode";

const SIDEBAR_STORAGE_KEY = "yu:sidebar";

export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { mode: "login" } });
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  useStudyCacheSync();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const focus = useFocusMode();
  useEffect(() => { if (pathname !== "/review") setFocusMode(false); }, [pathname]);

  useEffect(() => {
    const stored = typeof localStorage !== "undefined" ? localStorage.getItem(SIDEBAR_STORAGE_KEY) : null;
    if (stored === "0") setSidebarOpen(false);
    else if (stored === "1") setSidebarOpen(true);

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setReady(true); return; }
      const { data } = await supabase
        .from("profiles")
        .select("onboarded_at, terms_version, privacy_version, eligibility_confirmed_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (needsPolicyAcceptance(data) && pathname !== "/accept-terms") {
        navigate({ to: "/accept-terms", replace: true });
        setReady(true);
        return;
      }
      if (!data?.onboarded_at && pathname !== "/accept-terms" && pathname !== "/onboarding") {
        navigate({ to: "/onboarding", replace: true });
        setReady(true);
        return;
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenChange = (open: boolean) => {
    setSidebarOpen(open);
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, open ? "1" : "0"); } catch { /* ignore */ }
  };

  if (!ready) {
    return <ThemeProvider><div className="min-h-screen bg-background" /></ThemeProvider>;
  }

  const isOnboarding = pathname === "/onboarding" || pathname === "/accept-terms";

  if (isOnboarding) {
    return (
      <ThemeProvider>
        <div className="min-h-screen w-full bg-background">
          <Outlet />
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <GenerationProvider>
      <TutorProvider>
        <SidebarProvider open={sidebarOpen} onOpenChange={handleOpenChange}>
          <div className="flex min-h-screen w-full bg-background">
            {!focus && <AppSidebar />}
            <TutorAwareInset>
              {!focus && <AppTopbar />}
              <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
                <Outlet />
              </main>
            </TutorAwareInset>
          </div>
          <TutorPanel />
          <TutorLauncher />
        </SidebarProvider>
      </TutorProvider>
      </GenerationProvider>
    </ThemeProvider>
  );
}

function TutorAwareInset({ children }: { children: React.ReactNode }) {
  const { open } = useTutor();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <SidebarInset className={"flex min-w-0 flex-1 flex-col" + (open && !pathname.startsWith("/agent") ? " md:pr-[400px]" : "")}>
      {children}
    </SidebarInset>
  );
}
