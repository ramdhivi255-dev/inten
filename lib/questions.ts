import { supabase } from "@/lib/supabase";

export async function getQuestionsPage(offset: number, limit: number) {
  // Only select Q&A questions, not polls
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, author, created_at, votes(count)")
    .eq("type", "qa")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit);

  if (error) throw new Error(error.message);

  const rows = (data ?? []).map((q) => ({
    id: q.id,
    body: q.body,
    author: q.author,
    votes: q.votes?.[0]?.count ?? 0,
  }));

  const hasMore = rows.length > limit;
  return { questions: rows.slice(0, limit), hasMore };
}

export async function searchQuestions(q: string, limit: number) {
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, author, created_at, votes(count)")
    .eq("type", "qa")
    .textSearch("body", q, { type: "websearch", config: "english" })
    .limit(limit);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => ({
    id: row.id,
    body: row.body,
    author: row.author,
    votes: row.votes?.[0]?.count ?? 0,
  }));
}

// Fetch the currently active poll
export async function getActivePoll() {
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, options, correct_option, created_at")
    .eq("type", "poll")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}

// Fetch all polls (for admin panel)
export async function getAllPolls() {
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, options, correct_option, is_active, created_at")
    .eq("type", "poll")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}

// Fetch poll results (counts per option)
export async function getPollResults(pollId: string | number) {
  const { data, error } = await supabase
    .from("votes")
    .select("selected_option")
    .eq("question_id", pollId);

  if (error) throw new Error(error.message);

  const counts: Record<number, number> = {};
  let total = 0;

  (data ?? []).forEach((v) => {
    if (v.selected_option !== null && v.selected_option !== undefined) {
      counts[v.selected_option] = (counts[v.selected_option] || 0) + 1;
      total++;
    }
  });

  return { counts, total };
}

// Check if a user has already voted/answered a question
export async function getUserVote(questionId: string | number, voterId: string) {
  const { data, error } = await supabase
    .from("votes")
    .select("id, selected_option, is_correct")
    .eq("question_id", questionId)
    .eq("voter_id", voterId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}

// Fetch leaderboard rankings
export async function getLeaderboard() {
  // Aggregate credits (10 points per correct answer)
  const { data, error } = await supabase
    .from("votes")
    .select("voter_id, voter_name, is_correct")
    .eq("is_correct", true);

  if (error) throw new Error(error.message);

  const scores: Record<string, { name: string; credits: number }> = {};

  (data ?? []).forEach((v) => {
    if (!v.voter_id) return;
    if (!scores[v.voter_id]) {
      scores[v.voter_id] = { name: v.voter_name || "Anonymous", credits: 0 };
    }
    scores[v.voter_id].credits += 10;
  });

  return Object.values(scores).sort((a, b) => b.credits !== a.credits ? b.credits - a.credits : a.name.localeCompare(b.name));
}
