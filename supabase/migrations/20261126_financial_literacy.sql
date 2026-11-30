-- Integrated Financial Literacy Tables for sakuKOEH
CREATE TABLE IF NOT EXISTS public.literacy_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  app_category text NOT NULL DEFAULT 'pelajar',
  read_module_ids text[] NOT NULL DEFAULT '{}',
  current_level integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS public.literacy_quiz_attempts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category text NOT NULL,
  difficulty text NOT NULL,
  score integer NOT NULL,
  total integer NOT NULL,
  percentage numeric(5,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.literacy_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.literacy_quiz_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own literacy progress"
  ON public.literacy_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own quiz attempts"
  ON public.literacy_quiz_attempts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
