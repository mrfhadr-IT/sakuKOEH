import { describe, expect, it } from 'vitest';
import {
  getAvatarPreset,
  getGreetingName,
  getInitials,
} from '@/lib/profile/profileHelpers';

describe('profileHelpers', () => {
  it('prioritizes nickname over fullName and authDisplayName in greeting', () => {
    expect(
      getGreetingName({
        nickname: 'Rizky',
        fullName: 'Muhammad Rizky',
        authDisplayName: 'muhammad fajar',
      })
    ).toBe('Rizky');
  });

  it('falls back to first word of fullName or authDisplayName when nickname is empty', () => {
    expect(
      getGreetingName({
        nickname: '   ',
        fullName: 'Muhammad Rizky',
        authDisplayName: 'muhammad',
      })
    ).toBe('Muhammad');

    expect(
      getGreetingName({
        nickname: null,
        fullName: '',
        authDisplayName: 'Siti Aminah',
      })
    ).toBe('Siti');

    expect(
      getGreetingName({
        nickname: null,
        fullName: null,
        authDisplayName: null,
      })
    ).toBe('Sobat SakuKOEH');
  });

  it('builds initials accurately from 1 or 2+ words', () => {
    expect(getInitials('Muhammad Rizky')).toBe('MR');
    expect(getInitials('muhammad')).toBe('MU');
    expect(getInitials('')).toBe('SK');
  });

  it('resolves avatar preset only for preset: prefix', () => {
    expect(getAvatarPreset('preset:indigo')?.id).toBe('preset:indigo');
    expect(getAvatarPreset('https://example.com/a.jpg')).toBeNull();
    expect(getAvatarPreset(null)).toBeNull();
  });
});
