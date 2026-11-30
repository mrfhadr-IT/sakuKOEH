import { formatRupiah } from './format';

/**
 * Cost Radar & Smart Financial Insight — sakuKOEH
 *
 * Mendeteksi pola pengeluaran dan menghasilkan insight cerdas beserta:
 * - Kondisi yang ditemukan
 * - Data yang menjadi dasar
 * - Dampak terhadap anggaran
 * - Saran tindakan yang dapat dilakukan
 */

export interface TransactionForRadar {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;        // Rupiah
  transactionDate: string; // ISO date string 'YYYY-MM-DD'
}

export interface CategoryBudgetInfo {
  id: string;
  name: string;
  budget: number;
}

export interface CostRadarOptions {
  categories?: CategoryBudgetInfo[];
  periodProgress?: number; // 0.0 - 1.0
  totalBudget?: number;
}

export interface RadarSignal {
  type: 'spike' | 'leak' | 'early-burn' | 'unused-category' | 'savings-win';
  categoryId: string;
  categoryName: string;
  message: string;
  severity: 'info' | 'warning' | 'danger';
  kondisi: string;
  dataDasar: string;
  dampak: string;
  saranTindakan: string;
  details: {
    thisMonth?: number;
    lastMonthAvg?: number;
    pctOfTotal?: number;
    transactionCount?: number;
    totalAmount?: number;
  };
}

const SPIKE_VS_LAST_MONTH_PCT = 30;
const SPIKE_PCT_OF_TOTAL = 40;
const LEAK_MAX_AMOUNT = 25_000;
const LEAK_MIN_COUNT = 4;

export function analyzeCostRadar(
  thisMonthTx: TransactionForRadar[],
  lastMonthTx: TransactionForRadar[],
  options?: CostRadarOptions,
): RadarSignal[] {
  const signals: RadarSignal[] = [];
  const today = new Date();

  const thisMonthByCategory = groupByCategory(thisMonthTx);
  const lastMonthByCategory = groupByCategory(lastMonthTx);
  const totalThisMonth = thisMonthTx.reduce((s, t) => s + t.amount, 0);
  const totalLastMonth = lastMonthTx.reduce((s, t) => s + t.amount, 0);

  // ── 1. Lonjakan Kategori ──
  for (const [catId, thisData] of Object.entries(thisMonthByCategory)) {
    const lastTotal = lastMonthByCategory[catId]?.total ?? 0;
    const pctOfTotal = totalThisMonth > 0 ? (thisData.total / totalThisMonth) * 100 : 0;

    if (lastTotal > 0) {
      const changePct = ((thisData.total - lastTotal) / lastTotal) * 100;
      if (changePct > SPIKE_VS_LAST_MONTH_PCT) {
        signals.push({
          type: 'spike',
          categoryId: catId,
          categoryName: thisData.categoryName,
          severity: changePct > 60 ? 'danger' : 'warning',
          message: `Pengeluaran "${thisData.categoryName}" naik ${changePct.toFixed(0)}% dibanding bulan lalu`,
          kondisi: `Pengeluaran "${thisData.categoryName}" melonjak ${changePct.toFixed(0)}%.`,
          dataDasar: `Periode ini ${formatRupiah(thisData.total)} vs periode lalu ${formatRupiah(lastTotal)}.`,
          dampak: `Menyerap ${pctOfTotal.toFixed(0)}% dari total pengeluaran dan menekan sisa dana harian.`,
          saranTindakan: `Tetapkan batas mingguan untuk "${thisData.categoryName}" atau kurangi frekuensi transaksi non-pokok.`,
          details: {
            thisMonth: thisData.total,
            lastMonthAvg: lastTotal,
            pctOfTotal,
          },
        });
      }
    } else if (pctOfTotal > SPIKE_PCT_OF_TOTAL) {
      signals.push({
        type: 'spike',
        categoryId: catId,
        categoryName: thisData.categoryName,
        severity: pctOfTotal > 60 ? 'danger' : 'warning',
        message: `"${thisData.categoryName}" menyedot ${pctOfTotal.toFixed(0)}% dari total pengeluaran bulan ini`,
        kondisi: `Dominasi pengeluaran pada kategori "${thisData.categoryName}".`,
        dataDasar: `${formatRupiah(thisData.total)} dari total pengeluaran ${formatRupiah(totalThisMonth)} (${pctOfTotal.toFixed(0)}%).`,
        dampak: 'Ketidakseimbangan pos anggaran dapat mengurangi dana untuk kebutuhan lain.',
        saranTindakan: `Tinjau ulang rincian transaksi "${thisData.categoryName}" dan sesuaikan batas kategorinya.`,
        details: { thisMonth: thisData.total, pctOfTotal },
      });
    }
  }

  // ── 2. Kebocoran Kecil Berulang (7 hari terakhir) ──
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  const recentSmall = thisMonthTx.filter(
    (t) => t.amount <= LEAK_MAX_AMOUNT && new Date(t.transactionDate) >= sevenDaysAgo,
  );
  const recentByCategory = groupByCategory(recentSmall);

  for (const [catId, data] of Object.entries(recentByCategory)) {
    if (data.count >= LEAK_MIN_COUNT) {
      signals.push({
        type: 'leak',
        categoryId: catId,
        categoryName: data.categoryName,
        severity: data.count >= 7 ? 'danger' : 'warning',
        message: `Ada ${data.count}x pengeluaran kecil (≤ Rp 25.000) di "${data.categoryName}" dalam 7 hari terakhir`,
        kondisi: `Terdeteksi kebocoran kecil berulang pada "${data.categoryName}".`,
        dataDasar: `${data.count} transaksi kecil dengan total ${formatRupiah(data.total)} dalam 7 hari terakhir.`,
        dampak: 'Nominal kecil yang sering berulang menggerus batas harian tanpa terasa.',
        saranTindakan: `Batasi jajan/pembelian kecil maksimal 2x seminggu atau gabungkan dalam 1x belanja.`,
        details: {
          transactionCount: data.count,
          totalAmount: data.total,
        },
      });
    }
  }

  // ── 3. Pengeluaran Terlalu Cepat di Awal Periode ──
  if (
    options?.totalBudget &&
    options.totalBudget > 0 &&
    typeof options.periodProgress === 'number' &&
    options.periodProgress <= 0.35 &&
    totalThisMonth / options.totalBudget >= 0.5
  ) {
    const usedPct = Math.round((totalThisMonth / options.totalBudget) * 100);
    signals.push({
      type: 'early-burn',
      categoryId: 'all',
      categoryName: 'Anggaran Keseluruhan',
      severity: 'danger',
      message: `${usedPct}% anggaran sudah terpakai di ${Math.round(options.periodProgress * 100)}% awal periode`,
      kondisi: 'Pemakaian anggaran di awal periode terlalu cepat.',
      dataDasar: `Terpakai ${formatRupiah(totalThisMonth)} dari total anggaran ${formatRupiah(options.totalBudget)}.`,
      dampak: 'Berisiko mengalami defisit sebelum akhir periode.',
      saranTindakan: 'Ikuti batas pengeluaran harian adaptif dan tunda pembelian keinginan hingga pertengahan periode.',
      details: { thisMonth: totalThisMonth },
    });
  }

  // ── 4. Kategori Jarang Digunakan (punya budget tapi 0 transaksi) ──
  if (options?.categories && thisMonthTx.length >= 3) {
    const unused = options.categories.find(
      (c) => c.budget >= 100_000 && !thisMonthByCategory[c.id]
    );
    if (unused) {
      signals.push({
        type: 'unused-category',
        categoryId: unused.id,
        categoryName: unused.name,
        severity: 'info',
        message: `Kategori "${unused.name}" belum terpakai bulan ini (alokasi ${formatRupiah(unused.budget)})`,
        kondisi: `Alokasi anggaran "${unused.name}" belum digunakan.`,
        dataDasar: `Anggaran tersedia ${formatRupiah(unused.budget)} dengan 0 transaksi tercatat.`,
        dampak: 'Dana menganggur dapat dialihkan sementara jika ada kategori lain yang menipis.',
        saranTindakan: `Pertimbangkan memindahkan sebagian anggaran "${unused.name}" ke tabungan atau kategori prioritas.`,
        details: { thisMonth: 0 },
      });
    }
  }

  // ── 5. Berhasil Menghemat dibanding Periode Sebelumnya ──
  if (totalLastMonth > 0 && totalThisMonth > 0 && totalThisMonth < totalLastMonth * 0.85) {
    const saved = totalLastMonth - totalThisMonth;
    const savedPct = Math.round((saved / totalLastMonth) * 100);
    signals.push({
      type: 'savings-win',
      categoryId: 'all',
      categoryName: 'Penghematan Periode',
      severity: 'info',
      message: `Anda berhasil menghemat ${formatRupiah(saved)} (${savedPct}%) dibanding periode lalu`,
      kondisi: 'Pengeluaran lebih hemat dibanding periode sebelumnya.',
      dataDasar: `Periode ini ${formatRupiah(totalThisMonth)} vs periode lalu ${formatRupiah(totalLastMonth)}.`,
      dampak: 'Meningkatkan ruang dana fleksibel dan mempercepat pencapaian target tabungan.',
      saranTindakan: `Sisihkan ${formatRupiah(Math.round(saved * 0.5))} dari hasil penghematan ke target tabungan Anda.`,
      details: { thisMonth: totalThisMonth, lastMonthAvg: totalLastMonth },
    });
  }

  const order: Record<RadarSignal['severity'], number> = { danger: 0, warning: 1, info: 2 };
  return signals.sort((a, b) => {
    if (a.severity !== b.severity) return order[a.severity] - order[b.severity];
    return (b.details.thisMonth ?? b.details.totalAmount ?? 0)
         - (a.details.thisMonth ?? a.details.totalAmount ?? 0);
  });
}

function groupByCategory(txs: TransactionForRadar[]): Record<string, { categoryName: string; total: number; count: number }> {
  return txs.reduce((acc, t) => {
    if (!acc[t.categoryId]) {
      acc[t.categoryId] = { categoryName: t.categoryName, total: 0, count: 0 };
    }
    acc[t.categoryId].total += t.amount;
    acc[t.categoryId].count += 1;
    return acc;
  }, {} as Record<string, { categoryName: string; total: number; count: number }>);
}
