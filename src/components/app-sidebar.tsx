import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Library,
  Layers,
  PlayCircle,
  Tag,
  Map as MapIcon,
  Lightbulb,
  Puzzle,
  PanelLeft,
  MessageSquare,
  Bot,
  Flame,
  Quote,
  BarChart3,
  Settings,
  ChevronDown,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { WhatsNew } from "@/components/whats-new";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

type Item = { title: string; url: string; icon: React.ComponentType<{ className?: string }> };

const primary: Item[] = [
  { title: "Home", url: "/dashboard", icon: Home },
  { title: "Library", url: "/library", icon: Library },
  { title: "Review", url: "/review", icon: PlayCircle },
  { title: "Learning Map", url: "/map", icon: MapIcon },
  { title: "Progress", url: "/progress", icon: BarChart3 },
];

const more: Item[] = [
  { title: "Learn (chat)", url: "/learn", icon: MessageSquare },
  { title: "Flashcards", url: "/flashcards", icon: Layers },
  { title: "Tags", url: "/tags", icon: Tag },
  { title: "Motivation", url: "/motivation", icon: Flame },
  { title: "Affirmations", url: "/affirmations", icon: Quote },
  { title: "Ask Memberry", url: "/agent", icon: Bot },
  { title: "Chrome extension", url: "/extension", icon: Puzzle },
  { title: "Leave feedback", url: "/suggest", icon: Lightbulb },
];

const MORE_KEY = "yu:more-tools";

export function AppSidebar() {
  const { state, toggleSidebar, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/");
  const [moreOpen, setMoreOpen] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(MORE_KEY) !== "0";
  });
  const toggleMore = () => {
    setMoreOpen((o) => {
      try { localStorage.setItem(MORE_KEY, o ? "0" : "1"); } catch { /* ignore */ }
      return !o;
    });
  };

  const renderItems = (items: Item[]) => (
    <SidebarMenu className="gap-1">
      {items.map((item) => (
        <SidebarMenuItem key={item.url}>
          <SidebarMenuButton
            asChild
            isActive={isActive(item.url)}
            tooltip={item.title}
            className="h-10 rounded-xl px-3 font-medium data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold data-[active=true]:text-sidebar-accent-foreground"
          >
            <Link to={item.url} className="flex items-center gap-3">
              <item.icon className="h-[18px] w-[18px]" />
              {!collapsed && <span>{item.title}</span>}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  const showMore = collapsed || moreOpen || more.some((m) => isActive(m.url));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-2 font-semibold">
          <BrandMark className="h-8 w-8" />
          {!collapsed && <span className="font-display text-xl font-extrabold tracking-tight">Memberry</span>}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>{renderItems(primary)}</SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleMore}
              aria-expanded={showMore}
              className="mb-1 flex h-9 w-full items-center justify-between rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              More tools
              <ChevronDown className={cn("h-4 w-4 transition-transform", !showMore && "-rotate-90")} />
            </button>
          )}
          {showMore && <SidebarGroupContent>{renderItems(more)}</SidebarGroupContent>}
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupContent>
            {renderItems([{ title: "Settings", url: "/settings", icon: Settings }])}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2">
        <WhatsNew collapsed={collapsed} />
        {!isMobile && (
          collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleSidebar} aria-label="Expand sidebar" className="mx-auto">
                  <PanelLeft className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          ) : (
            <Button variant="ghost" onClick={toggleSidebar} className="h-10 w-full justify-start gap-3 rounded-xl px-3 font-medium text-muted-foreground hover:text-foreground">
              <PanelLeft className="h-4 w-4" /> Collapse sidebar
            </Button>
          )
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
