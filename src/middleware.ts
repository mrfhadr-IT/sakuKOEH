/**
 * Middleware Next.js — proteksi rute tanpa Supabase.
 * Firebase Auth berjalan di client-side, jadi middleware ini hanya
 * meneruskan semua request. Proteksi rute dilakukan di masing-masing
 * halaman lewat useAuth() hook.
 */
import { type NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  return NextResponse.next({ request });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
