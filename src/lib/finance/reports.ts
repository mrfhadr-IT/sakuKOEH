/**
 * Agregasi Laporan Keuangan Bulanan (Recharts + Ekspor PDF/Excel)
 */

export interface ReportTransactionInput {
  id: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  categoryName: string;
  note?: string | null;
}

export interface DailyFlowPoint {
  date: string;    // DD
  fullDate: string;
  income: number;
  expense: number;
}

export interface CategoryBreakdownPoint {
  name: string;
  value: number;
  pct: number;
}

export interface MonthlyReportSummary {
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  dailySeries: DailyFlowPoint[];
  expenseByCategory: CategoryBreakdownPoint[];
  needsVsWants: { needs: number; wants: number; needsPct: number; wantsPct: number };
}

const WANTS_KEYWORDS = ['hiburan', 'jajan', 'kopi', 'langganan', 'liburan', 'game', 'lainnya'];

export function buildMonthlyReport(transactions: ReportTransactionInput[]): MonthlyReportSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let needs = 0;
  let wants = 0;

  const dailyMap: Record<string, { income: number; expense: number }> = {};
  const categoryMap: Record<string, number> = {};

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;

    if (!dailyMap[tx.transactionDate]) {
      dailyMap[tx.transactionDate] = { income: 0, expense: 0 };
    }

    if (tx.type === 'income') {
      totalIncome += tx.amount;
      dailyMap[tx.transactionDate].income += tx.amount;
    } else if (tx.type === 'expense') {
      totalExpense += tx.amount;
      dailyMap[tx.transactionDate].expense += tx.amount;
      categoryMap[tx.categoryName] = (categoryMap[tx.categoryName] ?? 0) + tx.amount;

      const lower = tx.categoryName.toLowerCase();
      if (WANTS_KEYWORDS.some((kw) => lower.includes(kw))) {
        wants += tx.amount;
      } else {
        needs += tx.amount;
      }
    }
  }

  const dailySeries: DailyFlowPoint[] = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fullDate, val]) => ({
      date: fullDate.slice(8, 10),
      fullDate,
      income: val.income,
      expense: val.expense,
    }));

  const expenseByCategory: CategoryBreakdownPoint[] = Object.entries(categoryMap)
    .sort(([, a], [, b]) => b - a)
    .map(([name, value]) => ({
      name,
      value,
      pct: totalExpense > 0 ? Math.round((value / totalExpense) * 100) : 0,
    }));

  const needsPct = totalExpense > 0 ? Math.round((needs / totalExpense) * 100) : 0;
  const wantsPct = totalExpense > 0 ? Math.max(0, 100 - needsPct) : 0;

  return {
    totalIncome,
    totalExpense,
    netCashFlow: totalIncome - totalExpense,
    dailySeries,
    expenseByCategory,
    needsVsWants: { needs, wants, needsPct, wantsPct },
  };
}
