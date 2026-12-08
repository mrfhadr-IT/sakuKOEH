'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDompetku } from '@/hooks/useDompetku';
import { useAuth } from '@/lib/firebase/AuthContext';
import { getCategoryConfig } from '@/lib/constants/categories';
import TelegramConnect from '@/components/settings/TelegramConnect';
import { formatRupiah } from '@/lib/finance/format';
import { Settings as SettingsIcon, User, Bell, Download, Trash2, CheckCircle2, Layers, RotateCcw, LogOut, Loader2 } from 'lucide-react';
import { clearAllLocalData } from '@/lib/firebase/resetUserData';

export default function Settings() {
  const router = useRouter();
  const { user, isConfigured, logout } = useAuth();
  const { category, S, setS, setTx, setTargets } = useDompetku();
  const catConfig = getCategoryConfig(category);

  const [name, setName] = useState(S.name);
  const [alok, setAlok] = useState(String(S.alok));
  const [warn, setWarn] = useState(String(S.warn));
  const [savedMsg, setSavedMsg] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    setName(S.name);
    setAlok(String(S.alok));
    setWarn(String(S.warn));
  }, [S]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setS({
      ...S,
      name: name.trim() || 'Pengguna',
      alok: Math.max(0, Number(alok) || 0),
      warn: Math.min(100, Math.max(10, Number(warn) || 75)),
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  const handleExportBackup = () => {
    const keys = ['dompetku.v1.umkm', 'dompetku.v1.pelajar', 'dompetku.v1.keluarga'];
    const dump: Record<string, unknown> = {};
    for (const k of keys) {
      const val = localStorage.getItem(k);
      if (val) dump[k] = JSON.parse(val);
    }
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakukoeh-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetModeData = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setTx([]);
    setTargets([]);
    setS({ ...S, alok: 0 });
    setConfirmReset(false);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      router.replace('/masuk');
      router.refresh();
    } catch {
      setLogoutError('Gagal keluar dari akun. Coba lagi.');
      setLoggingOut(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Preferensi & Akun
        </span>
        <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-gray-700" />
          Pengaturan
        </h1>
        <p className="text-sm text-gray-500">
          Kelola profil, saldo awal, ambang peringatan anggaran, dan pencadangan data sakuKOEH.
        </p>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Perubahan berhasil disimpan!
        </div>
      )}

      {/* Mode Aktif */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${catConfig.accentLightBg} flex items-center justify-center`}>
            <Layers className={`w-5 h-5 ${catConfig.accentTextColor}`} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Mode Kategori Aktif</p>
            <p className="text-base font-bold text-gray-900">{catConfig.label} — {catConfig.description}</p>
          </div>
        </div>
        <Link
          href="/pilih-kategori"
          className="px-4 py-2 text-xs font-semibold bg-gray-900 text-white rounded-xl hover:bg-emerald-600 transition-colors text-center flex-shrink-0"
        >
          Ganti Mode
        </Link>
      </div>

      {/* Form Profil & Anggaran */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <User className="w-4 h-4 text-gray-600" />
          Profil & Saldo Mode {catConfig.label}
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Pengguna / Usaha</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Saldo Awal / Alokasi ({formatRupiah(Number(alok) || 0)})
            </label>
            <input
              type="number"
              min="0"
              value={alok}
              onChange={(e) => setAlok(e.target.value)}
              className="w-full min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-amber-500" />
            Ambang Peringatan Anggaran ({warn}%)
          </label>
          <input
            type="range"
            min="50"
            max="100"
            step="5"
            value={warn}
            onChange={(e) => setWarn(e.target.value)}
            className="w-full accent-emerald-600"
          />
          <p className="text-xs text-gray-400">
            Peringatan muncul saat pengeluaran kategori mencapai {warn}% dari batas bulanan.
          </p>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
        >
          Simpan Pengaturan
        </button>
      </form>

      {/* Backup & Reset */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
        <h2 className="text-base font-bold text-gray-900">Manajemen Data Lokal</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white border border-gray-300 text-gray-800 rounded-xl hover:bg-gray-50"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Unduh Backup JSON
          </button>

          <button
            type="button"
            onClick={handleResetModeData}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
              confirmReset
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            {confirmReset ? `Klik Lagi untuk Reset Data ${catConfig.label}` : `Reset Data Mode ${catConfig.label}`}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!confirmResetAll) {
                setConfirmResetAll(true);
                return;
              }
              clearAllLocalData();
              setConfirmResetAll(false);
              window.location.reload();
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
              confirmResetAll
                ? 'bg-red-700 text-white border-red-700'
                : 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {confirmResetAll ? 'Konfirmasi — Hapus Semua Data?' : 'Reset Semua Data (Mulai Baru)'}
          </button>
        </div>
        {confirmResetAll && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
            ⚠️ Ini akan menghapus <strong>seluruh data semua mode</strong> dari perangkat ini. Tidak bisa dikembalikan. Klik tombol sekali lagi untuk konfirmasi.
          </p>
        )}
      </div>

      {/* Hubungkan Telegram */}
      <TelegramConnect />

      {/* Akun & Sesi */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gray-900">Akun &amp; Sesi</h2>
            {user ? (
              <p className="text-xs text-gray-500 mt-0.5">
                Masuk sebagai <strong className="text-gray-800">{user.email ?? user.displayName ?? user.uid}</strong>
              </p>
            ) : (
              <p className="text-xs text-gray-500 mt-0.5">
                {isConfigured
                  ? 'Anda belum masuk ke akun Firebase.'
                  : 'Mode lokal aktif (konfigurasi Firebase belum diisi di .env.local).'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
            {loggingOut ? 'Sedang keluar...' : user ? 'Keluar dari Akun' : 'Ke Halaman Masuk'}
          </button>
        </div>
        {logoutError && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2" role="alert">
            {logoutError}
          </p>
        )}
      </div>

    </div>
  );
}
