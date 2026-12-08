'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterSchema, type RegisterFormData } from '@/lib/schemas';
import { signUpWithEmail, signInWithGoogle } from '@/lib/firebase/auth';
import { useAuth } from '@/lib/firebase/AuthContext';
import { getUserProfile } from '@/lib/firebase/db';
import { AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import Logo from '@/components/Logo';

export default function DaftarPage() {
  const router = useRouter();
  const { user, loading: authLoading, isConfigured } = useAuth();

  // Kalau sudah login — cek punya kategori atau belum
  useEffect(() => {
    if (authLoading || !user) return;

    async function checkAndRedirect() {
      try {
        // Cek localStorage dulu
        const local = localStorage.getItem('sakukita.active_category');
        if (local === 'umkm' || local === 'pelajar' || local === 'keluarga') {
          router.replace('/dashboard');
          return;
        }
        // Cek Firestore
        const profile = await getUserProfile(user!.uid);
        if (profile?.active_category) {
          localStorage.setItem('sakukita.active_category', profile.active_category);
          router.replace('/dashboard');
        } else {
          // User baru — belum pilih kategori
          router.replace('/pilih-kategori');
        }
      } catch {
        router.replace('/pilih-kategori');
      }
    }

    checkAndRedirect();
  }, [user, authLoading, router]);

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterFormData>({
    resolver: zodResolver(RegisterSchema),
  });

  const onSubmit = async (data: RegisterFormData) => {
    setAuthError(null);
    try {
      await signUpWithEmail(data.email, data.password, data.full_name);
      // User baru — belum punya kategori, langsung ke pilih-kategori
      router.push('/pilih-kategori');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthError(
        code === 'auth/not-configured'
          ? 'Autentikasi Firebase belum dikonfigurasi. Lengkapi NEXT_PUBLIC_FIREBASE_* di .env.local.'
          : code === 'auth/email-already-in-use'
          ? 'Email ini sudah terdaftar. Silakan masuk.'
          : 'Gagal mendaftar. Coba lagi nanti.'
      );
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setAuthError(null);
    try {
      const firebaseUser = await signInWithGoogle();
      // Cek apakah user ini sudah punya kategori (login ulang vs baru daftar)
      const profile = await getUserProfile(firebaseUser.uid);
      if (profile?.active_category) {
        localStorage.setItem('sakukita.active_category', profile.active_category);
        router.push('/dashboard');
      } else {
        router.push('/pilih-kategori');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthError(
        code === 'auth/not-configured'
          ? 'Autentikasi Firebase belum dikonfigurasi. Lengkapi NEXT_PUBLIC_FIREBASE_* di .env.local.'
          : 'Gagal daftar dengan Google. Coba lagi.'
      );
      setIsGoogleLoading(false);
    }
  };

  // Tampilkan loading saat cek auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <Logo large showName={false} />
          </Link>
          <h1 className="mt-4 text-xl font-bold text-gray-900">Buat akun baru</h1>
          <p className="text-sm text-gray-500 mt-1">Gratis, tidak perlu kartu kredit</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          {!isConfigured && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-3 py-2.5 text-xs mb-4" role="alert">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              Konfigurasi Firebase belum lengkap di <code>.env.local</code>. Pendaftaran akun dinonaktifkan sementara.
            </div>
          )}
          <button
            type="button" onClick={handleGoogleLogin} disabled={isGoogleLoading || isSubmitting}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mb-4"
          >
            {isGoogleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Daftar dengan Google
          </button>
          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
            <div className="relative flex justify-center text-xs text-gray-400 bg-white px-2">atau</div>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="full_name">Nama Lengkap</label>
              <input id="full_name" type="text" autoComplete="name" placeholder="Contoh: Budi Santoso"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                {...register('full_name')} />
              {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="email">Alamat Email</label>
              <input id="email" type="email" autoComplete="email" placeholder="nama@email.com"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                {...register('email')} />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="password">Kata Sandi</label>
              <div className="relative">
                <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Min. 8 karakter"
                  className="w-full px-3 py-2.5 pr-10 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  {...register('password')} />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="confirm_password">Konfirmasi Kata Sandi</label>
              <input id="confirm_password" type="password" autoComplete="new-password" placeholder="Ulangi kata sandi"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                {...register('confirm_password')} />
              {errors.confirm_password && <p className="mt-1 text-xs text-red-600">{errors.confirm_password.message}</p>}
            </div>
            {authError && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 rounded-xl px-3 py-2.5 text-sm" role="alert">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                {authError}
              </div>
            )}
            <button type="submit" disabled={isSubmitting || isGoogleLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Buat Akun
            </button>
          </form>
        </div>
        <p className="text-center text-sm text-gray-500 mt-4">
          Sudah punya akun?{' '}
          <Link href="/masuk" className="font-semibold text-emerald-600 hover:text-emerald-700">Masuk</Link>
        </p>
        <p className="text-center text-xs text-gray-400 mt-2">
          Dengan mendaftar, Anda menyetujui syarat &amp; ketentuan sakuKOEH.
        </p>
      </div>
    </div>
  );
}
