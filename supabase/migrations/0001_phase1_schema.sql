-- ============================================================
-- SakuKita — Fase 1 MVP Database Schema
-- Migration: 0001_phase1_schema.sql
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE app_category_enum AS ENUM ('umkm', 'pelajar', 'keluarga');
CREATE TYPE wallet_type_enum AS ENUM ('cash', 'bank', 'ewallet');
CREATE TYPE transaction_type_enum AS ENUM ('income', 'expense', 'transfer');

-- ============================================================
-- TABLE: profiles
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name       TEXT,
  avatar_url      TEXT,
  active_category app_category_enum,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profil hanya dapat dibaca oleh pemilik" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Profil hanya dapat diubah oleh pemilik" ON profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Profil dibuat oleh pemilik atau trigger" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Auto-create profile on new user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- TABLE: user_categories
-- ============================================================
CREATE TABLE IF NOT EXISTS user_categories (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category              app_category_enum NOT NULL,
  onboarding_completed  BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_data       JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, category)
);

ALTER TABLE user_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_categories: SELECT milik sendiri" ON user_categories FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "user_categories: INSERT milik sendiri" ON user_categories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_categories: UPDATE milik sendiri" ON user_categories FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_categories: DELETE milik sendiri" ON user_categories FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: wallets
-- ============================================================
CREATE TABLE IF NOT EXISTS wallets (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category app_category_enum NOT NULL,
  name         TEXT NOT NULL,
  type         wallet_type_enum NOT NULL DEFAULT 'cash',
  balance      BIGINT NOT NULL DEFAULT 0,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallets_user_category ON wallets (user_id, app_category);
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wallets: SELECT milik sendiri" ON wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "wallets: INSERT milik sendiri" ON wallets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "wallets: UPDATE milik sendiri" ON wallets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "wallets: DELETE milik sendiri" ON wallets FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: transaction_categories
-- ============================================================
CREATE TABLE IF NOT EXISTS transaction_categories (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category app_category_enum NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  name         TEXT NOT NULL,
  icon         TEXT NOT NULL DEFAULT 'circle-dot',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_txcat_user_category ON transaction_categories (user_id, app_category);
ALTER TABLE transaction_categories ENABLE ROW LEVEL SECURITY;
-- Semua user terautentikasi bisa baca kategori sistem (user_id NULL) dan milik sendiri
CREATE POLICY "txcat: SELECT sistem atau milik sendiri" ON transaction_categories
  FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "txcat: INSERT milik sendiri" ON transaction_categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "txcat: UPDATE milik sendiri" ON transaction_categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "txcat: DELETE milik sendiri" ON transaction_categories
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: transactions
-- ============================================================
CREATE TABLE IF NOT EXISTS transactions (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category     app_category_enum NOT NULL,
  wallet_id        UUID NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
  to_wallet_id     UUID REFERENCES wallets(id) ON DELETE RESTRICT,
  category_id      UUID REFERENCES transaction_categories(id) ON DELETE SET NULL,
  type             transaction_type_enum NOT NULL,
  amount           BIGINT NOT NULL CHECK (amount > 0),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note             TEXT,
  receipt_path     TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_user_category ON transactions (user_id, app_category);
CREATE INDEX idx_transactions_date ON transactions (user_id, transaction_date DESC);
CREATE INDEX idx_transactions_wallet ON transactions (wallet_id);
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "transactions: SELECT milik sendiri" ON transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "transactions: INSERT milik sendiri" ON transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "transactions: UPDATE milik sendiri" ON transactions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "transactions: DELETE milik sendiri" ON transactions FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: budgets
-- ============================================================
CREATE TABLE IF NOT EXISTS budgets (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category        app_category_enum NOT NULL,
  category_id         UUID REFERENCES transaction_categories(id) ON DELETE CASCADE,
  month_year          TEXT NOT NULL, -- format 'YYYY-MM'
  limit_amount        BIGINT NOT NULL CHECK (limit_amount > 0),
  alert_threshold_pct INTEGER NOT NULL DEFAULT 80 CHECK (alert_threshold_pct BETWEEN 1 AND 100),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, app_category, category_id, month_year)
);

CREATE INDEX idx_budgets_user_month ON budgets (user_id, app_category, month_year);
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "budgets: SELECT milik sendiri" ON budgets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "budgets: INSERT milik sendiri" ON budgets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "budgets: UPDATE milik sendiri" ON budgets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "budgets: DELETE milik sendiri" ON budgets FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: materials (UMKM — Bahan Baku)
-- ============================================================
CREATE TABLE IF NOT EXISTS materials (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL DEFAULT 'pcs', -- gr, ml, kg, pcs, liter, dll.
  unit_price BIGINT NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  stock_qty  NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "materials: SELECT milik sendiri" ON materials FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "materials: INSERT milik sendiri" ON materials FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "materials: UPDATE milik sendiri" ON materials FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "materials: DELETE milik sendiri" ON materials FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: products (UMKM)
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  sku                 TEXT,
  production_cost     BIGINT NOT NULL DEFAULT 0 CHECK (production_cost >= 0),
  target_margin_pct   NUMERIC(5,2) NOT NULL DEFAULT 30 CHECK (target_margin_pct >= 0),
  selling_price       BIGINT,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products: SELECT milik sendiri" ON products FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "products: INSERT milik sendiri" ON products FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "products: UPDATE milik sendiri" ON products FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "products: DELETE milik sendiri" ON products FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: product_materials (UMKM — Resep/Komposisi)
-- ============================================================
CREATE TABLE IF NOT EXISTS product_materials (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES materials(id) ON DELETE RESTRICT,
  quantity    NUMERIC(12,3) NOT NULL CHECK (quantity > 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, material_id)
);

ALTER TABLE product_materials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "product_materials: SELECT milik sendiri" ON product_materials FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "product_materials: INSERT milik sendiri" ON product_materials FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "product_materials: UPDATE milik sendiri" ON product_materials FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "product_materials: DELETE milik sendiri" ON product_materials FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: children (Keluarga — Profil Anak)
-- ============================================================
CREATE TABLE IF NOT EXISTS children (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  school_name  TEXT,
  grade        TEXT,
  spp_amount   BIGINT NOT NULL DEFAULT 0 CHECK (spp_amount >= 0),
  spp_due_day  INTEGER NOT NULL DEFAULT 10 CHECK (spp_due_day BETWEEN 1 AND 28),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE children ENABLE ROW LEVEL SECURITY;
CREATE POLICY "children: SELECT milik sendiri" ON children FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "children: INSERT milik sendiri" ON children FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "children: UPDATE milik sendiri" ON children FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "children: DELETE milik sendiri" ON children FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: reminders (Keluarga — Tagihan SPP & Umum)
-- ============================================================
CREATE TABLE IF NOT EXISTS reminders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_category    app_category_enum NOT NULL,
  child_id        UUID REFERENCES children(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  amount          BIGINT NOT NULL DEFAULT 0 CHECK (amount >= 0),
  due_date        DATE NOT NULL,
  billing_month   TEXT NOT NULL, -- format 'YYYY-MM'
  is_paid         BOOLEAN NOT NULL DEFAULT FALSE,
  paid_at         TIMESTAMPTZ,
  transaction_id  UUID REFERENCES transactions(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reminders_user_due ON reminders (user_id, app_category, due_date);
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reminders: SELECT milik sendiri" ON reminders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "reminders: INSERT milik sendiri" ON reminders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "reminders: UPDATE milik sendiri" ON reminders FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "reminders: DELETE milik sendiri" ON reminders FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- RPC: Buat Transaksi + Update Saldo Dompet (Atomik)
-- ============================================================
CREATE OR REPLACE FUNCTION create_transaction_and_update_wallet(
  p_user_id          UUID,
  p_app_category     app_category_enum,
  p_wallet_id        UUID,
  p_to_wallet_id     UUID,
  p_category_id      UUID,
  p_type             transaction_type_enum,
  p_amount           BIGINT,
  p_transaction_date DATE,
  p_note             TEXT,
  p_receipt_path     TEXT
) RETURNS UUID LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE
  v_tx_id UUID;
BEGIN
  -- Pastikan user memiliki dompet yang disebutkan
  IF NOT EXISTS (SELECT 1 FROM wallets WHERE id = p_wallet_id AND user_id = p_user_id) THEN
    RAISE EXCEPTION 'Dompet tidak ditemukan atau bukan milik Anda';
  END IF;

  -- Insert transaksi
  INSERT INTO transactions (user_id, app_category, wallet_id, to_wallet_id, category_id, type, amount, transaction_date, note, receipt_path)
  VALUES (p_user_id, p_app_category, p_wallet_id, p_to_wallet_id, p_category_id, p_type, p_amount, p_transaction_date, p_note, p_receipt_path)
  RETURNING id INTO v_tx_id;

  -- Update saldo
  IF p_type = 'income' THEN
    UPDATE wallets SET balance = balance + p_amount, updated_at = NOW() WHERE id = p_wallet_id;
  ELSIF p_type = 'expense' THEN
    UPDATE wallets SET balance = balance - p_amount, updated_at = NOW() WHERE id = p_wallet_id;
  ELSIF p_type = 'transfer' THEN
    IF p_to_wallet_id IS NULL THEN
      RAISE EXCEPTION 'Transfer memerlukan dompet tujuan';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM wallets WHERE id = p_to_wallet_id AND user_id = p_user_id) THEN
      RAISE EXCEPTION 'Dompet tujuan tidak ditemukan atau bukan milik Anda';
    END IF;
    UPDATE wallets SET balance = balance - p_amount, updated_at = NOW() WHERE id = p_wallet_id;
    UPDATE wallets SET balance = balance + p_amount, updated_at = NOW() WHERE id = p_to_wallet_id;
  END IF;

  RETURN v_tx_id;
END;
$$;

-- RPC: Hapus Transaksi + Kembalikan Saldo (Atomik)
CREATE OR REPLACE FUNCTION delete_transaction_and_revert_wallet(
  p_user_id      UUID,
  p_transaction_id UUID
) RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE
  v_tx transactions%ROWTYPE;
BEGIN
  SELECT * INTO v_tx FROM transactions WHERE id = p_transaction_id AND user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan atau bukan milik Anda';
  END IF;

  -- Kembalikan saldo
  IF v_tx.type = 'income' THEN
    UPDATE wallets SET balance = balance - v_tx.amount, updated_at = NOW() WHERE id = v_tx.wallet_id;
  ELSIF v_tx.type = 'expense' THEN
    UPDATE wallets SET balance = balance + v_tx.amount, updated_at = NOW() WHERE id = v_tx.wallet_id;
  ELSIF v_tx.type = 'transfer' THEN
    UPDATE wallets SET balance = balance + v_tx.amount, updated_at = NOW() WHERE id = v_tx.wallet_id;
    UPDATE wallets SET balance = balance - v_tx.amount, updated_at = NOW() WHERE id = v_tx.to_wallet_id;
  END IF;

  DELETE FROM transactions WHERE id = p_transaction_id;
END;
$$;

-- ============================================================
-- STORAGE BUCKET: receipts
-- ============================================================
-- Jalankan via Supabase Dashboard atau supabase-js storage API:
-- supabase.storage.createBucket('receipts', { public: false })
-- RLS policy (via Dashboard → Storage → Policies):
--   SELECT: (storage.foldername(name))[1] = auth.uid()::text
--   INSERT: (storage.foldername(name))[1] = auth.uid()::text
--   DELETE: (storage.foldername(name))[1] = auth.uid()::text

-- ============================================================
-- SEED: Kategori Transaksi Sistem (user_id NULL)
-- ============================================================

-- UMKM — Pemasukan
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('umkm', 'income', 'Penjualan Produk', 'shopping-bag', 1),
  ('umkm', 'income', 'Jasa/Servis', 'wrench', 2),
  ('umkm', 'income', 'Pelunasan Piutang', 'hand-coins', 3),
  ('umkm', 'income', 'Lainnya (Usaha)', 'plus-circle', 4);

-- UMKM — Pengeluaran
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('umkm', 'expense', 'Bahan Baku', 'package', 1),
  ('umkm', 'expense', 'Biaya Produksi', 'factory', 2),
  ('umkm', 'expense', 'Sewa Tempat', 'building-2', 3),
  ('umkm', 'expense', 'Listrik & Air', 'zap', 4),
  ('umkm', 'expense', 'Gaji Karyawan', 'users', 5),
  ('umkm', 'expense', 'Pemasaran', 'megaphone', 6),
  ('umkm', 'expense', 'Transport', 'truck', 7),
  ('umkm', 'expense', 'Perlengkapan', 'box', 8),
  ('umkm', 'expense', 'Bayar Utang', 'credit-card', 9),
  ('umkm', 'expense', 'Pajak UMKM', 'receipt', 10),
  ('umkm', 'expense', 'Lainnya (Usaha)', 'minus-circle', 11);

-- Pelajar — Pemasukan
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('pelajar', 'income', 'Uang Saku', 'wallet', 1),
  ('pelajar', 'income', 'Kiriman Orang Tua', 'heart-handshake', 2),
  ('pelajar', 'income', 'Beasiswa', 'graduation-cap', 3),
  ('pelajar', 'income', 'Kerja Sampingan', 'briefcase', 4),
  ('pelajar', 'income', 'Pelunasan Utang Teman', 'hand-coins', 5),
  ('pelajar', 'income', 'Lainnya', 'plus-circle', 6);

-- Pelajar — Pengeluaran
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('pelajar', 'expense', 'Makan & Minum', 'utensils', 1),
  ('pelajar', 'expense', 'Kos/Kontrakan', 'home', 2),
  ('pelajar', 'expense', 'Transport', 'bus', 3),
  ('pelajar', 'expense', 'Kuliah (UKT/Biaya)', 'book-open', 4),
  ('pelajar', 'expense', 'Alat Tulis & Fotokopi', 'pen-line', 5),
  ('pelajar', 'expense', 'Langganan Digital', 'smartphone', 6),
  ('pelajar', 'expense', 'Paket Data/WiFi', 'wifi', 7),
  ('pelajar', 'expense', 'Hiburan', 'gamepad-2', 8),
  ('pelajar', 'expense', 'Kesehatan', 'heart-pulse', 9),
  ('pelajar', 'expense', 'Bayar Utang Teman', 'hand-coins', 10),
  ('pelajar', 'expense', 'Lainnya', 'minus-circle', 11);

-- Keluarga — Pemasukan
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('keluarga', 'income', 'Gaji/Penghasilan', 'briefcase', 1),
  ('keluarga', 'income', 'Usaha Sampingan', 'store', 2),
  ('keluarga', 'income', 'Investasi/Dividen', 'trending-up', 3),
  ('keluarga', 'income', 'THR/Bonus', 'gift', 4),
  ('keluarga', 'income', 'Lainnya', 'plus-circle', 5);

-- Keluarga — Pengeluaran
INSERT INTO transaction_categories (app_category, type, name, icon, sort_order) VALUES
  ('keluarga', 'expense', 'Belanja Bulanan', 'shopping-cart', 1),
  ('keluarga', 'expense', 'Makan & Minum', 'utensils', 2),
  ('keluarga', 'expense', 'Pendidikan Anak', 'graduation-cap', 3),
  ('keluarga', 'expense', 'SPP Sekolah', 'school', 4),
  ('keluarga', 'expense', 'Kesehatan', 'heart-pulse', 5),
  ('keluarga', 'expense', 'Listrik & Air', 'zap', 6),
  ('keluarga', 'expense', 'Internet & TV Kabel', 'wifi', 7),
  ('keluarga', 'expense', 'Transport', 'car', 8),
  ('keluarga', 'expense', 'Cicilan/Kredit', 'credit-card', 9),
  ('keluarga', 'expense', 'Asuransi', 'shield', 10),
  ('keluarga', 'expense', 'Tabungan/Investasi', 'piggy-bank', 11),
  ('keluarga', 'expense', 'Dana Darurat', 'alert-triangle', 12),
  ('keluarga', 'expense', 'Hiburan/Liburan', 'map', 13),
  ('keluarga', 'expense', 'Lainnya', 'minus-circle', 14);

-- ============================================================
-- FUNCTION: updated_at auto-trigger
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_user_categories_updated_at BEFORE UPDATE ON user_categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_wallets_updated_at BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_budgets_updated_at BEFORE UPDATE ON budgets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_materials_updated_at BEFORE UPDATE ON materials FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_children_updated_at BEFORE UPDATE ON children FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_reminders_updated_at BEFORE UPDATE ON reminders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
