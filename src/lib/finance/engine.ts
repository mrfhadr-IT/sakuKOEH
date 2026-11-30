import type { AppCategory } from '@/types/database';
import type { Category, Target, Transaction } from '@/hooks/useDompetku';

export const JAKARTA_TIMEZONE = 'Asia/Jakarta';

export interface JakartaDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  daysInMonth: number;
}

/**
 * Mengambil tanggal saat ini dalam zona waktu Asia/Jakarta.
 */
export function getJakartaDateParts(referenceDate: Date = new Date()): JakartaDateParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateKey = formatter.format(referenceDate); // YYYY-MM-DD
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const daysInMonth = new Date(year, month, 0).getDate();

  return {
    year,
    month,
    day,
    dateKey,
    monthKey: `${yStr}-${mStr}`,
    daysInMonth,
  };
}

/**
 * Mengambil total kewajiban wajib yang belum dibayar dari penyimpanan mode aktif.
 */
export function getUnpaidObligationsFromStorage(category: AppCategory): number {
  if (typeof window === 'undefined') return 0;
  try {
    if (category === 'keluarga') {
      let total = 0;
      const sppRaw = localStorage.getItem('sakukita.keluarga.spp');
      if (sppRaw) {
        const parsed = JSON.parse(sppRaw);
        const children: { childId: string; sppAmount: number }[] = Array.isArray(parsed.children) ? parsed.children : [];
        const paid = new Set<string>(Array.isArray(parsed.paidChildIds) ? parsed.paidChildIds : []);
        total += children.filter((c) => !paid.has(c.childId)).reduce((s, c) => s + (Number(c.sppAmount) || 0), 0);
      }
      const billsRaw = localStorage.getItem('sakukita.keluarga.bills');
      if (billsRaw) {
        const bills: { amount: number; paid: boolean }[] = JSON.parse(billsRaw);
        if (Array.isArray(bills)) {
          total += bills.filter((b) => !b.paid).reduce((s, b) => s + (Number(b.amount) || 0), 0);
        }
      }
      return total;
    }

    if (category === 'umkm') {
      const debtsRaw = localStorage.getItem('sakukita.umkm.debts');
      if (debtsRaw) {
        const debts: { type: string; amount: number; paid: boolean }[] = JSON.parse(debtsRaw);
        if (Array.isArray(debts)) {
          return debts
            .filter((d) => d.type === 'utang' && !d.paid)
            .reduce((s, d) => s + (Number(d.amount) || 0), 0);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

export interface FinancialSnapshotInput {
  saldoAwal: number;
  tx: Transaction[];
  cats: Category[];
  targets: Target[];
  kewajibanBelumDibayar?: number;
  alokasiTabunganManual?: number;
  nextIncomeDay?: number; // 1-28
  referenceDate?: Date;
}

export interface FinancialSnapshot {
  monthKey: string;
  dateKey: string;
  saldoAwal: number;
  totalPendapatan: number;
  totalPengeluaran: number;
  saldoAktual: number; // Saldo Awal + Total Pemasukan - Total Pengeluaran
  totalAnggaran: number;
  danaDialokasikan: number;
  danaBelumDialokasikan: number;
  targetTabunganTotal: number;
  alokasiTabungan: number;
  kewajibanBelumDibayar: number;
  danaFleksibel: number; // Dana Tersedia - Kewajiban - Alokasi Tabungan
  sisaHari: number;
  hariBerjalan: number;
  totalHariPeriode: number;
  batasHarian: number;
  pengeluaranHariIni: number;
  rataRataHarian: number;
  prediksiSisaAkhirPeriode: number;
  statusKondisi: 'aman' | 'waspada' | 'kritis';
}

export function computeFinancialSnapshot(input: FinancialSnapshotInput): FinancialSnapshot {
  const parts = getJakartaDateParts(input.referenceDate);
  const monthTx = input.tx.filter((t) => t.d.startsWith(parts.monthKey));

  const totalPendapatan = monthTx.filter((t) => t.type === 'in').reduce((s, t) => s + t.a, 0);
  const totalPengeluaran = monthTx.filter((t) => t.type !== 'in').reduce((s, t) => s + t.a, 0);
  const pengeluaranHariIni = monthTx
    .filter((t) => t.type !== 'in' && t.d === parts.dateKey)
    .reduce((s, t) => s + t.a, 0);

  const saldoAwal = Math.max(0, input.saldoAwal);
  const rawSaldoAktual = saldoAwal + totalPendapatan - totalPengeluaran;
  const saldoAktual = Math.max(0, rawSaldoAktual);

  const totalAnggaran = input.cats.reduce((s, c) => s + Math.max(0, c.b), 0);
  const danaDialokasikan = totalAnggaran;
  const danaBelumDialokasikan = saldoAktual - totalAnggaran;

  const targetTabunganTotal = input.targets.reduce((s, t) => s + Math.max(0, t.t - t.v), 0);
  const alokasiTabungan = Math.max(0, input.alokasiTabunganManual ?? 0);
  const kewajibanBelumDibayar = Math.max(0, input.kewajibanBelumDibayar ?? 0);

  const danaFleksibel = Math.max(0, saldoAktual - kewajibanBelumDibayar - alokasiTabungan);

  // Hitung sisa hari dalam periode menuju nextIncomeDay (atau akhir bulan jika tidak diset)
  const totalHariPeriode = parts.daysInMonth;
  let sisaHari: number;
  let hariBerjalan: number;

  if (input.nextIncomeDay && input.nextIncomeDay >= 1 && input.nextIncomeDay <= 28) {
    const startOfToday = new Date(parts.year, parts.month - 1, parts.day);
    const nextDate =
      input.nextIncomeDay > parts.day
        ? new Date(parts.year, parts.month - 1, input.nextIncomeDay)
        : new Date(parts.year, parts.month, input.nextIncomeDay);
    sisaHari = Math.max(1, Math.ceil((nextDate.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)));
    hariBerjalan = Math.max(1, totalHariPeriode - sisaHari + 1);
  } else {
    sisaHari = Math.max(1, totalHariPeriode - parts.day + 1);
    hariBerjalan = Math.max(1, parts.day);
  }

  const batasHarian = danaFleksibel <= 0 ? 0 : Math.floor(danaFleksibel / sisaHari);
  const rataRataHarian = hariBerjalan > 0 ? Math.round(totalPengeluaran / hariBerjalan) : 0;
  const prediksiSisaAkhirPeriode = Math.round(danaFleksibel - rataRataHarian * sisaHari);

  let statusKondisi: FinancialSnapshot['statusKondisi'] = 'aman';
  if (danaFleksibel <= 0 || prediksiSisaAkhirPeriode < 0 || batasHarian < 20_000) {
    statusKondisi = 'kritis';
  } else if (batasHarian < 50_000 || (totalAnggaran > 0 && totalPengeluaran / totalAnggaran >= 0.75)) {
    statusKondisi = 'waspada';
  }

  return {
    monthKey: parts.monthKey,
    dateKey: parts.dateKey,
    saldoAwal,
    totalPendapatan,
    totalPengeluaran,
    saldoAktual,
    totalAnggaran,
    danaDialokasikan,
    danaBelumDialokasikan,
    targetTabunganTotal,
    alokasiTabungan,
    kewajibanBelumDibayar,
    danaFleksibel,
    sisaHari,
    hariBerjalan,
    totalHariPeriode,
    batasHarian,
    pengeluaranHariIni,
    rataRataHarian,
    prediksiSisaAkhirPeriode,
    statusKondisi,
  };
}
