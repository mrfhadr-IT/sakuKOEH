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
  ThumbsUp,
  Pencil,
} from 'lucide-react';
import { formatRupiah } from '@/lib/finance/format';
import { parseReceiptText } from '@/lib/finance/receipt-ocr';
import { answerFinancialLiteracyQuestion } from '@/lib/finance/literacy';
import { parseTelegramTransaction } from '@/lib/telegram/parser';
import {
  findBestLearnedMatch,
  findRelevantKnowledge,
  matchLearnedCategory,
  normalizeText,
  parseTeachingInstruction,
  tokenizeIndonesian,
  type AiActionDirective,
  type LearnedCategoryRule,
  type LearnedQA,
} from '@/lib/ai/selfLearning';
import type { AppCategory } from '@/types/database';

const AI_MEMORY_STORAGE_KEY = 'sakukita.ai.learned.v1';

interface StoredAiMemory {
  qas: LearnedQA[];
  categories: LearnedCategoryRule[];
}

function loadLocalAiMemory(): StoredAiMemory {
  if (typeof window === 'undefined') return { qas: [], categories: [] };
  try {
    const raw = localStorage.getItem(AI_MEMORY_STORAGE_KEY);
    if (!raw) return { qas: [], categories: [] };
    const parsed = JSON.parse(raw) as Partial<StoredAiMemory>;
    return {
      qas: Array.isArray(parsed.qas) ? parsed.qas : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
    };
  } catch {
    return { qas: [], categories: [] };
  }
}

function saveLocalAiMemory(mem: StoredAiMemory) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      AI_MEMORY_STORAGE_KEY,
      JSON.stringify({
        qas: mem.qas.slice(0, 80),
        categories: mem.categories.slice(0, 80),
      })
    );
  } catch {
    // ignore quota errors
  }
}

function buildLearnedQAEntry(
  query: string,
  reply: string,
  mode: AppCategory,
  source: 'gemini' | 'user_taught',
  id?: string
): LearnedQA {
  const cleanQ = query.trim();
  const norm = normalizeText(cleanQ);
  return {
    id: id ?? `local_${mode}_${norm.slice(0, 40).replace(/\s+/g, '_')}`,
    sampleQuery: cleanQ,
    normalizedQuery: norm,
    tokens: tokenizeIndonesian(cleanQ),
    reply: reply.trim(),
    mode,
    source,
    hitCount: 1,
    positiveVotes: source === 'user_taught' ? 1 : 0,
    negativeVotes: 0,
    updatedAt: Date.now(),
  };
}

function saveTransactionToStorage(
  activeCat: AppCategory,
  type: 'in' | 'out',
  name: string,
  amount: number,
  categoryId: string
) {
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
}

function createMessageId(): string {
  return `${Date.now()}-${Math.random()}`;
}

function mergeCategoryRule(
  prev: LearnedCategoryRule[],
  keyword: string,
  categoryId: string,
  type: 'in' | 'out',
  mode: AppCategory
): LearnedCategoryRule[] {
  const existing = prev.find(
    (r) => r.keyword === keyword && r.mode === mode && r.type === type
  );
  const nowTs = Date.now();
  const nextRule: LearnedCategoryRule = existing
    ? { ...existing, categoryId, count: existing.count + 1, updatedAt: nowTs }
    : { keyword, categoryId, type, mode, count: 1, updatedAt: nowTs };
  return [
    nextRule,
    ...prev.filter((r) => !(r.keyword === keyword && r.mode === mode && r.type === type)),
  ].slice(0, 80);
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  time: string;
  queryForFeedback?: string;
  learnedId?: string;
  learnedBadge?: 'auto' | 'memory' | 'taught';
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
  const [isThinking, setIsThinking] = useState(false);
  const [pendingReceipt, setPendingReceipt] = useState<PendingReceipt | null>(null);
  const [learnedQAs, setLearnedQAs] = useState<LearnedQA[]>([]);
  const [learnedCategories, setLearnedCategories] = useState<LearnedCategoryRule[]>([]);
  const [votedMsgIds, setVotedMsgIds] = useState<Record<string, 'up' | 'down'>>({});
  const [teachingForMsgId, setTeachingForMsgId] = useState<string | null>(null);
  const [teachingAnswer, setTeachingAnswer] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Halo! Saya Asisten AI sakuKOEH. Saya bisa belajar dari permintaan baru Anda, mencatat transaksi otomatis via teks/suara/foto struk, dan membantu urusan keuangan.',
      time: getTimeStr(),
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Muat memori lokal & sinkronkan basis pengetahuan dari server saat widget dibuka
  useEffect(() => {
    const timer = setTimeout(() => {
      const localMem = loadLocalAiMemory();
      setLearnedQAs(localMem.qas);
      setLearnedCategories(localMem.categories);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/ai/learn')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { entries?: LearnedQA[] } | null) => {
        if (cancelled || !json?.entries || !Array.isArray(json.entries)) return;
        setLearnedQAs((prev) => {
          const map = new Map<string, LearnedQA>();
          for (const item of json.entries!) map.set(item.id, item);
          for (const item of prev) {
            if (!map.has(item.id)) map.set(item.id, item);
          }
          const merged = Array.from(map.values()).slice(0, 80);
          saveLocalAiMemory({ qas: merged, categories: loadLocalAiMemory().categories });
          return merged;
        });
      })
      .catch(() => {
        // ignore network errors
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen, pendingReceipt, ocrStatus, isThinking, teachingForMsgId]);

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

  const pushMessage = (
    role: 'user' | 'assistant',
    text: string,
    extra?: Partial<Omit<ChatMessage, 'id' | 'role' | 'text' | 'time'>>
  ) => {
    setMessages((prev) => [
      ...prev,
      { id: createMessageId(), role, text, time: getTimeStr(), ...extra },
    ]);
    if (role === 'assistant') speakText(text);
  };

  const rememberQA = (
    query: string,
    reply: string,
    mode: AppCategory,
    source: 'gemini' | 'user_taught',
    id?: string
  ) => {
    if (!query.trim() || !reply.trim()) return;
    const entry = buildLearnedQAEntry(query, reply, mode, source, id);
    setLearnedQAs((prev) => {
      const next = [
        entry,
        ...prev.filter((p) => p.id !== entry.id && p.normalizedQuery !== entry.normalizedQuery),
      ].slice(0, 80);
      saveLocalAiMemory({ qas: next, categories: learnedCategories });
      return next;
    });
  };

  const learnCategoryPreference = (
    keywordRaw: string,
    categoryId: string,
    type: 'in' | 'out',
    mode: AppCategory
  ) => {
    const keyword = normalizeText(keywordRaw);
    if (keyword.length < 2 || !categoryId) return;
    setLearnedCategories((prev) => {
      const next = mergeCategoryRule(prev, keyword, categoryId, type, mode);
      saveLocalAiMemory({ qas: learnedQAs, categories: next });
      return next;
    });
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const imageUrl = URL.createObjectURL(file);
    pushMessage('user', '📷 Memindai foto struk / bukti pembayaran...', { imageUrl });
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
    const learnedCatId = matchLearnedCategory(merchant, learnedCategories, activeCat, type);
    const initialCatId =
      learnedCatId && cats.some((c) => c.id === learnedCatId)
        ? learnedCatId
        : (cats[0]?.id ?? 'makan');
    setPendingReceipt({
      imageUrl,
      merchant,
      amount: amount > 0 ? String(amount) : '',
      type,
      categoryId: initialCatId,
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
    learnCategoryPreference(label, pendingReceipt.categoryId, pendingReceipt.type, activeCat);
    setPendingReceipt(null);
    pushMessage(
      'assistant',
      `Tersimpan! ${pendingReceipt.type === 'in' ? 'Pemasukan' : 'Pengeluaran'} "${label}" sebesar ${formatRupiah(amt)} telah ditambahkan ke mode ${activeCat.toUpperCase()}. AI juga mengingat kategori untuk "${label}".`
    );
  };

  const applyAiAction = (action: AiActionDirective | null, activeCat: AppCategory) => {
    if (!action) return;
    if (action.type === 'navigate') {
      router.push(action.path);
    } else if (action.type === 'switch_mode') {
      localStorage.setItem('sakukita.active_category', action.mode);
      router.push(`/dashboard/${action.mode}`);
    } else if (action.type === 'record_tx') {
      const cats = getDefaultCategoriesForMode(activeCat, action.txType);
      const learnedCat = matchLearnedCategory(action.name, learnedCategories, activeCat, action.txType);
      const catId = learnedCat || action.categoryId || cats[0]?.id || 'makan';
      saveTransactionToStorage(activeCat, action.txType, action.name, action.amount, catId);
      learnCategoryPreference(action.name, catId, action.txType, activeCat);
    } else if (action.type === 'open_scanner') {
      fileInputRef.current?.click();
    }
  };

  const executeLocalWorkflow = (
    rawText: string
  ): { text: string; matched: boolean; badge?: 'memory' | 'taught' } => {
    const text = rawText.trim();
    const lower = text.toLowerCase();
    const activeCat = getActiveCategoryFromContext(pathname);
    const storageKey = `dompetku.v1.${activeCat}`;

    // 0. Perintah mengajari AI aturan / kategori baru secara langsung
    const taught = parseTeachingInstruction(text);
    if (taught) {
      if (taught.kind === 'category') {
        const outCats = getDefaultCategoriesForMode(activeCat, 'out');
        const inCats = getDefaultCategoriesForMode(activeCat, 'in');
        const allCats = [
          ...outCats.map((c) => ({ ...c, txType: 'out' as const })),
          ...inCats.map((c) => ({ ...c, txType: 'in' as const })),
        ];
        const foundCat = allCats.find(
          (c) =>
            normalizeText(c.n).includes(taught.categoryHint) ||
            taught.categoryHint.includes(normalizeText(c.n)) ||
            normalizeText(c.id).includes(taught.categoryHint)
        );
        if (foundCat) {
          learnCategoryPreference(taught.keyword, foundCat.id, foundCat.txType, activeCat);
          return {
            text: `Siap, saya sudah belajar! Mulai sekarang transaksi yang mengandung "${taught.keyword}" otomatis masuk ke kategori ${foundCat.ic} ${foundCat.n} (mode ${activeCat.toUpperCase()}).`,
            matched: true,
            badge: 'taught',
          };
        }
      } else {
        rememberQA(taught.trigger, taught.answer, activeCat, 'user_taught');
        fetch('/api/ai/learn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'teach',
            query: taught.trigger,
            reply: taught.answer,
            mode: activeCat,
          }),
        }).catch(() => {});
        return {
          text: `Siap, saya sudah mempelajari aturan baru! Jika ada permintaan tentang "${taught.trigger}", saya akan menanggapinya sesuai arahan Anda.`,
          matched: true,
          badge: 'taught',
        };
      }
    }

    // 1. Alur kerja: Catat transaksi otomatis (mendukung bahasa sehari-hari via parser Telegram + kategori belajar)
    const txOutcome = parseTelegramTransaction(text, activeCat);
    if (txOutcome.status === 'ok') {
      const txType: 'in' | 'out' = txOutcome.type === 'income' ? 'in' : 'out';
      const learnedCat = matchLearnedCategory(txOutcome.description, learnedCategories, activeCat, txType);
      const cats = getDefaultCategoriesForMode(activeCat, txType);
      const resolvedCatId =
        learnedCat ||
        (cats.some((c) => c.id === txOutcome.categoryId) ? txOutcome.categoryId : cats[0]?.id) ||
        'makan';
      const resolvedLabel = cats.find((c) => c.id === resolvedCatId)?.n ?? txOutcome.categoryLabel;

      try {
        saveTransactionToStorage(activeCat, txType, txOutcome.description, txOutcome.amount, resolvedCatId);
        learnCategoryPreference(txOutcome.description, resolvedCatId, txType, activeCat);
        return {
          text: `Berhasil mencatat ${txType === 'in' ? 'pemasukan' : 'pengeluaran'} "${txOutcome.description}" sebesar ${formatRupiah(txOutcome.amount)} (kategori: ${resolvedLabel}) ke mode ${activeCat.toUpperCase()}.`,
          matched: true,
        };
      } catch {
        return { text: 'Maaf, gagal menyimpan transaksi ke penyimpanan lokal.', matched: true };
      }
    }

    // 2. Alur kerja: Pindah Mode Dashboard otomatis
    if (lower.includes('pindah') || lower.includes('buka mode') || lower.includes('ke mode')) {
      if (lower.includes('umkm')) {
        localStorage.setItem('sakukita.active_category', 'umkm');
        router.push('/dashboard/umkm');
        return { text: 'Siap! Mengarahkan Anda ke Dashboard Mode UMKM.', matched: true };
      }
      if (lower.includes('pelajar') || lower.includes('mahasiswa')) {
        localStorage.setItem('sakukita.active_category', 'pelajar');
        router.push('/dashboard/pelajar');
        return { text: 'Siap! Mengarahkan Anda ke Dashboard Mode Pelajar.', matched: true };
      }
      if (lower.includes('keluarga') || lower.includes('rumah tangga')) {
        localStorage.setItem('sakukita.active_category', 'keluarga');
        router.push('/dashboard/keluarga');
        return { text: 'Siap! Mengarahkan Anda ke Dashboard Mode Rumah Tangga.', matched: true };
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
        return {
          text: `Ringkasan Mode ${activeCat.toUpperCase()}: Total Dana ${formatRupiah(totalIn)}, Pengeluaran ${formatRupiah(totalOut)}, Sisa Saldo ${formatRupiah(sisa)} (${txs.length} transaksi tercatat).`,
          matched: true,
        };
      } catch {
        return { text: 'Belum ada data transaksi tersimpan di mode ini.', matched: true };
      }
    }

    // 4. Financial Literacy & AI Financial Education Assistant
    if (lower.includes('literasi') || lower.includes('belajar keuangan')) {
      router.push('/literasi');
      return {
        text: 'Membuka Financial Literacy Center (/literasi) untuk materi belajar, kuis, dan progress Anda!',
        matched: true,
      };
    }

    // 5. Cek memori lokal yang sudah pernah dipelajari AI dari pertanyaan sebelumnya
    const learnedMatch = findBestLearnedMatch(text, learnedQAs, activeCat, 0.56);
    if (learnedMatch) {
      return {
        text: learnedMatch.entry.reply,
        matched: true,
        badge: learnedMatch.entry.source === 'user_taught' ? 'taught' : 'memory',
      };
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
      return {
        text: `${edu.answer}\n\n📘 Materi terkait: ${edu.recommendedModuleTitle || 'Financial Literacy Center'} (/literasi)\nSumber: ${edu.sources.join(', ')}`,
        matched: true,
      };
    }

    // 6. Layanan Pelanggan (Customer Service FAQ)
    if (lower.includes('fitur') || lower.includes('bantuan') || lower.includes('cs') || lower.includes('cara')) {
      return {
        text: 'sakuKOEH memiliki 3 mode (UMKM, Pelajar, Rumah Tangga) dan Financial Literacy Center (/literasi). Anda juga bisa menekan ikon kamera 📷 untuk scan struk, atau ajari saya aturan baru dengan mengetik "ajari: <pertanyaan> => <jawaban>"!',
        matched: true,
      };
    }

    if (lower.includes('daftar') || lower.includes('akun')) {
      return {
        text: 'Untuk mendaftar, klik "Daftar Gratis" di halaman utama (/daftar), lalu pilih kategori UMKM, Pelajar, atau Rumah Tangga untuk langsung masuk ke dashboard Anda.',
        matched: true,
      };
    }

    return {
      text: `Saya belum mengenali permintaan ini secara lokal, sedang meminta bantuan AI...`,
      matched: false,
    };
  };

  const handleSend = async (customText?: string) => {
    const content = (customText ?? input).trim();
    if (!content) return;
    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    pushMessage('user', content);
    if (!customText) setInput('');

    const activeCat = getActiveCategoryFromContext(pathname);
    const lower = content.toLowerCase();

    // Perintah langsung (ajari, catat transaksi natural, pindah mode, ringkas saldo, literasi)
    const isTeachingCmd = parseTeachingInstruction(content) !== null;
    const txOutcome = parseTelegramTransaction(content, activeCat);
    const isDirectTx = txOutcome.status === 'ok';
    const isNavCmd =
      /\b(pindah|buka mode|ke mode|ringkas|saldo|laporan|cek uang|literasi|belajar keuangan)\b/.test(lower);

    if (isTeachingCmd || isDirectTx || isNavCmd) {
      const localRes = executeLocalWorkflow(content);
      setTimeout(() => {
        pushMessage('assistant', localRes.text, {
          queryForFeedback: content,
          learnedBadge: localRes.badge,
        });
      }, 150);
      return;
    }

    // Cek aturan yang sudah diajari user secara langsung (prioritas tinggi)
    const directTaught = findBestLearnedMatch(
      content,
      learnedQAs.filter((k) => k.source === 'user_taught'),
      activeCat,
      0.78
    );
    if (directTaught) {
      pushMessage('assistant', directTaught.entry.reply, {
        queryForFeedback: content,
        learnedId: directTaught.entry.id,
        learnedBadge: 'taught',
      });
      return;
    }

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

    setIsThinking(true);
    try {
      const learnedHints = findRelevantKnowledge(content, learnedQAs, activeCat, 3).map((k) => ({
        query: k.sampleQuery,
        reply: k.reply,
      }));
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          activeMode: activeCat,
          financialSummary: summary,
          history: historySnapshot,
          learnedHints,
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        fallback?: boolean;
        action?: AiActionDirective | null;
        learnedNew?: boolean;
        learnedId?: string;
        fromLearnedMemory?: boolean;
      };
      if (res.ok && !json.fallback && json.reply) {
        if (json.action) {
          applyAiAction(json.action, activeCat);
        }
        if (json.learnedNew) {
          rememberQA(content, json.reply, activeCat, 'gemini', json.learnedId);
        }
        pushMessage('assistant', json.reply, {
          queryForFeedback: content,
          learnedId: json.learnedId,
          learnedBadge: json.learnedNew ? 'auto' : json.fromLearnedMemory ? 'memory' : undefined,
        });
        return;
      }
    } catch {
      // fallback ke engine lokal & memori yang sudah dipelajari
    } finally {
      setIsThinking(false);
    }

    const fallbackRes = executeLocalWorkflow(content);
    if (!fallbackRes.matched) {
      fetch('/api/ai/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unanswered', query: content, mode: activeCat }),
      }).catch(() => {});
      // Tampilkan pesan yang lebih membantu daripada "tidak mengerti"
      pushMessage('assistant', `Maaf, saya tidak bisa menjawab pertanyaan tersebut saat ini. Koneksi ke AI mungkin terputus. Coba lagi dalam beberapa detik, atau ajari saya lewat tombol "✏️ Ajari AI" di bawah pesan ini.`, {
        queryForFeedback: content,
        learnedBadge: undefined,
      });
    } else {
      pushMessage('assistant', fallbackRes.text, {
        queryForFeedback: content,
        learnedBadge: fallbackRes.badge,
      });
    }
  };

  const handleVoteHelpful = (msg: ChatMessage) => {
    if (!msg.queryForFeedback || votedMsgIds[msg.id]) return;
    const activeCat = getActiveCategoryFromContext(pathname);
    setVotedMsgIds((prev) => ({ ...prev, [msg.id]: 'up' }));
    rememberQA(msg.queryForFeedback, msg.text, activeCat, 'gemini', msg.learnedId);
    fetch('/api/ai/learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'feedback',
        id: msg.learnedId,
        query: msg.queryForFeedback,
        reply: msg.text,
        vote: 'up',
        mode: activeCat,
      }),
    }).catch(() => {});
  };

  const handleSaveTeaching = (e: React.FormEvent, msg: ChatMessage) => {
    e.preventDefault();
    const answer = teachingAnswer.trim();
    const trigger = msg.queryForFeedback?.trim();
    if (!answer || !trigger) return;

    const activeCat = getActiveCategoryFromContext(pathname);
    rememberQA(trigger, answer, activeCat, 'user_taught', msg.learnedId);
    setVotedMsgIds((prev) => ({ ...prev, [msg.id]: 'down' }));
    setTeachingForMsgId(null);
    setTeachingAnswer('');

    fetch('/api/ai/learn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'feedback',
        id: msg.learnedId,
        query: trigger,
        vote: 'down',
        correction: answer,
        mode: activeCat,
      }),
    }).catch(() => {});

    pushMessage(
      'assistant',
      `Terima kasih! Saya sudah belajar dari koreksi Anda untuk permintaan "${trigger}" dan menyimpannya ke memori AI.`,
      { learnedBadge: 'taught' }
    );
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
    <div className="fixed bottom-20 right-4 md:bottom-5 md:right-5 z-40 flex flex-col items-end gap-3">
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
          <div className="bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">Asisten AI sakuKOEH</h3>
                <p className="text-[11px] text-indigo-100">
                  {learnedQAs.length + learnedCategories.length > 0
                    ? `CS • Voice • Scan • 🧠 ${learnedQAs.length + learnedCategories.length} pola dipelajari`
                    : 'CS • Voice • Scan Struk Foto'}
                </p>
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
                <div className="flex flex-wrap items-center gap-2 mt-1 px-1">
                  <span className="text-[10px] text-gray-400">{m.time}</span>
                  {m.role === 'assistant' && m.learnedBadge === 'auto' && (
                    <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                      ✨ Dipelajari otomatis
                    </span>
                  )}
                  {m.role === 'assistant' && m.learnedBadge === 'memory' && (
                    <span className="text-[10px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                      🧠 Dari memori belajar
                    </span>
                  )}
                  {m.role === 'assistant' && m.learnedBadge === 'taught' && (
                    <span className="text-[10px] font-medium text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">
                      ✅ Dipelajari dari Anda
                    </span>
                  )}
                  {m.role === 'assistant' && m.id !== 'welcome' && m.queryForFeedback && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleVoteHelpful(m)}
                        disabled={Boolean(votedMsgIds[m.id])}
                        title="Jawaban membantu — perkuat pembelajaran AI"
                        className={`inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                          votedMsgIds[m.id] === 'up'
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-700 font-semibold'
                            : 'bg-white border-gray-200 text-gray-500 hover:text-emerald-700 hover:border-emerald-300'
                        }`}
                      >
                        <ThumbsUp className="w-2.5 h-2.5" />
                        <span>{votedMsgIds[m.id] === 'up' ? 'Membantu' : 'Bagus'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTeachingForMsgId(teachingForMsgId === m.id ? null : m.id);
                          setTeachingAnswer('');
                        }}
                        title="Ajari AI jawaban yang benar untuk permintaan ini"
                        className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border bg-white border-gray-200 text-gray-500 hover:text-amber-700 hover:border-amber-300 transition-colors"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                        <span>Ajari AI</span>
                      </button>
                    </div>
                  )}
                </div>

                {teachingForMsgId === m.id && (
                  <form
                    onSubmit={(e) => handleSaveTeaching(e, m)}
                    className="mt-1.5 w-full max-w-[90%] bg-amber-50 border border-amber-200 rounded-xl p-2 space-y-1.5 text-[11px]"
                  >
                    <p className="font-semibold text-amber-900">
                      Ajari AI jawaban untuk: &ldquo;{m.queryForFeedback}&rdquo;
                    </p>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={teachingAnswer}
                        onChange={(e) => setTeachingAnswer(e.target.value)}
                        placeholder="Ketik jawaban/arahan yang benar..."
                        className="flex-1 min-w-0 px-2 py-1 bg-white text-gray-900 border border-amber-300 rounded-lg text-[11px]"
                        required
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}

            {/* AI Thinking Indicator */}
            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-gray-600 bg-gray-100 rounded-xl px-3 py-2 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                <span>Memproses & mempelajari permintaan...</span>
              </div>
            )}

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
        className="min-h-[44px] group flex items-center gap-2.5 bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white px-4 py-2.5 rounded-full shadow-lg shadow-indigo-500/30 transition-all active:scale-95"
      >
        <span className="relative flex items-center justify-center">
          {isOpen ? <X className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#10B981] rounded-full ring-2 ring-white" />
          )}
        </span>
        <span className="text-xs font-bold flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-indigo-100" />
          {isOpen ? 'Tutup AI' : 'Tanya AI'}
        </span>
      </button>
    </div>
  );
}
