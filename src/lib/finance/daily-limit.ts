import { getJakartaDateParts } from './engine';

/**
 * Batas Pengeluaran Harian Adaptif — sakuKOEH
 *
 * Dana Fleksibel = Saldo Aktual - Kewajiban Belum Dibayar - Alokasi Tabungan
 * Batas Harian = Dana Fleksibel ÷ Sisa Hari sampai kiriman/pemasukan berikutnya
 */

export interface DailyLimitInput {
  sisaUang: number;                  // Saldo aktual saat ini (Rupiah)
  tanggalKiriman: number;            // Tanggal pemasukan berikutnya (1–31)
  kewajibanBelumDibayar?: number;    // Tagihan/SPP/utang wajib yang belum dibayar
  alokasiTabungan?: number;          // Alokasi tabungan yang disisihkan
  pengeluaranAktual?: number;        // Pengeluaran aktual periode berjalan
  today?: Date;                      // Opsional, default: waktu Asia/Jakarta
}

export interface DailyLimitResult {
  batasHarian: number;               // Rupiah per hari (tidak pernah negatif)
  sisaHari: number;                  // Sisa hari sampai kiriman
  sisaUang: number;                  // Input sisaUang
  danaFleksibel: number;             // Sisa uang setelah dikurangi kewajiban & tabungan
  kewajibanBelumDibayar: number;
  alokasiTabungan: number;
  status: 'aman' | 'hati-hati' | 'kritis';
  statusLabel: 'Aman' | 'Waspada' | 'Kritis';
  pesanStatus: string;
}

export function hitungBatasHarian(input: DailyLimitInput): DailyLimitResult {
  let todayDate: number;
  let thisMonth: number;
  let thisYear: number;

  if (input.today) {
    todayDate = input.today.getDate();
    thisMonth = input.today.getMonth();
    thisYear = input.today.getFullYear();
  } else {
    const jakarta = getJakartaDateParts();
    todayDate = jakarta.day;
    thisMonth = jakarta.month - 1;
    thisYear = jakarta.year;
  }

  let tanggalKirimanBerikutnya: Date;
  if (input.tanggalKiriman > todayDate) {
    tanggalKirimanBerikutnya = new Date(thisYear, thisMonth, input.tanggalKiriman);
  } else {
    tanggalKirimanBerikutnya = new Date(thisYear, thisMonth + 1, input.tanggalKiriman);
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const startOfToday = new Date(thisYear, thisMonth, todayDate);
  const sisaHari = Math.max(
    1,
    Math.ceil((tanggalKirimanBerikutnya.getTime() - startOfToday.getTime()) / msPerDay),
  );

  const kewajibanBelumDibayar = Math.max(0, input.kewajibanBelumDibayar ?? 0);
  const alokasiTabungan = Math.max(0, input.alokasiTabungan ?? 0);
  const rawSisa = Math.max(0, input.sisaUang);
  const danaFleksibel = Math.max(0, rawSisa - kewajibanBelumDibayar - alokasiTabungan);

  const batasHarian = danaFleksibel <= 0 ? 0 : Math.floor(danaFleksibel / sisaHari);

  let status: DailyLimitResult['status'];
  let statusLabel: DailyLimitResult['statusLabel'];
  let pesanStatus: string;

  if (batasHarian <= 0) {
    status = 'kritis';
    statusLabel = 'Kritis';
    pesanStatus =
      kewajibanBelumDibayar > 0
        ? 'Dana fleksibel habis setelah menyisihkan kewajiban wajib. Hindari pengeluaran non-esensial!'
        : 'Dana tersedia sudah habis! Batas harian Rp 0.';
  } else if (sisaHari <= 3 || batasHarian < 20_000) {
    status = 'kritis';
    statusLabel = 'Kritis';
    pesanStatus = `Sisa ${sisaHari} hari, batas harian sangat tipis. Pengeluaran berpotensi menghabiskan anggaran sebelum periode berakhir.`;
  } else if (batasHarian < 50_000) {
    status = 'hati-hati';
    statusLabel = 'Waspada';
    pesanStatus = `Pengeluaran mulai mendekati batas. Prioritaskan kebutuhan pokok agar cukup ${sisaHari} hari.`;
  } else {
    status = 'aman';
    statusLabel = 'Aman';
    pesanStatus = `Keuangan aman untuk ${sisaHari} hari ke depan sesuai rencana.`;
  }

  return {
    batasHarian,
    sisaHari,
    sisaUang: rawSisa,
    danaFleksibel,
    kewajibanBelumDibayar,
    alokasiTabungan,
    status,
    statusLabel,
    pesanStatus,
  };
}
