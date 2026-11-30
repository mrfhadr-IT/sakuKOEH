/**
 * Smart Saving Advisor Engine — sakuKOEH (Phase 3)
 *
 * Mencakup:
 * - Goal Feasibility Analysis (analisis kelayakan & kesenjangan dana)
 * - Personalized Risk Profiling (6 pertanyaan interaktif)
 * - Evidence-Based Investment Recommendation Engine (7 instrumen + sumber resmi OJK/Kemenkeu/BEI/DJPPR/KSEI)
 * - Investment Simulation Engine (Future Value setoran berkala + modal awal, 3 skenario)
 * - Goal Gap Solutions (Solusi A–E)
 */

export type GoalPriority = 'tinggi' | 'sedang' | 'rendah';
export type GoalFlexibility = 'ketat' | 'fleksibel';
export type RiskProfile = 'konservatif' | 'moderat' | 'agresif';
export type FeasibilityStatus = 'realistis' | 'perlu-penyesuaian' | 'tidak-realistis';

export interface GoalInput {
  name: string;
  targetAmount: number;
  collectedAmount: number;
  monthlySaving: number;
  months: number;
  startDate: string;
  priority: GoalPriority;
  flexibility: GoalFlexibility;
  riskProfile?: RiskProfile;
  needsFastLiquidity?: boolean;
}

export interface GoalFeasibilityResult {
  totalSetoran: number;
  kesenjanganDana: number;
  kebutuhanSetoranTanpaInvestasi: number;
  persentaseProgres: number;
  status: FeasibilityStatus;
  statusLabel: string;
  penjelasanPenyebab: string;
  alternatifSingkat: string[];
}

export function analyzeGoalFeasibility(input: GoalInput): GoalFeasibilityResult {
  const target = Math.max(0, Math.round(input.targetAmount));
  const collected = Math.max(0, Math.round(input.collectedAmount));
  const monthly = Math.max(0, Math.round(input.monthlySaving));
  const months = Math.max(1, Math.round(input.months));

  const totalSetoran = monthly * months;
  const sisaTarget = Math.max(0, target - collected);
  const kesenjanganDana = Math.max(0, sisaTarget - totalSetoran);
  const kebutuhanSetoranTanpaInvestasi = Math.ceil(sisaTarget / months);
  const persentaseProgres = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 100;

  let status: FeasibilityStatus = 'realistis';
  let statusLabel = 'Target Realistis';
  let penjelasanPenyebab = `Dengan setoran ${monthly.toLocaleString('id-ID')}/bulan selama ${months} bulan, total setoran (${totalSetoran.toLocaleString('id-ID')}) mencukupi sisa target Anda.`;
  const alternatifSingkat: string[] = [];

  if (kesenjanganDana > 0) {
    const gapRatio = sisaTarget > 0 ? kesenjanganDana / sisaTarget : 0;
    if (gapRatio > 0.3 || monthly === 0) {
      status = 'tidak-realistis';
      statusLabel = 'Target Tidak Realistis dengan Kemampuan Saat Ini';
      penjelasanPenyebab = `Total setoran rutin selama ${months} bulan hanya menghasilkan Rp ${totalSetoran.toLocaleString('id-ID')}, sehingga masih terdapat kekurangan dana sebesar Rp ${kesenjanganDana.toLocaleString('id-ID')} (${Math.round(gapRatio * 100)}% dari sisa target). Investasi saja tidak realistis untuk menutup kesenjangan sebesar ini tanpa penyesuaian setoran atau jangka waktu.`;
      alternatifSingkat.push(
        `Naikkan setoran menjadi Rp ${kebutuhanSetoranTanpaInvestasi.toLocaleString('id-ID')}/bulan`,
        'Perpanjang jangka waktu pencapaian target',
        'Kombinasikan kenaikan setoran dengan instrumen investasi yang sesuai profil risiko'
      );
    } else {
      status = 'perlu-penyesuaian';
      statusLabel = 'Target Perlu Penyesuaian';
      penjelasanPenyebab = `Setoran rutin saat ini masih menyisakan kekurangan Rp ${kesenjanganDana.toLocaleString('id-ID')} menjelang akhir periode.`;
      alternatifSingkat.push(
        `Tambah setoran Rp ${Math.ceil(kesenjanganDana / months).toLocaleString('id-ID')}/bulan`,
        'Pertimbangkan instrumen investasi rendah-menengah sesuai jangka waktu'
      );
    }
  }

  return {
    totalSetoran,
    kesenjanganDana,
    kebutuhanSetoranTanpaInvestasi,
    persentaseProgres,
    status,
    statusLabel,
    penjelasanPenyebab,
    alternatifSingkat,
  };
}

// ── 4. PERSONALIZED RISK PROFILING ──

export interface RiskProfileAnswers {
  dropResponse?: 'jual-semua' | 'tahan-tunggu' | 'tambah-beli';
  fixedDate?: 'pasti' | 'fleksibel';
  hasEmergencyFund?: 'belum' | 'sebagian' | 'sudah';
  fastLiquidity?: 'ya' | 'tidak';
  maxLossTolerance?: '0-5' | '5-15' | '15-plus';
  priorityGoal?: 'keamanan' | 'seimbang' | 'pertumbuhan';
}

export interface RiskProfileEvaluation {
  isComplete: boolean;
  answeredCount: number;
  totalQuestions: number;
  profile: RiskProfile | null;
  profileLabel: string;
  explanation: string;
}

export function evaluateRiskProfile(answers: RiskProfileAnswers): RiskProfileEvaluation {
  const fields: (keyof RiskProfileAnswers)[] = [
    'dropResponse',
    'fixedDate',
    'hasEmergencyFund',
    'fastLiquidity',
    'maxLossTolerance',
    'priorityGoal',
  ];
  const answeredCount = fields.filter((f) => Boolean(answers[f])).length;

  if (answeredCount < fields.length) {
    return {
      isComplete: false,
      answeredCount,
      totalQuestions: fields.length,
      profile: null,
      profileLabel: 'Belum Lengkap',
      explanation: `Lengkapi ${fields.length - answeredCount} pertanyaan profil risiko lagi sebelum sistem memberikan rekomendasi instrumen investasi yang spesifik.`,
    };
  }

  let score = 0;
  if (answers.dropResponse === 'tahan-tunggu') score += 1;
  if (answers.dropResponse === 'tambah-beli') score += 2;

  if (answers.fixedDate === 'fleksibel') score += 1;
  if (answers.hasEmergencyFund === 'sebagian') score += 1;
  if (answers.hasEmergencyFund === 'sudah') score += 2;

  if (answers.fastLiquidity === 'tidak') score += 1;

  if (answers.maxLossTolerance === '5-15') score += 1;
  if (answers.maxLossTolerance === '15-plus') score += 2;

  if (answers.priorityGoal === 'seimbang') score += 1;
  if (answers.priorityGoal === 'pertumbuhan') score += 2;

  // Guardrail: jika butuh pencairan cepat atau belum punya dana darurat, batasi risiko
  let profile: RiskProfile = 'moderat';
  if (score <= 3 || (answers.fastLiquidity === 'ya' && answers.hasEmergencyFund === 'belum')) {
    profile = 'konservatif';
  } else if (score >= 8 && answers.hasEmergencyFund === 'sudah') {
    profile = 'agresif';
  }

  const descriptions: Record<RiskProfile, { label: string; desc: string }> = {
    konservatif: {
      label: 'Konservatif',
      desc: 'Anda mengutamakan keamanan modal pokok dan likuiditas tinggi, serta lebih nyaman dengan fluktuasi nilai yang minimal.',
    },
    moderat: {
      label: 'Moderat',
      desc: 'Anda bersedia menerima fluktuasi nilai jangka pendek-menengah secara terukur demi potensi imbal hasil di atas inflasi.',
    },
    agresif: {
      label: 'Agresif',
      desc: 'Anda memiliki dana darurat memadai, horizon lebih panjang, dan siap menghadapi volatilitas pasar untuk mengejar pertumbuhan optimal.',
    },
  };

  return {
    isComplete: true,
    answeredCount,
    totalQuestions: fields.length,
    profile,
    profileLabel: descriptions[profile].label,
    explanation: descriptions[profile].desc,
  };
}

// ── 3 & 6. EVIDENCE-BASED INVESTMENT RECOMMENDATION ENGINE ──

export interface InvestmentInstrument {
  id: 'rdpu' | 'rdpt' | 'rdc' | 'rds' | 'emas' | 'sbn' | 'deposito';
  name: string;
  riskLevel: 'Rendah' | 'Rendah–Menengah' | 'Menengah' | 'Tinggi';
  suitableProfiles: RiskProfile[];
  minMonths: number;
  maxMonths?: number;
  liquidity: string;
  minPurchaseInfo: string;
  feeInfo: string;
  characteristics: string;
  prosAndLimits: string;
  sourceName: string;
  sourceUrl: string;
  dataUpdatedNote: string;
}

export const INVESTMENT_INSTRUMENTS: InvestmentInstrument[] = [
  {
    id: 'rdpu',
    name: 'Reksa Dana Pasar Uang (RDPU)',
    riskLevel: 'Rendah',
    suitableProfiles: ['konservatif', 'moderat', 'agresif'],
    minMonths: 1,
    liquidity: 'Tinggi (pencairan umumnya T+1 hingga T+2 hari kerja)',
    minPurchaseInfo: 'Umumnya mulai Rp 10.000 – Rp 100.000 tergantung APERD/platform berizin OJK',
    feeInfo: 'Biaya pengelolaan manajer investasi termasuk dalam NAB; umumnya bebas biaya beli/jual di banyak APERD',
    characteristics: 'Berinvestasi 100% pada instrumen pasar uang (deposito berjangka & surat utang jatuh tempo < 1 tahun).',
    prosAndLimits: 'Fluktuasi relatif sangat rendah dan tidak dikenai pajak final tambahan atas imbal hasil NAB. Potensi imbal hasil lebih terbatas dibanding aset berisiko.',
    sourceName: 'OJK Sikapi Uangmu — Mengenal Reksa Dana',
    sourceUrl: 'https://sikapiuangmu.ojk.go.id/',
    dataUpdatedNote: 'Karakteristik regulasi mengacu pada materi edukasi OJK; data NAB/return produk spesifik mengacu pada prospektus Manajer Investasi.',
  },
  {
    id: 'deposito',
    name: 'Deposito Berjangka',
    riskLevel: 'Rendah',
    suitableProfiles: ['konservatif', 'moderat'],
    minMonths: 1,
    liquidity: 'Terikat tenor (1, 3, 6, 12 bulan); pencairan sebelum jatuh tempo dapat terkena penalti',
    minPurchaseInfo: 'Umumnya mulai Rp 1.000.000 – Rp 10.000.000 tergantung kebijakan bank',
    feeInfo: 'Bunga deposito dikenakan pajak final sesuai ketentuan perpajakan yang berlaku; cek penjaminan LPS',
    characteristics: 'Simpanan berjangka perbankan dengan suku bunga tetap selama tenor tertentu.',
    prosAndLimits: 'Nilai pokok terjaga dan dijamin LPS sesuai batas maksimal & tingkat bunga penjaminan. Kurang fleksibel jika dana dibutuhkan mendadak sebelum jatuh tempo.',
    sourceName: 'OJK — Perbankan & Produk Simpanan',
    sourceUrl: 'https://www.ojk.go.id/',
    dataUpdatedNote: 'Tingkat bunga aktual mengikuti penawaran masing-masing bank dan tingkat bunga penjaminan LPS.',
  },
  {
    id: 'sbn',
    name: 'SBN Ritel (ORI / SBR / SR / ST)',
    riskLevel: 'Rendah',
    suitableProfiles: ['konservatif', 'moderat', 'agresif'],
    minMonths: 12,
    liquidity: 'SBR/ST non-tradable (ada fasilitas early redemption tertentu); ORI/SR dapat diperdagangkan di pasar sekunder',
    minPurchaseInfo: 'Mulai Rp 1.000.000 pada masa penawaran resmi Mitra Distribusi',
    feeInfo: 'Pajak final kupon SBN 10%; potensi biaya kustodian/transaksi pasar sekunder tergantung mitra distribusi',
    characteristics: 'Surat Berharga Negara yang diterbitkan Pemerintah RI untuk investor ritel dengan kupon tetap atau mengambang (floating with floor).',
    prosAndLimits: 'Pembayaran kupon dan pokok dijamin undang-undang oleh Negara. Hanya dapat dibeli pada jadwal masa penawaran resmi Kemenkeu.',
    sourceName: 'DJPPR Kementerian Keuangan — SBN Ritel',
    sourceUrl: 'https://www.djppr.kemenkeu.go.id/',
    dataUpdatedNote: 'Jadwal seri & besaran kupon mengacu pada pengumuman resmi DJPPR Kemenkeu saat masa penawaran.',
  },
  {
    id: 'rdpt',
    name: 'Reksa Dana Pendapatan Tetap (RDPT)',
    riskLevel: 'Rendah–Menengah',
    suitableProfiles: ['moderat', 'agresif'],
    minMonths: 12,
    liquidity: 'Menengah–Tinggi (pencairan T+1 hingga T+3 hari kerja)',
    minPurchaseInfo: 'Umumnya mulai Rp 10.000 – Rp 100.000 melalui APERD berizin OJK',
    feeInfo: 'Biaya pengelolaan di dalam NAB; perhatikan kemungkinan biaya pembelian/penjualan kembali pada produk tertentu',
    characteristics: 'Minimal 80% portofolio ditempatkan pada efek bersifat utang (obligasi pemerintah/korporasi).',
    prosAndLimits: 'Berpotensi memberi imbal hasil lebih tinggi dari pasar uang untuk horizon 1–3 tahun, namun nilai NAB tetap dapat berfluktuasi saat suku bunga berubah.',
    sourceName: 'OJK Sikapi Uangmu & KSEI',
    sourceUrl: 'https://www.ksei.co.id/',
    dataUpdatedNote: 'Kinerja historis wajib merujuk pada Fund Fact Sheet resmi Manajer Investasi.',
  },
  {
    id: 'emas',
    name: 'Emas (Logam Mulia / Tabungan Emas)',
    riskLevel: 'Menengah',
    suitableProfiles: ['konservatif', 'moderat', 'agresif'],
    minMonths: 24,
    liquidity: 'Menengah (mudah dicairkan, namun terdapat selisih harga beli dan jual/buyback)',
    minPurchaseInfo: 'Tabungan emas digital mulai nominal kecil (~0,01 gram) atau fisik mulai 0,5 gram pada lembaga berizin',
    feeInfo: 'Perhatikan spread harga jual–buyback serta biaya cetak/titip jika ada',
    characteristics: 'Aset lindung nilai terhadap inflasi jangka menengah–panjang.',
    prosAndLimits: 'Tidak memberikan arus kas/kupon rutin dan kurang cocok untuk jangka sangat pendek karena selisih harga jual-beli (spread).',
    sourceName: 'OJK Sikapi Uangmu — Edukasi Investasi',
    sourceUrl: 'https://sikapiuangmu.ojk.go.id/',
    dataUpdatedNote: 'Harga emas harian bersifat fluktuatif; pastikan memeriksa harga resmi penyedia berizin sebelum transaksi.',
  },
  {
    id: 'rdc',
    name: 'Reksa Dana Campuran (RDC)',
    riskLevel: 'Menengah',
    suitableProfiles: ['moderat', 'agresif'],
    minMonths: 36,
    liquidity: 'Menengah (pencairan T+2 hingga T+4 hari kerja)',
    minPurchaseInfo: 'Umumnya mulai Rp 10.000 – Rp 100.000 melalui APERD berizin OJK',
    feeInfo: 'Biaya pengelolaan manajer investasi & potensi subscription/redemption fee sesuai prospektus',
    characteristics: 'Kombinasi efek saham, obligasi, dan pasar uang untuk menyeimbangkan pertumbuhan dan stabilitas.',
    prosAndLimits: 'Terdiversifikasi lintas kelas aset untuk horizon 3–5 tahun, namun tetap mengalami fluktuasi pasar.',
    sourceName: 'OJK & Bursa Efek Indonesia (BEI)',
    sourceUrl: 'https://www.idx.co.id/',
    dataUpdatedNote: 'Komposisi aset dan kinerja historis mengacu pada Fund Fact Sheet Manajer Investasi.',
  },
  {
    id: 'rds',
    name: 'Reksa Dana Saham (RDS)',
    riskLevel: 'Tinggi',
    suitableProfiles: ['agresif'],
    minMonths: 60,
    liquidity: 'Menengah (pencairan T+2 hingga T+4 hari kerja, risiko rugi jika dicairkan saat pasar turun)',
    minPurchaseInfo: 'Umumnya mulai Rp 10.000 – Rp 100.000 melalui APERD berizin OJK',
    feeInfo: 'Biaya pengelolaan manajer investasi lebih tinggi dari RDPU; cek biaya beli/jual pada prospektus',
    characteristics: 'Minimal 80% portofolio diinvestasikan pada efek bersifat ekuitas (saham).',
    prosAndLimits: 'Potensi pertumbuhan jangka panjang (>5 tahun) paling tinggi, namun memiliki volatilitas/risiko penurunan nilai jangka pendek yang signifikan.',
    sourceName: 'Bursa Efek Indonesia (BEI) & OJK',
    sourceUrl: 'https://www.idx.co.id/',
    dataUpdatedNote: 'Kinerja masa lalu bukan jaminan kinerja masa depan; periksa legalitas MI di OJK.',
  },
];

export interface InstrumentRecommendation {
  instrument: InvestmentInstrument;
  reasonForGoal: string;
  fitLabel: 'Sangat Sesuai' | 'Alternatif Sesuai';
}

export function recommendInstruments(
  months: number,
  riskProfile: RiskProfile,
  options?: { needsFastLiquidity?: boolean; monthlySaving?: number; collectedAmount?: number }
): InstrumentRecommendation[] {
  const fastLiq = options?.needsFastLiquidity ?? false;
  const availableBudget = Math.max(options?.monthlySaving ?? 0, options?.collectedAmount ?? 0);

  const recommendations: InstrumentRecommendation[] = [];

  for (const inst of INVESTMENT_INSTRUMENTS) {
    // Aturan pedoman jangka waktu + profil risiko + likuiditas + nominal
    if (!inst.suitableProfiles.includes(riskProfile)) continue;

    if (months < 12) {
      // < 1 tahun: utamakan stabilitas & likuiditas
      if (inst.id !== 'rdpu' && inst.id !== 'deposito') continue;
      if (fastLiq && inst.id === 'deposito') continue;
    } else if (months <= 36) {
      // 1 - 3 tahun: rendah hingga menengah
      if (inst.id === 'rds' || inst.id === 'rdc') continue;
      if (fastLiq && (inst.id === 'sbn' || inst.id === 'deposito')) continue;
    } else if (months <= 60) {
      // 3 - 5 tahun: diversifikasi sesuai profil risiko
      if (inst.id === 'rds' && riskProfile !== 'agresif') continue;
    }

    // Jika nominal sangat kecil (< Rp 1.000.000), beri catatan atau skip instrumen minimum 1 juta bila belum terkumpul
    if ((inst.id === 'sbn' || inst.id === 'deposito') && availableBudget > 0 && availableBudget < 1_000_000) {
      continue;
    }

    let reasonForGoal = '';
    if (months < 12) {
      reasonForGoal = `Jangka waktu ${months} bulan (< 1 tahun) membutuhkan instrumen yang stabil dan likuid sesuai profil ${riskProfile}.`;
    } else if (months <= 36) {
      reasonForGoal = `Untuk target ${months} bulan (1–3 tahun) dengan profil ${riskProfile}, instrumen ini menjaga keseimbangan antara stabilitas dan potensi imbal hasil.`;
    } else if (months <= 60) {
      reasonForGoal = `Horizon ${months} bulan (3–5 tahun) memungkinkan diversifikasi terukur sesuai profil ${riskProfile}.`;
    } else {
      reasonForGoal = `Jangka panjang (${months} bulan / > 5 tahun) memberi ruang untuk mengoptimalkan pertumbuhan sesuai profil ${riskProfile}.`;
    }

    recommendations.push({
      instrument: inst,
      reasonForGoal,
      fitLabel: recommendations.length === 0 ? 'Sangat Sesuai' : 'Alternatif Sesuai',
    });
  }

  // Fallback aman jika filter terlalu ketat
  if (recommendations.length === 0) {
    const rdpu = INVESTMENT_INSTRUMENTS[0];
    recommendations.push({
      instrument: rdpu,
      reasonForGoal: 'Dipilih sebagai opsi paling likuid dan fleksibel untuk nominal & jangka waktu Anda saat ini.',
      fitLabel: 'Sangat Sesuai',
    });
  }

  return recommendations.slice(0, 3);
}

// ── 5. INVESTMENT SIMULATION ENGINE (FUTURE VALUE) ──

export interface SimulationScenario {
  id: 'konservatif' | 'moderat' | 'optimistis';
  label: string;
  grossAnnualReturnPct: number;
  estimatedFeePct: number;
  netAnnualReturnPct: number;
  monthlySaving: number;
  months: number;
  totalModalDisetor: number;
  estimasiNilaiAkhir: number;
  estimasiKeuntungan: number;
  kesenjanganTerhadapTarget: number;
  milestones: { month: number; modal: number; nilai: number }[];
}

/**
 * Rumus Future Value setoran akhir bulan + pertumbuhan modal awal:
 * FV = PV * (1 + r)^n + PMT * (((1 + r)^n - 1) / r)
 */
export function calculateFutureValue(
  initialAmount: number,
  monthlyContribution: number,
  netAnnualRatePct: number,
  months: number
): number {
  const n = Math.max(1, Math.round(months));
  const r = netAnnualRatePct / 100 / 12;
  if (r <= 0) {
    return Math.round(initialAmount + monthlyContribution * n);
  }
  const compound = Math.pow(1 + r, n);
  const fvInitial = initialAmount * compound;
  const fvMonthly = monthlyContribution * ((compound - 1) / r);
  return Math.round(fvInitial + fvMonthly);
}

export function simulateInvestmentScenarios(
  targetAmount: number,
  collectedAmount: number,
  monthlySaving: number,
  months: number
): SimulationScenario[] {
  const configs: {
    id: SimulationScenario['id'];
    label: string;
    grossAnnualReturnPct: number;
    estimatedFeePct: number;
  }[] = [
    { id: 'konservatif', label: 'Skenario Konservatif', grossAnnualReturnPct: 4.5, estimatedFeePct: 0.5 },
    { id: 'moderat', label: 'Skenario Moderat', grossAnnualReturnPct: 7.5, estimatedFeePct: 1.0 },
    { id: 'optimistis', label: 'Skenario Optimistis', grossAnnualReturnPct: 11.0, estimatedFeePct: 1.5 },
  ];

  const totalModalDisetor = Math.round(collectedAmount + monthlySaving * months);

  return configs.map((cfg) => {
    const netAnnualReturnPct = Number((cfg.grossAnnualReturnPct - cfg.estimatedFeePct).toFixed(2));
    const estimasiNilaiAkhir = calculateFutureValue(collectedAmount, monthlySaving, netAnnualReturnPct, months);
    const estimasiKeuntungan = estimasiNilaiAkhir - totalModalDisetor;
    const kesenjanganTerhadapTarget = Math.max(0, Math.round(targetAmount - estimasiNilaiAkhir));

    const step = Math.max(1, Math.floor(months / 4));
    const milestoneMonths = Array.from(new Set([step, step * 2, step * 3, months])).filter((m) => m <= months);
    const milestones = milestoneMonths.map((m) => ({
      month: m,
      modal: Math.round(collectedAmount + monthlySaving * m),
      nilai: calculateFutureValue(collectedAmount, monthlySaving, netAnnualReturnPct, m),
    }));

    return {
      id: cfg.id,
      label: cfg.label,
      grossAnnualReturnPct: cfg.grossAnnualReturnPct,
      estimatedFeePct: cfg.estimatedFeePct,
      netAnnualReturnPct,
      monthlySaving,
      months,
      totalModalDisetor,
      estimasiNilaiAkhir,
      estimasiKeuntungan,
      kesenjanganTerhadapTarget,
      milestones,
    };
  });
}

// ── 7. GOAL GAP SOLUTIONS (SOLUSI A–E) ──

export interface GoalGapSolution {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  title: string;
  description: string;
  detailMetric: string;
  newMonthlySaving?: number;
  newMonths?: number;
  newTargetAmount?: number;
}

export function generateGoalGapSolutions(
  targetAmount: number,
  collectedAmount: number,
  monthlySaving: number,
  months: number,
  simulations: SimulationScenario[]
): GoalGapSolution[] {
  const sisaTarget = Math.max(0, targetAmount - collectedAmount);
  const idealMonthly = Math.ceil(sisaTarget / Math.max(1, months));
  const extraMonthly = Math.max(0, idealMonthly - monthlySaving);

  const moderateSim = simulations.find((s) => s.id === 'moderat') ?? simulations[0];
  const neededMonthsWithoutReturn = monthlySaving > 0 ? Math.ceil(sisaTarget / monthlySaving) : months;
  const extraMonths = Math.max(0, neededMonthsWithoutReturn - months);
  const realisticTargetWithCurrent = Math.round(collectedAmount + monthlySaving * months);

  // Solusi E: Kombinasi (naikkan setoran 50% dari selisih + asumsi moderat)
  const comboMonthly = monthlySaving + Math.ceil(extraMonthly * 0.5);
  let comboMonths = months;
  while (comboMonths < months + 60 && calculateFutureValue(collectedAmount, comboMonthly, moderateSim.netAnnualReturnPct, comboMonths) < targetAmount) {
    comboMonths += 1;
  }

  return [
    {
      id: 'A',
      title: 'Solusi A — Meningkatkan Setoran Bulanan',
      description: 'Menutup kesenjangan murni dengan menaikkan setoran rutin tanpa bergantung pada imbal hasil investasi.',
      detailMetric:
        extraMonthly > 0
          ? `Tambah Rp ${extraMonthly.toLocaleString('id-ID')}/bulan (menjadi Rp ${idealMonthly.toLocaleString('id-ID')}/bulan).`
          : 'Setoran saat ini sudah mencukupi target.',
      newMonthlySaving: idealMonthly,
    },
    {
      id: 'B',
      title: 'Solusi B — Memanfaatkan Investasi (Simulasi)',
      description: 'Menempatkan setoran rutin ke instrumen sesuai profil risiko untuk membantu pertumbuhan dana (hasil bersifat simulasi, bukan jaminan).',
      detailMetric: `Pada simulasi moderat (${moderateSim.netAnnualReturnPct}%/thn bersih), estimasi nilai akhir Rp ${moderateSim.estimasiNilaiAkhir.toLocaleString('id-ID')} (sisa kesenjangan Rp ${moderateSim.kesenjanganTerhadapTarget.toLocaleString('id-ID')}).`,
    },
    {
      id: 'C',
      title: 'Solusi C — Memperpanjang Jangka Waktu',
      description: 'Mempertahankan setoran bulanan saat ini dengan menambah durasi pencapaian target.',
      detailMetric:
        monthlySaving > 0 && extraMonths > 0
          ? `Perpanjang ${extraMonths} bulan lagi (total ${neededMonthsWithoutReturn} bulan).`
          : 'Sesuaikan durasi jika setoran rutin belum ditetapkan.',
      newMonths: neededMonthsWithoutReturn,
    },
    {
      id: 'D',
      title: 'Solusi D — Menyesuaikan Target Nominal',
      description: 'Menyesuaikan target awal ke nominal yang realistis dicapai dengan kemampuan setoran dan waktu saat ini.',
      detailMetric: `Target realistis tanpa investasi: Rp ${realisticTargetWithCurrent.toLocaleString('id-ID')}.`,
      newTargetAmount: realisticTargetWithCurrent,
    },
    {
      id: 'E',
      title: 'Solusi E — Kombinasi Strategi',
      description: 'Menggabungkan kenaikan setoran bertahap, penempatan pada instrumen sesuai profil risiko, dan penyesuaian waktu.',
      detailMetric: `Setoran Rp ${comboMonthly.toLocaleString('id-ID')}/bulan dengan estimasi durasi ${comboMonths} bulan pada asumsi simulasi moderat.`,
      newMonthlySaving: comboMonthly,
      newMonths: comboMonths,
    },
  ];
}
