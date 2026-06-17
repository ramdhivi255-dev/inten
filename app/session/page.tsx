import QuestionsList from "../questions-list";
import { getQuestionsPage } from "@/lib/questions";

// Render on every request (don't cache/prerender) so new questions show up.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 10;

// Server component — runs only on the server, awaits the data, renders to HTML.
export default async function Page() {
  const { questions, hasMore } = await getQuestionsPage(0, PAGE_SIZE);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:py-14">
      <QuestionsList initialQuestions={questions} initialHasMore={hasMore} />
    </main>
  );
}
