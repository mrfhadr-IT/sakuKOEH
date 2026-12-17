'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bell,
  Camera,
  CheckCircle2,
  Download,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Phone,
  RotateCcw,
  Settings as SettingsIcon,
  Sliders,
  Sparkles,
  Trash2,
  User,
  UserCheck,
} from 'lucide-react';
import { useDompetku } from '@/hooks/useDompetku';
import { getCategoryConfig } from '@/lib/constants/categories';
import TelegramConnect from '@/components/settings/TelegramConnect';
import { formatRupiah } from '@/lib/finance/format';
import { clearAllLocalData } from '@/lib/firebase/resetUserData';
import { useAuth } from '@/lib/firebase/AuthContext';
import { signOut, updateAccountProfile } from '@/lib/firebase/auth';
import UserAvatar from '@/components/ui/UserAvatar';
import { MotionCard, MotionPage, SAKU_EASE } from '@/components/ui/MotionPrimitives';
import {
  AVATAR_PRESETS,
  compressAvatarFile,
  getGreetingName,
  readLocalProfile,
  writeLocalProfile,
} from '@/lib/profile/profileHelpers';
import { useSpatialMode } from '@/hooks/useSpatialMode';

export default function Settings() {
  const { toggle: toggleSpatial, enabled: spatialEnabled } = useSpatialMode();
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { category, S, setS, setTx, setTargets } = useDompetku();
  const catConfig = getCategoryConfig(category);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // State Pengaturan Profil
  const [profileFullName, setProfileFullName] = useState('');
  const [profileNickname, setProfileNickname] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // State Pengaturan Mode & Anggaran
  const [name, setName] = useState(S.name);
  const [alok, setAlok] = useState(String(S.alok));
  const [warn, setWarn] = useState(String(S.warn));
  const [savedMsg, setSavedMsg] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState<'logout' | 'switch' | null>(null);
  const [authActionError, setAuthActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setName(S.name);
      setAlok(String(S.alok));
      setWarn(String(S.warn));
    }, 0);
    return () => clearTimeout(timer);
  }, [S]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const local = readLocalProfile();
      const resolvedFullName =
        profile?.full_name ||
        user?.displayName ||
        local?.full_name ||
        (S.name && S.name !== 'Pengguna' ? S.name : '');
      const resolvedNickname = profile?.nickname ?? local?.nickname ?? '';
      const resolvedPhone = profile?.phone ?? local?.phone ?? '';
      const resolvedBio = profile?.bio ?? local?.bio ?? '';
      const resolvedAvatar =
        profile?.avatar_url !== undefined
          ? profile.avatar_url
          : local?.avatar_url !== undefined
            ? local.avatar_url
            : user?.photoURL ?? null;

      setProfileFullName(resolvedFullName);
      setProfileNickname(resolvedNickname);
      setProfilePhone(resolvedPhone);
      setProfileBio(resolvedBio);
      setProfileAvatar(resolvedAvatar ?? null);
    }, 0);
    return () => clearTimeout(timer);
  }, [profile, user, S.name]);

  const greetingPreview = getGreetingName({
    nickname: profileNickname,
    fullName: profileFullName,
    authDisplayName: user?.displayName,
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarBusy(true);
    setProfileMsg(null);
    try {
      const compressed = await compressAvatarFile(file);
      setProfileAvatar(compressed);
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memproses foto profil.',
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedFullName = profileFullName.trim();
    if (!cleanedFullName) {
      setProfileMsg({ type: 'error', text: 'Nama lengkap tidak boleh kosong.' });
      return;
    }

    setProfileSaving(true);
    setProfileMsg(null);

    const payload = {
      full_name: cleanedFullName,
      nickname: profileNickname.trim(),
      phone: profilePhone.trim(),
      bio: profileBio.trim(),
      avatar_url: profileAvatar,
    };

    try {
      writeLocalProfile(payload);
      if (user) {
        await updateAccountProfile(payload);
        await refreshProfile();
      }
      setProfileMsg({
        type: 'success',
        text: user
          ? 'Profil akun & sapaan berhasil disimpan ke cloud!'
          : 'Profil lokal berhasil disimpan di perangkat ini!',
      });
      setTimeout(() => setProfileMsg(null), 4000);
    } catch {
      setProfileMsg({
        type: 'error',
        text: 'Profil tersimpan lokal, namun gagal sinkron ke cloud. Periksa koneksi internet Anda.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = async () => {
    setAuthActionLoading('logout');
    setAuthActionError(null);
    try {
      await signOut();
      clearAllLocalData();
      router.replace('/');
      router.refresh();
    } catch {
      setAuthActionError('Gagal keluar dari akun. Coba lagi.');
      setAuthActionLoading(null);
    }
  };

  const handleSwitchAccount = async () => {
    setAuthActionLoading('switch');
    setAuthActionError(null);
    try {
      await signOut();
      clearAllLocalData();
      router.replace('/masuk');
      router.refresh();
    } catch {
      setAuthActionError('Gagal mengganti akun. Coba lagi.');
      setAuthActionLoading(null);
    }
  };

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

  return (
    <MotionPage className="max-w-3xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          Preferensi &amp; Akun
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5 mt-0.5">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white inline-flex items-center justify-center shadow-sm shadow-indigo-500/20">
            <SettingsIcon className="w-5 h-5" />
          </span>
          Pengaturan
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Atur profil akun, sapaan, saldo awal, ambang peringatan anggaran, dan pencadangan data sakuKOEH.
        </p>
      </div>

      <AnimatePresence>
        {savedMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SAKU_EASE }}
            className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-4 py-3 text-sm font-semibold flex items-center gap-2 shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            Perubahan pengaturan mode berhasil disimpan!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pengaturan Profil Pengguna */}
      <MotionCard
        id="profil"
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-5 scroll-mt-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600" />
              Pengaturan Profil
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ubah foto, nama lengkap, serta nama sapaan yang tampil di beranda.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            Halo, {greetingPreview}
          </span>
        </div>

        <AnimatePresence>
          {profileMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold flex items-center gap-2 border ${
                profileMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{profileMsg.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSaveProfile} className="space-y-5">
          {/* Avatar Picker */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-[#F8F9FC] border border-slate-200/70">
            <div className="flex items-center gap-4">
              <div className="relative">
                <UserAvatar
                  name={profileFullName || greetingPreview}
                  avatarUrl={profileAvatar}
                  size="xl"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarBusy}
                  aria-label="Unggah foto profil"
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-white border border-slate-200 shadow-md flex items-center justify-center text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                  {avatarBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
              <div className="sm:hidden">
                <p className="text-sm font-bold text-slate-900">Foto &amp; Avatar</p>
                <p className="text-xs text-slate-500">Pilih preset atau unggah foto</p>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="hidden sm:block">
                <p className="text-xs font-bold text-slate-800">Foto Profil &amp; Avatar Preset</p>
                <p className="text-[11px] text-slate-500">
                  Pilih ikon cepat, gunakan inisial, atau unggah foto sendiri (maks. 4 MB).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = profileAvatar === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setProfileAvatar(preset.id)}
                      title={`Avatar ${preset.label}`}
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${preset.gradient} text-white text-sm inline-flex items-center justify-center transition-all ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-indigo-500 scale-105 shadow-md'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {preset.emoji}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setProfileAvatar(null)}
                  className={`px-3 h-9 rounded-xl text-xs font-semibold border transition-colors ${
                    profileAvatar === null
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Inisial
                </button>
                {user?.photoURL && /^https?:\/\//i.test(user.photoURL) && (
                  <button
                    type="button"
                    onClick={() => setProfileAvatar(user.photoURL ?? null)}
                    className={`px-3 h-9 rounded-xl text-xs font-semibold border transition-colors ${
                      profileAvatar === user.photoURL
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Foto Google
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarBusy}
                  className="px-3 h-9 rounded-xl text-xs font-semibold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 transition-colors"
                >
                  Unggah Foto
                </button>
              </div>
            </div>
          </div>

          {/* Fields */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-fullname" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-fullname"
                type="text"
                value={profileFullName}
                onChange={(e) => setProfileFullName(e.target.value)}
                placeholder="Contoh: Muhammad Rizky"
                maxLength={60}
                required
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>

            <div>
              <label htmlFor="profile-nickname" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Sapaan (Header)
              </label>
              <input
                id="profile-nickname"
                type="text"
                value={profileNickname}
                onChange={(e) => setProfileNickname(e.target.value)}
                placeholder="Kosongkan untuk pakai nama depan"
                maxLength={30}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Tampil di header sebagai &ldquo;Halo, {greetingPreview}&rdquo;.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                Email Akun
              </label>
              <div className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 text-slate-600 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                <span className="truncate">{user?.email || 'Belum masuk akun (Mode Lokal)'}</span>
                {!user && !authLoading && (
                  <Link href="/masuk" className="text-xs font-bold text-indigo-600 hover:underline flex-shrink-0">
                    Masuk
                  </Link>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="profile-phone" className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                No. Telepon / WhatsApp (Opsional)
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                maxLength={20}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-xs font-bold text-slate-700 mb-1.5">
              Status / Bio Singkat (Opsional)
            </label>
            <input
              id="profile-bio"
              type="text"
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="Contoh: Mahasiswa Semester 5 • Target dana darurat 10jt"
              maxLength={100}
              className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              {user
                ? 'Perubahan disinkronkan ke akun Firebase & perangkat ini.'
                : 'Masuk akun agar profil tersimpan otomatis di semua perangkat.'}
            </p>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={profileSaving || avatarBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-sm font-bold shadow-sm shadow-indigo-500/25 transition-all disabled:opacity-60"
            >
              {profileSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                'Simpan Profil'
              )}
            </motion.button>
          </div>
        </form>
      </MotionCard>

      {/* Mode Aktif */}
      <MotionCard
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${catConfig.accentLightBg} flex items-center justify-center`}>
            <Layers className={`w-5 h-5 ${catConfig.accentTextColor}`} />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold">Mode Kategori Aktif</p>
            <p className="text-base font-bold text-slate-900">
              {catConfig.label} — {catConfig.description}
            </p>
          </div>
        </div>
        <Link
          href="/pilih-kategori"
          className="px-4 py-2.5 min-h-[44px] inline-flex items-center justify-center text-xs font-bold bg-slate-900 text-white rounded-xl hover:bg-indigo-600 transition-colors flex-shrink-0"
        >
          Ganti Mode
        </Link>
      </MotionCard>

      {/* Form Preferensi & Anggaran Mode */}
      <MotionCard
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            Preferensi &amp; Saldo Mode {catConfig.label}
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Label / Nama Usaha Mode Ini
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Saldo Awal / Alokasi ({formatRupiah(Number(alok) || 0)})
              </label>
              <input
                type="number"
                min="0"
                value={alok}
                onChange={(e) => setAlok(e.target.value)}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm bg-white text-slate-900 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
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
              className="w-full accent-indigo-600"
            />
            <p className="text-xs text-slate-500">
              Peringatan muncul saat pengeluaran kategori mencapai {warn}% dari batas bulanan.
            </p>
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.98 }}
            className="px-5 py-2.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
          >
            Simpan Pengaturan Mode
          </motion.button>
        </form>
      </MotionCard>

      {/* Backup & Reset */}
      <MotionCard
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-3"
      >
        <h2 className="text-base font-extrabold text-slate-900">Manajemen Data Lokal</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Unduh Backup JSON
          </button>

          <button
            type="button"
            onClick={handleResetModeData}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-xl border transition-colors ${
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
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-xl border transition-colors ${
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
          <p className="text-xs text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
            ⚠️ Ini akan menghapus <strong>seluruh data semua mode</strong> dari perangkat ini. Tidak bisa dikembalikan. Klik tombol sekali lagi untuk konfirmasi.
          </p>
        )}
      </MotionCard>

      {/* Spatial Mode Toggle */}
      <MotionCard
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-500" />
            <h2 className="text-base font-extrabold text-slate-900">Spatial Mode (visionOS Glass)</h2>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
            BETA
          </span>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          Tampilan kaca melayang 3D dengan latar ruang interaktif. Data keuangan asli kamu tetap tersambung.
        </p>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-700">
            {spatialEnabled ? '✨ Spatial Mode Aktif' : 'Nonaktif'}
          </span>
          <button
            type="button"
            onClick={() => toggleSpatial()}
            className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${
              spatialEnabled ? 'bg-teal-500' : 'bg-slate-200'
            }`}
            aria-pressed={spatialEnabled}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                spatialEnabled ? 'translate-x-6' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </MotionCard>

      {/* Hubungkan Telegram */}
      <TelegramConnect />

      {/* Akun SakuKOEH — Logout & Ganti Akun */}
      <MotionCard
        hoverLift={false}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            Akun sakuKOEH
          </h2>
          {!authLoading && user && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Sedang Masuk
            </span>
          )}
        </div>

        {authLoading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Memeriksa sesi akun...
          </div>
        ) : user ? (
          <>
            <div className="bg-[#F8F9FC] border border-slate-200/80 rounded-2xl p-3.5 flex items-center gap-3">
              <UserAvatar
                name={profileFullName || user.displayName || S.name || 'Pengguna sakuKOEH'}
                avatarUrl={profileAvatar}
                size="md"
              />
              <div className="min-w-0 text-xs space-y-0.5">
                <p className="font-bold text-slate-900 truncate">
                  {profile?.full_name || user.displayName || S.name || 'Pengguna sakuKOEH'}
                </p>
                {user.email && <p className="text-slate-600 truncate">{user.email}</p>}
                {profileBio && <p className="text-slate-500 truncate">{profileBio}</p>}
              </div>
            </div>

            {authActionError && (
              <p className="text-xs text-red-600 bg-red-50 rounded-xl px-3 py-2">{authActionError}</p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleSwitchAccount}
                disabled={authActionLoading !== null}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors disabled:opacity-50"
              >
                {authActionLoading === 'switch' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowLeftRight className="w-4 h-4" />
                )}
                Ganti Akun
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={authActionLoading !== null}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl transition-colors disabled:opacity-50"
              >
                {authActionLoading === 'logout' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
                Keluar (Logout)
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-500">
              Anda belum masuk ke akun sakuKOEH. Masuk untuk menyinkronkan data ke cloud &amp; Telegram.
            </p>
            <Link
              href="/masuk"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-bold bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white rounded-xl transition-colors flex-shrink-0 shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              Masuk / Daftar
            </Link>
          </div>
        )}
      </MotionCard>
    </MotionPage>
  );
}
