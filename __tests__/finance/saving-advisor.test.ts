import { describe, it, expect } from 'vitest';
import {
  analyzeGoalFeasibility,
  evaluateRiskProfile,
  recommendInstruments,
  simulateInvestmentScenarios,
  generateGoalGapSolutions,
} from '../../src/lib/finance/saving-advisor';

describe('Smart Saving Advisor — Goal Feasibility Analysis', () => {
  it('menghitung contoh kasus Membeli Motor dengan tepat', () => {
    const res = analyzeGoalFeasibility({
      name: 'Membeli Motor',
      targetAmount: 15_000_000,
      collectedAmount: 0,
      monthlySaving: 200_000,
      months: 36,
      startDate: '2026-01-01',
      priority: 'tinggi',
      flexibility: 'fleksibel',
    });

    expect(res.totalSetoran).toBe(7_200_000);
    expect(res.kesenjanganDana).toBe(7_800_000);
    expect(res.kebutuhanSetoranTanpaInvestasi).toBe(416_667);
    expect(res.status).toBe('tidak-realistis');
  });

  it('menandai target realistis jika setoran mencukupi', () => {
    const res = analyzeGoalFeasibility({
      name: 'Laptop',
      targetAmount: 6_000_000,
      collectedAmount: 1_200_000,
      monthlySaving: 400_000,
      months: 12,
      startDate: '2026-01-01',
      priority: 'sedang',
      flexibility: 'fleksibel',
    });

    expect(res.kesenjanganDana).toBe(0);
    expect(res.status).toBe('realistis');
  });
});

describe('Smart Saving Advisor — Risk Profiling & Recommendations', () => {
  it('meminta kelengkapan jawaban jika belum lengkap', () => {
    const res = evaluateRiskProfile({ dropResponse: 'tahan-tunggu' });
    expect(res.isComplete).toBe(false);
    expect(res.profile).toBeNull();
  });

  it('mengklasifikasikan profil konservatif ketika butuh likuiditas cepat dan belum ada dana darurat', () => {
    const res = evaluateRiskProfile({
      dropResponse: 'jual-semua',
      fixedDate: 'pasti',
      hasEmergencyFund: 'belum',
      fastLiquidity: 'ya',
      maxLossTolerance: '0-5',
      priorityGoal: 'keamanan',
    });
    expect(res.isComplete).toBe(true);
    expect(res.profile).toBe('konservatif');
  });

  it('tujuan < 1 tahun mengutamakan stabilitas dan likuiditas', () => {
    const recs = recommendInstruments(6, 'agresif', { needsFastLiquidity: true, monthlySaving: 500_000 });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.instrument.id === 'rdpu')).toBe(true);
  });
});

describe('Smart Saving Advisor — Simulation & Gap Solutions', () => {
  it('menghasilkan 3 skenario simulasi dan solusi A-E untuk Membeli Motor', () => {
    const sims = simulateInvestmentScenarios(15_000_000, 0, 200_000, 36);
    expect(sims).toHaveLength(3);
    expect(sims[0].totalModalDisetor).toBe(7_200_000);
    // Dengan Rp200.000/bln selama 36 bln, bahkan skenario optimistis tidak menjanjikan Rp15jt
    expect(sims[1].estimasiNilaiAkhir).toBeLessThan(15_000_000);
    expect(sims[1].kesenjanganTerhadapTarget).toBeGreaterThan(0);

    const solutions = generateGoalGapSolutions(15_000_000, 0, 200_000, 36, sims);
    expect(solutions.map((s) => s.id)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(solutions[0].newMonthlySaving).toBe(416_667);
  });
});
