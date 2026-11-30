import type { AppCategory } from '@/types/database';

export type LiteracyCategory =
  | 'basics'
  | 'budgeting'
  | 'saving'
  | 'investment'
  | 'debt'
  | 'planning'
  | 'psychology';

export type LiteracyLevel = 1 | 2 | 3;
export type QuizDifficulty = 'pemula' | 'menengah' | 'lanjutan';

export interface LiteracyModule {
  id: string;
  category: LiteracyCategory;
  categoryLabel: string;
  level: LiteracyLevel;
  modes: AppCategory[];
  title: string;
  summary: string;
  learningObjective: string;
  explanation: string[];
  realExample: string;
  simulationNote: string;
  conclusion: string;
  practicalTips: string[];
  sources: { name: string; url: string }[];
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  category: LiteracyCategory;
  difficulty: QuizDifficulty;
  modes: AppCategory[];
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  date: string;
  category: LiteracyCategory | 'all';
  difficulty: QuizDifficulty | 'all';
  score: number;
  total: number;
  percentage: number;
}

export interface LiteracyProgressState {
  readModuleIds: string[];
  quizAttempts: QuizAttempt[];
}

export const LITERACY_CATEGORIES: { id: LiteracyCategory; label: string; icon: string }[] = [
  { id: 'basics', label: 'Financial Basics', icon: '📘' },
  { id: 'budgeting', label: 'Budget Management', icon: '📊' },
  { id: 'saving', label: 'Saving & Goals', icon: '🎯' },
  { id: 'investment', label: 'Investment Knowledge', icon: '📈' },
  { id: 'debt', label: 'Debt Management', icon: '💳' },
  { id: 'planning', label: 'Financial Planning', icon: '🧭' },
  { id: 'psychology', label: 'Financial Psychology', icon: '🧠' },
];

export const LITERACY_MODULES: LiteracyModule[] = [
  {
    id: 'basics-cashflow-kebutuhan',
    category: 'basics',
    categoryLabel: 'Financial Basics',
    level: 1,
    modes: ['pelajar', 'umkm', 'keluarga'],
    title: 'Memahami Cash Flow: Kebutuhan vs Keinginan',
    summary: 'Fondasi literasi keuangan untuk membedakan pengeluaran wajib dari keinginan konsumtif.',
    learningObjective: 'Mampu memetakan arus kas masuk-keluar dan memprioritaskan kebutuhan pokok sebelum belanja sekunder.',
    explanation: [
      'Literasi keuangan adalah kemampuan memahami dan mengelola uang secara sadar agar pemasukan cukup untuk memenuhi kebutuhan, cadangan darurat, dan tujuan masa depan.',
      'Cash flow (arus kas) sehat terjadi ketika total pemasukan lebih besar daripada pengeluaran. Jika pengeluaran terus melebihi pemasukan, saldo akan terkikis atau memicu utang konsumtif.',
      'Kebutuhan adalah hal esensial untuk hidup atau aktivitas utama (makan pokok, kos/listrik, bahan baku usaha), sedangkan keinginan bersifat tambahan (minuman kekinian tiap hari, barang impulsif).',
    ],
    realExample:
      'Seorang mahasiswa menerima uang saku Rp1.500.000/bulan. Jika Rp25.000/hari habis untuk kopi kekinian (Rp750.000/bulan), setengah uang sakunya hilang untuk keinginan sebelum kebutuhan kuliah tercukupi.',
    simulationNote:
      'Simulasi sederhana: Sisihkan 10–20% di awal saat uang masuk, kunci kebutuhan wajib (50–60%), lalu batasi keinginan maksimal 20–30%.',
    conclusion: 'Mengenali perbedaan kebutuhan dan keinginan menjaga arus kas tetap positif setiap bulan.',
    practicalTips: [
      'Catat setiap pengeluaran kecil harian di menu Transaksi agar pola bocor terlihat.',
      'Terapkan aturan tunggu 24 jam sebelum membeli barang kategori keinginan.',
      'Pisahkan rekening/dompet uang belanja wajib dan uang jajan.',
    ],
    sources: [{ name: 'OJK Sikapi Uangmu', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'basics-umkm-pisah-kas',
    category: 'basics',
    categoryLabel: 'Financial Basics',
    level: 1,
    modes: ['umkm'],
    title: 'Memisahkan Keuangan Pribadi dan Bisnis UMKM',
    summary: 'Mengapa pemilik usaha wajib memisahkan uang kas usaha dari dompet pribadi.',
    learningObjective: 'Memahami cara menghitung modal, omzet, beban usaha, dan laba bersih secara akurat.',
    explanation: [
      'Kesalahan paling umum UMKM pemula adalah mencampur uang penjualan dengan belanja rumah tangga. Akibatnya, usaha terlihat ramai tetapi kas selalu habis.',
      'Omzet (total penjualan) bukanlah laba bersih. Dari omzet harus dikurangi HPP (modal bahan baku & kemasan) serta beban operasional (listrik, sewa, gaji) baru diperoleh laba bersih.',
    ],
    realExample:
      'Kedai kopi mencatat omzet Rp10.000.000. HPP bahan Rp5.500.000 dan beban operasional Rp2.500.000. Laba bersih sebenarnya hanya Rp2.000.000, bukan Rp10.000.000.',
    simulationNote:
      'Gunakan fitur Kasir (POS) dan Kalkulator HPP di Mode UMKM untuk memantau margin per produk dan menetapkan gaji pemilik secara tetap.',
    conclusion: 'Pemisahan kas membuat kesehatan usaha terukur dan modal kerja tidak tergerus kebutuhan pribadi.',
    practicalTips: [
      'Tetapkan nominal "gaji pemilik" per bulan daripada mengambil uang kas kapan saja.',
      'Catat setiap penjualan dan pembelian bahan baku di Mode UMKM sakuKOEH.',
    ],
    sources: [{ name: 'Bank Indonesia — Edukasi UMKM', url: 'https://www.bi.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'budget-metode-evaluasi',
    category: 'budgeting',
    categoryLabel: 'Budget Management',
    level: 2,
    modes: ['pelajar', 'umkm', 'keluarga'],
    title: 'Metode Budgeting & Evaluasi Kategori Overspending',
    summary: 'Panduan menyusun pagu anggaran bulanan yang realistis dan menindaklanjuti kategori yang jebol.',
    learningObjective: 'Mampu memilih metode budgeting yang sesuai kondisi serta melakukan realokasi anggaran saat terjadi kelebihan belanja.',
    explanation: [
      'Anggaran (budget) bukanlah pembatas kaku, melainkan peta agar setiap rupiah punya tujuan jelas sebelum dibelanjakan.',
      'Metode populer: 50/30/20 (50% kebutuhan, 30% keinginan, 20% tabungan/utang), Zero-Based Budgeting (setiap rupiah dialokasikan sampai sisa nol), atau Envelope System (amplop per pos).',
      'Untuk pelajar dengan uang saku terbatas atau keluarga dengan cicilan tetap, persentase bisa disesuaikan—misalnya 65% kebutuhan pokok, 15% tabungan, 20% fleksibel.',
    ],
    realExample:
      'Pada minggu ke-2, kategori Makan sudah terpakai 80% pagu. Solusinya bukan menyerah mencatat, melainkan mengalihkan sebagian pagu Hiburan yang masih utuh ke Makan dan memasak menu hemat.',
    simulationNote:
      'Gunakan halaman Budget di sakuKOEH untuk memantau persentase terpakai per kategori dan memindahkan pagu antar pos.',
    conclusion: 'Evaluasi rutin mingguan mencegah defisit di akhir bulan.',
    practicalTips: [
      'Cek kategori dengan pemakaian >75% sebelum tanggal 20.',
      'Sesuaikan batas anggaran bulan depan berdasarkan rata-rata pengeluaran riil 2–3 bulan.',
    ],
    sources: [{ name: 'OJK — Perencanaan Anggaran', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'saving-tujuan-dana-darurat',
    category: 'saving',
    categoryLabel: 'Saving & Financial Goals',
    level: 1,
    modes: ['pelajar', 'keluarga', 'umkm'],
    title: 'Menabung Berbasis Tujuan & Dana Darurat',
    summary: 'Cara menghitung setoran bulanan realistis dan menyiapkan dana darurat sebelum mengejar target lain.',
    learningObjective: 'Mampu menghitung kebutuhan setoran bulanan dan menentukan ukuran dana darurat sesuai profil.',
    explanation: [
      'Menabung jauh lebih konsisten jika memiliki tujuan spesifik (goal-based saving), nominal target, dan tenggat waktu yang jelas.',
      'Rumus dasar kebutuhan setoran bulanan tanpa imbal hasil: (Target Nominal - Dana Terkumpul) ÷ Jumlah Bulan.',
      'Dana darurat adalah bantalan saat terjadi kejadian tak terduga (sakit, laptop rusak, sepi orderan). Untuk pelajar minimal 1–3x pengeluaran bulanan; untuk rumah tangga idealnya 3–6x pengeluaran bulanan.',
    ],
    realExample:
      'Target membeli motor Rp15.000.000 dalam 36 bulan dengan dana awal Rp0 membutuhkan Rp416.667/bulan. Jika kemampuan saat ini Rp200.000/bulan, ada kesenjangan Rp216.667/bulan yang perlu diatasi lewat penyesuaian waktu, tambahan pemasukan, atau penghematan.',
    simulationNote:
      'Coba fitur Smart Saving Advisor di menu Target Menabung sakuKOEH untuk menguji kelayakan target Anda.',
    conclusion: 'Target yang terukur dan dana darurat yang cukup mencegah Anda berutang saat kondisi mendesak.',
    practicalTips: [
      'Otomatiskan pemindahan tabungan di hari pertama uang masuk.',
      'Simpan dana darurat di instrumen yang sangat likuid (mudah dicairkan tanpa penalti).',
    ],
    sources: [{ name: 'OJK — Dana Darurat & Tabungan', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'invest-risiko-inflasi-instrumen',
    category: 'investment',
    categoryLabel: 'Investment Knowledge',
    level: 3,
    modes: ['pelajar', 'keluarga', 'umkm'],
    title: 'Memahami Risiko, Return, Inflasi & Instrumen Investasi',
    summary: 'Pengenalan instrumen investasi resmi (RDPU, RDPT, Saham, SBN Ritel, Emas, Deposito) serta profil risiko.',
    learningObjective: 'Memahami hubungan risiko-imbal hasil, dampak inflasi, likuiditas, dan prinsip diversifikasi tanpa terjebak janji untung pasti.',
    explanation: [
      'Inflasi menurunkan daya beli uang dari waktu ke waktu. Uang yang hanya disimpan tanpa imbal hasil berisiko kalah oleh kenaikan harga barang.',
      'Setiap instrumen punya karakter berbeda: Deposito & Reksa Dana Pasar Uang (RDPU) relatif stabil dan cocok untuk <1 tahun; SBN Ritel & Reksa Dana Pendapatan Tetap cocok untuk 1–3 tahun; Reksa Dana Campuran/Saham memiliki fluktuasi lebih tinggi dan lebih sesuai untuk jangka >3–5 tahun sesuai profil risiko.',
      'Prinsip penting: High return selalu disertai high risk. Tidak ada instrumen legal yang menjanjikan keuntungan tinggi tanpa risiko.',
    ],
    realExample:
      'Dana kuliah yang pasti dipakai 6 bulan lagi sebaiknya ditempatkan di instrumen berisiko rendah dan likuid seperti RDPU atau tabungan terpisah—bukan di saham yang harganya bisa turun saat dana dibutuhkan.',
    simulationNote:
      'Gunakan Kuis Profil Risiko di menu Target Menabung untuk mencocokkan jangka waktu tujuan dengan karakteristik instrumen.',
    conclusion: 'Cocokkan instrumen dengan jangka waktu, kebutuhan likuiditas, dan profil risiko pribadi—bukan ikut-ikutan tren.',
    practicalTips: [
      'Pastikan platform/produk terdaftar dan diawasi oleh OJK atau Bappebti.',
      'Terapkan diversifikasi: jangan menaruh seluruh dana pada satu aset saja.',
    ],
    sources: [
      { name: 'OJK — Edukasi Investasi', url: 'https://sikapiuangmu.ojk.go.id/' },
      { name: 'BEI — Yuk Nabung Saham', url: 'https://www.idx.co.id/' },
    ],
    updatedAt: 'November 2026',
  },
  {
    id: 'debt-produktif-konsumtif',
    category: 'debt',
    categoryLabel: 'Debt Management',
    level: 2,
    modes: ['umkm', 'keluarga', 'pelajar'],
    title: 'Mengelola Utang Produktif vs Konsumtif & Strategi Pelunasan',
    summary: 'Membedakan utang penunjang aset/usaha dari utang gaya hidup serta cara melunasi cicilan dengan aman.',
    learningObjective: 'Mampu menjaga rasio cicilan di batas aman (maks. 30% pemasukan) dan memilih strategi pelunasan utang.',
    explanation: [
      'Utang produktif digunakan untuk hal yang menghasilkan nilai tambah atau pendapatan (misalnya modal bahan baku/alat usaha UMKM dengan arus kas jelas). Utang konsumtif (paylater untuk belanja impulsif) membebani pendapatan masa depan dengan bunga dan denda.',
      'Dua strategi populer melunasi utang: Avalanche (lunasi bunga tertinggi lebih dulu untuk hemat biaya bunga) dan Snowball (lunasi saldo terkecil lebih dulu untuk menjaga motivasi).',
    ],
    realExample:
      'Dengan pemasukan Rp6.000.000/bulan, total seluruh cicilan idealnya tidak melebihi Rp1.800.000 (30%). Jika melebihi batas tersebut, arus kas kebutuhan pokok mudah terganggu.',
    simulationNote:
      'Di Mode UMKM gunakan Catatan Utang & Piutang, dan di Mode Rumah Tangga gunakan Kalender Tagihan untuk menghindari denda keterlambatan.',
    conclusion: 'Pahami total bunga efektif sebelum berutang dan selalu utamakan pelunasan tepat waktu.',
    practicalTips: [
      'Hindari membuka cicilan baru untuk menutup cicilan lama (gali lubang tutup lubang).',
      'Catat seluruh jatuh tempo tagihan di Kalender Tagihan agar bebas denda.',
    ],
    sources: [{ name: 'OJK — Bijak Berutang & Pinjaman', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'planning-jangka-pendek-panjang',
    category: 'planning',
    categoryLabel: 'Financial Planning',
    level: 2,
    modes: ['keluarga', 'pelajar', 'umkm'],
    title: 'Perencanaan Keuangan Jangka Pendek & Jangka Panjang',
    summary: 'Menyeimbangkan kebutuhan bulanan, persiapan pendidikan anak, pembelian aset, dan masa depan.',
    learningObjective: 'Mampu menyusun prioritas keuangan lintas horizon waktu (kurang dari 1 tahun, 1–5 tahun, dan >5 tahun).',
    explanation: [
      'Perencanaan jangka pendek (<1 tahun) berfokus pada arus kas bulanan, tagihan rutin, dan dana darurat. Perencanaan jangka menengah–panjang (>3 tahun) mencakup dana pendidikan, pembelian aset, ekspansi usaha, hingga pensiun.',
      'Untuk rumah tangga, pembagian tanggung jawab yang transparan antara anggota keluarga membantu memastikan kewajiban tetap lancar sambil tetap menyisihkan dana pendidikan.',
    ],
    realExample:
      'Keluarga dengan penghasilan Rp10.000.000 membagi pos rutin Rp6.000.000, cicilan/tagihan Rp1.500.000, dana darurat Rp1.000.000, dan dana pendidikan anak Rp1.500.000.',
    simulationNote:
      'Pantau Reminder SPP Anak, Pembagian Beban Rumah Tangga, dan Target Menabung secara bersamaan.',
    conclusion: 'Perencanaan lintas jangka waktu membuat keputusan hari ini tidak mengorbankan masa depan.',
    practicalTips: [
      'Tinjau ulang rencana keuangan setiap awal semester atau saat ada perubahan pendapatan.',
      'Lindungi aset dan keluarga dengan proteksi kesehatan sebelum mengambil risiko besar.',
    ],
    sources: [{ name: 'OJK — Perencanaan Keuangan Keluarga', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
  {
    id: 'psychology-emotional-spending',
    category: 'psychology',
    categoryLabel: 'Financial Psychology',
    level: 1,
    modes: ['pelajar', 'keluarga', 'umkm'],
    title: 'Mengendalikan Emotional Spending & Perilaku Konsumtif',
    summary: 'Memahami pemicu belanja emosional, FOMO, dan cara membangun disiplin finansial.',
    learningObjective: 'Mampu mengenali pemicu emotional spending dan menerapkan kebiasaan finansial yang rasional.',
    explanation: [
      'Emotional spending terjadi saat seseorang berbelanja untuk meredakan stres, bosan, atau mengikuti FOMO (takut ketinggalan tren), bukan karena kebutuhan nyata.',
      'Pengeluaran kecil yang terlihat sepele ("latte factor") seperti ongkir, jajanan impulsif, atau promo flash sale yang berulang dapat menggerus anggaran bulanan hingga ratusan ribu rupiah.',
    ],
    realExample:
      'Promo gratis ongkir sering memicu belanja Rp40.000 untuk barang yang tidak direncanakan. Jika terjadi 6x sebulan, Rp240.000 hilang begitu saja.',
    simulationNote:
      'Periksa sinyal Cost Radar di Mode Pelajar untuk melihat apakah ada ≥4 transaksi kecil dalam 7 hari terakhir.',
    conclusion: 'Disiplin finansial bukan berarti pelit, melainkan memilih pengeluaran yang benar-benar memberi nilai jangka panjang.',
    practicalTips: [
      'Hapus kartu pembayaran tersimpan dari aplikasi belanja jika sering checkout impulsif.',
      'Gunakan fitur Split Bill & catat transaksi di hari yang sama agar kesadaran finansial terjaga.',
    ],
    sources: [{ name: 'OJK — Bijak Mengelola Gaya Hidup', url: 'https://sikapiuangmu.ojk.go.id/' }],
    updatedAt: 'November 2026',
  },
];

export const LITERACY_QUIZZES: QuizQuestion[] = [
  {
    id: 'q-basics-1',
    category: 'basics',
    difficulty: 'pemula',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Jika kamu mendapatkan uang saku Rp1.000.000 per bulan, apa langkah yang paling tepat sebelum menggunakan uang tersebut?',
    options: [
      'Langsung membeli barang yang sudah lama diinginkan mumpung uang masih utuh',
      'Menyisihkan tabungan/cadangan terlebih dahulu dan memetakan kebutuhan pokok hingga kiriman berikutnya',
      'Membelanjakan semuanya di minggu pertama lalu berhemat ekstrem di akhir bulan',
      'Tidak perlu membuat rencana selama masih ada saldo di rekening',
    ],
    correctIndex: 1,
    explanation:
      'Menyisihkan tabungan di awal ("pay yourself first") dan menganggarkan kebutuhan pokok memastikan kewajiban terpenuhi serta mencegah kehabisan uang di akhir bulan.',
  },
  {
    id: 'q-basics-2',
    category: 'basics',
    difficulty: 'pemula',
    modes: ['umkm'],
    question: 'Mengapa pemilik UMKM sebaiknya memisahkan rekening usaha dan rekening pribadi?',
    options: [
      'Agar terlihat memiliki banyak rekening bank',
      'Supaya omzet usaha tidak tercampur belanja pribadi sehingga laba bersih dapat dihitung akurat',
      'Karena aturan pajak melarang penggunaan satu rekening untuk transaksi apa pun',
      'Agar biaya administrasi bank lebih besar',
    ],
    correctIndex: 1,
    explanation:
      'Pemisahan kas mencegah modal usaha terpakai untuk kebutuhan pribadi tanpa sadar dan membuat pencatatan omzet, HPP, serta laba bersih jauh lebih akurat.',
  },
  {
    id: 'q-budget-1',
    category: 'budgeting',
    difficulty: 'menengah',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Jika di pertengahan bulan kategori Makan sudah terpakai 85% sementara kategori Hiburan baru terpakai 10%, langkah evaluasi anggaran yang paling sehat adalah...',
    options: [
      'Berhenti mencatat transaksi agar tidak stres melihat angka',
      'Menggunakan pinjaman online untuk menutup kekurangan uang makan',
      'Melakukan realokasi sebagian pagu dari Hiburan ke Makan dan beralih ke menu hemat',
      'Menghapus kategori Makan dari daftar anggaran',
    ],
    correctIndex: 2,
    explanation:
      'Evaluasi anggaran bertujuan menyesuaikan alokasi sesuai kondisi nyata tanpa menimbulkan utang atau mengorbankan kebutuhan pokok.',
  },
  {
    id: 'q-saving-1',
    category: 'saving',
    difficulty: 'pemula',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Kamu menargetkan dana darurat Rp6.000.000 dalam 12 bulan dari saldo awal Rp0. Berapa setoran bulanan minimal tanpa imbal hasil?',
    options: ['Rp300.000 / bulan', 'Rp500.000 / bulan', 'Rp600.000 / bulan', 'Rp750.000 / bulan'],
    correctIndex: 1,
    explanation:
      'Kebutuhan setoran bulanan tanpa investasi = (Rp6.000.000 - Rp0) ÷ 12 bulan = Rp500.000/bulan.',
  },
  {
    id: 'q-invest-1',
    category: 'investment',
    difficulty: 'lanjutan',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Dana yang pasti akan dipakai untuk biaya masuk sekolah/kuliah dalam 6 bulan ke depan paling sesuai ditempatkan pada karakteristik instrumen seperti apa?',
    options: [
      'Instrumen berfluktuasi tinggi demi mengejar imbal hasil maksimal dalam waktu singkat',
      'Instrumen berisiko rendah, stabil, dan sangat likuid seperti Reksa Dana Pasar Uang atau tabungan khusus',
      'Aset yang tidak bisa dicairkan selama 5 tahun',
      'Produk yang menjanjikan untung pasti 10% per bulan tanpa risiko',
    ],
    correctIndex: 1,
    explanation:
      'Tujuan di bawah 1 tahun harus mengutamakan stabilitas nilai dan likuiditas agar dana tidak berkurang nilainya saat tanggal jatuh tempo tiba.',
  },
  {
    id: 'q-invest-2',
    category: 'investment',
    difficulty: 'lanjutan',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Apa tujuan utama dari prinsip diversifikasi dalam berinvestasi?',
    options: [
      'Menjamin bahwa seluruh investasi pasti selalu untung setiap hari',
      'Menyebar risiko ke beberapa instrumen berbeda agar penurunan satu aset tidak menghancurkan seluruh portofolio',
      'Menghilangkan seluruh risiko inflasi secara permanen',
      'Menghindari pencatatan pajak dan biaya transaksi',
    ],
    correctIndex: 1,
    explanation:
      'Diversifikasi tidak menghilangkan risiko sepenuhnya, tetapi mengurangi ketergantungan pada satu instrumen sehingga risiko portofolio lebih terkendali.',
  },
  {
    id: 'q-debt-1',
    category: 'debt',
    difficulty: 'menengah',
    modes: ['keluarga', 'umkm', 'pelajar'],
    question: 'Secara umum, batas aman total cicilan utang bulanan agar arus kas kebutuhan pokok tidak terganggu adalah...',
    options: [
      'Maksimal 30% dari total penghasilan bulanan',
      'Minimal 60% dari total penghasilan bulanan',
      'Tidak ada batas selama limit kartu masih tersedia',
      'Sama dengan 100% penghasilan bulanan',
    ],
    correctIndex: 0,
    explanation:
      'Menjaga total cicilan di bawah 30% penghasilan memberi ruang aman bagi kebutuhan pokok, dana darurat, dan tabungan.',
  },
  {
    id: 'q-psych-1',
    category: 'psychology',
    difficulty: 'pemula',
    modes: ['pelajar', 'keluarga', 'umkm'],
    question: 'Membeli barang hanya karena sedang promo flash sale atau merasa stres setelah ujian/kerja merupakan contoh dari...',
    options: [
      'Zero-based budgeting',
      'Emotional spending',
      'Diversifikasi aset',
      'Utang produktif',
    ],
    correctIndex: 1,
    explanation:
      'Emotional spending dipicu oleh emosi atau FOMO, bukan kebutuhan nyata. Menunda pembelian 24 jam membantu menyaring keputusan impulsif.',
  },
];

export function computeLiteracyProgress(progress: LiteracyProgressState) {
  const readCount = progress.readModuleIds.length;
  const totalModules = LITERACY_MODULES.length;
  const attempts = progress.quizAttempts;
  const avgQuizScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length)
      : 0;

  const completedCategories = LITERACY_CATEGORIES.filter((cat) => {
    const catModules = LITERACY_MODULES.filter((m) => m.category === cat.id);
    const readInCat = catModules.filter((m) => progress.readModuleIds.includes(m.id)).length;
    const passedQuizInCat = attempts.some(
      (a) => (a.category === cat.id || a.category === 'all') && a.percentage >= 70
    );
    return catModules.length > 0 && readInCat >= 1 && passedQuizInCat;
  }).map((c) => c.id);

  // Financial Literacy Level (kombinasi materi dipelajari + skor kuis, bukan membaca saja)
  let level: LiteracyLevel = 1;
  let levelTitle = 'Level 1 — Beginner';
  let levelDescription = 'Memahami dasar pengelolaan keuangan pribadi, arus kas, dan pembedaan kebutuhan vs keinginan.';

  if (readCount >= 5 && attempts.length >= 2 && avgQuizScore >= 75) {
    level = 3;
    levelTitle = 'Level 3 — Advanced';
    levelDescription = 'Memahami investasi, profil risiko, diversifikasi, dan perencanaan finansial lintas jangka waktu.';
  } else if (readCount >= 2 && attempts.length >= 1 && avgQuizScore >= 60) {
    level = 2;
    levelTitle = 'Level 2 — Intermediate';
    levelDescription = 'Mampu menyusun anggaran bulanan, mengelola utang dengan aman, dan merencanakan target tabungan.';
  }

  const nextRecommended = LITERACY_MODULES.filter(
    (m) => !progress.readModuleIds.includes(m.id)
  ).slice(0, 3);

  const progressPct = Math.min(
    100,
    Math.round(((readCount / Math.max(1, totalModules)) * 50) + (Math.min(100, avgQuizScore) * 0.5))
  );

  return {
    readCount,
    totalModules,
    attemptsCount: attempts.length,
    avgQuizScore,
    completedCategories,
    level,
    levelTitle,
    levelDescription,
    nextRecommended,
    progressPct,
  };
}

export interface ContextualTip {
  badge: string;
  title: string;
  body: string;
  actionTip: string;
  moduleId: string;
  moduleTitle: string;
  disclaimer?: string;
}

export function getContextualLiteracyTip(params: {
  context: 'dashboard' | 'transaksi' | 'budget' | 'target' | 'investasi' | 'laporan' | 'cost_radar' | 'split_bill';
  mode: AppCategory;
  income?: number;
  expense?: number;
  overspentCount?: number;
  savingRate?: number;
}): ContextualTip {
  const { context, mode, income = 0, expense = 0, overspentCount = 0, savingRate = 0 } = params;

  if (context === 'transaksi') {
    if (mode === 'umkm') {
      return {
        badge: 'Edukasi Transaksi UMKM',
        title: 'Pisahkan Kas Usaha & Pengeluaran Pribadi',
        body: 'Setiap transaksi bahan baku dan penjualan yang dicatat rutin membantu menghitung laba bersih sebenarnya tanpa tercampur uang pribadi.',
        actionTip: 'Gunakan kategori yang tepat agar laporan laba rugi dan HPP tetap akurat.',
        moduleId: 'basics-umkm-pisah-kas',
        moduleTitle: 'Memisahkan Keuangan Pribadi dan Bisnis UMKM',
      };
    }
    return {
      badge: 'Edukasi Transaksi',
      title: 'Waspadai Pengeluaran Kecil Berulang ("Latte Factor")',
      body: 'Transaksi kecil Rp15.000–Rp25.000 yang dilakukan hampir setiap hari dapat menjadi Rp500.000–Rp750.000 per bulan tanpa terasa.',
      actionTip: 'Sebelum mencatat atau membeli, tanyakan: apakah ini kebutuhan pokok atau keinginan sesaat?',
      moduleId: 'psychology-emotional-spending',
      moduleTitle: 'Mengendalikan Emotional Spending & Perilaku Konsumtif',
    };
  }

  if (context === 'budget') {
    return {
      badge: 'Edukasi Budget Management',
      title: overspentCount > 0
        ? `Ada ${overspentCount} Kategori Melebihi Batas — Saatnya Evaluasi`
        : 'Tentukan Batas Anggaran Sebelum Uang Dibelanjakan',
      body: overspentCount > 0
        ? 'Saat satu kategori melebihi pagu, lakukan realokasi dari kategori fleksibel lain agar total pengeluaran bulanan tidak melampaui pendapatan.'
        : 'Metode populer seperti 50/30/20 atau pembagian berbasis prioritas kebutuhan membantu menjaga keseimbangan antara belanja wajib dan tabungan.',
      actionTip: 'Evaluasi pos dengan pemakaian >75% setiap minggu.',
      moduleId: 'budget-metode-evaluasi',
      moduleTitle: 'Metode Budgeting & Evaluasi Kategori Overspending',
    };
  }

  if (context === 'target' || context === 'investasi') {
    return {
      badge: 'Edukasi Tabungan & Risiko Investasi',
      title: 'Cocokkan Jangka Waktu Target dengan Risiko & Likuiditas',
      body: 'Target jangka pendek (<1 tahun) lebih aman ditempatkan di instrumen stabil dan likuid. Instrumen berfluktuasi lebih tinggi hanya cocok untuk jangka panjang sesuai profil risiko.',
      actionTip: 'Konsistensi setoran bulanan sering lebih menentukan dibanding mengejar imbal hasil tinggi.',
      moduleId: 'invest-risiko-inflasi-instrumen',
      moduleTitle: 'Memahami Risiko, Return, Inflasi & Instrumen Investasi',
      disclaimer: 'Edukasi ini bersifat informasional, bukan jaminan keuntungan atau nasihat investasi profesional.',
    };
  }

  if (context === 'laporan') {
    const ratio = income > 0 ? Math.round((expense / income) * 100) : 0;
    return {
      badge: 'Insight Kesehatan Keuangan',
      title: income > 0
        ? `Rasio Pengeluaran Terhadap Pemasukan: ${ratio}% (Tabungan ${savingRate}%)`
        : 'Membaca Pola Pengeluaran dari Laporan Bulanan',
      body: income > 0 && ratio > 85
        ? 'Pengeluaran Anda sudah di atas 85% pemasukan. Tinjau pos terbesar pada grafik kategori untuk menemukan ruang penghematan bulan depan.'
        : 'Laporan keuangan membantu melihat apakah porsi kebutuhan pokok, keinginan, dan tabungan sudah seimbang.',
      actionTip: 'Bandingkan laporan bulan ini dengan bulan lalu untuk mengukur konsistensi.',
      moduleId: 'planning-jangka-pendek-panjang',
      moduleTitle: 'Perencanaan Keuangan Jangka Pendek & Jangka Panjang',
    };
  }

  if (context === 'cost_radar') {
    return {
      badge: 'Edukasi Hemat & Cost Radar',
      title: 'Bandingkan Harga & Kendalikan Pengeluaran Makan Harian',
      body: 'Memasak menu sederhana atau memilih tempat makan sesuai sisa anggaran harian dapat menghemat 20–40% biaya konsumsi bulanan.',
      actionTip: 'Manfaatkan tab Resep Hemat dan Menu & Harga untuk menjaga pengeluaran di bawah jatah harian.',
      moduleId: 'psychology-emotional-spending',
      moduleTitle: 'Mengendalikan Emotional Spending & Perilaku Konsumtif',
    };
  }

  if (context === 'split_bill') {
    return {
      badge: 'Edukasi Split Bill',
      title: 'Transparansi Pengeluaran Bersama Mencegah Kebocoran Kas',
      body: 'Membayar talangan teman tanpa mencatat piutangnya sering membuat saldo Anda terlihat berkurang padahal sebagian uang seharusnya kembali.',
      actionTip: 'Catat siapa yang sudah lunas dan siapa yang belum agar arus kas pribadi tetap akurat.',
      moduleId: 'debt-produktif-konsumtif',
      moduleTitle: 'Mengelola Utang Produktif vs Konsumtif & Strategi Pelunasan',
    };
  }

  // Default: Dashboard Financial Tips of the Day sesuai Mode
  if (mode === 'umkm') {
    return {
      badge: 'Financial Tip of the Day • UMKM',
      title: 'Pantau Margin Kotor & Pisahkan Kas Bisnis',
      body: 'Pastikan harga jual produk sudah memperhitungkan bahan baku, kemasan, dan overhead agar laba bersih usaha tetap sehat.',
      actionTip: 'Buka Kalkulator HPP secara berkala saat harga bahan baku naik.',
      moduleId: 'basics-umkm-pisah-kas',
      moduleTitle: 'Memisahkan Keuangan Pribadi dan Bisnis UMKM',
    };
  }
  if (mode === 'keluarga') {
    return {
      badge: 'Financial Tip of the Day • Rumah Tangga',
      title: 'Prioritaskan Tagihan Wajib & Dana Darurat Rumah Tangga',
      body: 'Membayar tagihan rutin tepat waktu menghindarkan denda, sementara dana darurat 3–6x pengeluaran melindungi rumah tangga dari kondisi mendadak.',
      actionTip: 'Gunakan Kalender Tagihan dan Pembagian Beban agar pengeluaran bersama transparan.',
      moduleId: 'planning-jangka-pendek-panjang',
      moduleTitle: 'Perencanaan Keuangan Jangka Pendek & Jangka Panjang',
    };
  }

  return {
    badge: 'Financial Tip of the Day • Pelajar',
    title: 'Atur Uang Saku di Awal Bulan Sebelum Mulai Belanja',
    body: 'Sisihkan tabungan terlebih dahulu, lalu bagi sisa dana untuk kebutuhan pokok hingga tanggal kiriman berikutnya agar terhindar dari defisit.',
    actionTip: 'Cek Batas Belanja Harian sebelum jajan di luar rencana.',
    moduleId: 'basics-cashflow-kebutuhan',
    moduleTitle: 'Memahami Cash Flow: Kebutuhan vs Keinginan',
  };
}

export function answerFinancialLiteracyQuestion(
  question: string,
  mode: AppCategory
): {
  answer: string;
  recommendedModuleId?: string;
  recommendedModuleTitle?: string;
  sources: string[];
} {
  const q = question.toLowerCase();

  if (q.includes('50/30/20') || q.includes('budget') || q.includes('anggaran')) {
    return {
      answer:
        'Metode **50/30/20** membagi penghasilan bersih menjadi: **50%** kebutuhan pokok (makan, tempat tinggal, transportasi wajib), **30%** keinginan/gaya hidup, dan **20%** tabungan atau pelunasan utang.\n\nContoh: Jika penghasilan Rp2.000.000 → Rp1.000.000 kebutuhan, Rp600.000 keinginan, Rp400.000 tabungan. Persentase ini fleksibel menyesuaikan kondisi masing-masing pengguna (bukan aturan kaku).',
      recommendedModuleId: 'budget-metode-evaluasi',
      recommendedModuleTitle: 'Metode Budgeting & Evaluasi Kategori Overspending',
      sources: ['OJK Sikapi Uangmu (Diperbarui: November 2026)'],
    };
  }

  if (q.includes('dana darurat') || q.includes('emergency')) {
    return {
      answer:
        '**Dana darurat** adalah simpanan khusus untuk kebutuhan mendadak (sakit, perbaikan mendesak, atau penurunan penghasilan).\n\nPanduan umum: Pelajar/lajang idealnya 1–3x pengeluaran bulanan, sedangkan Rumah Tangga 3–6x pengeluaran bulanan. Simpan di instrumen yang sangat likuid (mudah dicairkan tanpa risiko turun nilai).',
      recommendedModuleId: 'saving-tujuan-dana-darurat',
      recommendedModuleTitle: 'Menabung Berbasis Tujuan & Dana Darurat',
      sources: ['OJK Sikapi Uangmu (Diperbarui: November 2026)'],
    };
  }

  if (q.includes('inflasi') || q.includes('investasi') || q.includes('reksa dana') || q.includes('saham') || q.includes('risiko') || q.includes('diversifikasi')) {
    return {
      answer:
        '**Investasi** bertujuan mengembangkan dana agar tidak tergerus **inflasi** (kenaikan harga barang dari waktu ke waktu). Setiap instrumen memiliki profil risiko berbeda:\n• **RDPU / Deposito**: Fluktuasi rendah, likuid, cocok untuk <1 tahun.\n• **SBN Ritel / RDPT**: Risiko rendah–menengah, cocok untuk 1–3 tahun.\n• **Reksa Dana Campuran / Saham**: Fluktuasi tinggi, cocok untuk >3–5 tahun bagi profil agresif.\n\n*Catatan penting:* Tidak ada investasi legal yang menjamin keuntungan pasti, dan edukasi ini bukan nasihat keuangan profesional.',
      recommendedModuleId: 'invest-risiko-inflasi-instrumen',
      recommendedModuleTitle: 'Memahami Risiko, Return, Inflasi & Instrumen Investasi',
      sources: ['OJK Sikapi Uangmu & Bursa Efek Indonesia (Diperbarui: November 2026)'],
    };
  }

  if (q.includes('hpp') || q.includes('bep') || q.includes('omzet') || q.includes('laba')) {
    return {
      answer:
        'Dalam bisnis UMKM:\n• **Omzet** = total uang penjualan kotor.\n• **HPP (Harga Pokok Penjualan)** = biaya bahan baku + kemasan + tenaga produksi langsung per unit.\n• **Laba Kotor** = Omzet − HPP.\n• **Laba Bersih** = Laba Kotor − Biaya Operasional (listrik, sewa, gaji admin).\n• **BEP (Titik Impas)** = Biaya Tetap ÷ (Harga Jual − HPP/unit).',
      recommendedModuleId: 'basics-umkm-pisah-kas',
      recommendedModuleTitle: 'Memisahkan Keuangan Pribadi dan Bisnis UMKM',
      sources: ['Bank Indonesia — Edukasi UMKM (Diperbarui: November 2026)'],
    };
  }

  if (q.includes('utang') || q.includes('cicilan') || q.includes('paylater') || q.includes('bunga')) {
    return {
      answer:
        '**Utang produktif** membantu menghasilkan nilai tambah/pendapatan (mis. modal alat usaha), sedangkan **utang konsumtif** dipakai untuk gaya hidup.\n\nJaga total seluruh cicilan maksimal **30% dari penghasilan bulanan** agar kebutuhan pokok tidak terganggu, dan hindari membayar utang dengan utang baru.',
      recommendedModuleId: 'debt-produktif-konsumtif',
      recommendedModuleTitle: 'Mengelola Utang Produktif vs Konsumtif & Strategi Pelunasan',
      sources: ['OJK Sikapi Uangmu (Diperbarui: November 2026)'],
    };
  }

  const fallbackMod = LITERACY_MODULES.find((m) => m.modes.includes(mode)) || LITERACY_MODULES[0];
  return {
    answer:
      'Saya dapat membantu menjelaskan istilah keuangan (cash flow, HPP, BEP, inflasi, diversifikasi, dana darurat), metode budgeting (50/30/20), cara membaca laporan keuangan, serta risiko investasi secara sederhana.\n\n*Disclaimer:* Penjelasan ini bersifat edukasi keuangan umum dan bukan merupakan nasihat keuangan profesional.',
    recommendedModuleId: fallbackMod.id,
    recommendedModuleTitle: fallbackMod.title,
    sources: ['OJK Sikapi Uangmu & Bank Indonesia (Diperbarui: November 2026)'],
  };
}
