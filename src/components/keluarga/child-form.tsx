'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface Props {
  userId: string;
}

export default function ChildForm({ userId }: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [grade, setGrade] = useState('');
  const [sppAmount, setSppAmount] = useState('');
  const [dueDay, setDueDay] = useState('10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Nama anak wajib diisi.'); return; }
    setLoading(true);
    const { error: err } = await supabase.from('children').insert({
      user_id: userId,
      name: name.trim(),
      school_name: schoolName.trim() || null,
      grade: grade.trim() || null,
      spp_amount: parseInt(sppAmount, 10) || 0,
      spp_due_day: Math.min(28, Math.max(1, parseInt(dueDay, 10) || 10)),
    });
    setLoading(false);
    if (err) { setError('Gagal menyimpan profil anak.'); return; }
    setOpen(false);
    setName(''); setSchoolName(''); setGrade(''); setSppAmount(''); setDueDay('10');
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true); }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 rounded-xl hover:bg-amber-700"
      >
        <Plus className="w-3.5 h-3.5" /> Tambah Anak
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Tambah Profil Anak</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nama Anak</label>
                <input type="text" placeholder="Contoh: Raka" value={name} onChange={(e) => setName(e.target.value)} className="input-field" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nama Sekolah</label>
                  <input type="text" placeholder="SDN 01 Pagi" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Kelas</label>
                  <input type="text" placeholder="Kelas 4" value={grade} onChange={(e) => setGrade(e.target.value)} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nominal SPP (Rp)</label>
                  <input type="number" min="0" placeholder="350000" value={sppAmount} onChange={(e) => setSppAmount(e.target.value)} className="input-field" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Jatuh Tempo (Tgl 1–28)</label>
                  <input type="number" min="1" max="28" value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="input-field" required />
                </div>
              </div>
              {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
              <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-600 text-white font-semibold rounded-xl hover:bg-amber-700">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Profil Anak
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
