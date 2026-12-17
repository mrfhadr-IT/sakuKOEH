'use client';

import React from 'react';
import { useSpatialMode } from '@/hooks/useSpatialMode';
import dynamic from 'next/dynamic';

// Lazy load agar tidak membebani bundle utama
const SpatialMode = dynamic(() => import('./SpatialMode'), { ssr: false });

export default function SpatialWrapper({ children }: { children: React.ReactNode }) {
  const { enabled, toggle, mounted } = useSpatialMode();

  if (!mounted) return <>{children}</>;

  return (
    <>
      {children}
      {enabled && (
        <SpatialMode onExit={() => toggle(false)} />
      )}
    </>
  );
}
