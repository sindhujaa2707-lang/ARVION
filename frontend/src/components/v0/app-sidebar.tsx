"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  SidebarRail,
} from "@/components/v0/ui/sidebar";
import {
  LayoutDashboard,
  FolderKanban,
  Factory,
  AlertTriangle,
  BarChart3,
  Sparkles,
  Settings,
  Monitor,
  Shield,
  FileText,
  ClipboardCheck,
  FileBarChart2,
  BrainCircuit,
} from "lucide-react";

const navigation = [
  {
    title: "Monitoring",
    items: [
      { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { title: "Command Center", href: "/dashboard/command-center", icon: Monitor },
      { title: "Projects", href: "/dashboard/projects", icon: FolderKanban },
      { title: "Parks", href: "/dashboard/parks", icon: Factory },
      { title: "Alerts", href: "/dashboard/alerts", icon: AlertTriangle },
      { title: "Submissions", href: "/dashboard/documents", icon: FileText },
      { title: "Inspections", href: "/dashboard/inspections", icon: ClipboardCheck },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { title: "Intelligence", href: "/dashboard/intelligence", icon: BrainCircuit },
      { title: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
      { title: "AI Insights", href: "/dashboard/insights", icon: Sparkles },
      { title: "Reports", href: "/dashboard/reports", icon: FileBarChart2 },
    ],
  },
  {
    title: "System",
    items: [{ title: "Settings", href: "/dashboard/settings", icon: Settings }],
  },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Shield className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Arvion</span>
                  <span className="truncate text-xs text-sidebar-foreground/70">
                    GovTech Monitoring
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navigation.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.title}
                      >
                        <Link href={item.href}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <span className="text-xs text-muted-foreground">
                <span className="truncate">Demo build</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

