"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { login, setSessionUserType } from "@/lib/api";

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const isCompany = searchParams.get("tab") === "company";
  const userType = isCompany ? "company" : "authority";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await login(email, password, userType);
      if (data.access_token) {
        localStorage.setItem("token", data.access_token);
      }
      setSessionUserType(userType);
      router.push(userType === "company" ? "/company" : "/dashboard");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : typeof err === "string" ? err : "Invalid email or password";
      setError(message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 dark:bg-bgPage">
      <div className="w-full max-w-md">
        <div className="card">
          <div className="mb-8 text-center">
            <Link href="/" className="text-2xl font-bold text-accent">
              Arvion
            </Link>
            <p className="mt-2 text-sm text-slate-500 dark:text-textSecondary">
              {isCompany ? "Company portal" : "Authority dashboard"}
            </p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-textSecondary">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-borderSubtle dark:bg-bgCard dark:text-textPrimary"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-textSecondary">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-borderSubtle dark:bg-bgCard dark:text-textPrimary"
                required
              />
            </div>
            {error && (
              <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500 dark:text-textSecondary">
            {isCompany ? (
              <Link href="/login" className="text-accent hover:underline">
                Sign in as Authority
              </Link>
            ) : (
              <Link href="/login?tab=company" className="text-accent hover:underline">
                Sign in as Company
              </Link>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-bgPage"><div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" /></div>}>
      <LoginForm />
    </Suspense>
  );
}
