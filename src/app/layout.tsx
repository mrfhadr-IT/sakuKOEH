import type { Metadata, Viewport } from 'next';
import './globals.css';
import AiChatWidget from '@/components/AiChatWidget';
import { AuthProvider } from '@/lib/firebase/AuthContext';
import { AppMotionProvider } from '@/components/ui/MotionPrimitives';
import SpatialWrapper from '@/components/spatial/SpatialWrapper';

export const metadata: Metadata = {
  title: { default: 'SakuKOEH', template: '%s | SakuKOEH' },
  description: 'Aplikasi pengatur keuangan untuk UMKM, Pelajar, dan Keluarga Indonesia',
  keywords: ['keuangan', 'UMKM', 'pelajar', 'keluarga', 'anggaran', 'tabungan'],
  manifest: '/manifest.json',
  icons: { icon: '/logo.png', apple: '/logo.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#6366F1',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/png" href="/logo.png" />
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <AuthProvider>
          <AppMotionProvider>
            <SpatialWrapper>
              {children}
            </SpatialWrapper>
            <AiChatWidget />
          </AppMotionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
