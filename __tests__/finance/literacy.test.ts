import { describe, it, expect } from 'vitest';
import {
  LITERACY_CATEGORIES,
  LITERACY_MODULES,
  LITERACY_QUIZZES,
  answerFinancialLiteracyQuestion,
  computeLiteracyProgress,
  getContextualLiteracyTip,
} from '@/lib/finance/literacy';

describe('Financial Literacy Engine', () => {
  it('menyediakan seluruh 7 kategori literasi keuangan', () => {
    expect(LITERACY_CATEGORIES).toHaveLength(7);
    const ids = LITERACY_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(['basics', 'budgeting', 'saving', 'investment', 'debt', 'planning', 'psychology']);
  });

  it('menyediakan materi edukasi untuk seluruh mode (pelajar, umkm, keluarga)', () => {
    const modes = ['pelajar', 'umkm', 'keluarga'] as const;
    for (const m of modes) {
      const count = LITERACY_MODULES.filter((mod) => mod.modes.includes(m)).length;
      expect(count).toBeGreaterThanOrEqual(5);
    }
  });

  it('menghitung Financial Literacy Level berdasarkan materi & skor kuis, bukan membaca saja', () => {
    const readOnly = computeLiteracyProgress({
      readModuleIds: LITERACY_MODULES.map((m) => m.id),
      quizAttempts: [],
    });
    expect(readOnly.level).toBe(1);

    const intermediate = computeLiteracyProgress({
      readModuleIds: ['basics-cashflow-kebutuhan', 'budget-metode-evaluasi'],
      quizAttempts: [{ id: '1', date: '2026-11-26', category: 'basics', difficulty: 'pemula', score: 4, total: 5, percentage: 80 }],
    });
    expect(intermediate.level).toBe(2);

    const advanced = computeLiteracyProgress({
      readModuleIds: LITERACY_MODULES.slice(0, 5).map((m) => m.id),
      quizAttempts: [
        { id: '1', date: '2026-11-26', category: 'basics', difficulty: 'pemula', score: 4, total: 5, percentage: 80 },
        { id: '2', date: '2026-11-26', category: 'investment', difficulty: 'lanjutan', score: 4, total: 5, percentage: 80 },
      ],
    });
    expect(advanced.level).toBe(3);
  });

  it('menghasilkan edukasi kontekstual sesuai fitur & menyertakan disclaimer untuk investasi', () => {
    const invTip = getContextualLiteracyTip({ context: 'investasi', mode: 'pelajar' });
    expect(invTip.disclaimer).toBeTruthy();

    const umkmTip = getContextualLiteracyTip({ context: 'dashboard', mode: 'umkm' });
    expect(umkmTip.moduleId).toBe('basics-umkm-pisah-kas');
  });

  it('AI Financial Education Assistant menyertakan sumber & tidak menjanjikan untung pasti', () => {
    const res = answerFinancialLiteracyQuestion('Jelaskan risiko investasi dan inflasi', 'pelajar');
    expect(res.sources.length).toBeGreaterThan(0);
    expect(res.answer.toLowerCase()).toContain('risiko');
    expect(LITERACY_QUIZZES.length).toBeGreaterThanOrEqual(8);
  });
});
