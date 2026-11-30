/**
 * Kalkulasi Target Tabungan & Dana Darurat
 */

export interface SavingsProgress {
  remainingAmount: number;
  progressPct: number;
  estimatedMonths: number | null; // null jika monthlyPlan <= 0
}

export function hitungTargetTabungan(
  targetAmount: number,
  currentAmount: number,
  monthlySavingPlan: number,
): SavingsProgress {
  if (targetAmount <= 0) {
    return { remainingAmount: 0, progressPct: 100, estimatedMonths: 0 };
  }
  const remainingAmount = Math.max(0, targetAmount - currentAmount);
  const progressPct = Math.min(100, Math.round((currentAmount / targetAmount) * 100));
  if (remainingAmount === 0) {
    return { remainingAmount: 0, progressPct: 100, estimatedMonths: 0 };
  }
  const estimatedMonths = monthlySavingPlan > 0 ? Math.ceil(remainingAmount / monthlySavingPlan) : null;
  return { remainingAmount, progressPct, estimatedMonths };
}

export interface EmergencyFundResult {
  minTarget: number;   // 3x pengeluaran bulanan
  idealTarget: number; // 6x pengeluaran bulanan
  currentAmount: number;
  progressMinPct: number;
  progressIdealPct: number;
  status: 'belum-aman' | 'cukup' | 'ideal';
}

export function hitungDanaDarurat(
  monthlyExpense: number,
  currentEmergencyFund: number,
): EmergencyFundResult {
  const minTarget = Math.max(0, Math.round(monthlyExpense * 3));
  const idealTarget = Math.max(0, Math.round(monthlyExpense * 6));
  const progressMinPct = minTarget > 0 ? Math.min(100, Math.round((currentEmergencyFund / minTarget) * 100)) : 100;
  const progressIdealPct = idealTarget > 0 ? Math.min(100, Math.round((currentEmergencyFund / idealTarget) * 100)) : 100;

  let status: EmergencyFundResult['status'] = 'belum-aman';
  if (idealTarget > 0 && currentEmergencyFund >= idealTarget) status = 'ideal';
  else if (minTarget > 0 && currentEmergencyFund >= minTarget) status = 'cukup';

  return { minTarget, idealTarget, currentAmount: currentEmergencyFund, progressMinPct, progressIdealPct, status };
}
