/**
 * Reset semua data localStorage user.
 * Dipanggil sekali saat user login jika belum pernah di-reset
 * setelah versi clean (tanpa data dummy).
 *
 * Versi reset disimpan di localStorage dengan key 'sakukoeh.data_version'.
 * Naikkan CURRENT_VERSION setiap kali perlu paksa reset semua user.
 */

const CURRENT_VERSION = 4; // naikkan angka ini untuk paksa reset ulang
const VERSION_KEY = 'sakukoeh.data_version';

const ALL_KEYS = [
  // Dompetku (transaksi, kategori, setting)
  'dompetku.v1.umkm',
  'dompetku.v1.pelajar',
  'dompetku.v1.keluarga',
  // Kategori & navigasi
  'sakukita.active_category',
  'sakukita.owned_categories',
  // UMKM
  'sakukita.umkm.menus',
  'sakukita.umkm.pos',
  'sakukita.umkm.pos_tx_synced',
  'sakukita.umkm.stock',
  'sakukita.umkm.debts',
  'sakukita.umkm.hpp',
  'sakukita.umkm.hpp_studio',  // Pelajar
  'sakukita.pelajar.allowance_day',
  'sakukita.pelajar.splitbill',
  // Keluarga
  'sakukita.keluarga.spp',
  'sakukita.keluarga.bills',
  'sakukita.keluarga.members',
  'sakukita.keluarga.emergency',
  // Lainnya
  'sakukita.food.preferences',
  'sakukita.local_user',
  'sakukita.wa.config',
  'sakukoeh.profile',
];

export function clearAllLocalData() {
  try {
    for (const key of ALL_KEYS) {
      localStorage.removeItem(key);
    }
    localStorage.setItem(VERSION_KEY, String(CURRENT_VERSION));
  } catch {
    // ignore storage errors
  }
}

/**
 * Jalankan reset jika versi data lama berbeda dengan CURRENT_VERSION.
 * Aman dipanggil setiap login — hanya reset sekali per versi.
 */
export function resetIfOutdated() {
  try {
    const stored = Number(localStorage.getItem(VERSION_KEY) ?? '0');
    if (stored < CURRENT_VERSION) {
      clearAllLocalData();
    }
  } catch {
    // ignore
  }
}
