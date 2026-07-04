"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/v0/ui/command";
import {
  LayoutDashboard,
  FolderKanban,
  Factory,
  Bell,
  BarChart3,
  FileBarChart,
  Settings,
  Search,
  Plus,
  ClipboardCheck,
} from "lucide-react";

const navigationItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: "Ctrl+D" },
  { name: "Projects", href: "/dashboard/projects", icon: FolderKanban, shortcut: "Ctrl+P" },
  { name: "Parks", href: "/dashboard/parks", icon: Factory },
  { name: "Alerts", href: "/dashboard/alerts", icon: Bell },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "Reports", href: "/dashboard/reports", icon: FileBarChart },
  { name: "Settings", href: "/dashboard/settings", icon: Settings, shortcut: "Ctrl+," },
];

const quickActions = [
  { name: "New Project", action: "new-project", icon: Plus },
  { name: "Schedule Inspection", action: "new-inspection", icon: ClipboardCheck },
  { name: "Search", action: "search", icon: Search },
];

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  const runCommand = React.useCallback(
    (command: () => void) => {
      onOpenChange(false);
      command();
    },
    [onOpenChange]
  );

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigation">
          {navigationItems.map((item) => (
            <CommandItem
              key={item.href}
              onSelect={() => runCommand(() => router.push(item.href))}
              className="gap-2"
            >
              <item.icon className="size-4" />
              <span>{item.name}</span>
              {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Quick Actions">
          {quickActions.map((item) => (
            <CommandItem
              key={item.action}
              onSelect={() =>
                runCommand(() => {
                  if (item.action === "new-project") router.push("/dashboard/projects");
                  if (item.action === "new-inspection") router.push("/dashboard/inspections");
                  if (item.action === "search") router.push("/dashboard");
                })
              }
              className="gap-2"
            >
              <item.icon className="size-4" />
              <span>{item.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

