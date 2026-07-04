"use client";

import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B1220] via-[#111827] to-[#0B1220] text-white">
      <header className="border-b border-white/10 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <span className="text-xl font-bold tracking-tight">Arvion</span>
          <nav className="flex gap-6">
            <Link href="/login" className="text-sm font-medium text-blue-300 hover:text-white">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-24">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          AI-powered GovTech for
          <br />
          <span className="text-blue-300">Industrial Project Monitoring</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-slate-300">
          Track commitments, monitor milestones, and detect risks early. One platform for government
          authorities to oversee industrial development after land allotment.
        </p>
        <div className="mt-10 flex gap-4">
          <Link
            href="/login"
            className="rounded-lg bg-accent px-6 py-3 font-medium text-white transition hover:opacity-90"
          >
            Sign in to dashboard
          </Link>
          <Link
            href="/login?tab=company"
            className="rounded-lg border border-white/30 px-6 py-3 font-medium transition hover:bg-white/10"
          >
            Company portal
          </Link>
        </div>
        <ul className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            "Centralized project monitoring",
            "Automated milestone tracking",
            "AI risk detection & scoring",
            "Compliance & inspection workflows",
            "Analytics dashboards & reports",
            "Multi-tenant for multiple authorities",
          ].map((item) => (
            <li key={item} className="flex items-center gap-3 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-accent" />
              {item}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
