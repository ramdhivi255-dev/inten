"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const [name, setName] = useState("");
  const router = useRouter();

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim()) {
      localStorage.setItem("voter_name", name.trim());
      router.push("/session");
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-background">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand to-emerald-400" />
        
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground mb-2">Join Session</h1>
          <p className="text-sm text-muted">Enter your name to participate in polls, Q&A, and the leaderboard.</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-6">
          <div>
            <label className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wide">
              Your Name
            </label>
            <input
              type="text"
              placeholder="e.g. Alex, Maria..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3.5 text-base text-foreground outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all"
              required
              maxLength={30}
              autoFocus
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-brand py-3.5 text-base font-semibold text-white hover:bg-brand-strong transition-colors cursor-pointer shadow-md hover:shadow-brand/20"
          >
            Enter Session
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link href="/" className="text-sm text-brand hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
