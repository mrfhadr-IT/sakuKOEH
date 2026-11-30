import { describe, it, expect } from 'vitest';
import {
  calculateFoodBudgetContext,
  recommendRecipes,
} from '../../src/lib/finance/food-advisor';

describe('Smart Food & Budget Recommendation — Perhitungan Anggaran', () => {
  it('Skenario 1: Anggaran harian besar menghasilkan tier longgar', () => {
    const ctx = calculateFoodBudgetContext(120_000, 0);
    expect(ctx.remainingToday).toBe(120_000);
    expect(ctx.budgetTier).toBe('longgar');
    expect(ctx.isOverLimit).toBe(false);
  });

  it('Skenario 2: Anggaran harian kecil menghasilkan tier ketat dan membatasi resep', () => {
    const ctx = calculateFoodBudgetContext(12_000, 0);
    expect(ctx.remainingToday).toBe(12_000);
    expect(ctx.budgetTier).toBe('ketat');
    const recs = recommendRecipes(ctx, { sortBy: 'cheapest' });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.totalEstimatedMin <= 12_000)).toBe(true);
  });

  it('Skenario 3: Contoh kasus batas Rp62.526 terpakai Rp12.000 → sisa Rp50.526', () => {
    const ctx = calculateFoodBudgetContext(62_526, 12_000);
    expect(ctx.remainingToday).toBe(50_526);
    const recs = recommendRecipes(ctx, { sortBy: 'cheapest' });
    expect(recs[0].estimatedRemainingAfter).toBeGreaterThan(0);
    expect(recs[0].estimatedRemainingAfter).toBeLessThan(50_526);
  });

  it('Skenario 4: Melewati batas harian tidak menghasilkan angka negatif', () => {
    const ctx = calculateFoodBudgetContext(50_000, 65_000);
    expect(ctx.remainingToday).toBe(0);
    expect(ctx.recommendedMaxPerMeal).toBe(0);
    expect(ctx.isOverLimit).toBe(true);
    expect(ctx.budgetTier).toBe('habis');
    const recs = recommendRecipes(ctx);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].estimatedRemainingAfter).toBe(0);
  });

  it('Skenario 10: Filter resep sehat, waktu tercepat, dan porsi ganda bekerja akurat', () => {
    const ctx = calculateFoodBudgetContext(80_000, 10_000);
    const recs = recommendRecipes(ctx, {
      sortBy: 'fastest',
      healthyOnly: true,
      simpleOnly: true,
      servings: 2,
    });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.isHealthy && r.isSimpleIngredients && r.servings === 2)).toBe(true);
    for (let i = 1; i < recs.length; i++) {
      expect(recs[i].cookMinutes).toBeGreaterThanOrEqual(recs[i - 1].cookMinutes);
    }
  });
});
