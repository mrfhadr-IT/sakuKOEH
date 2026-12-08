import type { ParsedReceipt } from '@/app/api/receipt/scan/route';

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
};

const SUPPORTED_MIMES = new Set(Object.values(EXTENSION_MIME_MAP));
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

/** Infer a normalized image MIME type from File.type or file extension. */
export function inferImageMimeType(file: File): string {
  const rawType = file.type?.split(';')[0].trim().toLowerCase();
  if (rawType) {
    const normalized = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
    if (SUPPORTED_MIMES.has(normalized)) return normalized;
  }

  const ext = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
  return EXTENSION_MIME_MAP[ext] ?? (rawType || 'image/jpeg');
}

/** Return true if the file looks like a supported receipt image (JPG, PNG, WEBP, GIF, HEIC/HEIF). */
export function isSupportedReceiptFile(file: File): boolean {
  const rawType = file.type?.split(';')[0].trim().toLowerCase();
  if (rawType) {
    const normalized = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
    if (SUPPORTED_MIMES.has(normalized)) return true;
    if (rawType !== 'application/octet-stream') return false;
  }
  const ext = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
  return ext in EXTENSION_MIME_MAP;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

function resizeAndCompressImage(
  file: File,
  maxPx = 1200,
  quality = 0.85
): Promise<{ imageBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Browser tidak dapat merender gambar ini untuk kompresi.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > maxPx || height > maxPx) {
          if (width > height) {
            height = Math.round((height * maxPx) / width);
            width = maxPx;
          } else {
            width = Math.round((width * maxPx) / height);
            height = maxPx;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] ?? '';
        if (!base64) {
          reject(new Error('Gagal mengonversi gambar.'));
          return;
        }
        resolve({ imageBase64: base64, mimeType: 'image/jpeg' });
      };
      img.src = String(e.target?.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

export async function prepareReceiptImage(
  file: File
): Promise<{ imageBase64: string; mimeType: string }> {
  if (!isSupportedReceiptFile(file)) {
    throw new Error('Format file tidak didukung. Pilih foto JPG, PNG, WEBP, atau HEIC/HEIF.');
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran file terlalu besar (maksimal 15 MB). Pilih foto yang lebih kecil.');
  }

  try {
    return await resizeAndCompressImage(file, 1200, 0.85);
  } catch {
    // Fallback untuk format seperti HEIC/HEIF yang tidak bisa dirender canvas di semua browser
    const dataUrl = await readFileAsDataUrl(file);
    const mimeType = inferImageMimeType(file);
    if (!dataUrl || !dataUrl.includes(',')) {
      throw new Error('Gagal membaca data gambar. Coba pilih foto lain.');
    }
    return { imageBase64: dataUrl, mimeType };
  }
}

export interface ScanReceiptResult {
  receipt: ParsedReceipt;
  simulated: boolean;
  message?: string;
}

/** Upload/send receipt image to /api/receipt/scan and return parsed receipt or throw a friendly error. */
export async function scanReceiptImage(file: File): Promise<ScanReceiptResult> {
  const { imageBase64, mimeType } = await prepareReceiptImage(file);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  let res: Response;
  try {
    res = await fetch('/api/receipt/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Koneksi ke server scan struk melebihi batas waktu. Coba lagi.');
    }
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
  } finally {
    clearTimeout(timeoutId);
  }

  const rawText = await res.text();
  let json: {
    success?: boolean;
    simulated?: boolean;
    message?: string;
    receipt?: ParsedReceipt;
    error?: string;
  } | null = null;

  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }

  if (!res.ok || json?.success === false || !json?.receipt) {
    if (res.status === 413) {
      throw new Error('Ukuran gambar terlalu besar untuk diproses server. Gunakan foto yang lebih kecil.');
    }
    throw new Error(
      json?.error ??
        `Gagal memproses struk (kode ${res.status}). Pastikan foto jelas dan coba lagi.`
    );
  }

  return {
    receipt: json.receipt,
    simulated: Boolean(json.simulated),
    message: json.message,
  };
}
