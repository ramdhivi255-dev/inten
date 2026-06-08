import { supabase } from "@/lib/supabase";
import { getPollResults, getUserVote } from "@/lib/questions";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const questionId = Number(id);
    if (isNaN(questionId)) {
      return Response.json({ error: "Invalid ID" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const voterId = searchParams.get("voterId");

    const results = await getPollResults(questionId);
    
    let userVote = null;
    if (voterId) {
      userVote = await getUserVote(questionId, voterId);
    }

    return Response.json({
      ...results,
      userVote
    });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const questionId = Number(id);
    if (isNaN(questionId)) {
      return Response.json({ error: "Invalid ID" }, { status: 400 });
    }

    const { voterId, voterName, selectedOption } = await req.json();

    // 1. Fetch the question to check its type and correct option
    const { data: question, error: qError } = await supabase
      .from("questions")
      .select("type, correct_option")
      .eq("id", questionId)
      .single();

    if (qError || !question) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }

    // 2. Check correctness if it's a poll
    let isCorrect: boolean | null = null;
    if (question.type === "poll") {
      if (selectedOption === undefined || selectedOption === null) {
        return Response.json({ error: "selectedOption is required for polls" }, { status: 400 });
      }
      isCorrect = Number(selectedOption) === Number(question.correct_option);
    }

    // 3. Insert the vote
    const { error } = await supabase
      .from("votes")
      .insert({
        question_id: questionId,
        voter_id: voterId,
        voter_name: voterName || "Anonymous",
        selected_option: selectedOption !== undefined && selectedOption !== null ? Number(selectedOption) : null,
        is_correct: isCorrect
      });

    if (error) {
      if (error.code === "23505") {
        // Unique violation
        return Response.json({ error: "already voted" }, { status: 409 });
      }
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({ ok: true, isCorrect });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
