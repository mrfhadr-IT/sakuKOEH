import { z } from 'zod';

// ── Zod Schemas ──────────────────────────────────────────────

export const AppCategorySchema = z.enum(['umkm', 'pelajar', 'keluarga']);
export const WalletTypeSchema = z.enum(['cash', 'bank', 'ewallet']);
export const TransactionTypeSchema = z.enum(['income', 'expense', 'transfer']);

// Onboarding
export const OnboardingUmkmSchema = z.object({
  business_type: z.string().min(2, 'Isi jenis usaha'),
  monthly_revenue_estimate: z.coerce.number().min(0, 'Masukkan estimasi omzet'),
  product_count: z.coerce.number().min(0).max(9999),
});

export const OnboardingPelajarSchema = z.object({
  monthly_allowance: z.coerce.number().min(1, 'Masukkan uang saku bulanan'),
  boarding_cost: z.coerce.number().min(0),
  savings_target: z.coerce.number().min(0),
  allowance_day: z.coerce.number().min(1).max(31, 'Tanggal tidak valid'),
});

export const OnboardingKeluargaSchema = z.object({
  member_count: z.coerce.number().min(1).max(20),
  monthly_income: z.coerce.number().min(1, 'Masukkan penghasilan bulanan'),
  children_count: z.coerce.number().min(0).max(20),
  school_cost: z.coerce.number().min(0),
});

// Transaksi
export const TransactionSchema = z.object({
  wallet_id: z.string().uuid('Pilih dompet'),
  to_wallet_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid('Pilih kategori').nullable().optional(),
  type: TransactionTypeSchema,
  amount: z.coerce.number().min(1, 'Nominal harus lebih dari 0'),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid'),
  note: z.string().max(500, 'Catatan terlalu panjang').nullable().optional(),
});

// Dompet
export const WalletSchema = z.object({
  name: z.string().min(1, 'Nama dompet wajib diisi').max(50),
  type: WalletTypeSchema,
  balance: z.coerce.number().min(0, 'Saldo awal tidak boleh negatif'),
});

// Anggaran
export const BudgetSchema = z.object({
  category_id: z.string().uuid('Pilih kategori'),
  month_year: z.string().regex(/^\d{4}-\d{2}$/, 'Format bulan-tahun tidak valid'),
  limit_amount: z.coerce.number().min(1, 'Batas anggaran harus lebih dari 0'),
  alert_threshold_pct: z.coerce.number().min(1).max(100).default(80),
});

// UMKM — Bahan Baku
export const MaterialSchema = z.object({
  name: z.string().min(1, 'Nama bahan wajib diisi').max(100),
  unit: z.string().min(1, 'Satuan wajib diisi').max(20),
  unit_price: z.coerce.number().min(0),
  stock_qty: z.coerce.number().min(0),
});

// UMKM — Produk
export const ProductSchema = z.object({
  name: z.string().min(1, 'Nama produk wajib diisi').max(100),
  sku: z.string().max(50).nullable().optional(),
  production_cost: z.coerce.number().min(0),
  target_margin_pct: z.coerce.number().min(0).max(99),
  selling_price: z.coerce.number().min(0).nullable().optional(),
});

// Keluarga — Profil Anak
export const ChildSchema = z.object({
  name: z.string().min(1, 'Nama anak wajib diisi').max(100),
  school_name: z.string().max(100).nullable().optional(),
  grade: z.string().max(50).nullable().optional(),
  spp_amount: z.coerce.number().min(0),
  spp_due_day: z.coerce.number().min(1).max(28, 'Tanggal jatuh tempo maksimal 28'),
});

// Auth
export const LoginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
});

export const RegisterSchema = z.object({
  full_name: z.string().min(2, 'Nama minimal 2 karakter').max(100),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
  confirm_password: z.string(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi kata sandi tidak cocok',
  path: ['confirm_password'],
});

export type OnboardingUmkm = z.infer<typeof OnboardingUmkmSchema>;
export type OnboardingPelajar = z.infer<typeof OnboardingPelajarSchema>;
export type OnboardingKeluarga = z.infer<typeof OnboardingKeluargaSchema>;
export type TransactionFormData = z.infer<typeof TransactionSchema>;
export type WalletFormData = z.infer<typeof WalletSchema>;
export type BudgetFormData = z.infer<typeof BudgetSchema>;
export type MaterialFormData = z.infer<typeof MaterialSchema>;
export type ProductFormData = z.infer<typeof ProductSchema>;
export type ChildFormData = z.infer<typeof ChildSchema>;
export type LoginFormData = z.infer<typeof LoginSchema>;
export type RegisterFormData = z.infer<typeof RegisterSchema>;
