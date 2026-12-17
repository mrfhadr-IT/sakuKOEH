import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  mapboxForwardGeocode,
  mapboxReverseGeocode,
  mapboxSearchNearbyFood,
} from '@/lib/mapbox';
import { GET as nearbyGet } from '@/app/api/food/nearby/route';

describe('Mapbox Location & Nearby Places Integration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('melakukan forward geocoding daerah Indonesia melalui Mapbox Geocoding v6', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [112.799774, -7.29037] },
              properties: {
                name: 'Keputih',
                full_address: 'Keputih, 60111, Sukolilo, Surabaya, Jawa Timur, Indonesia',
                context: {
                  neighborhood: { name: 'Keputih' },
                  locality: { name: 'Sukolilo' },
                  place: { name: 'Surabaya' },
                  region: { name: 'Jawa Timur' },
                },
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const geo = await mapboxForwardGeocode('Keputih, Surabaya', 'pk.test-token');
    expect(geo).not.toBeNull();
    expect(geo?.lat).toBeCloseTo(-7.29037, 4);
    expect(geo?.lng).toBeCloseTo(112.799774, 4);
    expect(geo?.resolvedArea).toContain('Keputih');
    expect(String(fetchMock.mock.calls[0][0])).toContain('api.mapbox.com/search/geocode/v6/forward');
  });

  it('melakukan reverse geocoding koordinat GPS via Mapbox v6', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          features: [
            {
              properties: {
                name: 'Keputih',
                context: {
                  neighborhood: { name: 'Keputih' },
                  locality: { name: 'Sukolilo' },
                  place: { name: 'Surabaya' },
                },
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const rev = await mapboxReverseGeocode(-7.2916, 112.8012, 'pk.test-token');
    expect(rev?.area).toBe('Keputih, Sukolilo, Surabaya');
    expect(rev?.tokens).toContain('keputih');
    expect(rev?.tokens).toContain('surabaya');
  });

  it('menyaring hasil tempat makan Mapbox maksimal 15 km dan mengurutkan dari terdekat', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            features: [
              {
                geometry: { coordinates: [112.8015, -7.2914] }, // ~0.04 km
                properties: {
                  mapbox_id: 'poi-1',
                  name: 'Warung Mbak Lis',
                  full_address: 'Jl. Keputih Tegal, Surabaya',
                  poi_category: ['restaurant'],
                  poi_category_ids: ['restaurant'],
                },
              },
              {
                geometry: { coordinates: [112.0, -6.9] }, // jauh > 90 km (harus dibuang)
                properties: {
                  mapbox_id: 'poi-far',
                  name: 'Resto Luar Kota',
                  full_address: 'Tuban, Jawa Timur',
                },
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            features: [
              {
                geometry: { coordinates: [112.806, -7.295] }, // ~0.6 km
                properties: {
                  mapbox_id: 'poi-2',
                  name: 'Warkop Cak Ron',
                  full_address: 'Keputih, Surabaya',
                  poi_category: ['cafe'],
                },
              },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const results = await mapboxSearchNearbyFood({
      lat: -7.2916,
      lng: 112.8012,
      foodType: 'all',
      maxRadiusKm: 15,
      token: 'pk.test-token',
    });

    expect(results).toHaveLength(2);
    expect(results[0].name).toBe('Warung Mbak Lis');
    expect(results[1].name).toBe('Warkop Cak Ron');
    expect(results.every((p) => p.distanceKm <= 15)).toBe(true);
  });

  it('GET /api/food/nearby menggunakan Mapbox sebagai sumber utama saat MAPBOX_ACCESS_TOKEN tersedia', async () => {
    vi.stubEnv('MAPBOX_ACCESS_TOKEN', 'pk.test-token');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/search/geocode/v6/forward')) {
        return new Response(
          JSON.stringify({
            features: [
              {
                geometry: { coordinates: [112.799774, -7.29037] },
                properties: {
                  name: 'Keputih',
                  context: { neighborhood: { name: 'Keputih' }, locality: { name: 'Sukolilo' }, place: { name: 'Surabaya' } },
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [112.8013, -7.2911] },
              properties: {
                mapbox_id: 'djayaraya',
                name: 'Nasi Goreng Djayaraya',
                full_address: 'Jl. Keputih Tegal No.23, Surabaya',
                poi_category: ['restaurant'],
              },
            },
          ],
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await nearbyGet(
      new Request('http://localhost/api/food/nearby?query=Keputih%2C+Surabaya&foodType=all')
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.source).toBe('mapbox');
    expect(json.resolvedArea).toContain('Keputih');
    expect(json.places.length).toBeGreaterThan(0);
    expect(json.places[0].name).toBe('Nasi Goreng Djayaraya');
  });
});
