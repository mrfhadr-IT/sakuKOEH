import { NextResponse } from 'next/server';
import {
  getMapboxToken,
  haversineKm,
  mapboxForwardGeocode,
  mapboxReverseGeocode,
  mapboxSearchNearbyFood,
} from '@/lib/mapbox';

export interface NearbyPlaceItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  rating: number | null;
  userRatingsTotal: number | null;
  priceLevel: number | null;
  priceEstimateLabel: string;
  isOpenNow: boolean | null;
  openingHoursText: string | null;
  cuisine: string | null;
  photoUrl: string | null;
  mapsUrl: string;
  reason: string;
  fitsBudget: boolean | null;
  menuMatched?: boolean;
}

// ─── Utility (haversineKm diimpor dari @/lib/mapbox) ─────────────────────────

function mapPriceLevel(
  level: number | undefined,
  maxBudget: number
): { label: string; approxMax: number | null; fits: boolean | null } {
  if (typeof level !== 'number') {
    return { label: 'Informasi harga belum tersedia', approxMax: null, fits: null };
  }
  const map: Record<number, { label: string; approxMax: number }> = {
    0: { label: 'Indikasi sangat murah (Level 0)', approxMax: 15_000 },
    1: { label: 'Indikasi terjangkau (Level 1, ±Rp 10rb–25rb)', approxMax: 25_000 },
    2: { label: 'Indikasi menengah (Level 2, ±Rp 25rb–60rb)', approxMax: 60_000 },
    3: { label: 'Indikasi cukup mahal (Level 3)', approxMax: 120_000 },
    4: { label: 'Indikasi premium (Level 4)', approxMax: 250_000 },
  };
  const info = map[level] ?? { label: `Indikasi level harga ${level}`, approxMax: 50_000 };
  return {
    label: info.label,
    approxMax: info.approxMax,
    fits: maxBudget > 0 ? info.approxMax <= maxBudget * 1.2 : null,
  };
}

function extractDishKeywords(menuQuery: string): string[] {
  const stop = new Set([
    'per', 'pcs', 'level', 'single', 'double', 'original', 'spesial', 'special',
    'jumbo', 'reguler', 'regular', 'paket', 'menu', 'dan', 'atau', 'with', 'plus', 'isi',
  ]);
  const cleaned = menuQuery
    .toLowerCase()
    .replace(/[()\\/\-–,]+/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter((w) => w.length >= 3 && !stop.has(w));
  const phrases: string[] = [];
  if (words.length >= 2) phrases.push(`${words[0]} ${words[1]}`);
  for (const w of words) {
    if (!phrases.includes(w)) phrases.push(w);
  }
  return phrases.slice(0, 4);
}

// ─── Cache ───────────────────────────────────────────────────────────────────

const CACHE_TTL_MS = 5 * 60 * 1000;
const nearbyCache = new Map<string, { expiresAt: number; payload: unknown }>();

// ─── Overpass helpers ─────────────────────────────────────────────────────────

type OverpassElement = {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function fetchOverpass(q: string): Promise<OverpassElement[]> {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'sakuKOEH-App/1.0',
        },
        body: `data=${encodeURIComponent(q)}`,
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.elements) && json.elements.length > 0) {
          return json.elements;
        }
      }
    } catch {
      // try next mirror
    }
  }
  return [];
}

/**
 * Query Overpass with expanding radii: 3 km → 7 km → 15 km.
 * Never returns results beyond MAX_RADIUS_M.
 */
async function fetchOverpassExpanding(
  lat: number,
  lng: number,
  amenityRegex: string,
  dishRegex?: string
): Promise<OverpassElement[]> {
  const radii = [3000, 7000, 15000]; // metres
  for (const radius of radii) {
    let q: string;
    if (dishRegex) {
      q = `[out:json][timeout:15];(` +
        `node["amenity"~"${amenityRegex}"]["name"~"${dishRegex}",i](around:${radius},${lat},${lng});` +
        `way["amenity"~"${amenityRegex}"]["name"~"${dishRegex}",i](around:${radius},${lat},${lng});` +
        `node["amenity"~"${amenityRegex}"]["cuisine"~"${dishRegex}",i](around:${radius},${lat},${lng});` +
        `);out center 30;`;
    } else {
      q = `[out:json][timeout:15];(` +
        `node["amenity"~"${amenityRegex}"]["name"](around:${radius},${lat},${lng});` +
        `way["amenity"~"${amenityRegex}"]["name"](around:${radius},${lat},${lng});` +
        `);out center 30;`;
    }
    const elements = await fetchOverpass(q);
    // Strict client-side distance filter: never exceed MAX_RADIUS_M / 1000 km
    const maxKm = radius / 1000;
    const filtered = elements.filter((el) => {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (!pLat || !pLng) return false;
      return haversineKm(lat, lng, pLat, pLng) <= maxKm;
    });
    if (filtered.length >= 5 || radius === 15000) {
      // Return even if < 5 at max radius
      return filtered;
    }
    // If < 5 results, try larger radius
  }
  return [];
}

function overpassElementToPlace(
  el: OverpassElement,
  userLat: number,
  userLng: number,
  maxBudget: number,
  dishKeywords: string[],
  menuQuery: string
): NearbyPlaceItem | null {
  const pLat = el.lat ?? el.center?.lat;
  const pLng = el.lon ?? el.center?.lon;
  const tags = el.tags ?? {};
  if (!pLat || !pLng || !tags.name) return null;

  const dist = haversineKm(userLat, userLng, pLat, pLng);
  const addrParts = [
    tags['addr:street'],
    tags['addr:housenumber'],
    tags['addr:suburb'],
    tags['addr:city'],
  ].filter(Boolean);
  const address =
    addrParts.length > 0
      ? addrParts.join(', ')
      : `${pLat.toFixed(4)}, ${pLng.toFixed(4)}`;
  const hay = `${tags.name} ${tags.cuisine ?? ''}`.toLowerCase();
  const isMenuMatched = dishKeywords.length > 0 && dishKeywords.some((k) => hay.includes(k));
  const priceInfo = mapPriceLevel(undefined, maxBudget);

  return {
    id: `osm-${el.id}`,
    name: tags.name,
    address,
    lat: pLat,
    lng: pLng,
    distanceKm: dist,
    rating: null,
    userRatingsTotal: null,
    priceLevel: null,
    priceEstimateLabel: priceInfo.label,
    isOpenNow: null,
    openingHoursText: tags.opening_hours ?? null,
    cuisine: tags.cuisine ?? tags.amenity ?? null,
    photoUrl: null,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
    reason: isMenuMatched
      ? `Cocok dengan menu "${menuQuery}" • berjarak ${dist} km dari lokasi Anda.`
      : `Berjarak ${dist} km dari lokasi Anda${tags.cuisine ? ` (${tags.cuisine})` : ''}.`,
    fitsBudget: null,
    menuMatched: isMenuMatched,
  };
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');
  const query = searchParams.get('query')?.trim() || '';
  const maxBudget = Math.max(0, Number(searchParams.get('maxBudget') || 0));
  const foodType = searchParams.get('foodType') || 'all';
  const sortBy = searchParams.get('sortBy') || 'nearest';
  const budgetOnly = searchParams.get('budgetOnly') === 'true';
  const menuQuery = searchParams.get('menuQuery')?.trim() || '';

  if (!latParam && !lngParam && !query) {
    return NextResponse.json(
      { error: 'Berikan koordinat lokasi atau nama area pencarian.' },
      { status: 400 }
    );
  }

  const cacheKey = JSON.stringify({ latParam, lngParam, query, maxBudget, foodType, sortBy, budgetOnly, menuQuery });
  const cached = nearbyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.payload);
  }

  const mapboxToken = getMapboxToken();
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;

  try {
    let lat = latParam ? Number(latParam) : NaN;
    let lng = lngParam ? Number(lngParam) : NaN;
    let resolvedArea = query || 'Lokasi Anda';

    // ── 1. Geocode manual query → coords ──────────────────────────────────────
    if ((Number.isNaN(lat) || Number.isNaN(lng)) && query) {
      if (mapboxToken) {
        const mbGeo = await mapboxForwardGeocode(query, mapboxToken);
        if (mbGeo) {
          lat = mbGeo.lat;
          lng = mbGeo.lng;
          resolvedArea = mbGeo.resolvedArea;
        }
      }

      if ((Number.isNaN(lat) || Number.isNaN(lng)) && googleKey) {
        const geoRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&region=id&key=${googleKey}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const geoJson = await geoRes.json();
        const loc = geoJson.results?.[0]?.geometry?.location;
        if (loc) {
          lat = loc.lat;
          lng = loc.lng;
          resolvedArea = geoJson.results[0].formatted_address || query;
        }
      } else if (Number.isNaN(lat) || Number.isNaN(lng)) {
        // Nominatim — force Indonesia results
        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(query)}`,
            {
              headers: { 'User-Agent': 'sakuKOEH-App/1.0' },
              signal: AbortSignal.timeout(7000),
            }
          );
          if (nomRes.ok) {
            const nomJson = await nomRes.json();
            if (Array.isArray(nomJson) && nomJson[0]) {
              lat = Number(nomJson[0].lat);
              lng = Number(nomJson[0].lon);
              const a = nomJson[0];
              resolvedArea = a.display_name?.split(',').slice(0, 3).join(',').trim() || query;
            }
          }
        } catch {
          // fallback Photon
        }

        // Photon fallback — bias to Indonesia by bounding box
        if (Number.isNaN(lat) || Number.isNaN(lng)) {
          try {
            const phGeo = await fetch(
              `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&bbox=95,-11,141,6`,
              {
                headers: { 'User-Agent': 'sakuKOEH-App/1.0', Accept: 'application/json' },
                signal: AbortSignal.timeout(7000),
              }
            );
            if (phGeo.ok) {
              const phGeoJson = await phGeo.json();
              // Pick first result inside Indonesia bbox
              for (const feat of (phGeoJson?.features ?? [])) {
                const coords = feat?.geometry?.coordinates;
                if (!Array.isArray(coords) || coords.length < 2) continue;
                const fLng = Number(coords[0]);
                const fLat = Number(coords[1]);
                // Indonesia rough bounds
                if (fLng >= 95 && fLng <= 141 && fLat >= -11 && fLat <= 6) {
                  lng = fLng;
                  lat = fLat;
                  resolvedArea = feat.properties?.name || query;
                  break;
                }
              }
            }
          } catch {
            // unable to geocode
          }
        }
      }
    }

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json({
        places: [],
        resolvedArea,
        source: mapboxToken ? 'mapbox' : googleKey ? 'google-places' : 'openstreetmap',
        message: 'Lokasi tidak ditemukan. Coba masukkan nama kota atau kecamatan yang lebih spesifik.',
      });
    }

    // ── 2. Reverse-geocode for display label (GPS path only) ──────────────────
    if (!query) {
      let reversed = false;
      if (mapboxToken) {
        const mbRev = await mapboxReverseGeocode(lat, lng, mapboxToken);
        if (mbRev?.area) {
          resolvedArea = mbRev.area;
          reversed = true;
        }
      }
      if (!reversed) {
        try {
          const revRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=id`,
            {
              headers: { 'User-Agent': 'sakuKOEH-App/1.0', Accept: 'application/json' },
              signal: AbortSignal.timeout(5000),
            }
          );
          if (revRes.ok) {
            const revJson = await revRes.json();
            const a = revJson?.address || {};
            const parts = [
              a.suburb || a.village || a.city_district || a.district,
              a.city || a.town || a.county,
            ].filter(Boolean);
            if (parts.length > 0) resolvedArea = parts.join(', ');
          }
        } catch {
          // keep 'Lokasi Anda'
        }
      }
    }

    let places: NearbyPlaceItem[] = [];
    let sourceName = mapboxToken ? 'mapbox' : 'openstreetmap';

    // ── 3A. Mapbox Search Box API (Primary) ───────────────────────────────────
    if (mapboxToken) {
      sourceName = 'mapbox';
      const dishKeywords = menuQuery ? extractDishKeywords(menuQuery) : [];
      const pois = await mapboxSearchNearbyFood({
        lat,
        lng,
        foodType,
        menuQuery,
        maxRadiusKm: 15,
        token: mapboxToken,
      });

      // Terapkan perluasan bertahap 3 km -> 7 km -> 15 km
      let selected = pois.filter((p) => p.distanceKm <= 3);
      if (selected.length < 5) selected = pois.filter((p) => p.distanceKm <= 7);
      if (selected.length < 5) selected = pois;

      const priceInfo = mapPriceLevel(undefined, maxBudget);
      places = selected.map((poi) => {
        const hay = `${poi.name} ${poi.cuisine ?? ''}`.toLowerCase();
        const isMenuMatched =
          dishKeywords.length > 0 && dishKeywords.some((k) => hay.includes(k));
        return {
          id: poi.id,
          name: poi.name,
          address: poi.address,
          lat: poi.lat,
          lng: poi.lng,
          distanceKm: poi.distanceKm,
          rating: null,
          userRatingsTotal: null,
          priceLevel: null,
          priceEstimateLabel: priceInfo.label,
          isOpenNow: null,
          openingHoursText: null,
          cuisine: poi.cuisine,
          photoUrl: null,
          mapsUrl: poi.mapsUrl,
          reason: isMenuMatched
            ? `Cocok dengan menu "${menuQuery}" • berjarak ${poi.distanceKm} km dari lokasi Anda.`
            : `Berjarak ${poi.distanceKm} km dari lokasi Anda${poi.cuisine ? ` (${poi.cuisine})` : ''}.`,
          fitsBudget: null,
          menuMatched: isMenuMatched,
        };
      });

      if (places.length === 0) {
        const payload = {
          places: [],
          resolvedArea,
          coordinates: { lat, lng },
          source: sourceName,
          menuQuery: menuQuery || null,
          menuMatchedCount: 0,
          message: `Belum ada data tempat makan dalam radius 15 km dari ${resolvedArea} di Mapbox. Coba nama kecamatan yang lebih spesifik.`,
        };
        nearbyCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
        return NextResponse.json(payload);
      }
    } else if (googleKey) {
      // ── 3B. Google Places API (Fallback bila Mapbox belum diisi) ──────────
      sourceName = 'google-places';
      const keywordMap: Record<string, string> = {
        all: 'makanan warung restoran',
        warung: 'warung makan warteg nasi',
        cafe: 'kafe kopi',
        fast_food: 'makanan cepat saji',
        restaurant: 'restoran',
      };
      const kw = menuQuery
        ? `${menuQuery} ${keywordMap[foodType] || ''}`.trim()
        : keywordMap[foodType] || keywordMap.all;
      const url =
        `https://maps.googleapis.com/maps/api/place/nearbysearch/json` +
        `?location=${lat},${lng}&radius=5000&type=restaurant` +
        `&keyword=${encodeURIComponent(kw)}&key=${googleKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const data = await res.json();

      if (data.status === 'OK' && Array.isArray(data.results)) {
        places = data.results
          .map((p: {
            place_id: string;
            name: string;
            vicinity?: string;
            geometry: { location: { lat: number; lng: number } };
            rating?: number;
            user_ratings_total?: number;
            price_level?: number;
            opening_hours?: { open_now?: boolean };
            photos?: { photo_reference: string }[];
          }) => {
            const pLat = p.geometry.location.lat;
            const pLng = p.geometry.location.lng;
            const dist = haversineKm(lat, lng, pLat, pLng);
            if (dist > 15) return null; // strict cap even for Google
            const priceInfo = mapPriceLevel(p.price_level, maxBudget);
            const photoRef = p.photos?.[0]?.photo_reference;
            return {
              id: p.place_id,
              name: p.name,
              address: p.vicinity || 'Alamat tidak tersedia',
              lat: pLat,
              lng: pLng,
              distanceKm: dist,
              rating: typeof p.rating === 'number' ? p.rating : null,
              userRatingsTotal: typeof p.user_ratings_total === 'number' ? p.user_ratings_total : null,
              priceLevel: typeof p.price_level === 'number' ? p.price_level : null,
              priceEstimateLabel: priceInfo.label,
              isOpenNow: typeof p.opening_hours?.open_now === 'boolean' ? p.opening_hours.open_now : null,
              openingHoursText: null,
              cuisine: null,
              photoUrl: photoRef ? `/api/food/photo?ref=${encodeURIComponent(photoRef)}` : null,
              mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}&query_place_id=${p.place_id}`,
              reason:
                priceInfo.fits === true
                  ? `Berjarak ${dist} km dengan indikasi tingkat harga sesuai sisa anggaran Anda.`
                  : `Berjarak ${dist} km dari lokasi Anda.`,
              fitsBudget: priceInfo.fits,
              menuMatched: false,
            } as NearbyPlaceItem;
          })
          .filter((x: NearbyPlaceItem | null): x is NearbyPlaceItem => x !== null);
      }
    } else {
      // ── 3B. Overpass API (OSM) ──────────────────────────────────────────────
      sourceName = 'openstreetmap';
      const dishKeywords = menuQuery ? extractDishKeywords(menuQuery) : [];

      const amenityRegex =
        foodType === 'cafe'
          ? 'cafe'
          : foodType === 'fast_food'
            ? 'fast_food'
            : foodType === 'restaurant'
              ? 'restaurant'
              : 'restaurant|cafe|fast_food|food_court';

      let elements: OverpassElement[] = [];

      // If user wants a specific dish, try named-match first
      if (dishKeywords.length > 0) {
        const kwRegex = dishKeywords
          .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('|');
        elements = await fetchOverpassExpanding(lat, lng, amenityRegex, kwRegex);
      }

      // General search (expand radii 3 → 7 → 15 km)
      if (elements.length === 0) {
        elements = await fetchOverpassExpanding(lat, lng, amenityRegex);
      }

      if (elements.length > 0) {
        places = elements
          .map((el) =>
            overpassElementToPlace(el, lat, lng, maxBudget, dishKeywords, menuQuery)
          )
          .filter((x): x is NearbyPlaceItem => x !== null);
      }

      // ── 3C. STRICT: Never show Photon as a loose fallback ──────────────────
      // If Overpass returned 0 results even at 15 km, show empty with message.
      // This prevents Tuban / Bali-style pollution from Photon.
      if (places.length === 0) {
        const payload = {
          places: [],
          resolvedArea,
          coordinates: { lat, lng },
          source: sourceName,
          menuQuery: menuQuery || null,
          menuMatchedCount: 0,
          message: `Belum ada data tempat makan dalam radius 15 km dari ${resolvedArea} di OpenStreetMap. Coba nama kecamatan yang lebih spesifik.`,
        };
        nearbyCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
        return NextResponse.json(payload);
      }
    }

    // ── 4. Filter, sort, respond ──────────────────────────────────────────────
    if (budgetOnly) {
      const onlyFit = places.filter((p) => p.fitsBudget === true);
      if (onlyFit.length > 0) places = onlyFit;
    }

    const menuMatchedCount = places.filter((p) => p.menuMatched).length;

    places.sort((a, b) => {
      // Menu-matched first
      const mDiff = (b.menuMatched ? 1 : 0) - (a.menuMatched ? 1 : 0);
      if (mDiff !== 0) return mDiff;
      if (sortBy === 'rating') return (b.rating ?? -1) - (a.rating ?? -1);
      if (sortBy === 'cheapest') return (a.priceLevel ?? 99) - (b.priceLevel ?? 99);
      if (sortBy === 'budget_fit') {
        return ((a.fitsBudget ? 0 : 1) * 100 + a.distanceKm) -
               ((b.fitsBudget ? 0 : 1) * 100 + b.distanceKm);
      }
      return a.distanceKm - b.distanceKm; // nearest default
    });

    const payload = {
      places: places.slice(0, 15),
      resolvedArea,
      coordinates: { lat, lng },
      source: sourceName,
      menuQuery: menuQuery || null,
      menuMatchedCount,
    };

    nearbyCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      {
        error: 'Gagal mengambil data tempat makan dari layanan peta. Periksa koneksi internet atau coba lagi nanti.',
        places: [],
      },
      { status: 502 }
    );
  }
}
