'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Boxes,
  ChevronLeft,
  Eye,
  EyeOff,
  Home,
  LayoutDashboard,
  LogOut,
  Minus,
  PiggyBank,
  Plus,
  Settings,
  Sun,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useDompetku } from '@/hooks/useDompetku';
import { formatRupiah } from '@/lib/finance/format';
import { getJakartaDateParts } from '@/lib/finance/engine';
import { useSpatialMode } from '@/hooks/useSpatialMode';
import type { AppCategory } from '@/types/database';

// ── Design tokens ────────────────────────────────────────────────────────────

const GRAD = 'linear-gradient(135deg,#e3fbb0 0%,#8ef0d6 45%,#3cc4b4 100%)';
const M2 = '#7ee8d0';
const M3 = '#3cc4b4';
const VIDEO_SRC = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261118_005751_ccbea518-0364-45d9-8951-be0c8e36bd0a.mp4';
const POSTER = 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261118_005657_e8371ddf-b918-4539-b7c2-07cd5010e4e6.png&w=1920&q=85';

// ── Tab definitions ───────────────────────────────────────────────────────────

const TABS = [
  { id: 'ringkasan', label: 'Ringkasan', icon: Home },
  { id: 'transaksi', label: 'Transaksi', icon: BarChart3 },
  { id: 'anggaran', label: 'Anggaran', icon: Boxes },
  { id: 'tabungan', label: 'Tabungan', icon: PiggyBank },
];

// ── Glass style helper ────────────────────────────────────────────────────────

const glass = {
  background: 'rgba(86,90,82,.38)',
  backdropFilter: 'blur(28px) saturate(1.35)',
  border: '1px solid rgba(255,255,255,.22)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,.28), 0 3rem 8rem -3rem rgba(30,28,20,.45)',
};

const innerCard = {
  background: 'rgba(255,255,255,.075)',
  border: '1px solid rgba(255,255,255,.14)',
  backdropFilter: 'blur(12px)',
};

// ── Circular dial helpers ─────────────────────────────────────────────────────

function polarToXY(deg: number, r: number, cx = 150, cy = 150) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(startDeg: number, endDeg: number, r = 110, cx = 150, cy = 150) {
  const s = polarToXY(startDeg, r, cx, cy);
  const e = polarToXY(endDeg, r, cx, cy);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

// ── Main component ────────────────────────────────────────────────────────────

interface SpatialModeProps {
  onExit: () => void;
}

export default function SpatialMode({ onExit }: SpatialModeProps) {
  const { toggle } = useSpatialMode();

  // Data dari hook utama Saku Koeh
  const [activeMode, setActiveMode] = useState<AppCategory>(() => {
    try {
      const s = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      return s ?? 'pelajar';
    } catch { return 'pelajar'; }
  });
  const dompetku = useDompetku(activeMode);

  // ── State UI ─────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [brightness, setBrightness] = useState(72);
  const [hideBalance, setHideBalance] = useState(false);
  const [dialValue, setDialValue] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [introPhase, setIntroPhase] = useState(0); // 0..6
  const [mouse, setMouse] = useState({ sx: 0, sy: 0 });
  const [isMobile, setIsMobile] = useState(false);
  const [now, setNow] = useState(new Date());

  // ── Refs ─────────────────────────────────────────────────────────────────────
  const dialRef = useRef<SVGSVGElement>(null);
  const dialDragging = useRef(false);

  // ── Init data ─────────────────────────────────────────────────────────────────
  const { monthKey } = getJakartaDateParts();
  const thisMonthTx = dompetku.tx.filter(t => t.d.startsWith(monthKey));
  const totalIn = dompetku.sum(thisMonthTx.filter(t => dompetku.isIn(t)));
  const totalOut = dompetku.sum(thisMonthTx.filter(t => !dompetku.isIn(t)));
  const totalBalance = dompetku.S.alok + totalIn - totalOut;
  const spendingLimit = dompetku.S.alok > 0 ? dompetku.S.alok : 3_000_000;
  const spendPct = Math.min(100, Math.round((totalOut / spendingLimit) * 100));

  // Sync dial ke spending limit
  useEffect(() => {
    setDialValue(spendingLimit);
  }, [spendingLimit]);

  // ── Clock ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Intro animation ───────────────────────────────────────────────────────────
  useEffect(() => {
    const delays = [0, 200, 500, 700, 900, 1100, 1400];
    delays.forEach((d, i) => setTimeout(() => setIntroPhase(i + 1), d));
  }, []);

  // ── Responsive check ──────────────────────────────────────────────────────────
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 900);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ── Mouse parallax ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isMobile) return;
    let lx = 0, ly = 0;
    let raf = 0;

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const onMove = (e: MouseEvent) => {
      const tx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ty = (e.clientY / window.innerHeight - 0.5) * 2;
      cancelAnimationFrame(raf);
      const tick = () => {
        lx = lerp(lx, tx, 0.05);
        ly = lerp(ly, ty, 0.05);
        setMouse({ sx: lx, sy: ly });
        raf = requestAnimationFrame(tick);
      };
      tick();
    };

    window.addEventListener('mousemove', onMove);
    return () => { window.removeEventListener('mousemove', onMove); cancelAnimationFrame(raf); };
  }, [isMobile]);

  // ── Toast helper ──────────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }, []);

  // ── Dial drag ────────────────────────────────────────────────────────────────
  const onDialPointerDown = (e: React.PointerEvent) => {
    if (!dialRef.current) return;
    dialRef.current.setPointerCapture(e.pointerId);
    dialDragging.current = true;
  };

  const onDialPointerMove = (e: React.PointerEvent) => {
    if (!dialDragging.current || !dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI) + 90;
    const norm = ((angle + 360) % 360);
    // Map 0°–270° → 0–10jt
    const clamped = Math.max(0, Math.min(270, norm > 270 ? 0 : norm));
    const val = Math.round((clamped / 270) * 10_000_000 / 100_000) * 100_000;
    setDialValue(val);
  };

  const onDialPointerUp = () => {
    if (!dialDragging.current) return;
    dialDragging.current = false;
    showToast(`Target anggaran diatur ke ${formatRupiah(dialValue)}`);
  };

  // Dial angle from value
  const dialAngle = -135 + (dialValue / 10_000_000) * 270;
  const dialKnob = polarToXY(dialAngle, 95);

  // ── Recent transactions ──────────────────────────────────────────────────────
  const recentTx = [...dompetku.tx]
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, 5);

  // ── Background dim opacity ───────────────────────────────────────────────────
  const dimOpacity = ((100 - brightness) / 100) * 0.28;

  // ── Handle exit ──────────────────────────────────────────────────────────────
  const handleExit = () => {
    toggle(false);
    onExit();
  };

  // ── Parallax transforms ──────────────────────────────────────────────────────
  const bgStyle = !isMobile ? {
    transform: `scale(1.04) translate(${mouse.sx * 18}px, ${mouse.sy * 12}px)`,
    transition: 'transform 0.1s linear',
  } : {};

  const uiStyle = !isMobile ? {
    perspective: '1600px',
    transform: `rotateY(${mouse.sx * 4}deg) rotateX(${-mouse.sy * 3}deg) translate(${mouse.sx * -14}px, ${mouse.sy * -10}px)`,
    transition: 'transform 0.1s linear',
  } : {};

  // ── Intro states ─────────────────────────────────────────────────────────────
  const windowStyle = {
    opacity: introPhase >= 2 ? 1 : 0,
    transform: introPhase >= 2
      ? 'translateZ(0) translateY(0) scale(1)'
      : 'translateZ(-260px) translateY(6rem) scale(.9)',
    transition: 'opacity 1.4s cubic-bezier(.65,0,.35,1), transform 1.4s cubic-bezier(.65,0,.35,1)',
  };

  const tabBarStyle = {
    opacity: introPhase >= 3 ? 1 : 0,
    transform: introPhase >= 3 ? 'translateY(0)' : 'translateY(-2rem)',
    transition: 'opacity 0.6s, transform 0.6s cubic-bezier(.16,1,.3,1)',
  };

  const railStyle = {
    opacity: introPhase >= 4 ? 1 : 0,
    transform: introPhase >= 4 ? 'translateX(0)' : 'translateX(-2rem)',
    transition: 'opacity 0.5s, transform 0.5s cubic-bezier(.34,1.56,.64,1)',
  };

  const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <>
      {/* Google Font Manrope */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap');
        .spatial-root { font-family: 'Manrope', system-ui, sans-serif; }
        .spatial-root .tabular { font-variant-numeric: tabular-nums; }
        @media (max-width: 900px) {
          .spatial-root { overflow-y: auto !important; }
        }
      `}</style>

      <div
        className="spatial-root fixed inset-0 z-[200] flex items-center justify-center overflow-hidden"
        style={{ color: '#fff', background: '#1b1a14' }}
      >
        {/* ── Background video ── */}
        <div
          className="absolute inset-[-3%] pointer-events-none"
          style={bgStyle}
        >
          <video
            src={VIDEO_SRC}
            poster={POSTER}
            autoPlay
            loop
            muted
            playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          {/* Sun glow overlay */}
          <div
            style={{
              position: 'absolute', inset: 0,
              background: 'radial-gradient(40% 50% at 18% 30%, rgba(255,236,190,.35), transparent 70%)',
              opacity: brightness / 100,
              transition: 'opacity 1s',
            }}
          />
          {/* Vignette */}
          <div
            style={{
              position: 'absolute', inset: 0,
              background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%)',
              pointerEvents: 'none',
            }}
          />
          {/* Dim layer */}
          <div
            style={{
              position: 'absolute', inset: 0,
              background: '#1b1a14',
              opacity: dimOpacity,
              transition: 'opacity 1s',
            }}
          />
        </div>

        {/* ── UI Layer with parallax ── */}
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{ ...uiStyle, transformStyle: 'preserve-3d' }}
        >
          {/* ── Tab bar top ── */}
          <div
            className="absolute top-5 left-1/2 -translate-x-1/2 z-30"
            style={tabBarStyle}
          >
            <div
              className="relative flex items-center gap-1 px-2 py-1.5 rounded-full"
              style={{ ...glass, minWidth: 'max-content' }}
            >
              {/* Active pill indicator */}
              {TABS.map((tab, i) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="relative z-10 flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all"
                  style={{
                    color: activeTab === tab.id ? '#1b1d19' : 'rgba(255,255,255,.7)',
                    background: activeTab === tab.id ? '#fff' : 'transparent',
                    transition: 'all 0.7s cubic-bezier(.34,1.56,.64,1)',
                  }}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              ))}
              {/* Quick add */}
              <button
                type="button"
                onClick={() => showToast('Buka halaman Transaksi untuk mencatat')}
                className="ml-1 w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                style={{ background: GRAD }}
              >
                <Plus className="w-4 h-4 text-[#1b1d19]" />
              </button>
            </div>
          </div>

          {/* ── Icon rail left ── */}
          <div
            className="absolute left-5 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-2 py-3 px-2 rounded-full"
            style={{ ...railStyle, ...glass }}
          >
            {[
              { icon: LayoutDashboard, label: 'Dashboard', action: () => setActiveTab('ringkasan') },
              { icon: BarChart3, label: 'Laporan', action: () => setActiveTab('transaksi') },
              { icon: PiggyBank, label: 'Tabungan', action: () => setActiveTab('tabungan') },
              { icon: Settings, label: 'Pengaturan', action: () => setActiveTab('ringkasan') },
              { icon: X, label: 'Keluar Spatial', action: handleExit },
            ].map(({ icon: Icon, label, action }) => (
              <div key={label} className="relative group">
                <button
                  type="button"
                  onClick={action}
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                  style={label === 'Keluar Spatial' ? { background: 'rgba(255,80,80,.2)' } : innerCard}
                >
                  <Icon className="w-4 h-4" style={{ color: label === 'Keluar Spatial' ? '#ff8080' : M2 }} />
                </button>
                {/* Tooltip */}
                <div
                  className="absolute left-14 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ ...glass, color: '#fff' }}
                >
                  {label}
                </div>
              </div>
            ))}
          </div>

          {/* ── Main window ── */}
          <div
            className="relative z-10 w-full max-w-5xl mx-auto px-4 md:px-0"
            style={{ ...windowStyle, ...glass, borderRadius: '4.2rem', padding: '2rem', overflow: 'hidden' }}
          >
            {/* Live badge + clock */}
            <div className="absolute top-6 right-6 flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold" style={innerCard}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: M3 }} />
                <span style={{ color: M2 }} className="tabular">{timeStr}</span>
              </div>
              <button
                type="button"
                onClick={handleExit}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" style={{ color: 'rgba(255,255,255,.6)' }} />
              </button>
            </div>

            {/* Mode badge */}
            <div className="mb-5 flex items-center gap-3">
              <div className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider" style={{ background: GRAD, color: '#1b1d19' }}>
                {activeMode.toUpperCase()}
              </div>
              <span style={{ color: 'rgba(255,255,255,.5)', fontSize: 11 }}>Spatial Mode</span>
            </div>

            {activeTab === 'ringkasan' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* ── Card 1: Saldo & Arus Kas ── */}
                <div
                  className="md:col-span-2 rounded-3xl p-5 space-y-4 cursor-pointer transition-all"
                  style={{ ...innerCard, borderRadius: '2.8rem' }}
                  onClick={() => setExpanded(!expanded)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p style={{ color: 'rgba(255,255,255,.55)', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                        Total Saldo
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-2xl font-bold tabular" style={{ color: '#fff' }}>
                          {hideBalance ? '••••••••' : formatRupiah(totalBalance)}
                        </p>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setHideBalance(!hideBalance); }}
                          className="opacity-60 hover:opacity-100 transition-opacity"
                        >
                          {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl p-3" style={innerCard}>
                      <TrendingUp className="w-4 h-4 mb-1" style={{ color: M3 }} />
                      <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 10 }}>Pemasukan</p>
                      <p className="font-bold tabular text-sm">{hideBalance ? '•••' : formatRupiah(totalIn)}</p>
                    </div>
                    <div className="rounded-2xl p-3" style={innerCard}>
                      <TrendingDown className="w-4 h-4 mb-1" style={{ color: '#ff8080' }} />
                      <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 10 }}>Pengeluaran</p>
                      <p className="font-bold tabular text-sm">{hideBalance ? '•••' : formatRupiah(totalOut)}</p>
                    </div>
                  </div>
                  {/* Expanded detail */}
                  {expanded && (
                    <div className="space-y-2 mt-2">
                      {recentTx.slice(0, 3).map(tx => (
                        <div key={tx.id} className="flex items-center justify-between py-2 border-t" style={{ borderColor: 'rgba(255,255,255,.08)' }}>
                          <span style={{ color: 'rgba(255,255,255,.7)', fontSize: 12 }} className="truncate max-w-[200px]">{tx.n}</span>
                          <span className={`text-xs font-bold tabular ${dompetku.isIn(tx) ? 'text-green-300' : 'text-red-300'}`}>
                            {dompetku.isIn(tx) ? '+' : '-'}{formatRupiah(tx.a)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ── Card 2: Dial ── */}
                <div
                  className="rounded-3xl p-4 flex flex-col items-center justify-center"
                  style={{ ...innerCard, borderRadius: '2.8rem' }}
                >
                  <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
                    Batas Pengeluaran
                  </p>
                  <svg
                    ref={dialRef}
                    viewBox="0 0 300 300"
                    width={180}
                    height={180}
                    style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                    onPointerDown={onDialPointerDown}
                    onPointerMove={onDialPointerMove}
                    onPointerUp={onDialPointerUp}
                  >
                    {/* Track */}
                    <path d={describeArc(-135, 135)} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={12} strokeLinecap="round" />
                    {/* Fill */}
                    <path
                      d={describeArc(-135, Math.max(-135, dialAngle))}
                      fill="none"
                      stroke="url(#dialGrad)"
                      strokeWidth={12}
                      strokeLinecap="round"
                    />
                    {/* Tick marks */}
                    {Array.from({ length: 31 }, (_, i) => {
                      const a = -135 + (i / 30) * 270;
                      const inner = polarToXY(a, 85);
                      const outer = polarToXY(a, 95);
                      return <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgba(255,255,255,.18)" strokeWidth={i % 5 === 0 ? 2 : 1} />;
                    })}
                    {/* Knob */}
                    <circle cx={dialKnob.x} cy={dialKnob.y} r={10} fill="#fff" />
                    {/* Center text */}
                    <text x={150} y={145} textAnchor="middle" fill="#fff" fontSize={13} fontWeight={700} fontFamily="Manrope,system-ui">
                      {formatRupiah(dialValue).replace('Rp ', 'Rp ')}
                    </text>
                    <text x={150} y={165} textAnchor="middle" fill="rgba(255,255,255,.45)" fontSize={9}>
                      terpakai {spendPct}%
                    </text>
                    <defs>
                      <linearGradient id="dialGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#e3fbb0" />
                        <stop offset="50%" stopColor="#8ef0d6" />
                        <stop offset="100%" stopColor="#3cc4b4" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>

                {/* ── Card 3: Transaksi terbaru ── */}
                <div
                  className="md:col-span-2 rounded-3xl p-4 space-y-2"
                  style={{ ...innerCard, borderRadius: '2.8rem' }}
                >
                  <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Transaksi Terbaru
                  </p>
                  {recentTx.length === 0 ? (
                    <p style={{ color: 'rgba(255,255,255,.35)', fontSize: 12 }}>Belum ada transaksi bulan ini.</p>
                  ) : (
                    recentTx.map(tx => {
                      const cat = dompetku.isIn(tx)
                        ? dompetku.incCats.find(c => c.id === tx.c)
                        : dompetku.cats.find(c => c.id === tx.c);
                      return (
                        <div key={tx.id} className="flex items-center justify-between py-2 border-b" style={{ borderColor: 'rgba(255,255,255,.07)' }}>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-base">{cat?.ic ?? (dompetku.isIn(tx) ? '💰' : '💸')}</span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate" style={{ color: 'rgba(255,255,255,.85)' }}>{tx.n}</p>
                              <p style={{ color: 'rgba(255,255,255,.4)', fontSize: 10 }}>{tx.d}</p>
                            </div>
                          </div>
                          <span className={`text-xs font-bold tabular flex-shrink-0 ${dompetku.isIn(tx) ? 'text-green-300' : 'text-red-300'}`}>
                            {dompetku.isIn(tx) ? '+' : '-'}{formatRupiah(tx.a)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* ── Card 4: Tabungan / Target ── */}
                <div className="rounded-3xl p-4 space-y-3" style={{ ...innerCard, borderRadius: '2.8rem' }}>
                  <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Target Tabungan
                  </p>
                  {dompetku.targets.length === 0 ? (
                    <p style={{ color: 'rgba(255,255,255,.35)', fontSize: 12 }}>Belum ada target.</p>
                  ) : (
                    dompetku.targets.slice(0, 2).map((target, i) => {
                      const pct = target.t > 0 ? Math.min(100, Math.round((target.v / target.t) * 100)) : 0;
                      return (
                        <div key={i} className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span style={{ color: 'rgba(255,255,255,.75)' }} className="truncate">{target.n}</span>
                            <span style={{ color: M2 }} className="tabular font-bold">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.12)' }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${pct}%`, background: GRAD }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* ── Brightness slider ── */}
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <Sun className="w-3.5 h-3.5" style={{ color: M2 }} />
                      <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        Kecerahan
                      </p>
                    </div>
                    <div className="relative h-7 rounded-full flex items-center px-3" style={{ background: 'rgba(255,255,255,.08)' }}>
                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={brightness}
                        onChange={e => setBrightness(Number(e.target.value))}
                        className="w-full appearance-none h-1 rounded-full cursor-pointer"
                        style={{ accentColor: M3 }}
                      />
                    </div>
                  </div>
                </div>

                {/* ── Card 5: Gradient Saldo Aktif ── */}
                <div
                  className="rounded-3xl p-5 flex flex-col justify-between"
                  style={{ background: GRAD, borderRadius: '2.8rem' }}
                >
                  <div>
                    <Wallet className="w-5 h-5 mb-2" style={{ color: '#1b4d41' }} />
                    <p style={{ color: '#1b4d41', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      Saldo Aktif
                    </p>
                    <p className="text-xl font-bold tabular mt-1" style={{ color: '#1b1d19' }}>
                      {hideBalance ? '••••••' : formatRupiah(dompetku.S.alok)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span style={{ color: '#1b4d41', fontSize: 10, fontWeight: 600 }}>Alokasi awal</span>
                    <span style={{ color: '#1b4d41', fontSize: 10 }}>Mode {activeMode}</span>
                  </div>
                </div>

              </div>
            )}

            {activeTab === 'transaksi' && (
              <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
                <p style={{ color: 'rgba(255,255,255,.45)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Semua Transaksi — {activeMode}
                </p>
                {dompetku.tx.length === 0 ? (
                  <p style={{ color: 'rgba(255,255,255,.35)', fontSize: 13 }}>Belum ada transaksi.</p>
                ) : (
                  [...dompetku.tx].sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(tx => {
                    const cat = dompetku.isIn(tx)
                      ? dompetku.incCats.find(c => c.id === tx.c)
                      : dompetku.cats.find(c => c.id === tx.c);
                    return (
                      <div key={tx.id} className="flex items-center justify-between p-3 rounded-2xl" style={innerCard}>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0" style={{ background: 'rgba(255,255,255,.1)' }}>
                            {cat?.ic ?? (dompetku.isIn(tx) ? '💰' : '💸')}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate" style={{ color: '#fff' }}>{tx.n}</p>
                            <p style={{ color: 'rgba(255,255,255,.4)', fontSize: 11 }}>{cat?.n ?? tx.c} • {tx.d}</p>
                          </div>
                        </div>
                        <span className={`text-sm font-bold tabular flex-shrink-0 ${dompetku.isIn(tx) ? 'text-green-300' : 'text-red-300'}`}>
                          {dompetku.isIn(tx) ? '+' : '-'}{formatRupiah(tx.a)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'anggaran' && (
              <div className="space-y-3">
                <p style={{ color: 'rgba(255,255,255,.45)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Anggaran Bulanan
                </p>
                {dompetku.cats.map(cat => {
                  const spent = dompetku.tx.filter(t => !dompetku.isIn(t) && t.c === cat.id).reduce((s, t) => s + t.a, 0);
                  const pct = cat.b > 0 ? Math.min(100, Math.round((spent / cat.b) * 100)) : 0;
                  return (
                    <div key={cat.id} className="p-4 rounded-2xl space-y-2" style={innerCard}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>{cat.ic}</span>
                          <span className="text-sm font-semibold" style={{ color: '#fff' }}>{cat.n}</span>
                        </div>
                        <span className="text-xs tabular font-bold" style={{ color: pct >= 80 ? '#ff8080' : M2 }}>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.12)' }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct >= 80 ? '#ff8080' : GRAD }} />
                      </div>
                      <div className="flex justify-between text-xs" style={{ color: 'rgba(255,255,255,.45)' }}>
                        <span className="tabular">{formatRupiah(spent)}</span>
                        <span className="tabular">{cat.b > 0 ? formatRupiah(cat.b) : 'Tanpa batas'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'tabungan' && (
              <div className="space-y-3">
                <p style={{ color: 'rgba(255,255,255,.45)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Target Tabungan
                </p>
                {dompetku.targets.length === 0 ? (
                  <p style={{ color: 'rgba(255,255,255,.35)', fontSize: 13 }}>Belum ada target tabungan. Tambahkan di halaman Target.</p>
                ) : (
                  dompetku.targets.map((target, i) => {
                    const pct = target.t > 0 ? Math.min(100, Math.round((target.v / target.t) * 100)) : 0;
                    return (
                      <div key={i} className="p-4 rounded-2xl space-y-3" style={innerCard}>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-bold text-sm" style={{ color: '#fff' }}>{target.n}</p>
                            {target.d && <p style={{ color: 'rgba(255,255,255,.4)', fontSize: 11 }}>Target: {target.d}</p>}
                          </div>
                          <span className="font-bold tabular text-sm" style={{ color: M2 }}>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.12)' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: GRAD }} />
                        </div>
                        <div className="flex justify-between text-xs tabular" style={{ color: 'rgba(255,255,255,.45)' }}>
                          <span>{formatRupiah(target.v)}</span>
                          <span>{formatRupiah(target.t)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Toast ── */}
        {toast && (
          <div
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold"
            style={{ ...glass, color: '#fff', animation: 'fadeInUp 0.7s cubic-bezier(.16,1,.3,1)' }}
          >
            <span className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: M3 }}>
              <span className="text-[8px] text-white font-black">✓</span>
            </span>
            {toast}
          </div>
        )}

        <style>{`
          @keyframes fadeInUp {
            from { opacity:0; transform: translateX(-50%) translateY(1rem); }
            to   { opacity:1; transform: translateX(-50%) translateY(0); }
          }
        `}</style>
      </div>
    </>
  );
}
