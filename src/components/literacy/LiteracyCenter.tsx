'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import {
  LITERACY_CATEGORIES,
  LITERACY_MODULES,
  LITERACY_QUIZZES,
  answerFinancialLiteracyQuestion,
  computeLiteracyProgress,
  type LiteracyCategory,
  type LiteracyModule,
  type LiteracyProgressState,
  type QuizAttempt,
  type QuizDifficulty,
} from '@/lib/finance/literacy';
import {
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Search,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

const STORAGE_KEY = 'sakukita.literacy.progress';

export default function LiteracyCenter() {
  const [activeMode, setActiveMode] = useState<AppCategory>('pelajar');
  const [activeTab, setActiveTab] = useState<'materi' | 'kuis' | 'progress' | 'asisten'>('materi');

  // State Progress & Level
  const [progress, setProgress] = useState<LiteracyProgressState>({
    readModuleIds: [],
    quizAttempts: [],
  });

  // Filter Materi
  const [modeFilter, setModeFilter] = useState<'active' | 'all' | AppCategory>('active');
  const [catFilter, setCatFilter] = useState<LiteracyCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState<LiteracyModule | null>(LITERACY_MODULES[0]);

  // State Kuis
  const [quizCat, setQuizCat] = useState<LiteracyCategory | 'all'>('all');
  const [quizDiff, setQuizDiff] = useState<QuizDifficulty | 'all'>('all');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // State Asisten AI Edukasi
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      sources?: string[];
      moduleId?: string;
      moduleTitle?: string;
    }>
  >([
    {
      role: 'assistant',
      text: 'Halo! Saya Asisten Edukasi Keuangan sakuKOEH. Tanyakan istilah keuangan (HPP, BEP, inflasi, diversifikasi, dana darurat), metode budgeting (50/30/20), atau cara membaca laporan keuangan.',
      sources: ['OJK Sikapi Uangmu & Bank Indonesia (Diperbarui: November 2026)'],
    },
  ]);

  useEffect(() => {
    try {
      const savedCat = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      if (savedCat === 'umkm' || savedCat === 'pelajar' || savedCat === 'keluarga') {
        setActiveMode(savedCat);
      }
      const savedProg = localStorage.getItem(STORAGE_KEY);
      if (savedProg) {
        const p = JSON.parse(savedProg);
        setProgress({
          readModuleIds: Array.isArray(p.readModuleIds) ? p.readModuleIds : [],
          quizAttempts: Array.isArray(p.quizAttempts) ? p.quizAttempts : [],
        });
      }
      const params = new URLSearchParams(window.location.search);
      const modId = params.get('module');
      if (modId) {
        const found = LITERACY_MODULES.find((m) => m.id === modId);
        if (found) {
          setSelectedModule(found);
          setModeFilter('all');
          setActiveTab('materi');
        }
      }
    } catch { /* ignore */ }
  }, []);

  const saveProgress = (next: LiteracyProgressState) => {
    setProgress(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
  };

  const toggleReadModule = (id: string) => {
    const exists = progress.readModuleIds.includes(id);
    const nextIds = exists
      ? progress.readModuleIds.filter((x) => x !== id)
      : [...progress.readModuleIds, id];
    saveProgress({ ...progress, readModuleIds: nextIds });
  };

  const summary = useMemo(() => computeLiteracyProgress(progress), [progress]);
  const modeCfg = getCategoryConfig(activeMode);

  const filteredModules = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const targetMode = modeFilter === 'active' ? activeMode : modeFilter;
    return LITERACY_MODULES.filter((m) => {
      if (targetMode !== 'all' && !m.modes.includes(targetMode)) return false;
      if (catFilter !== 'all' && m.category !== catFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [modeFilter, activeMode, catFilter, searchQuery]);

  const activeQuizQuestions = useMemo(() => {
    return LITERACY_QUIZZES.filter((q) => {
      if (quizCat !== 'all' && q.category !== quizCat) return false;
      if (quizDiff !== 'all' && q.difficulty !== quizDiff) return false;
      return true;
    });
  }, [quizCat, quizDiff]);

  const handleSubmitQuiz = () => {
    if (activeQuizQuestions.length === 0) return;
    let score = 0;
    for (const q of activeQuizQuestions) {
      if (quizAnswers[q.id] === q.correctIndex) score++;
    }
    const total = activeQuizQuestions.length;
    const percentage = Math.round((score / total) * 100);
    const attempt: QuizAttempt = {
      id: `quiz-${Date.now()}`,
      date: new Date().toLocaleDateString('id-ID'),
      category: quizCat,
      difficulty: quizDiff,
      score,
      total,
      percentage,
    };
    saveProgress({
      ...progress,
      quizAttempts: [attempt, ...progress.quizAttempts].slice(0, 15),
    });
    setQuizSubmitted(true);
  };

  const handleAskAssistant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;
    const qText = aiInput.trim();
    const res = answerFinancialLiteracyQuestion(qText, activeMode);
    setAiMessages((prev) => [
      ...prev,
      { role: 'user', text: qText },
      {
        role: 'assistant',
        text: res.answer,
        sources: res.sources,
        moduleId: res.recommendedModuleId,
        moduleTitle: res.recommendedModuleTitle,
      },
    ]);
    setAiInput('');
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Header & Financial Literacy Level Banner */}
      <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full ${modeCfg.accentLightBg} ${modeCfg.accentTextColor}`}>
            FINANCIAL LITERACY CENTER • Mode {modeCfg.label}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1.5">
            Pusat Edukasi &amp; Literasi Keuangan sakuKOEH
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Pelajari pengelolaan kas, anggaran, tabungan, utang, hingga investasi yang terhubung dengan aktivitas Anda.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 text-white min-w-[240px]">
          <div className="flex items-center justify-between text-[11px] font-bold opacity-90">
            <span>FINANCIAL LITERACY LEVEL</span>
            <Award className="w-4 h-4" />
          </div>
          <p className="text-base font-extrabold mt-0.5">{summary.levelTitle}</p>
          <div className="w-full h-1.5 rounded-full bg-white/30 mt-2 overflow-hidden">
            <div className="h-full bg-white rounded-full" style={{ width: `${summary.progressPct}%` }} />
          </div>
          <p className="text-[10px] opacity-90 mt-1">
            {summary.readCount}/{summary.totalModules} materi • Rata-rata kuis {summary.avgQuizScore}%
          </p>
        </div>
      </div>

      {/* 4 Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 p-1.5 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('materi')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
            activeTab === 'materi' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Materi Belajar
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('kuis')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
            activeTab === 'kuis' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" /> Kuis Interaktif
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('progress')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
            activeTab === 'progress' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Progress &amp; Level
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('asisten')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
            activeTab === 'asisten' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Bot className="w-3.5 h-3.5" /> Asisten Edukasi AI
        </button>
      </div>

      {/* TAB 1: MATERI BELAJAR */}
      {activeTab === 'materi' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex flex-wrap gap-2 text-xs">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari materi literasi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'active' | 'all' | AppCategory)}
              className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-semibold"
            >
              <option value="active">Sesuai Mode Aktif ({modeCfg.label})</option>
              <option value="all">Semua Mode</option>
              <option value="pelajar">Pelajar</option>
              <option value="umkm">UMKM</option>
              <option value="keluarga">Rumah Tangga</option>
            </select>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as LiteracyCategory | 'all')}
              className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-semibold"
            >
              <option value="all">Semua 7 Kategori</option>
              {LITERACY_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            {/* Daftar Materi */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredModules.map((m) => {
                const isRead = progress.readModuleIds.includes(m.id);
                const isSelected = selectedModule?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModule(m)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all space-y-1.5 ${
                      isSelected
                        ? 'bg-indigo-50/70 border-indigo-400 shadow-sm'
                        : 'bg-white border-gray-200 hover:border-indigo-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                      <span className="text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                        {m.categoryLabel} • Level {m.level}
                      </span>
                      {isRead && (
                        <span className="text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Dipelajari
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold text-gray-900">{m.title}</h3>
                    <p className="text-xs text-gray-600 line-clamp-2">{m.summary}</p>
                  </button>
                );
              })}
            </div>

            {/* Pembaca Materi Lengkap */}
            <div className="lg:col-span-7">
              {selectedModule && (
                <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100">
                    <div>
                      <span className="text-[11px] font-bold text-indigo-700">
                        {selectedModule.categoryLabel} • Level {selectedModule.level} • Diperbarui {selectedModule.updatedAt}
                      </span>
                      <h2 className="text-lg font-extrabold text-gray-900 mt-1">{selectedModule.title}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleReadModule(selectedModule.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                        progress.readModuleIds.includes(selectedModule.id)
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {progress.readModuleIds.includes(selectedModule.id) ? 'Sudah Dipelajari' : 'Tandai Dipelajari'}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-indigo-50 text-xs text-indigo-900">
                    <strong>Tujuan Pembelajaran:</strong> {selectedModule.learningObjective}
                  </div>

                  <div className="space-y-2 text-xs text-gray-800 leading-relaxed">
                    {selectedModule.explanation.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                    <p className="font-extrabold text-amber-900">Contoh Nyata</p>
                    <p className="text-amber-900">{selectedModule.realExample}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
                    <p className="font-extrabold text-emerald-900">Simulasi &amp; Penerapan di sakuKOEH</p>
                    <p className="text-emerald-900">{selectedModule.simulationNote}</p>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <p className="font-extrabold text-gray-900">Tips Praktis:</p>
                    <ul className="list-disc pl-5 space-y-1 text-gray-700">
                      {selectedModule.practicalTips.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-gray-50 text-xs text-gray-700">
                    <strong>Kesimpulan:</strong> {selectedModule.conclusion}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 text-[11px] text-gray-500">
                    <span>Referensi:</span>
                    {selectedModule.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-700 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        {s.name} <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KUIS INTERAKTIF */}
      {activeTab === 'kuis' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <select
                value={quizCat}
                onChange={(e) => {
                  setQuizCat(e.target.value as LiteracyCategory | 'all');
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                }}
                className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-semibold"
              >
                <option value="all">Semua Kategori</option>
                {LITERACY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={quizDiff}
                onChange={(e) => {
                  setQuizDiff(e.target.value as QuizDifficulty | 'all');
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                }}
                className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-semibold"
              >
                <option value="all">Semua Tingkat Kesulitan</option>
                <option value="pemula">Pemula</option>
                <option value="menengah">Menengah</option>
                <option value="lanjutan">Lanjutan</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuizAnswers({});
                setQuizSubmitted(false);
              }}
              className="px-3 py-2 rounded-xl border border-gray-300 font-bold text-gray-700 hover:bg-gray-50"
            >
              Reset Kuis
            </button>
          </div>

          <div className="space-y-3">
            {activeQuizQuestions.map((q, idx) => {
              const picked = quizAnswers[q.id];
              const isCorrect = picked === q.correctIndex;
              return (
                <div key={q.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-indigo-700 uppercase">
                      Pertanyaan {idx + 1} • {q.difficulty}
                    </span>
                    {quizSubmitted && (
                      <span className={isCorrect ? 'text-emerald-700' : 'text-red-600'}>
                        {isCorrect ? '✓ Benar' : '✗ Perlu Tinjau'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-gray-900">{q.question}</p>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                          quizSubmitted && optIdx === q.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                            : quizSubmitted && picked === optIdx && optIdx !== q.correctIndex
                              ? 'bg-red-50 border-red-300 text-red-900'
                              : picked === optIdx
                                ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold'
                                : 'bg-white border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          disabled={quizSubmitted}
                          checked={picked === optIdx}
                          onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className="mt-0.5 accent-indigo-600"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                  {quizSubmitted && (
                    <div className="p-3 rounded-xl bg-gray-50 text-xs text-gray-700">
                      <strong>Pembahasan:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!quizSubmitted && activeQuizQuestions.length > 0 && (
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold"
            >
              Selesaikan &amp; Hitung Skor Kuis
            </button>
          )}
        </div>
      )}

      {/* TAB 3: PROGRESS & LEVEL */}
      {activeTab === 'progress' && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-3 gap-4">
            {([1, 2, 3] as const).map((lvl) => {
              const titles = {
                1: 'Level 1 — Beginner',
                2: 'Level 2 — Intermediate',
                3: 'Level 3 — Advanced',
              };
              const descs = {
                1: 'Memahami dasar pengelolaan keuangan & cash flow.',
                2: 'Mampu menyusun anggaran, utang sehat & tabungan.',
                3: 'Memahami investasi, risiko & perencanaan lanjutan.',
              };
              const unlocked = summary.level >= lvl;
              return (
                <div
                  key={lvl}
                  className={`rounded-2xl border p-5 space-y-2 ${
                    unlocked ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-gray-200 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className={unlocked ? 'text-emerald-800' : 'text-gray-500'}>{titles[lvl]}</span>
                    {unlocked && <Sparkles className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-xs text-gray-700">{descs[lvl]}</p>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-gray-900">Ringkasan Aktivitas Pembelajaran</h3>
            <p className="text-gray-600">
              Materi dipelajari: <strong>{summary.readCount}/{summary.totalModules}</strong> •
              Kuis dikerjakan: <strong>{summary.attemptsCount}x</strong> •
              Rata-rata skor kuis: <strong>{summary.avgQuizScore}%</strong> •
              Kategori tuntas: <strong>{summary.completedCategories.length}/7</strong>
            </p>
            <p className="text-[11px] text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
              Indikator level diukur dari kombinasi pemahaman materi dan hasil kuis sebagai panduan belajar pribadi—bukan sertifikasi kompetensi keuangan resmi.
            </p>

            {progress.quizAttempts.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="font-bold text-gray-900">Riwayat Hasil Kuis Terbaru:</p>
                {progress.quizAttempts.slice(0, 5).map((a) => (
                  <div key={a.id} className="flex justify-between p-2 rounded-lg bg-gray-50">
                    <span>{a.date} • Kategori: {a.category} ({a.difficulty})</span>
                    <span className="font-bold text-indigo-700">{a.score}/{a.total} ({a.percentage}%)</span>
                  </div>
                ))}
              </div>
            )}

            {summary.nextRecommended.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="font-bold text-gray-900">Rekomendasi Materi Selanjutnya:</p>
                <div className="grid sm:grid-cols-3 gap-2">
                  {summary.nextRecommended.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedModule(m);
                        setActiveTab('materi');
                      }}
                      className="text-left p-3 rounded-xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"
                    >
                      <p className="font-bold text-indigo-900 text-xs">{m.title}</p>
                      <p className="text-[10px] text-indigo-700 mt-0.5">{m.categoryLabel}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ASISTEN EDUKASI AI */}
      {activeTab === 'asisten' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              'Apa itu metode 50/30/20?',
              'Berapa dana darurat ideal?',
              'Jelaskan risiko & inflasi investasi',
              'Cara menghitung HPP & BEP UMKM',
              'Batas aman cicilan utang',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setAiInput(q)}
                className="text-[11px] font-semibold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {aiMessages.map((msg, i) => (
              <div
                key={i}
                className={`p-3.5 rounded-2xl text-xs whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-gray-900 text-white ml-8'
                    : 'bg-gray-50 border border-gray-200 text-gray-800 mr-8 space-y-2'
                }`}
              >
                <p>{msg.text}</p>
                {msg.moduleId && msg.moduleTitle && (
                  <button
                    type="button"
                    onClick={() => {
                      const mod = LITERACY_MODULES.find((m) => m.id === msg.moduleId);
                      if (mod) {
                        setSelectedModule(mod);
                        setActiveTab('materi');
                      }
                    }}
                    className="block text-[11px] font-bold text-indigo-700 hover:underline"
                  >
                    📘 Baca Materi: {msg.moduleTitle}
                  </button>
                )}
                {msg.sources && (
                  <p className="text-[10px] text-gray-500">Sumber: {msg.sources.join(', ')}</p>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAskAssistant} className="flex gap-2">
            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Tanyakan istilah keuangan, budgeting, atau risiko investasi..."
              className="flex-1 px-3.5 py-2.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Tanya
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
