import { NextResponse } from 'next/server';
import {
  getMapboxToken,
  mapboxForwardGeocode,
  mapboxReverseGeocode,
  mapboxSearchPoiByName,
} from '@/lib/mapbox';

export interface MenumakanItem {
  id: string;
  title: string;
  restaurant: string;
  restaurantSlug: string;
  priceText: string;
  priceNum: number;
  imageUrl: string;
  url: string;
  source: 'menumakan.id';
  locationMatched: boolean;
  nearbyOutlet?: string;
  nearbyAddress?: string;
  distanceKm?: number;
  mapsUrl?: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const brandMenuCache = new Map<string, { expiresAt: number; items: Omit<MenumakanItem, 'locationMatched'>[] }>();

const BRAND_DIRECTORY: Array<{ slug: string; name: string; searchTerms: string[]; category: string }> = [
  { slug: 'miegacoan', name: 'Mie Gacoan', searchTerms: ['Mie Gacoan'], category: 'mie' },
  { slug: 'solaria', name: 'Solaria', searchTerms: ['Solaria'], category: 'nasi' },
  { slug: 'bebekcarok', name: 'Bebek Carok', searchTerms: ['Bebek Carok'], category: 'bebek' },
  { slug: 'kfc', name: 'KFC', searchTerms: ['KFC'], category: 'ayam' },
  { slug: 'mcdonalds', name: "McDonald's", searchTerms: ['McDonald'], category: 'ayam' },
  { slug: 'hokben', name: 'HokBen', searchTerms: ['HokBen', 'Hoka Hoka Bento'], category: 'nasi' },
  { slug: 'richeese-factory', name: 'Richeese Factory', searchTerms: ['Richeese'], category: 'ayam' },
  { slug: 'bakmigm', name: 'Bakmi GM', searchTerms: ['Bakmi GM'], category: 'mie' },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function fetchBrandMenus(slug: string, brandName: string): Promise<Omit<MenumakanItem, 'locationMatched'>[]> {
  const cached = brandMenuCache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const res = await fetch(`https://menumakan.id/${encodeURIComponent(slug)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return [];

  const html = await res.text();
  const cardRegex = /<div class="aspect-\[4\/3\][^"]*">\s*<img src="([^"]+)"[^>]*>\s*<\/div>\s*<div class="p-4">[\s\S]*?<h3[^>]*>([^<]+)<\/h3>[\s\S]*?(Rp\s*[\d.,]+)/gi;
  const items: Omit<MenumakanItem, 'locationMatched'>[] = [];

  for (const m of html.matchAll(cardRegex)) {
    const rawImg = m[1];
    const title = decodeHtml(m[2]);
    const priceText = m[3].trim();
    const priceNum = Number(priceText.replace(/[^0-9]/g, '')) || 0;
    if (!title || priceNum <= 0) continue;

    const imageUrl = rawImg.startsWith('http') ? rawImg : `https://menumakan.id${rawImg}`;
    items.push({
      id: `mm-${slug}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title,
      restaurant: brandName,
      restaurantSlug: slug,
      priceText,
      priceNum,
      imageUrl,
      url: `https://menumakan.id/${slug}`,
      source: 'menumakan.id',
    });
  }

  brandMenuCache.set(slug, { expiresAt: Date.now() + CACHE_TTL_MS, items });
  return items;
}

async function geocodeArea(area: string): Promise<{ lat: number; lng: number; resolvedArea: string } | null> {
  const mbToken = getMapboxToken();
  if (mbToken) {
    const mb = await mapboxForwardGeocode(area, mbToken);
    if (mb) return { lat: mb.lat, lng: mb.lng, resolvedArea: mb.resolvedArea };
  }
  try {
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(area)}&limit=1`,
      {
        headers: { 'User-Agent': 'sakuKOEH-App/1.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const feat = json?.features?.[0];
    const coords = feat?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return null;
    return {
      lng: Number(coords[0]),
      lat: Number(coords[1]),
      resolvedArea: feat.properties?.name || area,
    };
  } catch {
    return null;
  }
}

async function reverseArea(lat: number, lng: number): Promise<string | null> {
  const mbToken = getMapboxToken();
  if (mbToken) {
    const mb = await mapboxReverseGeocode(lat, lng, mbToken);
    if (mb?.area) return mb.area;
  }
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=id`,
      {
        headers: { 'User-Agent': 'sakuKOEH-App/1.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const a = data?.address || {};
    const parts = [a.city_district || a.suburb || a.district, a.city || a.municipality || a.county].filter(Boolean);
    return parts.join(', ') || null;
  } catch {
    return null;
  }
}

interface NearbyBrandMatch {
  outletName: string;
  address: string;
  distanceKm: number;
  mapsUrl: string;
}

async function findNearbyBrandOutlets(
  lat: number,
  lng: number,
  brands: typeof BRAND_DIRECTORY
): Promise<Map<string, NearbyBrandMatch>> {
  const matches = new Map<string, NearbyBrandMatch>();
  const mbToken = getMapboxToken();

  const checks = brands.slice(0, 6).map(async (brand) => {
    try {
      const q = brand.searchTerms[0];
      if (mbToken) {
        const mbResults = await mapboxSearchPoiByName({
          query: q,
          lat,
          lng,
          maxRadiusKm: 15,
          limit: 5,
          token: mbToken,
        });
        const best = mbResults.find((r) => r.name.toLowerCase().includes(q.toLowerCase()));
        if (best) {
          matches.set(brand.slug, {
            outletName: best.name,
            address: best.address,
            distanceKm: best.distanceKm,
            mapsUrl: best.mapsUrl,
          });
          return;
        }
      }

      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lng}&limit=5`,
        {
          headers: { 'User-Agent': 'sakuKOEH-App/1.0', Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!res.ok) return;
      const json = await res.json();
      const features = Array.isArray(json.features) ? json.features : [];
      for (const f of features) {
        const coords = f?.geometry?.coordinates;
        const props = f?.properties || {};
        const name = typeof props.name === 'string' ? props.name : '';
        if (!coords || coords.length < 2 || !name) continue;
        const pLng = Number(coords[0]);
        const pLat = Number(coords[1]);
        const dist = haversineKm(lat, lng, pLat, pLng);
        if (dist > 15) continue;
        if (!name.toLowerCase().includes(q.toLowerCase())) continue;

        const addrParts = [props.street, props.district, props.city].filter(
          (v): v is string => typeof v === 'string' && v.length > 0
        );
        const existing = matches.get(brand.slug);
        if (!existing || dist < existing.distanceKm) {
          matches.set(brand.slug, {
            outletName: name,
            address: addrParts.join(', ') || `${dist} km dari lokasi Anda`,
            distanceKm: dist,
            mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
          });
        }
      }
    } catch {
      // ignore individual brand lookup error
    }
  });

  await Promise.allSettled(checks);
  return matches;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const maxBudget = Math.max(0, Number(searchParams.get('maxBudget') || 0));
  const budgetOnly = searchParams.get('budgetOnly') === 'true';
  const query = (searchParams.get('q') || '').trim().toLowerCase();
  const catParam = (searchParams.get('category') || 'all').toLowerCase();
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');
  const areaParam = (searchParams.get('area') || '').trim();

  try {
    let lat = latParam ? Number(latParam) : NaN;
    let lng = lngParam ? Number(lngParam) : NaN;
    let resolvedArea: string | null = areaParam || null;

    if ((Number.isNaN(lat) || Number.isNaN(lng)) && areaParam) {
      const geo = await geocodeArea(areaParam);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
        resolvedArea = geo.resolvedArea;
      }
    } else if (!Number.isNaN(lat) && !Number.isNaN(lng) && !resolvedArea) {
      resolvedArea = await reverseArea(lat, lng);
    }

    const selectedBrands =
      catParam !== 'all'
        ? BRAND_DIRECTORY.filter((b) => b.category === catParam || b.slug.includes(catParam))
        : BRAND_DIRECTORY.slice(0, 6);
    const brandsToFetch = selectedBrands.length > 0 ? selectedBrands : BRAND_DIRECTORY.slice(0, 5);

    const nearbyMap =
      !Number.isNaN(lat) && !Number.isNaN(lng)
        ? await findNearbyBrandOutlets(lat, lng, brandsToFetch)
        : new Map<string, NearbyBrandMatch>();

    const menuResults = await Promise.allSettled(
      brandsToFetch.map((b) => fetchBrandMenus(b.slug, b.name))
    );

    let items: MenumakanItem[] = [];
    for (const r of menuResults) {
      if (r.status === 'fulfilled') {
        for (const it of r.value) {
          const match = nearbyMap.get(it.restaurantSlug);
          items.push({
            ...it,
            locationMatched: Boolean(match),
            nearbyOutlet: match?.outletName,
            nearbyAddress: match?.address,
            distanceKm: match?.distanceKm,
            mapsUrl: match?.mapsUrl,
          });
        }
      }
    }

    if (query) {
      items = items.filter(
        (it) =>
          it.title.toLowerCase().includes(query) ||
          it.restaurant.toLowerCase().includes(query)
      );
    }

    if (budgetOnly && maxBudget > 0) {
      items = items.filter((it) => it.priceNum <= maxBudget);
    }

    const locationMatchedCount = items.filter((it) => it.locationMatched).length;

    // Prioritaskan menu dari cabang yang benar-benar ada di sekitar pengguna, lalu urutkan paling hemat
    items.sort((a, b) => {
      if (a.locationMatched !== b.locationMatched) return a.locationMatched ? -1 : 1;
      if (a.distanceKm !== undefined && b.distanceKm !== undefined && a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      return a.priceNum - b.priceNum;
    });

    return NextResponse.json({
      items: items.slice(0, 18),
      resolvedArea,
      locationMatchedCount,
      nearbyBrandCount: nearbyMap.size,
      source: 'menumakan.id',
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal mengambil data menu dari MenuMakan.id.', items: [] },
      { status: 502 }
    );
  }
}
