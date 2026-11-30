import { NextResponse } from 'next/server';
import {
  calculateFoodBudgetContext,
  recommendRecipes,
  type RecipeFilterOptions,
} from '@/lib/finance/food-advisor';

/**
 * POST /api/food/recipes
 * Menghasilkan rekomendasi resep makanan sesuai sisa anggaran harian.
 * Jika GEMINI_API_KEY tersedia di server, dapat memperkaya catatan tips hemat;
 * jika tidak ada atau gagal, tetap mengembalikan rekomendasi terhitung secara deterministik.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const dailyLimit = Number(body.dailyLimit ?? 0);
    const spentToday = Number(body.spentToday ?? 0);
    const filters: RecipeFilterOptions = {
      sortBy: body.sortBy === 'fastest' ? 'fastest' : 'cheapest',
      healthyOnly: Boolean(body.healthyOnly),
      simpleOnly: Boolean(body.simpleOnly),
      servings: Number(body.servings ?? 1),
    };

    const budgetContext = calculateFoodBudgetContext(dailyLimit, spentToday);
    const recipes = recommendRecipes(budgetContext, filters);

    return NextResponse.json({
      budgetContext,
      recipes,
      source: 'sakuKOEH-recipe-engine',
      note: 'Seluruh estimasi harga adalah perkiraan bahan makanan rumahan (bukan harga aktual toko).',
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses rekomendasi resep.' },
      { status: 400 }
    );
  }
}
