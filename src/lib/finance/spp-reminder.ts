/**
 * SPP Reminder — Keluarga
 * 
 * Menghitung status jatuh tempo SPP setiap anak
 * dan menghasilkan daftar reminder berprioritas.
 */

export interface ChildSpp {
  childId: string;
  childName: string;
  schoolName: string;
  sppAmount: number;   // Rupiah per bulan
  sppDueDay: number;   // Tanggal jatuh tempo (1–28)
}

export interface SppStatus {
  childId: string;
  childName: string;
  schoolName: string;
  sppAmount: number;
  dueDate: Date;
  billingMonth: string; // 'YYYY-MM'
  status: 'terlambat' | 'jatuh-tempo-segera' | 'aman';
  sisaHari: number;     // Negatif jika sudah terlambat
  pesanReminder: string;
}

/**
 * Hitung status SPP setiap anak untuk bulan berjalan.
 * @param children Daftar anak aktif dengan info SPP
 * @param today Tanggal referensi (default: hari ini)
 * @param paidChildIds Set childId yang sudah membayar SPP bulan ini
 */
export function hitungSppStatus(
  children: ChildSpp[],
  paidChildIds: Set<string> = new Set(),
  today: Date = new Date(),
): SppStatus[] {
  const year = today.getFullYear();
  const month = today.getMonth();
  const billingMonth = `${year}-${String(month + 1).padStart(2, '0')}`;

  return children
    .filter((c) => !paidChildIds.has(c.childId))
    .map((child) => {
      const dueDate = new Date(year, month, child.sppDueDay);
      const msPerDay = 1000 * 60 * 60 * 24;
      const startOfToday = new Date(year, month, today.getDate());
      const sisaHari = Math.round((dueDate.getTime() - startOfToday.getTime()) / msPerDay);

      let status: SppStatus['status'];
      let pesanReminder: string;

      if (sisaHari < 0) {
        status = 'terlambat';
        pesanReminder = `SPP ${child.childName} terlambat ${Math.abs(sisaHari)} hari! Segera bayar.`;
      } else if (sisaHari <= 7) {
        status = 'jatuh-tempo-segera';
        pesanReminder = `SPP ${child.childName} jatuh tempo dalam ${sisaHari} hari (tgl ${child.sppDueDay}).`;
      } else {
        status = 'aman';
        pesanReminder = `SPP ${child.childName} jatuh tempo tgl ${child.sppDueDay} (${sisaHari} hari lagi).`;
      }

      return {
        childId: child.childId,
        childName: child.childName,
        schoolName: child.schoolName,
        sppAmount: child.sppAmount,
        dueDate,
        billingMonth,
        status,
        sisaHari,
        pesanReminder,
      };
    })
    .sort((a, b) => a.sisaHari - b.sisaHari); // Terlambat / paling dekat jatuh tempo dulu
}
