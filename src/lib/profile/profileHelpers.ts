export interface LocalProfileData {
  full_name: string;
  nickname: string;
  phone: string;
  bio: string;
  avatar_url: string | null;
}

export const LOCAL_PROFILE_STORAGE_KEY = 'sakukoeh.profile';
export const PROFILE_UPDATED_EVENT = 'sakukoeh-profile-updated';

export interface AvatarPreset {
  id: string;
  label: string;
  gradient: string;
  emoji: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'preset:indigo', label: 'Indigo', gradient: 'from-[#6366F1] to-[#8B5CF6]', emoji: '✨' },
  { id: 'preset:emerald', label: 'Emerald', gradient: 'from-emerald-500 to-teal-600', emoji: '🌿' },
  { id: 'preset:sky', label: 'Biru', gradient: 'from-sky-500 to-indigo-600', emoji: '🚀' },
  { id: 'preset:amber', label: 'Amber', gradient: 'from-amber-500 to-orange-500', emoji: '⚡' },
  { id: 'preset:rose', label: 'Rose', gradient: 'from-rose-500 to-pink-600', emoji: '🎯' },
  { id: 'preset:slate', label: 'Minimalis', gradient: 'from-slate-700 to-slate-900', emoji: '💼' },
];

export function getAvatarPreset(avatarUrl?: string | null): AvatarPreset | null {
  if (!avatarUrl || !avatarUrl.startsWith('preset:')) return null;
  return AVATAR_PRESETS.find((p) => p.id === avatarUrl) ?? AVATAR_PRESETS[0];
}

export function getGreetingName(opts: {
  nickname?: string | null;
  fullName?: string | null;
  authDisplayName?: string | null;
}): string {
  const nick = opts.nickname?.trim();
  if (nick) return nick;
  const full = opts.fullName?.trim();
  if (full) return full.split(/\s+/)[0];
  const authName = opts.authDisplayName?.trim();
  if (authName) return authName.split(/\s+/)[0];
  return 'Sobat SakuKOEH';
}

export function getInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'SK';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function readLocalProfile(): LocalProfileData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalProfileData>;
    return {
      full_name: typeof parsed.full_name === 'string' ? parsed.full_name : '',
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      avatar_url: typeof parsed.avatar_url === 'string' ? parsed.avatar_url : null,
    };
  } catch {
    return null;
  }
}

export function writeLocalProfile(data: LocalProfileData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_PROFILE_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export async function compressAvatarFile(file: File, maxSize = 240): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 4 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak valid.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
