import { NextRequest, NextResponse } from 'next/server';

export interface MakanbangItem {
  id: string;
  title: string;
  restaurant: string;
  restaurantSlug: string;
  priceText: string;
  priceNum: number;
  imageUrl: string;
  url: string;
  source: 'makanbang.id';
  locationMatched: boolean;
  nearbyOutlet?: string;
  nearbyAddress?: string;
  distanceKm?: number;
  mapsUrl?: string;
}

interface MbArea {
  id: number;
  name: string;
}

interface MbBranch {
  id: number;
  name: string;
  address: string;
  slug: string;
  latitude: string;
  longitude: string;
  status: number;
  image?: string;
}

interface MbMenuItem {
  id: number;
  name: string;
  price: number;
  image?: string;
  category?: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const areaCache = new Map<string, { expiresAt: number; areas: MbArea[] }>();
const branchCache = new Map<number, { expiresAt: number; branches: MbBranch[] }>();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

/** Rough bounding boxes for coverage areas */
const AREA_BOUNDS: Record<number, { latMin: number; latMax: number; lngMin: number; lngMax: number }> = {
  // JABODETABEK (Greater Jakarta)
  2: { latMin: -6.7, latMax: -5.9, lngMin: 106.4, lngMax: 107.2 },
  // Pontianak / Kalimantan Barat
  1: { latMin: -1.2, latMax: 0.3, lngMin: 108.5, lngMax: 109.5 },
};

function detectArea(lat: number, lng: number, areas: MbArea[]): MbArea | null {
  for (const area of areas) {
    const bounds = AREA_BOUNDS[area.id];
    if (!bounds) continue;
    if (
      lat >= bounds.latMin &&
      lat <= bounds.latMax &&
      lng >= bounds.lngMin &&
      lng <= bounds.lngMax
    ) {
      return area;
    }
  }
  return null;
}

async function fetchAreas(): Promise<MbArea[]> {
  const cached = areaCache.get('all');
  if (cached && cached.expiresAt > Date.now()) return cached.areas;

  const res = await fetch('https://api.makanbang.id/v2/web/area', {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const areas: MbArea[] = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  areaCache.set('all', { expiresAt: Date.now() + CACHE_TTL_MS, areas });
  return areas;
}

async function fetchBranches(areaId: number, lat: number, lng: number): Promise<MbBranch[]> {
  const cached = branchCache.get(areaId);
  if (cached && cached.expiresAt > Date.now()) return cached.branches;

  const url = `https://api.makanbang.id/v2/web/branch?area=${areaId}&coords=${lat},${lng}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const branches: MbBranch[] = Array.isArray(data?.data?.branch)
    ? data.data.branch
    : Array.isArray(data?.branch)
    ? data.branch
    : Array.isArray(data)
    ? data
    : [];
  branchCache.set(areaId, { expiresAt: Date.now() + CACHE_TTL_MS, branches });
  return branches;
}

async function fetchMenuItems(branchId: number): Promise<MbMenuItem[]> {
  const url = `https://api.makanbang.id/v2/web/menu/${branchId}?checkout=true`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    // try common shapes
    const raw =
      Array.isArray(data?.data?.menu) ? data.data.menu
      : Array.isArray(data?.menu) ? data.menu
      : Array.isArray(data?.data) ? data.data
      : Array.isArray(data) ? data
      : [];
    return raw as MbMenuItem[];
  } catch {
    return [];
  }
}

function buildImageUrl(image: string | undefined): string {
  if (!image) return '';
  if (image.startsWith('http')) return image;
  return `https://api.makanbang.id/static/${image}`;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl;
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');
  const maxBudget = parseFloat(searchParams.get('maxBudget') ?? '100000') || 100000;
  const budgetOnly = searchParams.get('budgetOnly') === 'true';
  const q = (searchParams.get('q') ?? '').toLowerCase().trim();

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json(
      { items: [], message: 'Parameter lat dan lng diperlukan untuk fitur Makan Bang.' },
      { status: 400 }
    );
  }

  try {
    // 1. Fetch areas and detect which area the user is in
    const areas = await fetchAreas();
    const matchedArea = detectArea(lat, lng, areas);

    if (!matchedArea) {
      return NextResponse.json({
        items: [],
        locationMatchedCount: 0,
        resolvedArea: null,
        message: 'Makan Bang belum tersedia di area Anda. Saat ini hanya melayani JABODETABEK dan Pontianak.',
      });
    }

    // 2. Fetch branches for matched area
    const branches = await fetchBranches(matchedArea.id, lat, lng);

    // 3. Filter branches within 15km, sorted by distance
    const nearbyBranches = branches
      .map((b) => ({
        ...b,
        distKm: haversineKm(lat, lng, parseFloat(b.latitude), parseFloat(b.longitude)),
      }))
      .filter((b) => b.distKm <= 15 && b.status === 1)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5); // max 5 nearest branches

    if (nearbyBranches.length === 0) {
      return NextResponse.json({
        items: [],
        locationMatchedCount: 0,
        resolvedArea: matchedArea.name,
        message: `Tidak ada outlet Makan Bang dalam radius 15 km dari lokasi Anda di area ${matchedArea.name}.`,
      });
    }

    // 4. Fetch menus for each branch (max 3 nearest to avoid too many requests)
    const branchesForMenu = nearbyBranches.slice(0, 3);
    const menuResults = await Promise.all(
      branchesForMenu.map(async (branch) => {
        const menus = await fetchMenuItems(branch.id);
        return { branch, menus };
      })
    );

    // 5. Build MakanbangItem list
    const items: MakanbangItem[] = [];
    for (const { branch, menus } of menuResults) {
      for (const menu of menus) {
        const price = typeof menu.price === 'number' ? menu.price : 0;
        if (price <= 0) continue;
        if (budgetOnly && price > maxBudget) continue;
        if (q && !menu.name.toLowerCase().includes(q)) continue;

        items.push({
          id: `mb-${branch.id}-${menu.id}`,
          title: menu.name,
          restaurant: branch.name,
          restaurantSlug: branch.slug,
          priceText: `Rp ${price.toLocaleString('id-ID')}`,
          priceNum: price,
          imageUrl: buildImageUrl(menu.image),
          url: `https://makanbang.id/menu/${branch.slug}`,
          source: 'makanbang.id',
          locationMatched: true,
          nearbyOutlet: branch.name,
          nearbyAddress: branch.address,
          distanceKm: branch.distKm,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.name + ' ' + branch.address)}`,
        });
      }
    }

    // 6. Sort by distance then price
    items.sort((a, b) => {
      const aDist = a.distanceKm ?? 999;
      const bDist = b.distanceKm ?? 999;
      if (aDist !== bDist) return aDist - bDist;
      return a.priceNum - b.priceNum;
    });

    return NextResponse.json({
      items: items.slice(0, 30),
      locationMatchedCount: items.length,
      resolvedArea: matchedArea.name,
    });
  } catch (err) {
    console.error('[makanbang] error:', err);
    return NextResponse.json(
      { items: [], message: 'Gagal mengambil data dari Makan Bang. Coba lagi nanti.' },
      { status: 500 }
    );
  }
}
