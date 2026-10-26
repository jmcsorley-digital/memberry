import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Library,
  Layers,
  PlayCircle,
  Tag,
  Map as MapIcon,
  Lightbulb,
  Puzzle,

  PanelLeft,
  Moon,
  Sun,
  MessageSquare,
  Bot,
  Flame,
  Quote,
  BarChart3,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

const learn = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Learning Map", url: "/map", icon: MapIcon },
  { title: "Library", url: "/library", icon: Library },
  { title: "Review", url: "/review", icon: PlayCircle },
  { title: "Progress", url: "/progress", icon: BarChart3 },
  { title: "Flashcards", url: "/flashcards", icon: Layers },
  { title: "Learn", url: "/learn", icon: MessageSquare },
  { title: "Tags", url: "/tags", icon: Tag },
] as const;

const mindset = [
  { title: "Motivation", url: "/motivation", icon: Flame },
  { title: "Affirmations", url: "/affirmations", icon: Quote },
] as const;

const tools = [
  { title: "Video Agent", url: "/agent", icon: Bot },
  { title: "Leave Feedback", url: "/suggest", icon: Lightbulb },
  { title: "Chrome extension", url: "/extension", icon: Puzzle },
] as const;

export function AppSidebar() {
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const { theme, toggle: toggleTheme } = useTheme();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/");

  const renderGroup = (
    label: string,
    items: ReadonlyArray<{ title: string; url: string; icon: React.ComponentType<{ className?: string }> }>,
  ) => (
    <SidebarGroup>
      {!collapsed && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                <Link to={item.url} className="flex items-center gap-2">
                  <item.icon className="h-4 w-4" />
                  {!collapsed && <span>{item.title}</span>}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1.5 font-semibold">
          <BrandMark />
          {!collapsed && <span className="font-display text-lg">Memberry</span>}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {renderGroup("Learn", learn)}
        {renderGroup("Mindset", mindset)}
        {renderGroup("Tools", tools)}
      </SidebarContent>
      <SidebarFooter>
        <div className={cn("flex gap-1 p-1", collapsed ? "flex-col items-center" : "flex-row justify-end")}>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title="Toggle light/dark mode"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            title="Collapse sidebar"
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}