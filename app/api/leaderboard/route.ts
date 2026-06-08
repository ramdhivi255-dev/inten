import { getLeaderboard } from "@/lib/questions";

export async function GET() {
  try {
    const leaderboard = await getLeaderboard();
    return Response.json(leaderboard);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
