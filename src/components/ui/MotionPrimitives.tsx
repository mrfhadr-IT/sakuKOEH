'use client';

import React from 'react';
import { motion, MotionConfig, type HTMLMotionProps } from 'framer-motion';

export const SAKU_EASE = [0.22, 1, 0.36, 1] as const;

export function AppMotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Transisi halus masuk halaman atau pergantian tab (`fade in` + geser vertikal ringan).
 */
export function MotionPage({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: SAKU_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Kontainer grup kartu dengan efek muncul berurutan (`staggerChildren`).
 */
export function MotionStaggerGroup({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.055,
            delayChildren: delay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Item anak di dalam `MotionStaggerGroup`.
 */
export function MotionStaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: SAKU_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Kartu modern dengan efek angkat halus (`whileHover={{ y: -4 }}`).
 */
export function MotionCard({
  children,
  className = '',
  hoverLift = true,
  ...props
}: HTMLMotionProps<'div'> & { hoverLift?: boolean }) {
  return (
    <motion.div
      whileHover={hoverLift ? { y: -4 } : undefined}
      transition={{ duration: 0.2, ease: SAKU_EASE }}
      className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_24px_-6px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_12px_32px_-8px_rgba(99,102,241,0.14)] ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Tombol interaktif dengan efek tekan (`whileTap={{ scale: 0.98 }}`).
 */
export function MotionButton({
  children,
  className = '',
  ...props
}: HTMLMotionProps<'button'>) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.12 }}
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  );
}

/**
 * Progress bar dengan animasi melebar mulus saat dimuat / berubah.
 */
export function MotionProgressBar({
  percent,
  className = '',
  barClassName = 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]',
  style,
}: {
  percent: number;
  className?: string;
  barClassName?: string;
  style?: React.CSSProperties;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={`w-full rounded-full bg-slate-100 overflow-hidden ${className}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.65, ease: SAKU_EASE }}
        className={`h-full rounded-full ${barClassName}`}
        style={style}
      />
    </div>
  );
}

/**
 * Batang grafik dengan animasi tinggi tumbuh mulus saat tampil.
 */
export function MotionChartBar({
  percent,
  className = '',
  title,
  delay = 0,
}: {
  percent: number;
  className?: string;
  title?: string;
  delay?: number;
}) {
  const clamped = Math.max(4, Math.min(100, percent));
  return (
    <motion.div
      initial={{ height: 0, opacity: 0.4 }}
      animate={{ height: `${clamped}%`, opacity: 1 }}
      transition={{ duration: 0.55, delay, ease: SAKU_EASE }}
      className={className}
      title={title}
    />
  );
}
