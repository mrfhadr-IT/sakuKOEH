import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeSimilarity,
  findBestLearnedMatch,
  isPersonalQuery,
  matchLearnedCategory,
  parseAiStructuredReply,
  parseTeachingInstruction,
  type LearnedCategoryRule,
  type LearnedQA,
} from '@/lib/ai/selfLearning';
import { POST as chatPost } from '@/app/api/ai/chat/route';
import { POST as learnPost, GET as learnGet } from '@/app/api/ai/learn/route';

describe('AI Self-Learning Engine', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('mencocokkan variasi kalimat baru dengan memori yang pernah dipelajari', () => {
    const entries: LearnedQA[] = [
      {
        id: '1',
        sampleQuery: 'bagaimana cara menghemat uang jajan kos setiap bulan',
        normalizedQuery: 'bagaimana cara menghemat uang jajan kos setiap bulan',
        tokens: ['menghemat', 'uang', 'jajan', 'kos', 'setiap', 'bulan'],
        reply: 'Masak nasi sendiri dan catat batas harian di Cost Radar.',
        mode: 'pelajar',
        source: 'gemini',
        hitCount: 1,
        positiveVotes: 1,
        negativeVotes: 0,
        updatedAt: Date.now(),
      },
    ];

    const match = findBestLearnedMatch('tips menghemat jajan anak kos tiap bulan', entries, 'pelajar', 0.5);
    expect(match).not.toBeNull();
    expect(match?.entry.reply).toContain('Cost Radar');
    expect(computeSimilarity('dana darurat', 'apa itu dana darurat')).toBeGreaterThan(0.7);
  });

  it('mengabaikan jawaban yang mendapat banyak feedback negatif', () => {
    const entries: LearnedQA[] = [
      {
        id: 'bad',
        sampleQuery: 'apa itu inflasi',
        normalizedQuery: 'apa itu inflasi',
        tokens: ['inflasi'],
        reply: 'Jawaban keliru',
        mode: 'pelajar',
        source: 'gemini',
        hitCount: 1,
        positiveVotes: 0,
        negativeVotes: 3,
        updatedAt: Date.now(),
      },
    ];
    expect(findBestLearnedMatch('apa itu inflasi', entries, 'pelajar')).toBeNull();
  });

  it('mem-parsing perintah mengajari AI baik Q&A maupun aturan kategori', () => {
    const qa = parseTeachingInstruction('ajari: kalau ditanya biaya admin jawab Gratis untuk pengguna pelajar');
    expect(qa).toEqual({
      kind: 'qa',
      trigger: 'biaya admin',
      answer: 'Gratis untuk pengguna pelajar',
    });

    const cat = parseTeachingInstruction('biasakan kopi kenangan masuk kategori hiburan');
    expect(cat).toEqual({
      kind: 'category',
      keyword: 'kopi kenangan',
      categoryHint: 'hiburan',
    });
  });

  it('mencocokkan kategori yang pernah dipelajari dari transaksi sebelumnya', () => {
    const rules: LearnedCategoryRule[] = [
      { keyword: 'kopi kenangan', categoryId: 'hiburan', type: 'out', mode: 'pelajar', count: 2, updatedAt: Date.now() },
    ];
    expect(matchLearnedCategory('Beli Kopi Kenangan Matcha', rules, 'pelajar', 'out')).toBe('hiburan');
    expect(matchLearnedCategory('Beli Kopi Kenangan Matcha', rules, 'umkm', 'out')).toBeNull();
  });

  it('melindungi pertanyaan saldo pribadi agar tidak disimpan ke pengetahuan global', () => {
    expect(isPersonalQuery('berapa sisa uangku bulan ini?')).toBe(true);
    expect(isPersonalQuery('berapa persen dana darurat ideal untuk mahasiswa?')).toBe(false);
  });

  it('mengekstrak [ACTION:{...}] dari balasan Gemini secara bersih', () => {
    const parsed = parseAiStructuredReply(
      'Baik, saya buka halaman Target Menabung untuk Anda.\n[ACTION:{"type":"navigate","path":"/tabungan"}]'
    );
    expect(parsed.cleanReply).toBe('Baik, saya buka halaman Target Menabung untuk Anda.');
    expect(parsed.action).toEqual({ type: 'navigate', path: '/tabungan' });
  });

  it('belajar otomatis dari pertanyaan baru Gemini lalu menjawabnya meski Gemini sedang offline', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          outputs: [{ type: 'text', text: 'Gunakan aturan 50% kebutuhan, 30% keinginan, 20% tabungan untuk magang.' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    // 1. Pertanyaan baru dijawab oleh Gemini dan otomatis disimpan ke basis pengetahuan
    const firstRes = await chatPost(
      new Request('http://localhost/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'bagaimana pembagian gaji magang pertama?',
          activeMode: 'pelajar',
        }),
      })
    );
    const firstJson = await firstRes.json();
    expect(firstRes.status).toBe(200);
    expect(firstJson.learnedNew).toBe(true);
    expect(firstJson.reply).toContain('50% kebutuhan');

    // 2. Ketika Gemini dimatikan/auth error, pertanyaan serupa tetap terjawab dari memori belajar
    vi.stubEnv('GEMINI_API_KEY', '');
    const secondRes = await chatPost(
      new Request('http://localhost/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'pembagian gaji magang pertama sebaiknya gimana?',
          activeMode: 'pelajar',
        }),
      })
    );
    const secondJson = await secondRes.json();
    expect(secondRes.status).toBe(200);
    expect(secondJson.fallback).toBe(false);
    expect(secondJson.fromLearnedMemory).toBe(true);
    expect(secondJson.reply).toContain('50% kebutuhan');
  });

  it('mendukung koreksi/pembelajaran eksplisit lewat /api/ai/learn dan langsung dipakai /api/ai/chat', async () => {
    const teachRes = await learnPost(
      new Request('http://localhost/api/ai/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'teach',
          query: 'jam buka layanan cs sakukoeh',
          reply: 'Asisten AI sakuKOEH aktif 24 jam nonstop setiap hari.',
          mode: 'pelajar',
        }),
      })
    );
    expect(teachRes.status).toBe(200);

    const listRes = await learnGet();
    const listJson = await listRes.json();
    expect(listJson.totalLearned).toBeGreaterThan(0);

    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const chatRes = await chatPost(
      new Request('http://localhost/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'jam buka layanan cs sakukoeh?',
          activeMode: 'pelajar',
        }),
      })
    );
    const chatJson = await chatRes.json();
    expect(chatJson.fromLearnedMemory).toBe(true);
    expect(chatJson.reply).toContain('24 jam nonstop');
  });
});
