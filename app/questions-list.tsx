"use client";
import { useState, useEffect } from "react";
import { getVoterId } from "@/lib/voter";
import Link from "next/link";

type Question = {
  id: number;
  body: string;
  author: string | null;
  votes: number;
};

type Poll = {
  id: number;
  body: string;
  options: string[];
  correct_option: number;
  is_active: boolean;
};

type LeaderboardEntry = {
  name: string;
  credits: number;
};

export default function QuestionsList({
  initialQuestions,
  initialHasMore,
}: {
  initialQuestions: Question[];
  initialHasMore: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"poll" | "qa" | "leaderboard" | "aichat">("poll");
  const [questions, setQuestions] = useState(initialQuestions);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  // Nickname State
  const [voterName, setVoterName] = useState("Anonymous");
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState("");

  // Live Poll State
  const [activePoll, setActivePoll] = useState<Poll | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<number, number>>({});
  const [totalPollVotes, setTotalPollVotes] = useState(0);
  const [userPollVote, setUserPollVote] = useState<{ selected_option: number; is_correct: boolean } | null>(null);
  const [submittingPoll, setSubmittingPoll] = useState(false);

  // User-side Create Poll State
  const [showCreatePoll, setShowCreatePoll] = useState(false);
  const [newPollQuestion, setNewPollQuestion] = useState("");
  const [newPollOptions, setNewPollOptions] = useState<string[]>(["", ""]);
  const [newCorrectOption, setNewCorrectOption] = useState<number>(0);
  const [creatingPoll, setCreatingPoll] = useState(false);

  // Leaderboard State
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // AI Chat State
  const [aiInput, setAiInput] = useState("");
  const [aiChatLog, setAiChatLog] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Hydration state
  const [hydrated, setHydrated] = useState(false);

  // Initialize nickname and voter ID
  useEffect(() => {
    setHydrated(true);
    let name = localStorage.getItem("voter_name");
    if (!name) {
      name = "Player_" + Math.floor(1000 + Math.random() * 9000);
      localStorage.setItem("voter_name", name);
    }
    setVoterName(name);
    setTempName(name);
  }, []);

  // Fetch active poll details and voting status
  async function fetchActivePollInfo() {
    try {
      const res = await fetch("/api/questions?type=poll");
      if (!res.ok) throw new Error("Failed to fetch poll");
      const poll: Poll | null = await res.json();
      setActivePoll(poll);

      if (poll) {
        // Fetch poll vote results
        const rRes = await fetch(`/api/questions/${poll.id}/vote?voterId=${getVoterId()}`);
        if (rRes.ok) {
          const rData = await rRes.json();
          setPollVotes(rData.counts || {});
          setTotalPollVotes(rData.total || 0);
          setUserPollVote(rData.userVote);
        }
      } else {
        setPollVotes({});
        setTotalPollVotes(0);
        setUserPollVote(null);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Fetch Leaderboard
  async function fetchLeaderboardInfo() {
    try {
      const res = await fetch("/api/leaderboard");
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Fetch Q&A Questions
  async function fetchQuestionsInfo() {
    if (query) return; // Don't fetch while searching
    try {
      const res = await fetch(`/api/questions`);
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions);
        setHasMore(data.hasMore);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Auto-polling interval
  useEffect(() => {
    if (!hydrated) return;

    // Run initial fetch
    fetchActivePollInfo();
    fetchLeaderboardInfo();
    fetchQuestionsInfo();

    const interval = setInterval(() => {
      if (activeTab === "poll") {
        fetchActivePollInfo();
      } else if (activeTab === "leaderboard") {
        fetchLeaderboardInfo();
      } else if (activeTab === "qa") {
        fetchQuestionsInfo();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [activeTab, hydrated, query]);

  // Debounced search for Q&A questions
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(async () => {
      const url = query
        ? `/api/questions?q=${encodeURIComponent(query)}`
        : `/api/questions`;
      const res = await fetch(url);
      const data = await res.json();
      setQuestions(data.questions);
      setHasMore(data.hasMore);
    }, 300);

    return () => clearTimeout(id);
  }, [query]);

  // Nickname Manager
  function saveNickname() {
    if (tempName.trim()) {
      localStorage.setItem("voter_name", tempName.trim());
      setVoterName(tempName.trim());
      setIsEditingName(false);
      // Refresh leaderboard to reflect name change
      fetchLeaderboardInfo();
    }
  }

  // Submit Q&A Question
  async function submit() {
    if (!draft.trim()) return;

    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: draft, author: voterName }),
    });
    const created = await res.json();

    setQuestions((qs) => [{ ...created, votes: 0 }, ...qs]);
    setDraft("");
  }

  // Upvote Q&A Question
  async function upvote(id: number) {
    // optimistic update
    setQuestions((qs) =>
      qs.map((q) => (q.id === id ? { ...q, votes: q.votes + 1 } : q))
    );

    const res = await fetch(`/api/questions/${id}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voterId: getVoterId(), voterName }),
    });

    if (!res.ok) {
      // Rollback on failure (already voted)
      setQuestions((qs) =>
        qs.map((q) => (q.id === id ? { ...q, votes: q.votes - 1 } : q))
      );
    }
  }

  // Submit Poll Answer
  async function submitPollAnswer(optionIdx: number) {
    if (!activePoll || submittingPoll) return;
    setSubmittingPoll(true);

    try {
      const res = await fetch(`/api/questions/${activePoll.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voterId: getVoterId(),
          voterName,
          selectedOption: optionIdx,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setUserPollVote({ selected_option: optionIdx, is_correct: data.isCorrect });
        await fetchActivePollInfo();
        await fetchLeaderboardInfo();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to submit vote");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingPoll(false);
    }
  }

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    const filteredOptions = newPollOptions.filter((o) => o.trim() !== "");
    if (!newPollQuestion.trim() || filteredOptions.length < 2) {
      alert("Please provide a question and at least 2 options.");
      return;
    }

    setCreatingPoll(true);
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: newPollQuestion,
          type: "poll",
          options: filteredOptions,
          correct_option: newCorrectOption,
          is_active: true,
          author: voterName,
        }),
      });

      if (res.ok) {
        setNewPollQuestion("");
        setNewPollOptions(["", ""]);
        setNewCorrectOption(0);
        setShowCreatePoll(false);
        await fetchActivePollInfo();
      } else {
        alert("Error creating poll");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingPoll(false);
    }
  }

  async function submitAiChat() {
    if (!aiInput.trim() || isAiLoading) return;
    const q = aiInput.trim();
    setAiInput("");
    setAiChatLog((prev) => [...prev, { role: "user", content: q }]);
    setIsAiLoading(true);

    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q })
      });
      const data = await res.json();
      
      if (res.ok) {
        setAiChatLog((prev) => [...prev, { role: "ai", content: data.answer }]);
      } else {
        setAiChatLog((prev) => [...prev, { role: "ai", content: `Error: ${data.error}` }]);
      }
    } catch (err) {
      setAiChatLog((prev) => [...prev, { role: "ai", content: "Something went wrong." }]);
    } finally {
      setIsAiLoading(false);
    }
  }

  async function loadMore() {
    setLoading(true);
    const res = await fetch(`/api/questions?offset=${questions.length}`);
    const data = await res.json();
    setQuestions((qs) => [...qs, ...data.questions]);
    setHasMore(data.hasMore);
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      {/* Dynamic Header */}
      <header className="mb-7">
        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          Live now
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">
          {activeTab === "poll" && "Live Polling"}
          {activeTab === "qa" && "Live Q&A"}
          {activeTab === "leaderboard" && "Leaderboard"}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          {activeTab === "poll" && "Answer the active live poll and see how others voted."}
          {activeTab === "qa" && "Ask a question, upvote the ones you want answered."}
          {activeTab === "leaderboard" && "Check who has scored the most points!"}
          {activeTab === "aichat" && "Ask our AI assistant any questions you have!"}
        </p>
      </header>

      {/* Voter Profile Widget */}
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted uppercase">Your Profile:</span>
          {isEditingName ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveNickname()}
                className="rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-brand"
                maxLength={30}
              />
              <button
                onClick={saveNickname}
                className="text-xs font-semibold text-brand hover:text-brand-strong cursor-pointer"
              >
                Save
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{voterName}</span>
              <button
                onClick={() => setIsEditingName(true)}
                className="text-xs text-muted hover:text-brand hover:underline cursor-pointer"
              >
                (Edit Name)
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <Link
            href="/admin"
            className="text-xs text-muted hover:text-brand hover:underline"
          >
            Host Login
          </Link>
          <span className="shrink-0 text-xs text-muted">
            {hydrated ? "Active ✓" : "Connecting..."}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex rounded-xl bg-surface p-1 border border-border">
        <button
          onClick={() => setActiveTab("poll")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "poll"
              ? "bg-brand text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-background/40"
          }`}
        >
          Live Poll
        </button>
        <button
          onClick={() => setActiveTab("qa")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "qa"
              ? "bg-brand text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-background/40"
          }`}
        >
          Live Q&amp;A
        </button>
        <button
          onClick={() => setActiveTab("leaderboard")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "leaderboard"
              ? "bg-brand text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-background/40"
          }`}
        >
          Leaderboard
        </button>
        <button
          onClick={() => setActiveTab("aichat")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === "aichat"
              ? "bg-brand text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-background/40"
          }`}
        >
          AI Chat
        </button>
      </nav>

      {/* Tab Contents */}
      {activeTab === "poll" && (
        <section className="space-y-4">
          {(showCreatePoll || !activePoll) ? (
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-foreground">Create a Live Poll</h2>
                {activePoll && (
                  <button
                    type="button"
                    onClick={() => setShowCreatePoll(false)}
                    className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <form onSubmit={handleCreatePoll} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5 uppercase">Question</label>
                  <input
                    type="text"
                    placeholder="What is your question?"
                    value={newPollQuestion}
                    onChange={(e) => setNewPollQuestion(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-brand"
                    required
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-muted uppercase">Options</label>
                  {newPollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="new-correct-option"
                        checked={newCorrectOption === idx}
                        onChange={() => setNewCorrectOption(idx)}
                        className="h-4 w-4 accent-brand cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        placeholder={`Option ${idx + 1}`}
                        value={opt}
                        onChange={(e) => {
                          const next = [...newPollOptions];
                          next[idx] = e.target.value;
                          setNewPollOptions(next);
                        }}
                        className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-brand"
                        required={idx < 2}
                      />
                      {newPollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = newPollOptions.filter((_, i) => i !== idx);
                            setNewPollOptions(next);
                            if (newCorrectOption === idx) setNewCorrectOption(0);
                            else if (newCorrectOption > idx) setNewCorrectOption(newCorrectOption - 1);
                          }}
                          className="text-muted hover:text-red-400 p-2 shrink-0 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {newPollOptions.length < 8 && (
                    <button
                      type="button"
                      onClick={() => setNewPollOptions([...newPollOptions, ""])}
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
                  disabled={creatingPoll}
                  className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-strong transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {creatingPoll ? "Launching..." : "Launch Poll Live"}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 border border-brand/20 px-3 py-1 text-xs font-semibold text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-ping" />
                  Live Poll
                </span>
                <button
                  onClick={() => setShowCreatePoll(true)}
                  className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                >
                  + Create New Poll
                </button>
              </div>
              <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                <h2 className="text-xl font-semibold text-foreground mb-6 leading-snug">{activePoll.body}</h2>

                {userPollVote ? (
                  // User has voted: display results
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl mb-4 text-sm font-medium border flex items-center justify-between">
                      {userPollVote.is_correct ? (
                        <div className="flex items-center gap-2 text-emerald-400">
                          <span>✅ Correct Answer!</span>
                          <span className="bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full text-xs font-bold">
                            +10 Credits
                          </span>
                        </div>
                      ) : (
                        <div className="text-red-400">
                          ❌ Incorrect (Correct option is: {activePoll.options[activePoll.correct_option]})
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      {activePoll.options.map((opt, idx) => {
                        const count = pollVotes[idx] || 0;
                        const pct = totalPollVotes > 0 ? Math.round((count / totalPollVotes) * 100) : 0;
                        const wasSelected = userPollVote.selected_option === idx;
                        const isCorrect = idx === activePoll.correct_option;

                        return (
                          <div
                            key={idx}
                            className={`relative rounded-xl border p-4 overflow-hidden ${
                              isCorrect
                                ? "border-emerald-500/30 bg-emerald-950/10"
                                : wasSelected
                                ? "border-red-500/30 bg-red-950/10"
                                : "border-border bg-background/30"
                            }`}
                          >
                            <div
                              className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                                isCorrect
                                  ? "bg-emerald-500/5"
                                  : wasSelected
                                  ? "bg-red-500/5"
                                  : "bg-brand/5"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex justify-between items-center text-sm">
                              <span className="font-semibold text-foreground flex items-center gap-2">
                                {opt}
                                {isCorrect && (
                                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded-md font-bold uppercase">
                                    Correct
                                  </span>
                                )}
                                {wasSelected && !isCorrect && (
                                  <span className="text-[10px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-md font-bold uppercase">
                                    Your Pick
                                  </span>
                                )}
                              </span>
                              <span className="font-bold text-muted text-xs tabular-nums">
                                {pct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-xs text-muted text-right mt-3 font-semibold">
                      Total poll submissions: {totalPollVotes}
                    </div>
                  </div>
                ) : (
                  // User hasn't voted: display options
                  <div className="space-y-3">
                    {activePoll.options.map((opt, idx) => (
                      <button
                        key={idx}
                        onClick={() => submitPollAnswer(idx)}
                        disabled={submittingPoll}
                        className="w-full text-left rounded-xl border border-border bg-background p-4 text-sm font-semibold text-foreground hover:border-brand hover:bg-brand-soft/20 transition-all duration-200 cursor-pointer disabled:opacity-50"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === "qa" && (
        <section className="space-y-4">
          {/* Ask box */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="Ask a question…"
                className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-brand"
              />
              <button
                onClick={submit}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-strong cursor-pointer"
              >
                Ask
              </button>
            </div>
          </div>

          {/* Search box */}
          <div className="flex items-center gap-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions…"
              className="w-full flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-brand"
            />
          </div>

          {/* Questions List */}
          <ul className="space-y-3">
            {questions.map((q) => (
              <li
                key={q.id}
                className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <button
                  onClick={() => upvote(q.id)}
                  className="flex shrink-0 flex-col items-center gap-0.5 rounded-xl border border-border px-3.5 py-2 text-brand hover:border-brand hover:bg-brand-soft transition-colors cursor-pointer"
                >
                  <span className="text-xs leading-none">▲</span>
                  <span className="text-sm font-bold leading-none tabular-nums">
                    {q.votes}
                  </span>
                </button>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="leading-snug text-sm font-semibold text-foreground">{q.body}</p>
                  {q.author && (
                    <p className="mt-1.5 text-xs text-muted font-medium">{q.author}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {questions.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted">
              No questions yet — be the first to ask.
            </p>
          )}

          {hasMore && (
            <div className="flex justify-center">
              <button
                onClick={loadMore}
                disabled={loading}
                className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-brand hover:text-brand disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === "leaderboard" && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-foreground">Scoreboard</h2>
                <p className="text-xs text-muted">Voters earn 10 credits for each correct answer!</p>
              </div>
              <span className="text-xs font-bold text-brand uppercase bg-brand/10 border border-brand/20 px-2.5 py-1 rounded-lg">
                Points Mode
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-sm text-muted text-center py-8">No points scored yet. Participate in polls to rank!</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => {
                  const isSelf = entry.name === voterName;
                  let rankBadge = "";
                  let rankColor = "text-muted";

                  if (idx === 0) {
                    rankBadge = "🥇";
                    rankColor = "text-yellow-400";
                  } else if (idx === 1) {
                    rankBadge = "🥈";
                    rankColor = "text-slate-300";
                  } else if (idx === 2) {
                    rankBadge = "🥉";
                    rankColor = "text-amber-600";
                  }

                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                        isSelf
                          ? "border-brand bg-brand-soft/10 shadow-sm"
                          : "border-border bg-background/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 text-center font-bold text-sm ${rankColor}`}>
                          {rankBadge || idx + 1}
                        </span>
                        <span className={`text-sm font-bold ${isSelf ? "text-brand" : "text-foreground"}`}>
                          {entry.name} {isSelf && <span className="text-[10px] bg-brand/20 text-brand px-1.5 py-0.5 rounded-sm uppercase ml-1">You</span>}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-foreground tabular-nums">
                        {entry.credits} <span className="text-xs font-normal text-muted">Credits</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
      {activeTab === "aichat" && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm flex flex-col h-[500px]">
            <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
              {aiChatLog.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-muted text-center space-y-3">
                  <div className="w-12 h-12 flex items-center justify-center rounded-full bg-brand/10 text-2xl">
                    🤖
                  </div>
                  <p className="text-sm font-medium">Hello {voterName}! I am your AI assistant.<br/>Ask me anything.</p>
                </div>
              ) : (
                aiChatLog.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${msg.role === "user" ? "bg-brand text-white rounded-br-sm" : "bg-background border border-border text-foreground rounded-bl-sm"}`}>
                      {msg.content}
                    </div>
                  </div>
                ))
              )}
              {isAiLoading && (
                <div className="flex justify-start">
                  <div className="bg-background border border-border text-muted rounded-2xl rounded-bl-sm px-4 py-3 text-sm animate-pulse">
                    AI is thinking...
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex gap-2 shrink-0">
              <input
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitAiChat()}
                placeholder="Message AI..."
                disabled={isAiLoading}
                className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-brand disabled:opacity-50"
              />
              <button
                onClick={submitAiChat}
                disabled={isAiLoading || !aiInput.trim()}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-strong cursor-pointer disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
