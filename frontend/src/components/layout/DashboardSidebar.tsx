"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  LayoutDashboard,
  Monitor,
  FolderKanban,
  Map,
  Bell,
  BarChart3,
  Users,
  Sparkles,
  Settings,
  Menu,
  X,
  MapPin,
  Network,
  SearchCheck,
  Activity,
  Brain,
  Wrench,
  AlertTriangle,
} from "lucide-react";
import { useAlertCount } from "@/hooks/useAlertCount";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: "alerts";
};

const monitoringSection: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/command-center", label: "Command Center", icon: Monitor },
  { href: "/dashboard/risk", label: "Risk Map", icon: Map },
  { href: "/dashboard/alerts", label: "Alerts", icon: Bell, badge: "alerts" },
];

const intelligenceSection: NavItem[] = [
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/parks", label: "Parks", icon: MapPin },
  { href: "/dashboard/contractors", label: "Contractors", icon: Users },
  { href: "/dashboard/insights", label: "AI Insights", icon: Sparkles },
  { href: "/dashboard/ecosystem", label: "Ecosystem", icon: Network },
];

const operationsSection: NavItem[] = [
  { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
  { href: "/dashboard/incidents", label: "Incidents", icon: AlertTriangle },
  { href: "/dashboard/investigations", label: "Investigations", icon: SearchCheck },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const sections = [
  { title: "Monitoring", icon: Activity, items: monitoringSection },
  { title: "Intelligence", icon: Brain, items: intelligenceSection },
  { title: "Operations", icon: Wrench, items: operationsSection },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const alertCount = useAlertCount();

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-borderSubtle px-4 lg:px-6">
        <Link
          href="/dashboard"
          className="text-xl font-semibold tracking-tight text-textPrimary"
          onClick={() => setMobileOpen(false)}
        >
          Arvion
        </Link>
        <button
          type="button"
          className="rounded-lg p-2 text-textSecondary transition hover:bg-border hover:text-textPrimary lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto p-4">
        {sections.map(({ title, icon: SectionIcon, items }) => (
          <div key={title}>
            <div className="mb-2 flex items-center gap-2 px-3">
              <SectionIcon className="h-4 w-4 text-textMuted" />
              <span className="text-xs font-medium uppercase tracking-wider text-textMuted">
                {title}
              </span>
            </div>
            <ul className="space-y-0.5">
              {items.map(({ href, label, icon: Icon, badge }) => {
                const isActive =
                  pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
                const count = badge === "alerts" ? alertCount : 0;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setMobileOpen(false)}
                      className={clsx(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                        isActive
                          ? "bg-accent/15 text-accent"
                          : "text-textSecondary hover:bg-border/50 hover:text-textPrimary"
                      )}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="flex-1">{label}</span>
                      {badge === "alerts" && count > 0 && (
                        <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-white">
                          {count}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="fixed left-4 top-4 z-50 rounded-xl border border-borderSubtle bg-bgCard p-2 shadow-ds-sm lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5 text-textPrimary" />
      </button>
      <aside
        className={clsx(
          "fixed left-0 top-0 z-40 h-screen w-64 border-r border-borderSubtle bg-bgCard transition-transform",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {navContent}
      </aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-bgPage/60 backdrop-blur-sm lg:hidden"
          aria-hidden
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
}
