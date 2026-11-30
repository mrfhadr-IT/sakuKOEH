'use client';

import { useState } from 'react';
import { hitungBep } from '@/lib/finance/hpp';
import { formatRupiah } from '@/lib/finance/format';

export default function BepCalculator() {
  const [fixedCost, setFixedCost] = useState('2000000');
  const [hpp, setHpp] = useState('7000');
  const [sellingPrice, setSellingPrice] = useState('15000');

  const res = hitungBep(
    parseInt(fixedCost, 10) || 0,
    parseInt(hpp, 10) || 0,
    parseInt(sellingPrice, 10) || 0,
  );

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
      <div>
        <h2 className="text-sm font-bold text-gray-900">⚖️ Kalkulator Break Even Point (BEP)</h2>
        <p className="text-xs text-gray-400">Hitung berapa unit yang harus terjual agar balik modal per bulan.</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-[11px] font-medium text-gray-600 mb-1">Biaya Tetap/Bln</label>
          <input type="number" min="0" value={fixedCost} onChange={(e) => setFixedCost(e.target.value)} className="input-field text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-600 mb-1">HPP/Unit</label>
          <input type="number" min="0" value={hpp} onChange={(e) => setHpp(e.target.value)} className="input-field text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-600 mb-1">Harga Jual/Unit</label>
          <input type="number" min="0" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="input-field text-xs" />
        </div>
      </div>
      <div className="bg-emerald-50 rounded-xl p-3 text-xs flex items-center justify-between">
        {res.bepUnit === Infinity ? (
          <span className="text-red-600 font-medium">Harga jual harus lebih tinggi dari HPP.</span>
        ) : (
          <>
            <span className="text-emerald-800">
              Titik Impas: <strong>{res.bepUnit} unit/bulan</strong>
            </span>
            <span className="font-bold text-emerald-700">{formatRupiah(res.bepRupiah)}</span>
          </>
        )}
      </div>
    </div>
  );
}
