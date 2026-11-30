/**
 * Smart Food & Budget Recommendation Engine — sakuKOEH
 *
 * Menghitung sisa anggaran harian secara dinamis tanpa mengubah saldo/transaksi/budget,
 * serta menghasilkan rekomendasi resep makanan Indonesia yang sesuai anggaran.
 */

export interface FoodBudgetContext {
  dailyLimit: number;
  spentToday: number;
  remainingToday: number;
  recommendedMaxPerMeal: number;
  isOverLimit: boolean;
  budgetTier: 'habis' | 'ketat' | 'sedang' | 'longgar';
  statusMessage: string;
}

export function calculateFoodBudgetContext(
  dailyLimit: number,
  spentToday: number
): FoodBudgetContext {
  const cleanLimit = Math.max(0, Math.round(dailyLimit));
  const cleanSpent = Math.max(0, Math.round(spentToday));
  const remainingToday = Math.max(0, cleanLimit - cleanSpent);
  const isOverLimit = cleanLimit === 0 || cleanSpent >= cleanLimit;

  if (remainingToday <= 0) {
    return {
      dailyLimit: cleanLimit,
      spentToday: cleanSpent,
      remainingToday: 0,
      recommendedMaxPerMeal: 0,
      isOverLimit: true,
      budgetTier: 'habis',
      statusMessage:
        cleanLimit === 0
          ? 'Batas harian Anda saat ini Rp 0. Pertimbangkan masak dari bahan yang sudah tersedia di rumah/kos.'
          : 'Pengeluaran hari ini sudah mencapai/melewati batas harian. Pilih opsi paling hemat atau manfaatkan stok bahan yang ada.',
    };
  }

  let recommendedMaxPerMeal: number;
  let budgetTier: FoodBudgetContext['budgetTier'];
  let statusMessage: string;

  if (remainingToday <= 15_000) {
    recommendedMaxPerMeal = remainingToday;
    budgetTier = 'ketat';
    statusMessage = `Sisa anggaran Rp ${remainingToday.toLocaleString('id-ID')}. Rekomendasi difokuskan pada menu hemat ≤ Rp ${recommendedMaxPerMeal.toLocaleString('id-ID')}.`;
  } else if (remainingToday <= 35_000) {
    recommendedMaxPerMeal = Math.min(20_000, Math.round(remainingToday * 0.65));
    budgetTier = 'sedang';
    statusMessage = `Sisa anggaran Rp ${remainingToday.toLocaleString('id-ID')}. Ideal memilih makanan di kisaran Rp 5.000–Rp ${recommendedMaxPerMeal.toLocaleString('id-ID')} per porsi.`;
  } else {
    recommendedMaxPerMeal = Math.min(35_000, Math.round(remainingToday * 0.5));
    budgetTier = 'longgar';
    statusMessage = `Sisa anggaran Rp ${remainingToday.toLocaleString('id-ID')} cukup fleksibel. Tetap utamakan porsi hemat Rp 10.000–Rp ${recommendedMaxPerMeal.toLocaleString('id-ID')}.`;
  }

  return {
    dailyLimit: cleanLimit,
    spentToday: cleanSpent,
    remainingToday,
    recommendedMaxPerMeal,
    isOverLimit,
    budgetTier,
    statusMessage,
  };
}

export interface RecipeItem {
  id: string;
  name: string;
  emoji: string;
  estimatedCostMin: number; // per 1 porsi (Estimasi)
  estimatedCostMax: number; // per 1 porsi (Estimasi)
  cookMinutes: number;
  defaultServings: number;
  isHealthy: boolean;
  isSimpleIngredients: boolean;
  ingredients: { item: string; qty: string }[];
  steps: string[];
  reasonTemplate: string;
}

export interface RecipeRecommendation extends RecipeItem {
  servings: number;
  totalEstimatedMin: number;
  totalEstimatedMax: number;
  estimatedRemainingAfter: number;
  fitsBudget: boolean;
  reason: string;
  isEstimateDisclaimer: string;
}

export interface RecipeFilterOptions {
  sortBy?: 'cheapest' | 'fastest';
  healthyOnly?: boolean;
  simpleOnly?: boolean;
  servings?: number;
}

export const INDONESIAN_RECIPES: RecipeItem[] = [
  {
    id: 'nasi-telur-kecap',
    name: 'Nasi Telur Kecap Pontianak',
    emoji: '🍳',
    estimatedCostMin: 8000,
    estimatedCostMax: 12000,
    cookMinutes: 10,
    defaultServings: 1,
    isHealthy: false,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Nasi putih', qty: '1 piring' },
      { item: 'Telur ayam', qty: '2 butir' },
      { item: 'Bawang putih (cincang)', qty: '2 siung' },
      { item: 'Kecap manis', qty: '1.5 sdm' },
      { item: 'Minyak goreng & sedikit air', qty: 'secukupnya' },
    ],
    steps: [
      'Tumis bawang putih cincang hingga harum kecokelatan.',
      'Ceplok 2 butir telur di wajan yang sama, beri sedikit lada dan garam.',
      'Tuang kecap manis dan 2 sdm air, biarkan bumbu meresap selama 1 menit.',
      'Sajikan hangat di atas nasi putih.',
    ],
    reasonTemplate: 'Sangat hemat, cepat dibuat dalam 10 menit, dan memakai bahan dapur paling dasar.',
  },
  {
    id: 'tumis-kangkung-tempe',
    name: 'Tumis Kangkung & Tempe Goreng',
    emoji: '🥬',
    estimatedCostMin: 8000,
    estimatedCostMax: 13000,
    cookMinutes: 15,
    defaultServings: 1,
    isHealthy: true,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Kangkung segar', qty: '1/2 ikat' },
      { item: 'Tempe', qty: '4 potong' },
      { item: 'Bawang merah & bawang putih', qty: '3 siung' },
      { item: 'Cabai rawit (opsional)', qty: '2 buah' },
      { item: 'Saus tiram / garam', qty: '1 sdt' },
    ],
    steps: [
      'Goreng tempe yang sudah dibumbui garam hingga keemasan, sisihkan.',
      'Tumis irisan bawang merah, bawang putih, dan cabai sampai harum.',
      'Masukkan kangkung, aduk cepat dengan api besar agar tetap hijau dan renyah.',
      'Tambahkan saus tiram/garam, masak 2 menit lalu sajikan bersama tempe.',
    ],
    reasonTemplate: 'Seimbang antara serat sayur dan protein nabati tempe dengan biaya sangat terjangkau.',
  },
  {
    id: 'sayur-sop-sederhana',
    name: 'Sayur Sop Wortel & Bakso/Telur',
    emoji: '🍲',
    estimatedCostMin: 10000,
    estimatedCostMax: 15000,
    cookMinutes: 20,
    defaultServings: 1,
    isHealthy: true,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Wortel & kentang', qty: '1 buah kecil' },
      { item: 'Kol & daun bawang', qty: 'secukupnya' },
      { item: 'Bakso sapi / telur puyuh', qty: '4 butir' },
      { item: 'Bawang putih & merica', qty: '2 siung' },
    ],
    steps: [
      'Didihkan 400 ml air bersama bawang putih geprek.',
      'Masukkan potongan wortel dan kentang, masak hingga setengah empuk.',
      'Tambahkan bakso, kol, garam, dan merica, masak 5 menit.',
      'Taburi daun bawang sebelum diangkat.',
    ],
    reasonTemplate: 'Menu kuah hangat yang sehat, mengenyangkan, dan ramah untuk anggaran harian.',
  },
  {
    id: 'orak-arik-telur-buncis',
    name: 'Orak-Arik Telur Buncis Wortel',
    emoji: '🥕',
    estimatedCostMin: 9000,
    estimatedCostMax: 14000,
    cookMinutes: 12,
    defaultServings: 1,
    isHealthy: true,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Telur ayam', qty: '1 butir' },
      { item: 'Buncis & wortel iris tipis', qty: '100 gram' },
      { item: 'Bawang putih', qty: '2 siung' },
      { item: 'Garam & lada', qty: 'secukupnya' },
    ],
    steps: [
      'Tumis bawang putih hingga harum, lalu orak-arik telur hingga matang.',
      'Masukkan irisan wortel dan buncis, beri 2 sdm air.',
      'Bumbui garam dan lada, aduk hingga sayur matang.',
    ],
    reasonTemplate: 'Menggabungkan protein dan sayuran dalam satu wajan dengan biaya minim.',
  },
  {
    id: 'tempe-orek-kecap',
    name: 'Tempe Orek Kecap & Nasi Hangat',
    emoji: '🍛',
    estimatedCostMin: 7000,
    estimatedCostMax: 11000,
    cookMinutes: 15,
    defaultServings: 1,
    isHealthy: false,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Tempe potong dadu', qty: '150 gram' },
      { item: 'Bawang merah & putih', qty: '3 siung' },
      { item: 'Kecap manis', qty: '2 sdm' },
      { item: 'Nasi putih', qty: '1 piring' },
    ],
    steps: [
      'Goreng dadu tempe hingga setengah kering, tiriskan.',
      'Tumis irisan bawang merah dan bawang putih sampai wangi.',
      'Masukkan tempe, kecap manis, dan sedikit air, aduk hingga mengental.',
    ],
    reasonTemplate: 'Salah satu lauk paling ekonomis untuk menjaga sisa anggaran tetap aman.',
  },
  {
    id: 'nasi-goreng-kampung',
    name: 'Nasi Goreng Kampung Hemat',
    emoji: '🍚',
    estimatedCostMin: 11000,
    estimatedCostMax: 16000,
    cookMinutes: 12,
    defaultServings: 1,
    isHealthy: false,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Nasi putih dingin', qty: '1 piring' },
      { item: 'Telur ayam', qty: '1 butir' },
      { item: 'Bawang merah, putih, cabai', qty: 'secukupnya' },
      { item: 'Kecap manis & garam', qty: '1 sdm' },
    ],
    steps: [
      'Tumis bumbu halus/iris hingga harum, masukkan telur dan orak-arik.',
      'Masukkan nasi putih, besarkan api, tambahkan kecap dan garam.',
      'Aduk merata selama 3–4 menit hingga berasap harum.',
    ],
    reasonTemplate: 'Cocok memanfaatkan nasi sisa kemarin agar tidak mubazir dan tetap lezat.',
  },
  {
    id: 'ayam-suwir-kemangi',
    name: 'Nasi Ayam Suwir Kemangi',
    emoji: '🍗',
    estimatedCostMin: 16000,
    estimatedCostMax: 24000,
    cookMinutes: 25,
    defaultServings: 1,
    isHealthy: true,
    isSimpleIngredients: false,
    ingredients: [
      { item: 'Dada ayam rebus suwir', qty: '120 gram' },
      { item: 'Daun kemangi', qty: '1 genggam' },
      { item: 'Bawang merah, putih, cabai, kunyit', qty: 'secukupnya' },
      { item: 'Nasi putih', qty: '1 piring' },
    ],
    steps: [
      'Rebus dada ayam hingga matang lalu suwir-suwir.',
      'Tumis bumbu halus hingga matang, masukkan ayam suwir.',
      'Tambahkan sedikit kaldu rebusan dan daun kemangi sebelum diangkat.',
    ],
    reasonTemplate: 'Tinggi protein dan tetap lebih hemat dibanding membeli lauk ayam jadi di luar.',
  },
  {
    id: 'oatmeal-pisang',
    name: 'Oatmeal Pisang & Madu/Susu',
    emoji: '🥣',
    estimatedCostMin: 9000,
    estimatedCostMax: 14000,
    cookMinutes: 5,
    defaultServings: 1,
    isHealthy: true,
    isSimpleIngredients: true,
    ingredients: [
      { item: 'Rolled/instant oat', qty: '4 sdm' },
      { item: 'Pisang matang', qty: '1 buah' },
      { item: 'Air hangat / susu cair', qty: '200 ml' },
    ],
    steps: [
      'Seduh oat dengan air hangat atau susu selama 3 menit.',
      'Tambahkan irisan pisang di atasnya dan sajikan.',
    ],
    reasonTemplate: 'Sangat cepat (5 menit), sehat, dan mengenyangkan untuk sarapan atau makan malam hemat.',
  },
];

export function recommendRecipes(
  budgetCtx: FoodBudgetContext,
  filters: RecipeFilterOptions = {}
): RecipeRecommendation[] {
  const servings = Math.max(1, Math.min(6, Math.round(filters.servings ?? 1)));

  let list = INDONESIAN_RECIPES.filter((r) => {
    if (filters.healthyOnly && !r.isHealthy) return false;
    if (filters.simpleOnly && !r.isSimpleIngredients) return false;
    return true;
  });

  const mapped: RecipeRecommendation[] = list.map((r) => {
    const totalEstimatedMin = r.estimatedCostMin * servings;
    const totalEstimatedMax = r.estimatedCostMax * servings;
    const avgCost = Math.round((totalEstimatedMin + totalEstimatedMax) / 2);
    const estimatedRemainingAfter = Math.max(0, budgetCtx.remainingToday - avgCost);
    const fitsBudget =
      budgetCtx.remainingToday <= 0
        ? totalEstimatedMax <= 12_000
        : totalEstimatedMin <= budgetCtx.remainingToday;

    const reason =
      budgetCtx.remainingToday <= 0
        ? `Batas harian sudah tercapai — resep ini termasuk kategori paling ekonomis (estimasi Rp ${totalEstimatedMin.toLocaleString('id-ID')}/porsi). ${r.reasonTemplate}`
        : `${r.reasonTemplate} Estimasi menyisakan ±Rp ${estimatedRemainingAfter.toLocaleString('id-ID')} dari sisa anggaran hari ini.`;

    return {
      ...r,
      servings,
      totalEstimatedMin,
      totalEstimatedMax,
      estimatedRemainingAfter,
      fitsBudget,
      reason,
      isEstimateDisclaimer: 'Harga merupakan estimasi rata-rata bahan rumah tangga, bukan harga toko aktual.',
    };
  });

  // Prioritaskan yang sesuai budget, lalu urutkan sesuai filter
  const budgetFiltered = mapped.filter((m) => m.fitsBudget);
  const finalPool = budgetFiltered.length > 0 ? budgetFiltered : mapped.slice(0, 3);

  return finalPool.sort((a, b) => {
    if (filters.sortBy === 'fastest') return a.cookMinutes - b.cookMinutes;
    return a.totalEstimatedMin - b.totalEstimatedMin;
  });
}
