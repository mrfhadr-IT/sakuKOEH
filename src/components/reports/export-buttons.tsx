'use client';

import { FileDown, FileSpreadsheet } from 'lucide-react';
import type { ReportTransactionInput, MonthlyReportSummary } from '@/lib/finance/reports';
import { formatRupiah } from '@/lib/finance/format';

interface Props {
  monthYear: string;
  categoryLabel: string;
  summary: MonthlyReportSummary;
  transactions: ReportTransactionInput[];
}

export default function ExportButtons({ monthYear, categoryLabel, summary, transactions }: Props) {
  const handleExportPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Laporan Keuangan sakuKOEH (${categoryLabel})`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Periode: ${monthYear}`, 14, 25);
    doc.text(`Total Pemasukan: ${formatRupiah(summary.totalIncome)}`, 14, 32);
    doc.text(`Total Pengeluaran: ${formatRupiah(summary.totalExpense)}`, 14, 38);
    doc.text(`Arus Kas Bersih: ${formatRupiah(summary.netCashFlow)}`, 14, 44);

    autoTable(doc, {
      startY: 52,
      head: [['Tanggal', 'Tipe', 'Kategori', 'Nominal', 'Catatan']],
      body: transactions.map((t) => [
        t.transactionDate,
        t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer',
        t.categoryName,
        formatRupiah(t.amount),
        t.note ?? '-',
      ]),
    });

    doc.save(`laporan-sakukoeh-${categoryLabel.toLowerCase()}-${monthYear}.pdf`);
  };

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = transactions.map((t) => ({
      Tanggal: t.transactionDate,
      Tipe: t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer',
      Kategori: t.categoryName,
      Nominal: t.amount,
      Catatan: t.note ?? '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');

    const summarySheet = XLSX.utils.json_to_sheet([
      { Keterangan: 'Mode', Nilai: categoryLabel },
      { Keterangan: 'Periode', Nilai: monthYear },
      { Keterangan: 'Total Pemasukan', Nilai: summary.totalIncome },
      { Keterangan: 'Total Pengeluaran', Nilai: summary.totalExpense },
      { Keterangan: 'Arus Kas Bersih', Nilai: summary.netCashFlow },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

    XLSX.writeFile(wb, `laporan-sakukoeh-${categoryLabel.toLowerCase()}-${monthYear}.xlsx`);
  };

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleExportPdf}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50"
      >
        <FileDown className="w-3.5 h-3.5 text-red-500" /> Unduh PDF
      </button>
      <button
        type="button"
        onClick={handleExportExcel}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Unduh Excel
      </button>
    </div>
  );
}
