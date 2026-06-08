import { supabase } from "@/lib/supabase";
import { getQuestionsPage, searchQuestions, getActivePoll, getAllPolls } from "@/lib/questions";

const PAGE_SIZE = 10;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");

  // If requesting active poll
  if (type === "poll") {
    const isAdmin = searchParams.get("admin") === "true";
    if (isAdmin) {
      const polls = await getAllPolls();
      return Response.json({ polls });
    }
    const activePoll = await getActivePoll();
    return Response.json(activePoll || null);
  }

  // Standard Q&A questions
  const q = searchParams.get("q")?.trim();
  if (q) {
    const questions = await searchQuestions(q, PAGE_SIZE);
    return Response.json({ questions, hasMore: false });
  }

  const offset = Number(searchParams.get("offset") ?? 0);
  const { questions, hasMore } = await getQuestionsPage(offset, PAGE_SIZE);
  return Response.json({ questions, hasMore });
}

export async function POST(req: Request) {
  try {
    const { body, author, type, options, correct_option, is_active } = await req.json();

    const insertData: Record<string, any> = { body, author };
    if (type) insertData.type = type;
    if (options) insertData.options = options;
    if (correct_option !== undefined) insertData.correct_option = correct_option;
    if (is_active !== undefined) insertData.is_active = is_active;

    // If activating a poll, deactivate all other polls first
    if (type === "poll" && is_active) {
      await supabase
        .from("questions")
        .update({ is_active: false })
        .eq("type", "poll");
    }

    const { data, error } = await supabase
      .from("questions")
      .insert(insertData)
      .select()
      .single();

    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json(data);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// Support PATCH to update poll status (activating/deactivating a poll)
export async function PATCH(req: Request) {
  try {
    const { id, is_active } = await req.json();

    if (is_active) {
      // Deactivate all polls first
      await supabase
        .from("questions")
        .update({ is_active: false })
        .eq("type", "poll");
    }

    const { data, error } = await supabase
      .from("questions")
      .update({ is_active })
      .eq("id", id)
      .select()
      .single();

    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json(data);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
