'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2, Check } from 'lucide-react';
import { updateUserProfile } from '@/lib/firebase/db';
import { signOut } from '@/lib/firebase/auth';

interface Props {
  userId: string;
  initialName: string;
}

export default function ProfileActions({ userId, initialName }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setSaved(false);
    await updateUserProfile(userId, { full_name: name.trim() });
    setSaving(false);
    setSaved(true);
    router.refresh();
  };

  const handleLogout = async () => {
    await signOut();
    router.push('/');
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSaveName} className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <label className="block text-xs font-semibold text-gray-700" htmlFor="profile-name">Ubah Nama Tampilan</label>
        <div className="flex gap-2">
          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field flex-1"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-gray-900 text-white text-xs font-semibold rounded-xl hover:bg-gray-800 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : saved ? <Check className="w-3.5 h-3.5" /> : null}
            Simpan
          </button>
        </div>
      </form>

      <button
        type="button"
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 py-3 bg-white border border-red-200 text-red-600 font-semibold text-sm rounded-xl hover:bg-red-50 transition-colors"
      >
        <LogOut className="w-4 h-4" /> Keluar dari Akun
      </button>
    </div>
  );
}
