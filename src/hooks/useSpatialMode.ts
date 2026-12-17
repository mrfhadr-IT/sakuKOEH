'use client';
import { useEffect, useState } from 'react';

const KEY = 'sakukoeh.spatial_mode';

export function useSpatialMode() {
  const [enabled, setEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      setEnabled(localStorage.getItem(KEY) === 'true');
    } catch { /* ignore */ }
  }, []);

  const toggle = (val?: boolean) => {
    const next = val !== undefined ? val : !enabled;
    setEnabled(next);
    try { localStorage.setItem(KEY, String(next)); } catch { /* ignore */ }
  };

  return { enabled: mounted && enabled, toggle, mounted };
}
