-- Migration to support live polling, multiple choices, and scoring/credits

-- 1. Add columns to questions table to support polls
ALTER TABLE questions ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'qa'; -- 'qa' or 'poll'
ALTER TABLE questions ADD COLUMN IF NOT EXISTS options TEXT[] DEFAULT NULL; -- multiple choice options
ALTER TABLE questions ADD COLUMN IF NOT EXISTS correct_option INTEGER DEFAULT NULL; -- index of correct option (0-based)
ALTER TABLE questions ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT FALSE; -- whether poll is active

-- 2. Create the votes table (using integer question_id to match questions.id)
CREATE TABLE IF NOT EXISTS votes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id  INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  voter_id     TEXT NOT NULL,
  voter_name   TEXT DEFAULT 'Anonymous',
  selected_option INTEGER DEFAULT NULL,
  is_correct   BOOLEAN DEFAULT NULL,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (question_id, voter_id)
);

-- 3. Create indexes for fast scoring and lookup
CREATE INDEX IF NOT EXISTS votes_question_id_idx ON votes (question_id);
CREATE INDEX IF NOT EXISTS votes_is_correct_idx ON votes (is_correct);
CREATE INDEX IF NOT EXISTS questions_type_idx ON questions (type);

-- 4. Seed initial polls
INSERT INTO questions (body, author, type, options, correct_option, is_active, created_at)
VALUES 
  ('What is the main advantage of using Postgres over MySQL for complex queries?', 'Presenter', 'poll', ARRAY['JSON support only', 'Advanced indexing & CTEs', 'Faster raw writes', 'Single-thread optimization'], 1, true, NOW()),
  ('Which Next.js rendering strategy generates pages at build time?', 'Presenter', 'poll', ARRAY['Server-Side Rendering (SSR)', 'Incremental Static Regeneration (ISR)', 'Static Site Generation (SSG)', 'Client-Side Rendering (CSR)'], 2, false, NOW() - INTERVAL '10 minutes'),
  ('What does the "use client" directive signify in React Server Components?', 'Presenter', 'poll', ARRAY['The component only runs on client', 'It marks the boundary to include client-side interactivity', 'It imports client-side libraries only', 'It disables SSR for the page'], 1, false, NOW() - INTERVAL '20 minutes')
ON CONFLICT DO NOTHING;
