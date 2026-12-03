# Rencana Implementasi Bot Telegram — SakuKOEH

> Dokumen ini dibuat dari hasil analisis Tahap 0.
> **Tunggu persetujuan sebelum lanjut ke implementasi.**

---

## 1. Temuan Audit

### 1.1 Tech Stack Aktual

| Komponen | Yang Ada di `package.json` | Catatan |
|---|---|---|
| Database | Firebase (client SDK `firebase@13`) | ✅ Sudah migrasi ke Firebase |
| Auth | Firebase Auth (Email + Google) | ✅ |
| Storage | Firebase Storage | ✅ |
| Supabase | `@supabase/ssr`, `@supabase/supabase-js` masih di `dependencies` | ⚠️ Sisa dependensi lama, tidak dipakai di kode |
| Supabase | `.env.example` masih menyebut `NEXT_PUBLIC_SUPABASE_URL` | ⚠️ Perlu dibersihkan |
| `types/database.ts` | Masih berisi tipe Supabase (`Database`, `PostgrestVersion`) | ⚠️ Hanya `AppCategory`, `WalletType`, `TransactionType` yang dipakai |
| firebase-admin | Belum ada | ❌ Perlu ditambah untuk bot |
| grammY | Belum ada | ❌ Perlu ditambah |
| Vercel plan | Belum dikonfirmasi | ❓ **Tanyakan ke user** |

### 1.2 Struktur Firestore Aktual

Semua data user tersimpan di bawah `users/{uid}/`:

```
users/{uid}                        ← profil (full_name, email, active_category)
users/{uid}/categories             ← kategori yang dipilih user (umkm/pelajar/keluarga)
users/{uid}/wallets                ← dompet (name, type, balance, app_category)
users/{uid}/transactions           ← transaksi (type, amount, note, category_id, wallet_id, app_category, transaction_date, receipt_url)
users/{uid}/budgets                ← anggaran (category_name, limit_amount, app_category)
users/{uid}/savings                ← tabungan (name, target_amount, current_amount, app_category, deadline)
users/{uid}/bills                  ← tagihan rutin (name, amount, due_date, is_paid, app_category)
users/{uid}/subscriptions          ← langganan (name, amount, billing_date, app_category)
users/{uid}/children               ← profil anak SPP (name, school_name, grade, spp_amount, spp_due_day)
users/{uid}/materials              ← bahan baku UMKM (name, unit, unit_price, stock_qty)
users/{uid}/products               ← produk UMKM (name, production_cost, target_margin_pct, selling_price)
users/{uid}/receivables_payables   ← utang/piutang UMKM
```

**Koleksi baru yang perlu dibuat untuk bot:**
```
telegram_links/{chatId}            ← {uid, telegramUsername, linkedAt, isActive}
telegram_link_tokens/{tokenHash}   ← {uid, expiresAt, usedAt} — hash SHA-256
telegram_sessions/{chatId}         ← {step, data, expiresAt} — state percakapan multi-langkah
telegram_processed_updates/{id}    ← {expiresAt} — idempoten update_id
```

### 1.3 Fungsi Domain yang Bisa Dipakai Ulang

| File | Status | Catatan |
|---|---|---|
| `lib/firebase/db.ts` | ✅ Server-safe | Pure TS, bisa dipakai dari bot via Admin SDK |
| `lib/finance/format.ts` | ✅ Server-safe | `formatRupiah`, `formatTanggal` — tidak ada DOM dependency |
| `lib/finance/hpp.ts` | ✅ Server-safe | `hitungHpp`, `hitungBep` — pure functions |
| `lib/finance/spp-reminder.ts` | ✅ Server-safe | `hitungSppStatus` — pure function |
| `lib/finance/cost-radar.ts` | ✅ Server-safe | `analyzeCostRadar` — pure function |
| `lib/finance/engine.ts` | ⚠️ Sebagian client-only | `getUnpaidObligationsFromStorage` pakai `localStorage` → tidak bisa dipakai dari bot. Fungsi lain seperti `getJakartaDateParts` aman. |
| `lib/finance/savings.ts` | Perlu cek | Kemungkinan ada localStorage dependency |
| `hooks/useDompetku.ts` | ❌ Client-only | React hook + localStorage — tidak bisa dipakai dari bot |

**Strategi:** Fungsi yang bergantung `localStorage` perlu dibuat versi server-side yang membaca dari Firestore. Kita tidak ubah kode existing, tapi tambah helper baru di `src/lib/telegram/`.

### 1.4 Cara Web Mengakses Data

- **Client SDK** (`firebase/firestore`) dipakai di semua komponen React dan hooks
- **`useDompetku` hook** menyimpan data di localStorage sebagai cache lokal, dan sync ke Firestore via `addTransaction`/`deleteTransaction`
- Tidak ada `onSnapshot` realtime listener — web perlu refresh manual untuk data terbaru
- API routes ada di `src/app/api/` untuk fitur tertentu (food, receipt scan)

---

## 2. Pertanyaan yang Perlu Dijawab Sebelum Lanjut

**Tolong jawab dua pertanyaan ini:**

1. **Vercel Plan:** Hobby atau Pro? Ini menentukan frekuensi cron (Hobby = 1x/hari, Pro = lebih sering).

2. **Username Bot Telegram:** Sudah punya bot (@BotFather)? Kalau sudah, berikan `BOT_TOKEN` dan `BOT_USERNAME`-nya. Kalau belum, saya akan berikan instruksi cara membuat.

---

## 3. Rencana Implementasi

### Tahap 1 — Linking Akun Web ↔ Telegram

**File baru:**
- `src/lib/firebase/admin.ts` — Firebase Admin SDK singleton
- `src/lib/telegram/linking.ts` — generate token, validasi, simpan link
- `src/app/api/telegram/generate-link/route.ts` — endpoint web generate kode
- `src/app/api/telegram/unlink/route.ts` — putuskan koneksi
- `src/components/settings/TelegramConnect.tsx` — UI di halaman Pengaturan

**Perubahan Firestore Rules:** Tambah rules untuk 4 koleksi baru. Akan dijelaskan detail sebelum deploy.

**Perubahan `firestore.indexes.json`:** Tambah index `telegram_links` by `uid`.

---

### Tahap 2 — Webhook Bot & Fitur Dasar

**File baru:**
- `src/app/api/telegram/webhook/route.ts` — entry point webhook (Node.js runtime)
- `src/lib/telegram/bot.ts` — inisialisasi grammY
- `src/lib/telegram/handlers/` — handler per command
- `src/lib/telegram/parser.ts` — parser bahasa natural (25rb, 1,5jt, dll)
- `src/lib/telegram/formatter.ts` — format pesan Rupiah, rekap, tabel
- `src/lib/telegram/session.ts` — state percakapan di Firestore
- `src/lib/telegram/repository.ts` — query Firestore scoped per uid

**Command yang diimplementasi:**
`/start`, `/catat`, `/saldo`, `/hariini`, `/minggu`, `/bulan`, `/riwayat`, `/hapus`, `/anggaran`, `/transfer`, `/mode`, `/bantuan`
+ fitur khusus: `/hpp` (UMKM), Cost Radar (Pelajar), `/spp` (Keluarga)

---

### Tahap 3 — Notifikasi Proaktif (Cron)

**File baru:**
- `src/app/api/cron/daily-summary/route.ts`
- `src/app/api/cron/budget-alert/route.ts`
- `src/app/api/cron/spp-reminder/route.ts`
- `vercel.json` — konfigurasi cron schedule (tergantung jawaban plan)

---

### Tahap 4 — Testing & Cleanup

- Unit test di `__tests__/telegram/`
- Hapus dependensi Supabase dari `package.json`
- Bersihkan `.env.example` dan `types/database.ts`
- Update `README.md`
- `scripts/set-telegram-webhook.ts`

---

## 4. Perubahan Firestore Rules (Draft — Belum Diterapkan)

```
// telegram_links: hanya pemilik yang bisa baca/hapus, server yang create/update
match /telegram_links/{chatId} {
  allow read, delete: if request.auth != null && request.auth.uid == resource.data.uid;
  allow create, update: if false; // hanya via Admin SDK
}

// telegram_link_tokens: semua akses hanya via Admin SDK
match /telegram_link_tokens/{tokenHash} {
  allow read, write: if false;
}

// telegram_sessions: semua akses hanya via Admin SDK
match /telegram_sessions/{chatId} {
  allow read, write: if false;
}

// telegram_processed_updates: semua akses hanya via Admin SDK
match /telegram_processed_updates/{updateId} {
  allow read, write: if false;
}
```

---

## 5. Env Vars Baru yang Diperlukan

```bash
# Telegram
TELEGRAM_BOT_TOKEN=          # dari @BotFather
TELEGRAM_BOT_USERNAME=       # username bot tanpa @
TELEGRAM_WEBHOOK_SECRET=     # string acak untuk verifikasi header

# Firebase Admin (server-side only)
FIREBASE_PROJECT_ID=         # sama dengan NEXT_PUBLIC_FIREBASE_PROJECT_ID
FIREBASE_CLIENT_EMAIL=       # dari service account JSON
FIREBASE_PRIVATE_KEY=        # dari service account JSON (dengan \\n literal)

# Cron
CRON_SECRET=                 # string acak untuk proteksi endpoint cron
```

---

**Semua perubahan di atas menunggu persetujuan Anda. Jawab dua pertanyaan di bagian 2, lalu saya mulai Tahap 1.**
