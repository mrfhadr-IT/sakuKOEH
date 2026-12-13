'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  MessageSquare,
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  Bot,
  Camera,
  Loader2,
  Check,
} from 'lucide-react';
import { formatRupiah } from '@/lib/finance/format';
import { parseReceiptText } from '@/lib/finance/receipt-ocr';
import { answerFinancialLiteracyQuestion } from '@/lib/finance/literacy';
import type { AppCategory } from '@/types/database';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  time: string;
}

interface PendingReceipt {
  imageUrl: string;
  merchant: string;
  amount: string;
  type: 'in' | 'out';
  categoryId: string;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface TesseractWindow {
  Tesseract?: {
    recognize: (
      image: File,
      lang: string,
      options?: { logger?: (m: { status: string; progress?: number }) => void }
    ) => Promise<{ data: { text: string } }>;
  };
}

function loadTesseractFromCdn(): Promise<TesseractWindow['Tesseract']> {
  return new Promise((resolve, reject) => {
    const win = window as unknown as TesseractWindow;
    if (win.Tesseract) {
      resolve(win.Tesseract);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    script.async = true;
    const timer = setTimeout(() => reject(new Error('OCR timeout')), 10000);
    script.onload = () => {
      clearTimeout(timer);
      if (win.Tesseract) resolve(win.Tesseract);
      else reject(new Error('Tesseract unavailable'));
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Failed to load OCR script'));
    };
    document.head.appendChild(script);
  });
}

function getTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getActiveCategoryFromContext(pathname: string | null): AppCategory {
  if (pathname?.includes('/dashboard/umkm')) return 'umkm';
  if (pathname?.includes('/dashboard/pelajar')) return 'pelajar';
  if (pathname?.includes('/dashboard/keluarga')) return 'keluarga';
  try {
    const saved = localStorage.getItem('sakukita.active_category') as AppCategory | null;
    if (saved === 'umkm' || saved === 'pelajar' || saved === 'keluarga') return saved;
  } catch {
    // ignore
  }
  return 'pelajar';
}

function getDefaultCategoriesForMode(activeCat: AppCategory, type: 'in' | 'out') {
  try {
    const raw = localStorage.getItem(`dompetku.v1.${activeCat}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (type === 'out' && Array.isArray(parsed.cats) && parsed.cats.length > 0) {
        return parsed.cats as { id: string; n: string; ic: string }[];
      }
      if (type === 'in' && Array.isArray(parsed.incCats) && parsed.incCats.length > 0) {
        return parsed.incCats as { id: string; n: string; ic: string }[];
      }
    }
  } catch {
    // ignore
  }
  if (type === 'in') {
    if (activeCat === 'umkm') return [{ id: 'penjualan', n: 'Penjualan Produk', ic: '🛍️' }];
    if (activeCat === 'keluarga') return [{ id: 'gaji_utama', n: 'Gaji Bulanan', ic: '💼' }];
    return [{ id: 'kiriman', n: 'Kiriman Ortu', ic: '💵' }];
  }
  if (activeCat === 'umkm') return [{ id: 'bahan', n: 'Bahan Baku', ic: '📦' }];
  if (activeCat === 'keluarga') return [{ id: 'dapur', n: 'Belanja Dapur', ic: '🛒' }];
  return [{ id: 'makan', n: 'Makan', ic: '🍴' }];
}

export default function AiChatWidget() {
  const pathname = usePathname();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [pendingReceipt, setPendingReceipt] = useState<PendingReceipt | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Halo! Saya Asisten AI sakuKOEH. Saya bisa mencatat transaksi otomatis via teks, suara, atau foto struk pembayaran (klik ikon kamera).',
      time: getTimeStr(),
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen, pendingReceipt, ocrStatus]);

  const speakText = (text: string) => {
    if (!voiceReply || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'id-ID';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore TTS errors
    }
  };

  const pushMessage = (role: 'user' | 'assistant', text: string, imageUrl?: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, role, text, imageUrl, time: getTimeStr() },
    ]);
    if (role === 'assistant') speakText(text);
  };

  const saveTransactionToStorage = (
    activeCat: AppCategory,
    type: 'in' | 'out',
    name: string,
    amount: number,
    categoryId: string
  ) => {
    const storageKey = `dompetku.v1.${activeCat}`;
    const raw = localStorage.getItem(storageKey);
    const data = raw
      ? JSON.parse(raw)
      : { S: { name: 'Pengguna', warn: 75, theme: 'auto', alok: 0 }, tx: [], targets: [], b: {} };

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const newTx = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      type,
      n: name.trim(),
      c: categoryId,
      a: amount,
      d: todayKey,
      ts: Date.now(),
    };
    data.tx = Array.isArray(data.tx) ? [...data.tx, newTx] : [newTx];
    localStorage.setItem(storageKey, JSON.stringify(data));
    window.dispatchEvent(new Event('sakukita-data-updated'));
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const imageUrl = URL.createObjectURL(file);
    pushMessage('user', '📷 Memindai foto struk / bukti pembayaran...', imageUrl);
    setPendingReceipt(null);
    setOcrStatus('Memuat pemindai struk...');

    const activeCat = getActiveCategoryFromContext(pathname);
    let merchant = 'Pembayaran Struk';
    let amount = 0;
    let type: 'in' | 'out' = 'out';

    try {
      const tesseract = await loadTesseractFromCdn();
      if (tesseract) {
        const result = await tesseract.recognize(file, 'eng', {
          logger: (m) => {
            if (m.status === 'recognizing text' && typeof m.progress === 'number') {
              setOcrStatus(`Membaca struk... ${Math.round(m.progress * 100)}%`);
            }
          },
        });
        const parsed = parseReceiptText(result.data.text || '');
        merchant = parsed.merchant;
        amount = parsed.amount;
        type = parsed.type;
      }
    } catch {
      // Fallback jika OCR gagal/offline: user tetap bisa isi manual di kartu konfirmasi
    }

    setOcrStatus(null);
    const cats = getDefaultCategoriesForMode(activeCat, type);
    setPendingReceipt({
      imageUrl,
      merchant,
      amount: amount > 0 ? String(amount) : '',
      type,
      categoryId: cats[0]?.id ?? 'makan',
    });

    if (amount > 0) {
      pushMessage(
        'assistant',
        `Struk terbaca! Terdeteksi "${merchant}" sebesar ${formatRupiah(amount)}. Silakan periksa & klik Simpan ke Dashboard.`
      );
    } else {
      pushMessage(
        'assistant',
        'Foto struk diterima! Nominal belum terbaca otomatis—silakan lengkapi nominal di kartu konfirmasi di bawah ini.'
      );
    }
  };

  const handleConfirmReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingReceipt) return;
    const amt = Number(pendingReceipt.amount);
    if (!pendingReceipt.merchant.trim() || amt <= 0) return;

    const activeCat = getActiveCategoryFromContext(pathname);
    saveTransactionToStorage(
      activeCat,
      pendingReceipt.type,
      pendingReceipt.merchant.trim(),
      amt,
      pendingReceipt.categoryId
    );
    const label = pendingReceipt.merchant.trim();
    setPendingReceipt(null);
    pushMessage(
      'assistant',
      `Tersimpan! ${pendingReceipt.type === 'in' ? 'Pemasukan' : 'Pengeluaran'} "${label}" sebesar ${formatRupiah(amt)} telah ditambahkan ke mode ${activeCat.toUpperCase()}.`
    );
  };

  const executeWorkflow = (rawText: string): string => {
    const text = rawText.trim();
    const lower = text.toLowerCase();
    const activeCat = getActiveCategoryFromContext(pathname);
    const storageKey = `dompetku.v1.${activeCat}`;

    // 1. Alur kerja: Catat transaksi otomatis
    const amountMatch = lower.match(/(\d[\d.,]*)/);
    if ((lower.includes('catat') || lower.includes('tambah') || lower.includes('pemasukan') || lower.includes('pengeluaran')) && amountMatch) {
      const numeric = Number(amountMatch[1].replace(/[.,]/g, ''));
      if (numeric > 0) {
        const isIncome =
          lower.includes('pemasukan') ||
          lower.includes('masuk') ||
          lower.includes('gaji') ||
          lower.includes('kiriman') ||
          lower.includes('jual');
        const cleanedTitle =
          text
            .replace(/catat|tambah|pemasukan|pengeluaran/gi, '')
            .replace(amountMatch[1], '')
            .replace(/rp|ribu|rb/gi, '')
            .trim() || (isIncome ? 'Pemasukan via AI' : 'Pengeluaran via AI');

        const multiplier = /\b(rb|ribu)\b/i.test(text) ? 1000 : 1;
        const finalAmount = numeric * multiplier;
        const defaultCatId = getDefaultCategoriesForMode(activeCat, isIncome ? 'in' : 'out')[0]?.id ?? 'makan';

        try {
          saveTransactionToStorage(activeCat, isIncome ? 'in' : 'out', cleanedTitle, finalAmount, defaultCatId);
          return `Berhasil mencatat ${isIncome ? 'pemasukan' : 'pengeluaran'} "${cleanedTitle}" sebesar ${formatRupiah(finalAmount)} ke mode ${activeCat.toUpperCase()}. Dashboard sudah diperbarui otomatis!`;
        } catch {
          return 'Maaf, gagal menyimpan transaksi ke penyimpanan lokal.';
        }
      }
    }

    // 2. Alur kerja: Pindah Mode Dashboard otomatis
    if (lower.includes('pindah') || lower.includes('buka mode') || lower.includes('ke mode')) {
      if (lower.includes('umkm')) {
        localStorage.setItem('sakukita.active_category', 'umkm');
        router.push('/dashboard/umkm');
        return 'Siap! Mengarahkan Anda ke Dashboard Mode UMKM.';
      }
      if (lower.includes('pelajar') || lower.includes('mahasiswa')) {
        localStorage.setItem('sakukita.active_category', 'pelajar');
        router.push('/dashboard/pelajar');
        return 'Siap! Mengarahkan Anda ke Dashboard Mode Pelajar.';
      }
      if (lower.includes('keluarga') || lower.includes('rumah tangga')) {
        localStorage.setItem('sakukita.active_category', 'keluarga');
        router.push('/dashboard/keluarga');
        return 'Siap! Mengarahkan Anda ke Dashboard Mode Rumah Tangga.';
      }
    }

    // 3. Alur kerja: Ringkasan Saldo & Keuangan
    if (lower.includes('ringkas') || lower.includes('saldo') || lower.includes('laporan') || lower.includes('cek uang')) {
      try {
        const raw = localStorage.getItem(storageKey);
        const data = raw ? JSON.parse(raw) : { S: { alok: 0 }, tx: [] };
        const txs: { type: string; a: number }[] = Array.isArray(data.tx) ? data.tx : [];
        const alok = Number(data.S?.alok || 0);
        const totalIn = alok + txs.filter((t) => t.type === 'in').reduce((s, t) => s + t.a, 0);
        const totalOut = txs.filter((t) => t.type !== 'in').reduce((s, t) => s + t.a, 0);
        const sisa = totalIn - totalOut;
        return `Ringkasan Mode ${activeCat.toUpperCase()}: Total Dana ${formatRupiah(totalIn)}, Pengeluaran ${formatRupiah(totalOut)}, Sisa Saldo ${formatRupiah(sisa)} (${txs.length} transaksi tercatat).`;
      } catch {
        return 'Belum ada data transaksi tersimpan di mode ini.';
      }
    }

    // 4. Financial Literacy & AI Financial Education Assistant
    if (lower.includes('literasi') || lower.includes('belajar keuangan')) {
      router.push('/literasi');
      return 'Membuka Financial Literacy Center (/literasi) untuk materi belajar, kuis, dan progress Anda!';
    }

    if (
      lower.includes('50/30/20') ||
      lower.includes('budget') ||
      lower.includes('dana darurat') ||
      lower.includes('inflasi') ||
      lower.includes('investasi') ||
      lower.includes('reksa dana') ||
      lower.includes('saham') ||
      lower.includes('diversifikasi') ||
      lower.includes('hpp') ||
      lower.includes('bep') ||
      lower.includes('utang') ||
      lower.includes('cicilan') ||
      lower.includes('apa itu') ||
      lower.includes('jelaskan')
    ) {
      const edu = answerFinancialLiteracyQuestion(text, activeCat);
      return `${edu.answer}\n\n📘 Materi terkait: ${edu.recommendedModuleTitle || 'Financial Literacy Center'} (/literasi)\nSumber: ${edu.sources.join(', ')}`;
    }

    // 5. Layanan Pelanggan (Customer Service FAQ)
    if (lower.includes('fitur') || lower.includes('bantuan') || lower.includes('cs') || lower.includes('cara')) {
      return 'sakuKOEH memiliki 3 mode (UMKM, Pelajar, Rumah Tangga) dan Financial Literacy Center (/literasi). Anda juga bisa menekan ikon kamera 📷 untuk mencatat transaksi otomatis dari foto struk!';
    }

    if (lower.includes('daftar') || lower.includes('akun')) {
      return 'Untuk mendaftar, klik "Daftar Gratis" di halaman utama (/daftar), lalu pilih kategori UMKM, Pelajar, atau Rumah Tangga untuk langsung masuk ke dashboard Anda.';
    }

    return `Pesan diterima untuk mode ${activeCat.toUpperCase()}. Coba:\n• Klik ikon 📷 untuk scan foto struk\n• "Catat makan siang 25000"\n• "Jelaskan metode 50/30/20"\n• "Apa itu dana darurat?"\n• "Ringkasan saldo"`;
  };

  const handleSend = async (customText?: string) => {
    const content = (customText ?? input).trim();
    if (!content) return;
    pushMessage('user', content);
    if (!customText) setInput('');

    const lower = content.toLowerCase();
    const isLocalCommand =
      /\b(catat|tambah|pindah|buka mode|ke mode|ringkas|saldo|laporan|cek uang|literasi|belajar keuangan)\b/.test(lower);

    if (isLocalCommand) {
      setTimeout(() => {
        pushMessage('assistant', executeWorkflow(content));
      }, 200);
      return;
    }

    const activeCat = getActiveCategoryFromContext(pathname);
    let summary: { totalIn: number; totalOut: number; balance: number; txCount: number } | undefined;
    try {
      const raw = localStorage.getItem(`dompetku.v1.${activeCat}`);
      const data = raw ? JSON.parse(raw) : { S: { alok: 0 }, tx: [] };
      const txs: { type: string; a: number }[] = Array.isArray(data.tx) ? data.tx : [];
      const totalIn = Number(data.S?.alok || 0) + txs.filter((t) => t.type === 'in').reduce((s, t) => s + t.a, 0);
      const totalOut = txs.filter((t) => t.type !== 'in').reduce((s, t) => s + t.a, 0);
      summary = { totalIn, totalOut, balance: totalIn - totalOut, txCount: txs.length };
    } catch {
      // ignore
    }

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          activeMode: activeCat,
          financialSummary: summary,
        }),
      });
      const json = (await res.json()) as { reply?: string; fallback?: boolean };
      if (res.ok && !json.fallback && json.reply) {
        pushMessage('assistant', json.reply);
        return;
      }
    } catch {
      // fallback ke engine lokal
    }

    pushMessage('assistant', executeWorkflow(content));
  };

  const toggleVoice = () => {
    if (typeof window === 'undefined') return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      pushMessage('assistant', 'Maaf, browser Anda belum mendukung fitur Voice Chat (Speech Recognition). Silakan ketik pesan Anda.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'id-ID';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        handleSend(transcript);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const activeCatForModal = getActiveCategoryFromContext(pathname);
  const receiptCategories = pendingReceipt
    ? getDefaultCategoriesForMode(activeCatForModal, pendingReceipt.type)
    : [];

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Hidden File Input for Camera / Receipt Photo */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleReceiptUpload}
        className="hidden"
      />

      {/* Popup Chat Window */}
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] sm:w-[380px] bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[580px]">
          {/* Header */}
          <div className="bg-gray-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500 flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">Asisten AI sakuKOEH</h3>
                <p className="text-[11px] text-emerald-300">CS • Voice • Scan Struk Foto</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVoiceReply((v) => !v)}
                title={voiceReply ? 'Matikan suara balasan' : 'Aktifkan suara balasan'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-200"
              >
                {voiceReply ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup obrolan AI"
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex gap-1.5 overflow-x-auto scrollbar-hide">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-shrink-0 text-[11px] font-semibold bg-emerald-50 border border-emerald-200 hover:border-emerald-500 text-emerald-700 px-2.5 py-1 rounded-full transition-colors"
            >
              📷 Scan Struk
            </button>
            {[
              { label: '📊 Ringkas Saldo', cmd: 'Ringkasan saldo' },
              { label: '⚡ Catat Makan 25rb', cmd: 'Catat makan 25000' },
              { label: '💬 Bantuan CS', cmd: 'Bantuan fitur' },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => handleSend(q.cmd)}
                className="flex-shrink-0 text-[11px] font-semibold bg-white border border-gray-200 hover:border-emerald-500 text-gray-700 px-2.5 py-1 rounded-full transition-colors"
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 p-3.5 space-y-3 overflow-y-auto bg-white min-h-[240px]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                  }`}
                >
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Foto struk pembayaran"
                      className="w-full max-h-40 object-cover rounded-xl mb-2 border border-white/20"
                    />
                  )}
                  {m.text}
                </div>
                <span className="text-[10px] text-gray-400 mt-1 px-1">{m.time}</span>
              </div>
            ))}

            {/* OCR Progress Indicator */}
            {ocrStatus && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <span>{ocrStatus}</span>
              </div>
            )}

            {/* Confirmation Card for Scanned Receipt */}
            {pendingReceipt && (
              <form
                onSubmit={handleConfirmReceipt}
                className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 space-y-2 text-xs"
              >
                <p className="font-bold text-emerald-800">Konfirmasi Hasil Scan Struk</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={pendingReceipt.type}
                    onChange={(e) => {
                      const nextType = e.target.value as 'in' | 'out';
                      const nextCats = getDefaultCategoriesForMode(activeCatForModal, nextType);
                      setPendingReceipt({
                        ...pendingReceipt,
                        type: nextType,
                        categoryId: nextCats[0]?.id ?? 'makan',
                      });
                    }}
                    className="w-full min-w-0 px-2 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg text-xs"
                  >
                    <option value="out">Pengeluaran</option>
                    <option value="in">Pemasukan</option>
                  </select>
                  <select
                    value={pendingReceipt.categoryId}
                    onChange={(e) => setPendingReceipt({ ...pendingReceipt, categoryId: e.target.value })}
                    className="w-full min-w-0 px-2 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg text-xs"
                  >
                    {receiptCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ic} {c.n}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Nama toko / keterangan"
                  value={pendingReceipt.merchant}
                  onChange={(e) => setPendingReceipt({ ...pendingReceipt, merchant: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg text-xs"
                  required
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Nominal (Rp)"
                  value={pendingReceipt.amount}
                  onChange={(e) => setPendingReceipt({ ...pendingReceipt, amount: e.target.value })}
                  className="w-full min-w-0 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg text-xs"
                  required
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Simpan ke Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingReceipt(null)}
                    className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 font-semibold rounded-lg"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 bg-gray-50 border-t border-gray-200 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Unggah / Foto Struk Pembayaran"
              className="p-2 rounded-xl border bg-white text-gray-700 border-gray-300 hover:bg-gray-100 flex-shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleVoice}
              title={isListening ? 'Berhenti merekam' : 'Bicara (Voice Chat)'}
              className={`p-2 rounded-xl border transition-colors flex-shrink-0 ${
                isListening
                  ? 'bg-red-500 text-white border-red-500 animate-pulse'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? 'Mendengarkan suara Anda...' : 'Ketik pesan atau perintah...'}
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              aria-label="Kirim pesan"
              className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Buka Asisten AI sakuKOEH"
        className="group flex items-center gap-2.5 bg-gray-900 hover:bg-emerald-600 text-white px-4 py-3 rounded-full shadow-lg transition-all"
      >
        <span className="relative flex items-center justify-center">
          {isOpen ? <X className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-gray-900" />
          )}
        </span>
        <span className="text-xs font-bold flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
          {isOpen ? 'Tutup AI' : 'Tanya AI'}
        </span>
      </button>
    </div>
  );
}
