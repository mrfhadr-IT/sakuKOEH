import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PilihKategoriClient from './pilih-kategori-client';
import type { AppCategory } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PilihKategoriPage() {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabase) {
    return <PilihKategoriClient ownedCategories={[]} localMode />;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/masuk');

  const { data: userCategories } = await supabase
    .from('user_categories')
    .select('category, onboarding_completed')
    .eq('user_id', user.id);

  const ownedCategories = (userCategories?.map((c) => c.category) ?? []) as AppCategory[];

  return <PilihKategoriClient ownedCategories={ownedCategories} />;
}
