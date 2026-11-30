import LegacyLayout from '@/components/LegacyLayout';

export default function Page() {
  return (
    <LegacyLayout>
      <div className="p-8">
        <h1 className="text-2xl font-bold">Tes Layout</h1>
        <p>Jika sidebar muncul di kiri dan area konten di kanan, maka layout berhasil.</p>
      </div>
    </LegacyLayout>
  );
}
