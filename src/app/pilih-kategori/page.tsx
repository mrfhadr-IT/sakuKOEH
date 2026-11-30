import PilihKategoriClient from './pilih-kategori-client';

export const dynamic = 'force-dynamic';

export default function PilihKategoriPage() {
  // Kategori yang dimiliki user diambil client-side via Firebase Auth + Firestore
  return <PilihKategoriClient ownedCategories={[]} />;
}
