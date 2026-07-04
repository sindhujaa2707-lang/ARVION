"use client";

import { Settings } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export default function SettingsPage() {
  return (
    <div>
      <h1 className="page-title">Settings</h1>
      <p className="mt-1 text-slate-600">Manage your authority and preferences.</p>
      <EmptyState
        icon={Settings}
        title="Settings coming soon"
        description="Profile, notifications, and integration settings will be available here."
      />
    </div>
  );
}
