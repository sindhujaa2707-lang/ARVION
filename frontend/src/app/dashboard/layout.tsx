"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { getAuthority, getCompanyMe, readCompanySessionFromToken, setSessionUserType } from "@/lib/api";
import { ErrorBoundary } from "@/components/system/ErrorBoundary";
import { SidebarProvider, SidebarInset } from "@/components/v0/ui/sidebar";
import { AppSidebar } from "@/components/v0/app-sidebar";
import { AppHeader } from "@/components/v0/app-header";
import { CommandPalette } from "@/components/v0/command-palette";
import { Toaster as SonnerToaster } from "@/components/v0/ui/sonner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [authority, setAuthority] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const router = useRouter();

  const openCommandPalette = useCallback(() => setCommandOpen(true), []);
  const closeCommandPalette = useCallback(() => setCommandOpen(false), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      if (readCompanySessionFromToken()) {
        if (!cancelled) router.replace("/company");
        return;
      }
      try {
        const a = await getAuthority();
        if (cancelled) return;
        setAuthority(a);
        setSessionUserType("authority");
      } catch {
        try {
          await getCompanyMe();
          if (cancelled) return;
          router.replace("/company");
          return;
        } catch {
          if (!cancelled) router.replace("/login");
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!authority) return null;

  return (
    <SidebarProvider>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <AppSidebar />
      <SidebarInset>
        <AppHeader authorityName={authority.name} onOpenCommandPalette={openCommandPalette} />
        <main className="min-h-screen p-4 pb-12 lg:p-8 lg:pb-16">
          <ErrorBoundary>
            <motion.div
              key={pathname}
              className="space-y-8"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </ErrorBoundary>
        </main>
      </SidebarInset>
      <SonnerToaster />
    </SidebarProvider>
  );
}
