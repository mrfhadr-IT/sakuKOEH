import React from 'react';
import {
  Utensils,
  Coffee,
  BookOpen,
  TrainFront,
  Home,
  ShoppingBag,
  Banknote,
  Briefcase,
  GraduationCap,
  PlusCircle,
  Package,
  Zap,
  Users,
  Megaphone,
  Receipt,
  ShoppingCart,
  Lightbulb,
  HeartPulse,
  Tag,
  Store,
  Gift,
  Wrench,
  Landmark,
} from 'lucide-react';

interface CategoryIconProps {
  categoryId: string;
  className?: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  makan: Utensils,
  jajan: Coffee,
  kuliah: BookOpen,
  transport: TrainFront,
  kos: Home,
  belanja: ShoppingBag,
  kiriman: Banknote,
  gaji: Briefcase,
  gaji_utama: Briefcase,
  beasiswa: GraduationCap,
  lain: PlusCircle,
  bahan: Package,
  operasional: Zap,
  marketing: Megaphone,
  lain_umkm: Receipt,
  penjualan: Store,
  jasa: Wrench,
  modal: Landmark,
  dapur: ShoppingCart,
  tagihan: Lightbulb,
  sekolah: GraduationCap,
  kesehatan: HeartPulse,
  keluarga_lain: Home,
  usaha_sampingan: Users,
  bonus: Gift,
};

/**
 * Render ikon Lucide satu gaya untuk semua kategori transaksi dan anggaran.
 */
export default function CategoryIcon({ categoryId, className = 'w-4 h-4' }: CategoryIconProps) {
  const Icon = ICON_MAP[categoryId] ?? Tag;
  return <Icon className={className} aria-hidden="true" />;
}
