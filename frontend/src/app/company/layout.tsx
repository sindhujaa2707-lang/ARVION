"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  getAuthority,
  getCompanyMe,
  readCompanySessionFromToken,
  setSessionUserType,
  type CompanyMe,
} from "@/lib/api";
import { ErrorBoundary } from "@/components/system/ErrorBoundary";
import { SidebarProvider, SidebarInset } from "@/components/v0/ui/sidebar";
import { CompanySidebar } from "@/components/company/company-sidebar";
import { CompanyHeader } from "@/components/company/company-header";
import { Toaster as SonnerToaster } from "@/components/v0/ui/sonner";

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<CompanyMe | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login?tab=company");
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const fromJwt = readCompanySessionFromToken();
      if (fromJwt) {
        if (cancelled) return;
        setProfile(fromJwt);
        setSessionUserType("company");
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const me = await getCompanyMe();
        if (cancelled) return;
        setProfile(me);
        setSessionUserType("company");
      } catch {
        try {
          await getAuthority();
          if (cancelled) return;
          router.replace("/dashboard");
          return;
        } catch {
          if (!cancelled) router.replace("/login?tab=company");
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

  if (!profile) return null;

  return (
    <SidebarProvider>
      <CompanySidebar />
      <SidebarInset>
        <CompanyHeader profile={profile} />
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
