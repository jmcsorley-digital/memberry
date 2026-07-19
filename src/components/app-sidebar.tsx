import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Library,
  PlayCircle,
  Tag,
  Lightbulb,
  Puzzle,
  Settings as SettingsIcon,
  Brain,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const learn = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Library", url: "/library", icon: Library },
  { title: "Review", url: "/review", icon: PlayCircle },
  { title: "Tags", url: "/tags", icon: Tag },
] as const;

const tools = [
  { title: "Suggest a question", url: "/suggest", icon: Lightbulb },
  { title: "Chrome extension", url: "/extension", icon: Puzzle },
] as const;

const account = [
  { title: "Settings", url: "/settings", icon: SettingsIcon },
] as const;

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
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
          <Brain className="h-5 w-5 text-primary" />
          {!collapsed && <span>YouTube University</span>}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {renderGroup("Learn", learn)}
        {renderGroup("Tools", tools)}
        {renderGroup("Account", account)}
      </SidebarContent>
    </Sidebar>
  );
}