import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Library,
  Layers,
  PlayCircle,
  Map as MapIcon,
  Lightbulb,
  PanelLeft,
  ListChecks,
  NotebookPen,
  Flame,
  Quote,
  BarChart3,
  Settings,
  CircleHelp,
  MessageSquareText,
  Check,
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
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { WhatsNew } from "@/components/whats-new";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BrandMark } from "@/components/brand-mark";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useReviewDueCount } from "@/hooks/use-review-due-count";

type Item = { title: string; url: string; icon: React.ComponentType<{ className?: string }> };

const primary: Item[] = [
  { title: "Home", url: "/dashboard", icon: Home },
  { title: "Library", url: "/library", icon: Library },
  { title: "Review", url: "/review", icon: PlayCircle },
  { title: "Learning Map", url: "/map", icon: MapIcon },
  { title: "Progress", url: "/progress", icon: BarChart3 },
];

const study: Item[] = [
  { title: "Quizzes", url: "/quizzes", icon: ListChecks },
  { title: "Teach", url: "/teach", icon: MessageSquareText },
  { title: "Flashcards", url: "/flashcards", icon: Layers },
  { title: "Workbooks", url: "/workbooks", icon: NotebookPen },
];
const mindset: Item[] = [
  { title: "Motivation", url: "/motivation", icon: Flame },
  { title: "Affirmations", url: "/affirmations", icon: Quote },
];

export function AppSidebar() {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const reviewStatus = useReviewDueCount();
  const collapsed = state === "collapsed" && !isMobile;
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/") || (url === "/library" && pathname === "/tags");
  const closeMobile = () => { if (isMobile) setOpenMobile(false); };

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
            <Link to={item.url} aria-label={item.title} onClick={closeMobile} className="flex items-center gap-3">
              <item.icon className="h-[18px] w-[18px]" />
              {!collapsed && <span>{item.title}</span>}
              {item.url === "/review" && reviewStatus?.doneToday && (
                <span aria-label="Today's review done" className={collapsed ? "sr-only" : "ml-auto grid h-5 w-5 place-items-center rounded-md bg-primary/15 text-primary"}>
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
              {item.url === "/review" && reviewStatus && !reviewStatus.doneToday && reviewStatus.remaining > 0 && (
                <span aria-label={`${reviewStatus.remaining} left in today's session`} className={collapsed ? "sr-only" : "ml-auto min-w-6 rounded-md bg-sidebar-accent px-1.5 text-center text-xs font-semibold tabular-nums text-sidebar-accent-foreground"}>{reviewStatus.remaining}</span>
              )}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="shrink-0">
        <Link to="/dashboard" aria-label="Memberry home" onClick={closeMobile} className="flex items-center gap-2 px-2 py-2 font-semibold">
          <BrandMark className="h-8 w-8" />
          {!collapsed && <span className="font-display text-xl font-extrabold tracking-tight">Memberry</span>}
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-1 group-data-[collapsible=icon]:overflow-auto">
        <SidebarGroup>
          <SidebarGroupContent>{renderItems(primary)}</SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel className="uppercase">Study</SidebarGroupLabel>}
          <SidebarGroupContent>
            {renderItems(study)}
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel className="uppercase">Mindset</SidebarGroupLabel>}
          <SidebarGroupContent>{renderItems(mindset)}</SidebarGroupContent>
        </SidebarGroup>
      <SidebarFooter className="mt-auto shrink-0 gap-1 pb-3">
        <WhatsNew collapsed={collapsed} />
        <SidebarSeparator className="my-1" />
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton asChild tooltip="Help & extras" isActive={isActive("/suggest")} className="h-10 rounded-xl px-3 font-medium">
                  <Button variant="ghost" className="justify-start gap-3" aria-label="Help & extras"><CircleHelp className="h-[18px] w-[18px]" />{!collapsed && <span>Help & extras</span>}</Button>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? "top" : "right"} align="end">
                <DropdownMenuItem asChild><Link to="/suggest" onClick={closeMobile}><Lightbulb />Leave feedback</Link></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        {renderItems([{ title: "Settings", url: "/settings", icon: Settings }])}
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
      </SidebarContent>
    </Sidebar>
  );
}
