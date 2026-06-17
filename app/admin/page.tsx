"use client";
import { useState, useEffect } from "react";
import Link from "next/link";

type Poll = {
  id: number;
  body: string;
  options: string[];
  correct_option: number;
  is_active: boolean;
  created_at: string;
};

type PollResults = {
  counts: Record<number, number>;
  total: number;
};

export default function AdminPage() {
  const [passcode, setPasscode] = useState("");
  const [authorized, setAuthorized] = useState(false);
  
  const [polls, setPolls] = useState<Poll[]>([]);
  const [activeResults, setActiveResults] = useState<Record<number, PollResults>>({});
  const [loading, setLoading] = useState(false);

  // Poll Form State
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", "", "", ""]);
  const [correctOption, setCorrectOption] = useState<number>(0);

  useEffect(() => {
    // Save/Load auth state from session
    const auth = sessionStorage.getItem("admin_auth");
    if (auth === "true") setAuthorized(true);
  }, []);

  function handleLogin() {
    if (passcode === "admin123") {
      setAuthorized(true);
      sessionStorage.setItem("admin_auth", "true");
    } else {
      alert("Invalid passcode! Try 'admin123'");
    }
  }

  async function fetchPolls() {
    try {
      const res = await fetch("/api/questions?type=poll&admin=true");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setPolls(data.polls || []);

      // Fetch results for all polls
      const resultsMap: Record<number, PollResults> = {};
      for (const p of data.polls || []) {
        const rRes = await fetch(`/api/questions/${p.id}/vote`);
        if (rRes.ok) {
          const rData = await rRes.json();
          resultsMap[p.id] = { counts: rData.counts, total: rData.total };
        }
      }
      setActiveResults(resultsMap);
    } catch (err) {
      console.error(err);
    }
  }

  // Poll for live votes when authorized
  useEffect(() => {
    if (!authorized) return;
    fetchPolls();
    const interval = setInterval(fetchPolls, 3000);
    return () => clearInterval(interval);
  }, [authorized]);

  async function createPoll(e: React.FormEvent) {
    e.preventDefault();
    const filteredOptions = pollOptions.filter((o) => o.trim() !== "");
    if (!pollQuestion.trim() || filteredOptions.length < 2) {
      alert("Please provide a question and at least 2 options.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: pollQuestion,
          type: "poll",
          options: filteredOptions,
          correct_option: correctOption,
          is_active: true, // Make active immediately
        }),
      });

      if (res.ok) {
        setPollQuestion("");
        setPollOptions(["", "", "", ""]);
        setCorrectOption(0);
        await fetchPolls();
      } else {
        alert("Error creating poll");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function togglePollActive(id: number, currentActive: boolean) {
    try {
      const res = await fetch("/api/questions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          is_active: !currentActive,
        }),
      });

      if (res.ok) {
        await fetchPolls();
      }
    } catch (err) {
      console.error(err);
    }
  }

  if (!authorized) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
          <h1 className="text-2xl font-bold text-center text-foreground mb-2">Presenter Dashboard</h1>
          <p className="text-sm text-muted text-center mb-6">Enter passcode to access host controls</p>
          <div className="space-y-4">
            <input
              type="password"
              placeholder="Passcode (hint: admin123)"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-brand"
            />
            <button
              onClick={handleLogin}
              className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-strong transition-colors cursor-pointer"
            >
              Enter Dashboard
            </button>
            <div className="text-center pt-2">
              <Link href="/" className="text-xs text-brand hover:underline">
                Back to Participant View
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:py-14">
      <header className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Presenter Dashboard</h1>
          <p className="text-sm text-muted">Create polls, activate them live, and view participant answers.</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/"
            className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-hover transition-colors"
          >
            Participant View
          </Link>
          <button
            onClick={() => {
              sessionStorage.removeItem("admin_auth");
              setAuthorized(false);
            }}
            className="rounded-xl border border-border bg-red-950/20 text-red-400 border-red-900/30 px-4 py-2.5 text-sm font-semibold hover:bg-red-950/40 transition-colors cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Create Poll Form */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-bold mb-4">Create New Live Poll</h2>
            <form onSubmit={createPoll} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1.5 uppercase">Question</label>
                <input
                  type="text"
                  placeholder="What is your question?"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-brand"
                  required
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-muted uppercase">Options</label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correct-option"
                      checked={correctOption === idx}
                      onChange={() => setCorrectOption(idx)}
                      className="h-4 w-4 accent-brand cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-brand"
                      required={idx < 2} // At least 2 options required
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = pollOptions.filter((_, i) => i !== idx);
                          setPollOptions(next);
                          if (correctOption === idx) setCorrectOption(0);
                          else if (correctOption > idx) setCorrectOption(correctOption - 1);
                        }}
                        className="text-muted hover:text-red-400 p-2 shrink-0 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 8 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ""])}
                    className="mt-2 text-xs font-semibold text-brand hover:text-brand-strong cursor-pointer"
                  >
                    + Add Option
                  </button>
                )}
                <span className="text-[11px] text-muted block mt-1">
                  * Select the radio button corresponding to the correct answer.
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-strong transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Creating..." : "Launch Poll Live"}
              </button>
            </form>
          </div>
        </section>

        {/* Polls List & Results */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-bold mb-4">Manage Polls</h2>
            {polls.length === 0 ? (
              <p className="text-sm text-muted text-center py-8">No polls created yet.</p>
            ) : (
              <div className="space-y-4">
                {polls.map((p) => {
                  const results = activeResults[p.id] || { counts: {}, total: 0 };
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border p-4 transition-all ${
                        p.is_active
                          ? "border-brand bg-brand-soft/10"
                          : "border-border bg-background/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground text-sm leading-snug">{p.body}</p>
                          <span className="text-[10px] text-muted block mt-1">
                            Created {new Date(p.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {p.is_active && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              Live
                            </span>
                          )}
                          <button
                            onClick={() => togglePollActive(p.id, p.is_active)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                              p.is_active
                                ? "bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                                : "bg-brand text-white hover:bg-brand-strong"
                            }`}
                          >
                            {p.is_active ? "End Poll" : "Launch"}
                          </button>
                        </div>
                      </div>

                      {/* Display Poll Options & Current Results */}
                      <div className="space-y-2 mt-4">
                        {p.options.map((opt, idx) => {
                          const count = results.counts[idx] || 0;
                          const pct = results.total > 0 ? Math.round((count / results.total) * 100) : 0;
                          const isCorrect = idx === p.correct_option;

                          return (
                            <div key={idx} className="relative rounded-lg bg-surface border border-border/50 p-2.5 overflow-hidden">
                              <div
                                className="absolute inset-y-0 left-0 bg-brand-soft transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex justify-between items-center text-xs">
                                <span className="font-medium text-foreground flex items-center gap-1.5">
                                  {opt}
                                  {isCorrect && (
                                    <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1 rounded-sm font-semibold uppercase">
                                      Correct
                                    </span>
                                  )}
                                </span>
                                <span className="font-semibold text-muted text-[10px] tabular-nums">
                                  {count} votes ({pct}%)
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-muted text-right mt-2 font-medium">
                        Total responses: {results.total}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
