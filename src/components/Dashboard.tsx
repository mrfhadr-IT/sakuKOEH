'use client';

import React from 'react';
import { useDompetku } from '@/hooks/useDompetku';
import { formatCurrency } from '@/lib/finance/format';

/**
 * Dashboard component – menampilkan ringkasan utama (total dana, pengeluaran, target).
 * Menggunakan hook `useDompetku` untuk data.
 */
export default function Dashboard() {
  const { S, cats, tx, targets, sum, isIn } = useDompetku();

  // Hitung total dana bulan ini (alokasi + pemasukan)
  const incomeMonth = sum(tx.filter(isIn));
  const totalDana = S.alok + incomeMonth;
  const totalPengeluaran = sum(tx.filter((t) => !isIn(t)));
  const sisa = totalDana - totalPengeluaran;
  const usedPct = totalDana > 0 ? Math.round((totalPengeluaran / totalDana) * 100) : 0;

  return (
    <section className="p-6">
      <h2 className="text-2xl font-bold mb-4">Dashboard</h2>
      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <div className="card p-4">
          <h3 className="font-medium mb-2">Total dana bulan ini</h3>
          <p className="text-2xl">{formatCurrency(totalDana)}</p>
        </div>
        <div className="card p-4">
          <h3 className="font-medium mb-2">Pengeluaran</h3>
          <p className="text-xl">{formatCurrency(totalPengeluaran)}</p>
          <div className="mt-2 h-2 bg-gray-200 rounded">
            <div
              className="h-full bg-primary rounded"
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="text-sm mt-1">{usedPct}% terpakai</p>
        </div>
      </div>

      {/* Target menabung */}
      <div className="card p-4">
        <h3 className="font-medium mb-2">Target Menabung</h3>
        {targets.length === 0 ? (
          <p className="note">Belum ada target.</p>
        ) : (
          <ul className="space-y-2">
            {targets.map((t, i) => {
              const pct = Math.round((t.v / t.t) * 100);
              return (
                <li key={i} className="flex justify-between items-center">
                  <span>{t.n}</span>
                  <div className="flex items-center gap-2 w-48">
                    <span className="text-sm">{pct}%</span>
                    <div className="flex-1 h-2 bg-gray-200 rounded">
                      <div
                        className="h-full bg-primary rounded"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
