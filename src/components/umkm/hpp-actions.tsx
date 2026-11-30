'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatRupiah } from '@/lib/finance/format';
import { hitungHpp } from '@/lib/finance/hpp';

interface MaterialOption {
  id: string;
  name: string;
  unit: string;
  unit_price: number;
}

interface Props {
  userId: string;
  materials: MaterialOption[];
}

export default function HppActions({ userId, materials }: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<'material' | 'product' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Material state
  const [matName, setMatName] = useState('');
  const [matUnit, setMatUnit] = useState('kg');
  const [matPrice, setMatPrice] = useState('');
  const [matStock, setMatStock] = useState('0');

  // Product state
  const [prodName, setProdName] = useState('');
  const [prodCost, setProdCost] = useState('0');
  const [prodMargin, setProdMargin] = useState('30');
  const [prodSelling, setProdSelling] = useState('');
  const [recipeItems, setRecipeItems] = useState<{ materialId: string; quantity: string }[]>([]);

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!matName.trim()) { setError('Nama bahan wajib diisi.'); return; }
    setLoading(true);
    const { error: err } = await supabase.from('materials').insert({
      user_id: userId,
      name: matName.trim(),
      unit: matUnit.trim() || 'pcs',
      unit_price: parseInt(matPrice, 10) || 0,
      stock_qty: parseFloat(matStock) || 0,
    });
    setLoading(false);
    if (err) { setError('Gagal menambah bahan baku.'); return; }
    setMode(null);
    setMatName(''); setMatPrice(''); setMatStock('0');
    router.refresh();
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!prodName.trim()) { setError('Nama produk wajib diisi.'); return; }
    setLoading(true);

    const { data: prod, error: prodErr } = await supabase
      .from('products')
      .insert({
        user_id: userId,
        name: prodName.trim(),
        production_cost: parseInt(prodCost, 10) || 0,
        target_margin_pct: parseFloat(prodMargin) || 30,
        selling_price: prodSelling ? parseInt(prodSelling, 10) : null,
      })
      .select('id')
      .single();

    if (prodErr || !prod) {
      setLoading(false);
      setError('Gagal menambah produk.');
      return;
    }

    const validItems = recipeItems.filter((r) => r.materialId && parseFloat(r.quantity) > 0);
    if (validItems.length > 0) {
      const { error: pmErr } = await supabase.from('product_materials').insert(
        validItems.map((r) => ({
          user_id: userId,
          product_id: prod.id,
          material_id: r.materialId,
          quantity: parseFloat(r.quantity),
        })),
      );
      if (pmErr) {
        setLoading(false);
        setError('Produk tersimpan, tetapi komposisi bahan gagal disimpan.');
        router.refresh();
        return;
      }
    }

    setLoading(false);
    setMode(null);
    setProdName(''); setProdCost('0'); setProdMargin('30'); setProdSelling(''); setRecipeItems([]);
    router.refresh();
  };

  // Live HPP Preview
  const previewInputs = recipeItems
    .map((r) => {
      const m = materials.find((x) => x.id === r.materialId);
      const qty = parseFloat(r.quantity) || 0;
      return m && qty > 0 ? { name: m.name, quantity: qty, unitPrice: m.unit_price } : null;
    })
    .filter(Boolean) as { name: string; quantity: number; unitPrice: number }[];
  const previewHpp = hitungHpp(previewInputs, parseInt(prodCost, 10) || 0, parseFloat(prodMargin) || 0);

  return (
    <>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { setError(null); setMode('material'); }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100"
        >
          <Plus className="w-3.5 h-3.5" /> Bahan Baku
        </button>
        <button
          type="button"
          onClick={() => { setError(null); setMode('product'); }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700"
        >
          <Plus className="w-3.5 h-3.5" /> Tambah Produk
        </button>
      </div>

      {mode && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 max-h-[90dvh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">
                {mode === 'material' ? 'Tambah Bahan Baku' : 'Tambah Produk & Hitung HPP'}
              </h2>
              <button type="button" onClick={() => setMode(null)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            {mode === 'material' ? (
              <form onSubmit={handleAddMaterial} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nama Bahan</label>
                  <input type="text" placeholder="Contoh: Tepung Terigu" value={matName} onChange={(e) => setMatName(e.target.value)} className="input-field" required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Satuan</label>
                    <input type="text" placeholder="kg, gr, ml, pcs" value={matUnit} onChange={(e) => setMatUnit(e.target.value)} className="input-field" required />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Harga per Satuan (Rp)</label>
                    <input type="number" min="0" placeholder="12000" value={matPrice} onChange={(e) => setMatPrice(e.target.value)} className="input-field" required />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Stok Awal</label>
                  <input type="number" min="0" step="0.01" value={matStock} onChange={(e) => setMatStock(e.target.value)} className="input-field" />
                </div>
                {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700">
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Bahan
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nama Produk</label>
                  <input type="text" placeholder="Contoh: Roti Bakar Cokelat" value={prodName} onChange={(e) => setProdName(e.target.value)} className="input-field" required />
                </div>

                {/* Komposisi Bahan */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-gray-600">Komposisi Bahan Baku</label>
                    {materials.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setRecipeItems((prev) => [...prev, { materialId: materials[0].id, quantity: '1' }])}
                        className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                      >
                        + Tambah Bahan
                      </button>
                    )}
                  </div>
                  {materials.length === 0 ? (
                    <p className="text-xs text-gray-400">Belum ada bahan baku. Tambahkan bahan baku dulu jika ingin menghitung dari resep.</p>
                  ) : (
                    <div className="space-y-2">
                      {recipeItems.map((item, idx) => (
                        <div key={idx} className="flex gap-2 items-center">
                          <select
                            value={item.materialId}
                            onChange={(e) => setRecipeItems((prev) => prev.map((r, i) => i === idx ? { ...r, materialId: e.target.value } : r))}
                            className="input-field flex-1"
                          >
                            {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({formatRupiah(m.unit_price)}/{m.unit})</option>)}
                          </select>
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={item.quantity}
                            onChange={(e) => setRecipeItems((prev) => prev.map((r, i) => i === idx ? { ...r, quantity: e.target.value } : r))}
                            className="input-field w-20"
                            placeholder="Qty"
                          />
                          <button type="button" onClick={() => setRecipeItems((prev) => prev.filter((_, i) => i !== idx))} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Biaya Produksi/Unit (Rp)</label>
                    <input type="number" min="0" value={prodCost} onChange={(e) => setProdCost(e.target.value)} className="input-field" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Target Margin (%)</label>
                    <input type="number" min="0" max="99" value={prodMargin} onChange={(e) => setProdMargin(e.target.value)} className="input-field" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Harga Jual Saat Ini (opsional, Rp)</label>
                  <input type="number" min="0" placeholder={`Saran: ${previewHpp.suggestedPriceMarkup}`} value={prodSelling} onChange={(e) => setProdSelling(e.target.value)} className="input-field" />
                </div>

                {/* Live Preview */}
                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex justify-between text-emerald-800">
                    <span>Estimasi HPP per Unit:</span>
                    <span className="font-bold">{formatRupiah(previewHpp.hpp)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Saran Harga Jual (markup {prodMargin || 0}%):</span>
                    <span className="font-semibold">{formatRupiah(previewHpp.suggestedPriceMarkup)}</span>
                  </div>
                </div>

                {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700">
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Produk
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
