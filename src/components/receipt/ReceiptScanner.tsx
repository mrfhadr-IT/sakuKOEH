'use client';

import { useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Sparkles, X, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ParsedReceipt } from '@/app/api/receipt/scan/route';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ScannedTransaction {
  amount: number;
  note: string;
  transaction_date: string;
  type: 'out';
}

interface Props {
  /** Called when the user confirms the scanned result. */
  onConfirm: (data: ScannedTransaction) => void;
  /** Called when the user closes / cancels the scanner. */
  onClose: () => void;
  /** Category context for display only. */
  activeMode?: 'umkm' | 'pelajar' | 'keluarga';
}

// ─── Loading steps ────────────────────────────────────────────────────────────

const STEPS = [
  'Membaca teks struk...',
  'Menganalisis dengan AI...',
  'Menyusun data transaksi...',
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRp(n: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1] ?? '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Resize gambar ke max 1024px dan compress ke JPEG 0.85
 * agar tidak terlalu besar saat dikirim sebagai base64
 */
function resizeAndCompressImage(file: File, maxPx = 1024, quality = 0.85): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        // Scale down jika lebih besar dari maxPx
        if (width > maxPx || height > maxPx) {
          if (width > height) {
            height = Math.round((height * maxPx) / width);
            width = maxPx;
          } else {
            width = Math.round((width * maxPx) / height);
            height = maxPx;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Canvas tidak tersedia')); return; }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve({ base64, mimeType: 'image/jpeg' });
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ReceiptScanner({ onConfirm, onClose, activeMode = 'pelajar' }: Props) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loadingStep, setLoadingStep] = useState<number>(-1); // -1 = idle
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ParsedReceipt | null>(null);
  const [simulated, setSimulated] = useState(false);

  // Editable form fields (pre-filled from receipt)
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');

  // ── File selection ──────────────────────────────────────────────────────────

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setReceipt(null);
    setError(null);
    setSimulated(false);
    // Reset input so the same file can be reselected
    e.target.value = '';
  };

  const handleRetake = () => {
    setPreviewUrl(null);
    setSelectedFile(null);
    setReceipt(null);
    setError(null);
    setSimulated(false);
    setLoadingStep(-1);
  };

  // ── OCR scan ───────────────────────────────────────────────────────────────

  const handleScan = async () => {
    if (!selectedFile) return;
    setError(null);
    setReceipt(null);

    try {
      // Step 1 — resize & compress gambar agar tidak terlalu besar
      setLoadingStep(0);
      let imageBase64: string;
      let mimeType: string;

      try {
        const compressed = await resizeAndCompressImage(selectedFile, 1200, 0.85);
        imageBase64 = compressed.base64;
        mimeType = compressed.mimeType;
      } catch {
        // Fallback: pakai base64 asli jika canvas tidak tersedia
        imageBase64 = await fileToBase64(selectedFile);
        mimeType = selectedFile.type || 'image/jpeg';
      }

      if (!imageBase64) {
        throw new Error('Gagal membaca file gambar. Coba pilih gambar lain.');
      }

      // Step 2 — kirim ke Gemini AI
      setLoadingStep(1);
      const res = await fetch('/api/receipt/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType }),
      });

      // Step 3 — susun data transaksi
      setLoadingStep(2);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error ?? 'Gagal memproses struk.');
      }

      const parsed: ParsedReceipt = json.receipt;
      setSimulated(!!json.simulated);
      setReceipt(parsed);

      // Pre-fill editable fields
      setEditAmount(parsed.total ? String(parsed.total) : '');
      const note = [parsed.merchant, parsed.items[0]?.name].filter(Boolean).join(' – ');
      setEditNote(note);
      setEditDate(parsed.date ?? new Date().toISOString().slice(0, 10));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan tidak diketahui.';
      setError(msg);
    } finally {
      setLoadingStep(-1);
    }
  };

  // ── Confirm ────────────────────────────────────────────────────────────────

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(editAmount);
    if (!amount || amount <= 0) {
      setError('Nominal transaksi tidak valid.');
      return;
    }

    const txData: ScannedTransaction = {
      amount,
      note: editNote.trim() || (receipt?.merchant ?? 'Belanja'),
      transaction_date: editDate || new Date().toISOString().slice(0, 10),
      type: 'out',
    };

    // Simpan foto struk ke Firebase Storage jika ada
    if (selectedFile && typeof window !== 'undefined') {
      import('firebase/storage').then(({ getStorage, ref, uploadBytes, getDownloadURL }) => {
        import('@/lib/firebase/config').then(({ auth }) => {
          const user = auth.currentUser;
          if (!user) return;
          const storage = getStorage();
          const fileRef = ref(
            storage,
            `receipts/${user.uid}/${Date.now()}.${selectedFile.name.split('.').pop() ?? 'jpg'}`
          );
          uploadBytes(fileRef, selectedFile)
            .then(() => getDownloadURL(fileRef))
            .then((url) => {
              // Simpan transaksi ke Firestore dengan URL foto struk
              import('@/lib/firebase/db').then(({ addTransaction: fbAdd }) => {
                fbAdd(user.uid, {
                  type: 'expense',
                  amount: txData.amount,
                  note: txData.note,
                  category_id: null,
                  wallet_id: 'default',
                  app_category: activeMode,
                  transaction_date: txData.transaction_date,
                  receipt_url: url,
                }).catch((err) => console.warn('[Firestore] simpan struk gagal:', err));
              });
            })
            .catch((err) => console.warn('[Storage] upload struk gagal:', err));
        });
      });
    }

    onConfirm(txData);
  };

  const isLoading = loadingStep >= 0;

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{ maxHeight: '88dvh' }}
      >

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="SakuKOEH" width={28} height={28} className="rounded-lg flex-shrink-0" />
            <div>
              <h2 className="text-sm font-extrabold text-gray-900">Smart Receipt Scanner</h2>
              <p className="text-[11px] text-gray-400">Scan struk → otomatis jadi transaksi</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-4">

          {/* ── No image yet: pick source ── */}
          {!previewUrl && !receipt && (
            <div className="space-y-3">
              <p className="text-xs text-gray-500 text-center">Pilih sumber gambar struk:</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-500 transition-all group"
                >
                  <Camera className="w-7 h-7 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-bold text-emerald-700">📷 Kamera</span>
                  <span className="text-[10px] text-emerald-500 text-center">Foto langsung</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-500 transition-all group"
                >
                  <ImagePlus className="w-7 h-7 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-bold text-emerald-700">🖼️ Galeri</span>
                  <span className="text-[10px] text-emerald-500 text-center">Dari galeri foto</span>
                </button>
              </div>
              <p className="text-[10px] text-gray-400 text-center">
                Mendukung JPG, PNG, dan WEBP. Pastikan teks struk terbaca jelas.
              </p>
            </div>
          )}

          {/* ── Image preview ── */}
          {previewUrl && !receipt && (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview struk"
                  className="w-full max-h-56 object-contain"
                />
              </div>

              {/* Loading */}
              {isLoading && (
                <div className="flex flex-col items-center gap-3 py-3">
                  <div className="relative w-10 h-10">
                    <div className="absolute inset-0 rounded-full border-4 border-emerald-200 animate-ping opacity-50" />
                    <div className="absolute inset-0 rounded-full border-4 border-t-emerald-600 border-emerald-200 animate-spin" />
                  </div>
                  <div className="space-y-1 text-center">
                    {STEPS.map((step, i) => (
                      <p
                        key={step}
                        className={`text-xs transition-all ${
                          i === loadingStep
                            ? 'text-emerald-700 font-bold'
                            : i < loadingStep
                            ? 'text-gray-400 line-through'
                            : 'text-gray-300'
                        }`}
                      >
                        {i < loadingStep ? '✓ ' : i === loadingStep ? '⟳ ' : ''}{step}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Error */}
              {error && !isLoading && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200">
                  <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-red-700">{error}</p>
                </div>
              )}

              {/* Action buttons — sticky footer agar tidak tertutup widget */}
              {!isLoading && (
                <div className="flex gap-2 pt-1 pb-2">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Ambil Ulang
                  </button>
                  <button
                    type="button"
                    onClick={handleScan}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm shadow-emerald-200"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Proses Struk
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Result form ── */}
          {receipt && (
            <div className="space-y-4">
              {/* Simulated warning */}
              {simulated && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-700">
                    Mode simulasi — GOOGLE_VISION_API_KEY belum diset. Isi data transaksi secara manual.
                  </p>
                </div>
              )}

              {/* Success indicator */}
              {!simulated && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <p className="text-xs text-emerald-700 font-semibold">
                    Struk berhasil dibaca. Periksa & edit data sebelum menyimpan.
                  </p>
                </div>
              )}

              {/* Thumbnail */}
              {previewUrl && (
                <div className="rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Struk" className="w-full max-h-32 object-contain" />
                </div>
              )}

              {/* Items table */}
              {receipt.items.length > 0 && (
                <div className="rounded-xl border border-gray-200 overflow-hidden">
                  <div className="px-3 py-2 bg-gray-50 border-b border-gray-200">
                    <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Item Terdeteksi</p>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-32 overflow-y-auto">
                    {receipt.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-gray-700 truncate max-w-[200px]">{item.name}</span>
                        <span className="text-gray-500 ml-2 flex-shrink-0">
                          {item.qty > 1 ? `${item.qty}× ` : ''}{formatRp(item.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Info pills */}
              {(receipt.merchant || receipt.paymentMethod || receipt.time) && (
                <div className="flex flex-wrap gap-1.5">
                  {receipt.merchant && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-100">
                      🏪 {receipt.merchant}
                    </span>
                  )}
                  {receipt.paymentMethod && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-100">
                      💳 {receipt.paymentMethod}
                    </span>
                  )}
                  {receipt.time && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-gray-50 text-gray-600 px-2.5 py-1 rounded-full border border-gray-200">
                      🕐 {receipt.time}
                    </span>
                  )}
                </div>
              )}

              {/* Editable form */}
              <form onSubmit={handleConfirm} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Total Transaksi (Rp) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    placeholder="Nominal total"
                    className="w-full px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Keterangan</label>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Nama merchant / catatan"
                    className="w-full px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Tanggal Transaksi</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200">
                    <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-red-700">{error}</p>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Scan Ulang
                  </button>
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-200"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Simpan Transaksi
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
}
