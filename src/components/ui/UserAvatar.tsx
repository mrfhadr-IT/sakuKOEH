'use client';

import React from 'react';
import { getAvatarPreset, getInitials } from '@/lib/profile/profileHelpers';

interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs rounded-xl',
  md: 'w-10 h-10 text-sm rounded-xl',
  lg: 'w-14 h-14 text-lg rounded-2xl',
  xl: 'w-20 h-20 text-2xl rounded-2xl',
};

const EMOJI_SIZE_MAP: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
  xl: 'text-3xl',
};

export default function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const sizeClass = SIZE_MAP[size];
  const preset = getAvatarPreset(avatarUrl);

  if (preset) {
    return (
      <div
        className={`${sizeClass} bg-gradient-to-br ${preset.gradient} text-white font-extrabold inline-flex items-center justify-center flex-shrink-0 shadow-sm select-none ${className}`}
        aria-hidden="true"
      >
        <span className={EMOJI_SIZE_MAP[size]}>{preset.emoji}</span>
      </div>
    );
  }

  if (avatarUrl && (avatarUrl.startsWith('data:image/') || /^https?:\/\//i.test(avatarUrl))) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name || 'Avatar pengguna'}
        className={`${sizeClass} object-cover flex-shrink-0 border border-slate-200/80 bg-slate-100 shadow-sm ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white font-extrabold inline-flex items-center justify-center flex-shrink-0 shadow-sm select-none ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
