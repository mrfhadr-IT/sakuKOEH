'use client';

import React from 'react';
import Link from 'next/link';
import type { AppCategory } from '@/types/database';
import { getContextualLiteracyTip } from '@/lib/finance/literacy';
import { BookOpen, ArrowRight, Info } from 'lucide-react';

interface ContextualLiteracyCardProps {
  context:
    | 'dashboard'
    | 'transaksi'
    | 'budget'
    | 'target'
    | 'investasi'
    | 'laporan'
    | 'cost_radar'
    | 'split_bill';
  mode: AppCategory;
  income?: number;
  expense?: number;
  overspentCount?: number;
  savingRate?: number;
}

export default function ContextualLiteracyCard({
  context,
  mode,
  income,
  expense,
  overspentCount,
  savingRate,
}: ContextualLiteracyCardProps) {
  const tip = getContextualLiteracyTip({
    context,
    mode,
    income,
    expense,
    overspentCount,
    savingRate,
  });

  return (
    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 to-emerald-50/50 p-4 shadow-sm space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-800 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200">
          <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
          {tip.badge}
        </span>
        <Link
          href={`/literasi?module=${encodeURIComponent(tip.moduleId)}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
        >
          Pelajari: {tip.moduleTitle} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <h4 className="text-sm font-extrabold text-gray-900">{tip.title}</h4>
      <p className="text-xs text-gray-700 leading-relaxed">{tip.body}</p>
      <p className="text-[11px] font-semibold text-emerald-800">
        💡 Tips Praktis: {tip.actionTip}
      </p>

      {tip.disclaimer && (
        <p className="text-[10px] text-gray-500 flex items-center gap-1 pt-0.5">
          <Info className="w-3 h-3 flex-shrink-0" /> {tip.disclaimer}
        </p>
      )}
    </div>
  );
}
