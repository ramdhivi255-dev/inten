import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-background">
      <div className="w-full max-w-3xl rounded-3xl border border-border bg-surface p-10 shadow-2xl text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand via-brand-strong to-emerald-400" />
        
        <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft border border-brand/20">
          <span className="text-3xl">✨</span>
        </div>
        
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6 leading-tight">
          An Intelligent Web-Based <br className="hidden md:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-emerald-400">
            Q&A and Polling Management System
          </span>
        </h1>
        
        <p className="text-lg text-muted mb-10 max-w-2xl mx-auto">
          Engage with your audience in real-time. Ask questions, participate in live polls, climb the leaderboard, and now get instant AI-powered answers to your questions.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/login"
            className="w-full sm:w-auto rounded-xl bg-brand px-8 py-3.5 text-base font-semibold text-white shadow-lg hover:bg-brand-strong hover:shadow-brand/20 transition-all cursor-pointer"
          >
            Join a Session
          </Link>
          <Link
            href="/admin"
            className="w-full sm:w-auto rounded-xl border border-border bg-background px-8 py-3.5 text-base font-semibold text-foreground hover:border-brand hover:text-brand transition-all cursor-pointer"
          >
            Host Login
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-10 border-t border-border/50 text-left">
          <div className="space-y-2">
            <h3 className="font-bold text-foreground">Live Polling</h3>
            <p className="text-sm text-muted">Vote on live polls instantly and see real-time graphical results.</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-foreground">Interactive Q&A</h3>
            <p className="text-sm text-muted">Ask questions, upvote favorites, and get AI-assisted answers.</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-foreground">Gamified Leaderboard</h3>
            <p className="text-sm text-muted">Earn credits for correct answers and climb to the top rank.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
