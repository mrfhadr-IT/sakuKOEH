/**
 * Mapbox Search Box & Geocoding v6 helpers — SakuKOEH
 * Menggantikan OpenStreetMap (Overpass/Nominatim) sebagai provider peta & tempat makan terdekat.
 */

export interface MapboxGeocodeResult {
  lat: number;
  lng: number;
  resolvedArea: string;
  tokens: string[];
}

export interface MapboxPoiResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  cuisine: string | null;
  categoryIds: string[];
  mapsUrl: string;
}

const MAPBOX_GEOCODE_V6 = 'https://api.mapbox.com/search/geocode/v6';
const MAPBOX_SEARCHBOX_V1 = 'https://api.mapbox.com/search/searchbox/v1';

export function getMapboxToken(): string {
  return (
    process.env.MAPBOX_ACCESS_TOKEN?.trim() ||
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ||
    ''
  );
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function extractContextTokens(props: Record<string, unknown>): {
  areaLabel: string;
  tokens: string[];
} {
  const ctx = (props.context as Record<string, Record<string, unknown>> | undefined) ?? {};
  const neighborhood = typeof ctx.neighborhood?.name === 'string' ? ctx.neighborhood.name : '';
  const locality = typeof ctx.locality?.name === 'string' ? ctx.locality.name : '';
  const place = typeof ctx.place?.name === 'string' ? ctx.place.name : '';
  const region = typeof ctx.region?.name === 'string' ? ctx.region.name : '';
  const fullAddress = typeof props.full_address === 'string' ? props.full_address : '';
  const name = typeof props.name === 'string' ? props.name : '';

  const labelParts = [neighborhood || locality || name, locality && locality !== neighborhood ? locality : '', place].filter(Boolean);
  const areaLabel = labelParts.slice(0, 3).join(', ') || fullAddress || name || 'Lokasi Anda';

  const rawCandidates = [neighborhood, locality, place, region, name];
  const tokens = Array.from(
    new Set(
      rawCandidates
        .flatMap((v) => v.toLowerCase().split(/[\s,/]+/))
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && w !== 'kota' && w !== 'kabupaten' && w !== 'kecamatan')
    )
  );

  return { areaLabel, tokens };
}

/**
 * Konversi nama daerah/kecamatan (Indonesia) menjadi koordinat via Mapbox Geocoding API v6.
 */
export async function mapboxForwardGeocode(
  query: string,
  token = getMapboxToken()
): Promise<MapboxGeocodeResult | null> {
  if (!token || !query.trim()) return null;

  try {
    const url =
      `${MAPBOX_GEOCODE_V6}/forward?` +
      new URLSearchParams({
        q: query.trim(),
        country: 'id',
        language: 'id',
        limit: '1',
        access_token: token,
      }).toString();

    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: Record<string, unknown>;
      }>;
    };
    const feat = json.features?.[0];
    const coords = feat?.geometry?.coordinates;
    if (!feat || !Array.isArray(coords) || coords.length < 2) return null;

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

    const { areaLabel, tokens } = extractContextTokens(feat.properties ?? {});
    return { lat, lng, resolvedArea: areaLabel, tokens };
  } catch {
    return null;
  }
}

/**
 * Konversi koordinat GPS menjadi nama kecamatan/kota via Mapbox Reverse Geocoding v6.
 */
export async function mapboxReverseGeocode(
  lat: number,
  lng: number,
  token = getMapboxToken()
): Promise<{ area: string; tokens: string[] } | null> {
  if (!token || Number.isNaN(lat) || Number.isNaN(lng)) return null;

  try {
    const url =
      `${MAPBOX_GEOCODE_V6}/reverse?` +
      new URLSearchParams({
        longitude: String(lng),
        latitude: String(lat),
        language: 'id',
        limit: '1',
        access_token: token,
      }).toString();

    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      features?: Array<{ properties?: Record<string, unknown> }>;
    };
    const feat = json.features?.[0];
    if (!feat) return null;

    const { areaLabel, tokens } = extractContextTokens(feat.properties ?? {});
    return { area: areaLabel, tokens };
  } catch {
    return null;
  }
}

interface RawSearchBoxFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    mapbox_id?: string;
    name?: string;
    address?: string;
    full_address?: string;
    place_formatted?: string;
    poi_category?: string[];
    poi_category_ids?: string[];
    coordinates?: { latitude?: number; longitude?: number };
    distance?: number;
  };
}

function mapFeatureToPoi(
  feat: RawSearchBoxFeature,
  userLat: number,
  userLng: number,
  maxRadiusKm: number
): MapboxPoiResult | null {
  const props = feat.properties;
  if (!props?.name) return null;

  const coords = feat.geometry?.coordinates;
  const pLng =
    Array.isArray(coords) && coords.length >= 2
      ? Number(coords[0])
      : Number(props.coordinates?.longitude);
  const pLat =
    Array.isArray(coords) && coords.length >= 2
      ? Number(coords[1])
      : Number(props.coordinates?.latitude);

  if (Number.isNaN(pLat) || Number.isNaN(pLng)) return null;

  const distanceKm = haversineKm(userLat, userLng, pLat, pLng);
  if (distanceKm > maxRadiusKm) return null;

  const address =
    props.full_address ||
    [props.address, props.place_formatted].filter(Boolean).join(', ') ||
    `${pLat.toFixed(4)}, ${pLng.toFixed(4)}`;

  const categoryLabels = Array.isArray(props.poi_category) ? props.poi_category : [];
  const categoryIds = Array.isArray(props.poi_category_ids) ? props.poi_category_ids : [];
  const cuisineLabel =
    categoryLabels.find((c) => !/^food($|\s+and\s+drink$)/i.test(c)) ?? categoryLabels[0] ?? null;

  return {
    id: props.mapbox_id ? `mb-${props.mapbox_id}` : `mb-${pLat.toFixed(5)}-${pLng.toFixed(5)}`,
    name: props.name,
    address,
    lat: pLat,
    lng: pLng,
    distanceKm,
    cuisine: cuisineLabel,
    categoryIds,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
  };
}

async function fetchSearchBoxJson(url: string): Promise<RawSearchBoxFeature[]> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const json = (await res.json()) as { features?: RawSearchBoxFeature[] };
    return Array.isArray(json.features) ? json.features : [];
  } catch {
    return [];
  }
}

/**
 * Cari tempat makan sekitar koordinat dengan batas radius maksimal 15 km menggunakan Mapbox Search Box API v1.
 */
export async function mapboxSearchNearbyFood(params: {
  lat: number;
  lng: number;
  foodType?: string;
  menuQuery?: string;
  maxRadiusKm?: number;
  token?: string;
}): Promise<MapboxPoiResult[]> {
  const token = params.token ?? getMapboxToken();
  if (!token) return [];

  const maxRadiusKm = params.maxRadiusKm ?? 15;
  const proximity = `${params.lng},${params.lat}`;
  const urls: string[] = [];

  if (params.menuQuery?.trim()) {
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/forward?` +
        new URLSearchParams({
          q: params.menuQuery.trim(),
          proximity,
          country: 'id',
          language: 'id',
          types: 'poi',
          limit: '15',
          access_token: token,
        }).toString()
    );
  }

  const foodType = params.foodType ?? 'all';
  if (foodType === 'warung') {
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/forward?` +
        new URLSearchParams({
          q: 'warung makan',
          proximity,
          country: 'id',
          language: 'id',
          types: 'poi',
          limit: '15',
          access_token: token,
        }).toString()
    );
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/category/restaurant?` +
        new URLSearchParams({
          proximity,
          country: 'id',
          language: 'id',
          limit: '15',
          access_token: token,
        }).toString()
    );
  } else if (foodType === 'cafe' || foodType === 'fast_food' || foodType === 'restaurant') {
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/category/${foodType}?` +
        new URLSearchParams({
          proximity,
          country: 'id',
          language: 'id',
          limit: '20',
          access_token: token,
        }).toString()
    );
  } else {
    // 'all': gabungkan restaurant + food_and_drink agar warung, kafe, dan restoran tercakup lengkap
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/category/restaurant?` +
        new URLSearchParams({
          proximity,
          country: 'id',
          language: 'id',
          limit: '15',
          access_token: token,
        }).toString()
    );
    urls.push(
      `${MAPBOX_SEARCHBOX_V1}/category/food_and_drink?` +
        new URLSearchParams({
          proximity,
          country: 'id',
          language: 'id',
          limit: '15',
          access_token: token,
        }).toString()
    );
  }

  const batches = await Promise.all(urls.map(fetchSearchBoxJson));
  const seen = new Map<string, MapboxPoiResult>();

  for (const batch of batches) {
    for (const feat of batch) {
      const poi = mapFeatureToPoi(feat, params.lat, params.lng, maxRadiusKm);
      if (!poi) continue;
      const dedupeKey = `${poi.name.toLowerCase()}@${poi.lat.toFixed(4)},${poi.lng.toFixed(4)}`;
      if (!seen.has(dedupeKey)) {
        seen.set(dedupeKey, poi);
      }
    }
  }

  return Array.from(seen.values()).sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Cari POI spesifik berdasarkan nama brand/outlet di sekitar koordinat lewat Mapbox Search Box forward.
 */
export async function mapboxSearchPoiByName(params: {
  query: string;
  lat: number;
  lng: number;
  maxRadiusKm?: number;
  limit?: number;
  token?: string;
}): Promise<MapboxPoiResult[]> {
  const token = params.token ?? getMapboxToken();
  if (!token || !params.query.trim()) return [];

  const maxRadiusKm = params.maxRadiusKm ?? 15;
  const url =
    `${MAPBOX_SEARCHBOX_V1}/forward?` +
    new URLSearchParams({
      q: params.query.trim(),
      proximity: `${params.lng},${params.lat}`,
      country: 'id',
      language: 'id',
      types: 'poi',
      limit: String(params.limit ?? 5),
      access_token: token,
    }).toString();

  const features = await fetchSearchBoxJson(url);
  return features
    .map((f) => mapFeatureToPoi(f, params.lat, params.lng, maxRadiusKm))
    .filter((x): x is MapboxPoiResult => x !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
