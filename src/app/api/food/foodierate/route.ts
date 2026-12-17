import { NextResponse } from 'next/server';
import { getMapboxToken, mapboxReverseGeocode } from '@/lib/mapbox';

export interface FoodierateMenuItem {
  id: string;
  title: string;
  restaurant: string;
  priceText: string;
  priceNum: number;
  imageUrl: string;
  url: string;
  category: string;
  locationMatched?: boolean;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const menuCache = new Map<string, { expiresAt: number; items: FoodierateMenuItem[] }>();
const geoAreaCache = new Map<string, { expiresAt: number; area: string; tokens: string[] }>();

const ALLOWED_SLUGS = [
  'bakmi-mie',
  'indomie',
  'sate',
  'bebek',
  'steak',
  'lontong-cap-gomeh',
];

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function fetchCategoryMenus(slug: string): Promise<FoodierateMenuItem[]> {
  const cached = menuCache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const res = await fetch(`https://www.foodierate.com/id/menu/${encodeURIComponent(slug)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Foodierate status ${res.status}`);
  }

  const html = await res.text();
  const cardRegex = /<a href="(https:\/\/www\.foodierate\.com\/item\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  const items: FoodierateMenuItem[] = [];

  for (const m of html.matchAll(cardRegex)) {
    const url = m[1];
    const inner = m[2];
    const img = inner.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/) || [];
    const rest = inner.match(/text-red-600">([^<]+)<\/p>/)?.[1] || '';
    const priceText = inner.match(/Rp\s*[\d.,]+/i)?.[0] || '';
    const priceNum = Number(priceText.replace(/[^0-9]/g, '')) || 0;

    if (!img[2] || priceNum <= 0) continue;

    items.push({
      id: url,
      title: decodeHtml(img[2]),
      restaurant: decodeHtml(rest),
      priceText: priceText.trim(),
      priceNum,
      imageUrl: img[1] || '',
      url,
      category: slug,
    });
  }

  menuCache.set(slug, { expiresAt: Date.now() + CACHE_TTL_MS, items });
  return items;
}

function normalizeAreaTokens(rawParts: Array<string | undefined>): string[] {
  const stopWords = new Set(['kota', 'kabupaten', 'kecamatan', 'kelurahan', 'daerah', 'khusus', 'ibukota', 'dki', 'indonesia', 'jawa', 'provinsi']);
  const tokens = new Set<string>();

  for (const raw of rawParts) {
    if (!raw) continue;
    const cleaned = raw
      .toLowerCase()
      .replace(/\b(kota|kabupaten|kab\.?|kecamatan|kec\.?|kelurahan|daerah khusus ibukota|dki)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 3 && !stopWords.has(cleaned)) {
      tokens.add(cleaned);
    }
    for (const word of cleaned.split(/[\s,/]+/)) {
      if (word.length >= 4 && !stopWords.has(word)) {
        tokens.add(word);
      }
    }
  }
  return Array.from(tokens);
}

async function reverseGeocodeArea(lat: number, lng: number): Promise<{ area: string; tokens: string[] } | null> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = geoAreaCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { area: cached.area, tokens: cached.tokens };
  }

  try {
    const mbToken = getMapboxToken();
    if (mbToken) {
      const mb = await mapboxReverseGeocode(lat, lng, mbToken);
      if (mb && mb.tokens.length > 0) {
        geoAreaCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, area: mb.area, tokens: mb.tokens });
        return mb;
      }
    }

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=id`,
      {
        headers: {
          'User-Agent': 'sakuKOEH-App/1.0 (https://sakukita.local)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const district = addr.city_district || addr.suburb || addr.district || addr.town || '';
    const city = addr.city || addr.municipality || addr.county || addr.state || '';
    const areaParts = [district, city].filter(Boolean);
    const area = areaParts.join(', ') || data?.display_name?.split(',').slice(0, 2).join(', ') || '';
    const tokens = normalizeAreaTokens([district, city, addr.suburb, addr.state_district]);
    if (!area || tokens.length === 0) return null;

    geoAreaCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, area, tokens });
    return { area, tokens };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slugParam = searchParams.get('category') || 'all';
  const maxBudget = Math.max(0, Number(searchParams.get('maxBudget') || 0));
  const query = (searchParams.get('q') || '').trim().toLowerCase();
  const budgetOnly = searchParams.get('budgetOnly') === 'true';
  const latStr = searchParams.get('lat');
  const lngStr = searchParams.get('lng');
  const manualArea = (searchParams.get('area') || '').trim();

  try {
    let resolvedArea: string | null = null;
    let areaTokens: string[] = [];

    if (manualArea) {
      resolvedArea = manualArea;
      areaTokens = normalizeAreaTokens([manualArea]);
    } else if (latStr && lngStr) {
      const lat = Number(latStr);
      const lng = Number(lngStr);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const geo = await reverseGeocodeArea(lat, lng);
        if (geo) {
          resolvedArea = geo.area;
          areaTokens = geo.tokens;
        }
      }
    }

    const slugsToFetch =
      slugParam !== 'all' && ALLOWED_SLUGS.includes(slugParam)
        ? [slugParam]
        : ['bakmi-mie', 'indomie', 'sate'];

    const results = await Promise.allSettled(slugsToFetch.map((s) => fetchCategoryMenus(s)));
    let items: FoodierateMenuItem[] = [];
    for (const r of results) {
      if (r.status === 'fulfilled') {
        items = items.concat(r.value);
      }
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'Gagal mengambil data menu dari Foodierate. Coba lagi nanti.', items: [] },
        { status: 502 }
      );
    }

    // Deduplikasi by URL
    const unique = Array.from(new Map(items.map((it) => [it.id, it])).values());

    let filtered = unique;
    if (query) {
      filtered = filtered.filter(
        (it) =>
          it.title.toLowerCase().includes(query) ||
          it.restaurant.toLowerCase().includes(query)
      );
    }
    if (budgetOnly && maxBudget > 0) {
      filtered = filtered.filter((it) => it.priceNum <= maxBudget);
    }

    // Hitung kecocokan lokasi sekitar pengguna jika ada
    const scored = filtered.map((it) => {
      const hay = `${it.restaurant} ${it.title}`.toLowerCase();
      let score = 0;
      for (const tok of areaTokens) {
        if (hay.includes(tok)) {
          score += tok.includes(' ') ? 10 : 4;
        }
      }
      return {
        item: { ...it, locationMatched: score > 0 },
        score,
      };
    });

    const locationMatchedCount = scored.filter((s) => s.score > 0).length;

    // Prioritaskan menu di sekitar lokasi pengguna, lalu urutkan dari yang paling terjangkau
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.priceNum - b.item.priceNum;
    });

    return NextResponse.json({
      items: scored.slice(0, 16).map((s) => s.item),
      resolvedArea,
      locationMatchedCount,
      source: 'foodierate.com',
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal terhubung ke Foodierate.', items: [] },
      { status: 502 }
    );
  }
}
