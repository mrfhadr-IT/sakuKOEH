-- ============================================================
-- SakuKita — Fase 2 Database Schema
-- Migration: 0002_phase2_schema.sql
-- ============================================================

-- Tambah batas stok minimum pada materials untuk peringatan stok menipis (UMKM)
ALTER TABLE materials ADD COLUMN IF NOT EXISTS min_stock NUMERIC(12,2) NOT NULL DEFAULT 5;

-- ============================================================
-- TABLE: savings_goals (Semua Kategori — Target Tabungan)
-- ============================================================
CREATE TABLE IF NOT EXISTS savings_goals (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category        app_category_enum NOT NULL,
  title               TEXT NOT NULL,
  target_amount       BIGINT NOT NULL CHECK (target_amount > 0),
  current_amount      BIGINT NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  monthly_saving_plan BIGINT NOT NULL DEFAULT 0 CHECK (monthly_saving_plan >= 0),
  target_date         DATE,
  is_completed        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_savings_user_cat ON savings_goals (user_id, app_category);
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "savings_goals: SELECT milik sendiri" ON savings_goals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "savings_goals: INSERT milik sendiri" ON savings_goals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "savings_goals: UPDATE milik sendiri" ON savings_goals FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "savings_goals: DELETE milik sendiri" ON savings_goals FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: receivables_payables (UMKM — Utang & Piutang)
-- ============================================================
CREATE TABLE IF NOT EXISTS receivables_payables (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('receivable', 'payable')), -- receivable=piutang, payable=utang
  party_name  TEXT NOT NULL,
  amount      BIGINT NOT NULL CHECK (amount > 0),
  paid_amount BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_date    DATE,
  note        TEXT,
  is_settled  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rp_user ON receivables_payables (user_id, is_settled, due_date);
ALTER TABLE receivables_payables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rp: SELECT milik sendiri" ON receivables_payables FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "rp: INSERT milik sendiri" ON receivables_payables FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rp: UPDATE milik sendiri" ON receivables_payables FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rp: DELETE milik sendiri" ON receivables_payables FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: subscriptions (Pelajar — Pengingat Langganan)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  amount      BIGINT NOT NULL CHECK (amount >= 0),
  billing_day INTEGER NOT NULL DEFAULT 1 CHECK (billing_day BETWEEN 1 AND 28),
  cycle       TEXT NOT NULL DEFAULT 'monthly' CHECK (cycle IN ('monthly', 'yearly')),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions: SELECT milik sendiri" ON subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "subscriptions: INSERT milik sendiri" ON subscriptions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "subscriptions: UPDATE milik sendiri" ON subscriptions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "subscriptions: DELETE milik sendiri" ON subscriptions FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: bills (Keluarga — Kalender Tagihan Rutin)
-- ============================================================
CREATE TABLE IF NOT EXISTS bills (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category app_category_enum NOT NULL DEFAULT 'keluarga',
  title        TEXT NOT NULL,
  category     TEXT NOT NULL DEFAULT 'Utilitas', -- Listrik, Air, Internet, Cicilan, Asuransi
  amount       BIGINT NOT NULL CHECK (amount >= 0),
  due_day      INTEGER NOT NULL DEFAULT 10 CHECK (due_day BETWEEN 1 AND 28),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bills: SELECT milik sendiri" ON bills FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "bills: INSERT milik sendiri" ON bills FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "bills: UPDATE milik sendiri" ON bills FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "bills: DELETE milik sendiri" ON bills FOR DELETE USING (auth.uid() = user_id);

-- Triggers updated_at
CREATE TRIGGER set_savings_goals_updated_at BEFORE UPDATE ON savings_goals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_rp_updated_at BEFORE UPDATE ON receivables_payables FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_bills_updated_at BEFORE UPDATE ON bills FOR EACH ROW EXECUTE FUNCTION set_updated_at();
