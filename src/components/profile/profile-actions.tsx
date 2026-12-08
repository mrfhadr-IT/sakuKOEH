'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2, Check } from 'lucide-react';
import { updateUserProfile } from '@/lib/firebase/db';
import { useAuth } from '@/lib/firebase/AuthContext';

interface Props {
  userId: string;
  initialName: string;
}

export default function ProfileActions({ userId, initialName }: Props) {
  const router = useRouter();
  const { logout } = useAuth();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setSaved(false);
    setActionError(null);
    try {
      await updateUserProfile(userId, { full_name: name.trim() });
      setSaved(true);
      router.refresh();
    } catch {
      setActionError('Gagal memperbarui nama tampilan.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setActionError(null);
    try {
      await logout();
      router.replace('/');
      router.refresh();
    } catch {
      setActionError('Gagal keluar dari akun. Coba lagi.');
      setLoggingOut(false);
    }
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

      {actionError && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2" role="alert">
          {actionError}
        </p>
      )}

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="w-full flex items-center justify-center gap-2 py-3 bg-white border border-red-200 text-red-600 font-semibold text-sm rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
      >
        {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
        {loggingOut ? 'Sedang keluar...' : 'Keluar dari Akun'}
      </button>
    </div>
  );
}
