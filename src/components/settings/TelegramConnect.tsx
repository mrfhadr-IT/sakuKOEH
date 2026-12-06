'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/firebase/AuthContext';
import { MessageCircle, Link2, Link2Off, Loader2, CheckCircle2, Copy, ExternalLink } from 'lucide-react';

interface LinkStatus {
  linked: boolean;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  linkedAt: { _seconds: number } | null;
}

export default function TelegramConnect() {
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<LinkStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    if (authLoading) return;
    if (!user) {
      setStatus({ linked: false, telegramUsername: null, telegramFirstName: null, linkedAt: null });
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/telegram/generate-link', {
        headers: { Authorization: `Bearer ${token}` },
      });
      let data: LinkStatus;
      try {
        data = (await res.json()) as LinkStatus;
      } catch {
        data = { linked: false, telegramUsername: null, telegramFirstName: null, linkedAt: null };
      }
      setStatus(data);
    } catch {
      setStatus({ linked: false, telegramUsername: null, telegramFirstName: null, linkedAt: null });
    } finally {
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setDeepLink(null);
    try {
      if (!user) throw new Error('Silakan login terlebih dahulu.');
      const token = await user.getIdToken();
      const res = await fetch('/api/telegram/generate-link', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      let data: { deepLink?: string; error?: string };
      try {
        data = await res.json();
      } catch {
        throw new Error(`Server error (${res.status}). Gagal membaca respons dari server.`);
      }

      if (!res.ok || data.error) {
        throw new Error(data.error ?? `Server error (${res.status})`);
      }
      setDeepLink(data.deepLink!);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setGenerating(false);
    }
  };

  const handleUnlink = async () => {
    if (!confirm('Putuskan koneksi Telegram?')) return;
    if (!user) return;
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/telegram/unlink', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? 'Gagal memutuskan koneksi');
      }
      setStatus((s) => (s ? { ...s, linked: false, telegramUsername: null, telegramFirstName: null } : s));
      setDeepLink(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memutuskan koneksi');
    }
  };

  const handleCopy = () => {
    if (!deepLink) return;
    navigator.clipboard.writeText(deepLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-blue-500" />
          Hubungkan Telegram
        </h2>
        {status?.linked && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Terhubung
          </span>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Hubungkan akun SakuKOEH ke bot Telegram <strong>@SakuKOEH_bot</strong> untuk mencatat transaksi,
        cek saldo, dan terima notifikasi langsung dari Telegram.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Memuat status...
        </div>
      ) : status?.linked ? (
        /* Status: sudah terhubung */
        <div className="space-y-3">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800">
            <p className="font-semibold">✅ Akun terhubung</p>
            {status.telegramUsername && (
              <p className="mt-0.5">Username: @{status.telegramUsername}</p>
            )}
            {status.telegramFirstName && (
              <p>Nama: {status.telegramFirstName}</p>
            )}
          </div>
          <div className="flex gap-2">
            <a
              href="https://t.me/SakuKOEH_bot"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buka Bot
            </a>
            <button
              type="button"
              onClick={handleUnlink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-xl border border-red-200"
            >
              <Link2Off className="w-3.5 h-3.5" /> Putuskan
            </button>
          </div>
        </div>
      ) : (
        /* Status: belum terhubung */
        <div className="space-y-3">
          {!deepLink ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating || !user}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              Generate Kode Linking
            </button>
          ) : (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                <p className="text-xs font-semibold text-blue-800">
                  🔗 Kode berlaku 10 menit. Klik link atau salin dan kirim ke bot.
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[11px] text-blue-700 bg-white px-2 py-1.5 rounded-lg border border-blue-200 truncate">
                    {deepLink}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1.5 text-blue-600 hover:text-blue-800"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
                {copied && <p className="text-[11px] text-emerald-600">✅ Disalin!</p>}
              </div>
              <div className="flex gap-2">
                <a
                  href={deepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka di Telegram
                </a>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl"
                >
                  Generate Ulang
                </button>
              </div>
              <button
                type="button"
                onClick={fetchStatus}
                className="text-xs text-blue-600 hover:underline"
              >
                🔄 Refresh status
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
      )}
    </div>
  );
}
