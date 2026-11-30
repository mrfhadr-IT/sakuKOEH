/**
 * Format angka ke format Rupiah Indonesia.
 * Contoh: 1250000 → "Rp 1.250.000"
 */
export function formatRupiah(amount: number, withSymbol = true): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'decimal',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return withSymbol ? `Rp ${formatted}` : formatted;
}

export const formatCurrency = formatRupiah;

/**
 * Parse string Rupiah ke angka.
 * Contoh: "Rp 1.250.000" → 1250000
 */
export function parseRupiah(value: string): number {
  const cleaned = value.replace(/[^0-9]/g, '');
  return parseInt(cleaned, 10) || 0;
}

/**
 * Format tanggal ke format Indonesia.
 * Contoh: new Date('2024-01-15') → "15 Januari 2024"
 */
export function formatTanggal(date: Date | string, format: 'short' | 'long' | 'month-year' = 'long'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '-';

  if (format === 'month-year') {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
  }
  if (format === 'short') {
    return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  }
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

/**
 * Mendapatkan string bulan-tahun format 'YYYY-MM' dari Date.
 */
export function getBulanTahun(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Menghitung selisih hari antara dua tanggal.
 * Positif jika target di masa depan.
 */
export function selisihHari(dari: Date, ke: Date): number {
  const ms = ke.getTime() - dari.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}
