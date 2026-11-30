# Catatan Asumsi — SakuKita

> File ini mencatat semua keputusan yang sengaja dibuat tanpa meminta konfirmasi pengguna karena dianggap pilihan paling sederhana atau paling umum. Jika ada yang perlu diubah, buka isu atau diskusi di PR.

---

## Produk

| # | Asumsi | Alasan |
|---|--------|--------|
| A1 | Nama aplikasi adalah **SakuKita** | Ramah, netral, cocok untuk semua kategori |
| A2 | Satu akun dapat memiliki **lebih dari satu kategori** (mis. UMKM + Pelajar) | Sesuai spesifikasi; kategori aktif dipilih dari header |
| A3 | Data transaksi, dompet, dan anggaran **dipisahkan per kategori aktif** via kolom `app_category` | Memenuhi kebutuhan pemisahan uang usaha vs pribadi di akun yang sama |
| A4 | Mata uang hanya **Rupiah (IDR)** dalam Fase 1–3 | Fokus target pengguna domestik; multi-currency tidak masuk scope |
| A5 | Saldo dompet disimpan sebagai `bigint` (sen dibulatkan ke angka bulat Rupiah) | Menghindari floating-point; Rupiah tidak memiliki sen di praktik sehari-hari |

## UX & Desain

| # | Asumsi | Alasan |
|---|--------|--------|
| B1 | Tema **mode terang** sebagai default; mode gelap diimplementasikan di Fase 2 (opsional) | Kompleksitas desain minimal di Fase 1 |
| B2 | Aksen warna per kategori: UMKM = Emerald `#059669`, Pelajar = Indigo `#4F46E5`, Keluarga = Amber `#D97706` | Membedakan mode secara visual tanpa perubahan layout |
| B3 | Font utama: **Plus Jakarta Sans** (Google Fonts); fallback: system-ui | Modern, Latin-friendly, cocok untuk angka Rupiah |
| B4 | Mobile-first breakpoint: `sm: 640px`, `md: 768px`, `lg: 1024px` (default Tailwind) | Sebagian besar pengguna mengakses via ponsel |

## Teknis

| # | Asumsi | Alasan |
|---|--------|--------|
| C1 | Menggunakan **Next.js 15 App Router** dengan Server Actions untuk mutasi data | Menghindari Route Handler tambahan untuk CRUD sederhana |
| C2 | Unit test menggunakan **Vitest** (bukan Jest) | Lebih cepat, konfigurasi minimal untuk proyek Vite/Next.js |
| C3 | Supabase Auth menggunakan **PKCE flow** (default Next.js @supabase/ssr) | Aman untuk aplikasi web, direkomendasikan Supabase |
| C4 | Foto struk diunggah ke bucket Supabase Storage `receipts` dengan nama file `{user_id}/{uuid}.{ext}` | Memastikan isolasi data antar pengguna di level storage |
| C5 | Fungsi RPC Postgres `create_transaction_and_update_wallet` dijalankan sebagai `SECURITY INVOKER` | RLS tetap berlaku; tidak ada privilege escalation |
| C6 | Seed data `transaction_categories` (mis. "Makan", "Transport") dibuat via SQL langsung di migration file | Kategori sistem (user_id NULL) dibagikan ke semua pengguna |

## Fitur Cost Radar (Pelajar)

| # | Asumsi | Alasan |
|---|--------|--------|
| D1 | Threshold lonjakan kategori: > **30%** di atas rata-rata bulan sebelumnya | Angka sederhana yang bisa dikonfigurasi di versi berikutnya |
| D2 | Threshold transaksi kecil berulang: >= **4 transaksi** bernilai <= **Rp 25.000** dalam kategori yang sama selama 7 hari terakhir | Rule deterministik, tidak memerlukan ML |

## Fase Berikutnya (Deferral)

| Fitur | Ditunda ke |
|-------|-----------|
| Mode gelap | Fase 2 |
| Notifikasi push / email | Fase 3 |
| Multi-pengguna keluarga (shared group) | Fase 3 |
| Ekspor PDF/Excel | Fase 2 |
| PWA offline | Fase 3 |
| Rekomendasi resep | Fase 3 |
| Split bill | Fase 3 |
