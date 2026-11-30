import type { Metadata, Viewport } from 'next';
import './globals.css';
import AiChatWidget from '@/components/AiChatWidget';
import { AuthProvider } from '@/lib/firebase/AuthContext';

export const metadata: Metadata = {
  title: { default: 'sakuKOEH', template: '%s | sakuKOEH' },
  description: 'Aplikasi pengatur keuangan untuk UMKM, Pelajar, dan Keluarga Indonesia',
  keywords: ['keuangan', 'UMKM', 'pelajar', 'keluarga', 'anggaran', 'tabungan'],
  manifest: '/manifest.json',
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#059669',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>
        <AuthProvider>
          {children}
          <AiChatWidget />
        </AuthProvider>
      </body>
    </html>
  );
}
