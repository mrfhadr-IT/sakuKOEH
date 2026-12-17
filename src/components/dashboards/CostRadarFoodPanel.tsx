'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '@/lib/finance/format';
import {
  calculateFoodBudgetContext,
  recommendRecipes,
  type RecipeRecommendation,
} from '@/lib/finance/food-advisor';
import type { NearbyPlaceItem } from '@/app/api/food/nearby/route';
import type { FoodierateMenuItem } from '@/app/api/food/foodierate/route';
import type { MenumakanItem } from '@/app/api/food/menumakan/route';

type CombinedMenuItem = (FoodierateMenuItem & { source?: string; nearbyOutlet?: string; distanceKm?: number; mapsUrl?: string }) | MenumakanItem;
import {
  Utensils,
  MapPin,
  Clock,
  ChevronDown,
  ChevronUp,
  Search,
  Navigation,
  ExternalLink,
  Loader2,
  AlertCircle,
  Star,
  Tag,
} from 'lucide-react';

interface CostRadarFoodPanelProps {
  dailyLimit: number;
  spentToday: number;
}

export default function CostRadarFoodPanel({
  dailyLimit,
  spentToday,
}: CostRadarFoodPanelProps) {
  const [activeTab, setActiveTab] = useState<'resep' | 'tempat' | 'foodierate'>('resep');

  // ── State Tab 1: Resep ──
  const [sortRecipe, setSortRecipe] = useState<'cheapest' | 'fastest'>('cheapest');
  const [healthyOnly, setHealthyOnly] = useState(false);
  const [simpleOnly, setSimpleOnly] = useState(false);
  const [servings, setServings] = useState(1);
  const [expandedRecipeId, setExpandedRecipeId] = useState<string | null>(null);

  // Muat & simpan preferensi makanan pengguna
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem('sakukita.food.preferences');
        if (saved) {
          const p = JSON.parse(saved);
          if (typeof p.healthyOnly === 'boolean') setHealthyOnly(p.healthyOnly);
          if (typeof p.simpleOnly === 'boolean') setSimpleOnly(p.simpleOnly);
          if (typeof p.servings === 'number') setServings(p.servings);
        }
      } catch { /* ignore */ }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'sakukita.food.preferences',
        JSON.stringify({ healthyOnly, simpleOnly, servings })
      );
    } catch { /* ignore */ }
  }, [healthyOnly, simpleOnly, servings]);

  const budgetCtx = useMemo(
    () => calculateFoodBudgetContext(dailyLimit, spentToday),
    [dailyLimit, spentToday]
  );

  const recipes: RecipeRecommendation[] = useMemo(
    () =>
      recommendRecipes(budgetCtx, {
        sortBy: sortRecipe,
        healthyOnly,
        simpleOnly,
        servings,
      }),
    [budgetCtx, sortRecipe, healthyOnly, simpleOnly, servings]
  );

  // ── State Tab 2: Tempat Makan Sekitar ──
  const [manualQuery, setManualQuery] = useState('');
  const [foodType, setFoodType] = useState('all');
  const [sortPlace, setSortPlace] = useState('nearest');
  const [budgetOnly, setBudgetOnly] = useState(false);
  const [menuKeyword, setMenuKeyword] = useState('');
  const [menuMatchedCount, setMenuMatchedCount] = useState(0);
  const [places, setPlaces] = useState<NearbyPlaceItem[]>([]);
  const [resolvedArea, setResolvedArea] = useState<string | null>(null);
  const [placeSource, setPlaceSource] = useState<string | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [geoDenied, setGeoDenied] = useState(false);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number } | null>(null);

  // ── State Tab 3: Menu & Harga (MenuMakan.id + Foodierate) ──
  const [frSource, setFrSource] = useState<'all' | 'menumakan' | 'foodierate'>('all');
  const [frCategory, setFrCategory] = useState('all');
  const [frQuery, setFrQuery] = useState('');
  const [frArea, setFrArea] = useState('');
  const [frBudgetOnly, setFrBudgetOnly] = useState(true);
  const [frItems, setFrItems] = useState<CombinedMenuItem[]>([]);
  const [frResolvedArea, setFrResolvedArea] = useState<string | null>(null);
  const [frMatchedCount, setFrMatchedCount] = useState(0);
  const [frLoading, setFrLoading] = useState(false);
  const [frError, setFrError] = useState<string | null>(null);

  const fetchFoodierate = async (
    cat = frCategory,
    q = frQuery,
    bOnly = frBudgetOnly,
    loc?: { lat?: number; lng?: number; area?: string },
    sourceMode = frSource
  ) => {
    setFrLoading(true);
    setFrError(null);
    try {
      const qs = new URLSearchParams({
        category: cat,
        q,
        maxBudget: String(budgetCtx.remainingToday),
        budgetOnly: String(bOnly),
      });
      const areaToUse = loc?.area !== undefined ? loc.area : frArea.trim() || manualQuery.trim();
      if (loc?.lat !== undefined && loc?.lng !== undefined) {
        qs.set('lat', String(loc.lat));
        qs.set('lng', String(loc.lng));
      } else if (areaToUse) {
        qs.set('area', areaToUse);
      } else if (lastCoords) {
        qs.set('lat', String(lastCoords.lat));
        qs.set('lng', String(lastCoords.lng));
      }

      const wantMm = sourceMode === 'all' || sourceMode === 'menumakan';
      const wantFr = sourceMode === 'all' || sourceMode === 'foodierate';

      const [mmRes, frRes] = await Promise.all([
        wantMm ? fetch(`/api/food/menumakan?${qs.toString()}`).then((r) => r.json()).catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
        wantFr ? fetch(`/api/food/foodierate?${qs.toString()}`).then((r) => r.json()).catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
      ]);

      const mmItems: CombinedMenuItem[] = Array.isArray(mmRes.items) ? mmRes.items : [];
      const frList: CombinedMenuItem[] = Array.isArray(frRes.items)
        ? frRes.items.map((x: FoodierateMenuItem) => ({ ...x, source: 'foodierate.com' }))
        : [];

      const combined = [...mmItems, ...frList].sort((a, b) => {
        const aLoc = a.locationMatched ? 1 : 0;
        const bLoc = b.locationMatched ? 1 : 0;
        if (bLoc !== aLoc) return bLoc - aLoc;
        const aDist = 'distanceKm' in a && typeof a.distanceKm === 'number' ? a.distanceKm : 999;
        const bDist = 'distanceKm' in b && typeof b.distanceKm === 'number' ? b.distanceKm : 999;
        if (aDist !== bDist) return aDist - bDist;
        return a.priceNum - b.priceNum;
      });

      setFrItems(combined.slice(0, 20));
      setFrResolvedArea(mmRes.resolvedArea || frRes.resolvedArea || null);
      setFrMatchedCount(
        Number(mmRes.locationMatchedCount || 0) + Number(frRes.locationMatchedCount || 0)
      );
      if (combined.length === 0 && (mmRes.error || frRes.error)) {
        setFrError(mmRes.error || frRes.error);
      }
    } catch {
      setFrError('Tidak dapat terhubung ke layanan menu & harga.');
      setFrItems([]);
    } finally {
      setFrLoading(false);
    }
  };

  const handleUseLocationForMenu = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoDenied(true);
      setFrError('Browser tidak mendukung geolokasi. Ketik nama kota/area Anda di kolom lokasi.');
      return;
    }
    setFrLoading(true);
    setFrError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLastCoords(coords);
        setGeoDenied(false);
        setFrArea('');
        fetchFoodierate(frCategory, frQuery, frBudgetOnly, { lat: coords.lat, lng: coords.lng, area: '' });
      },
      () => {
        setFrLoading(false);
        setGeoDenied(true);
        setFrError('Izin lokasi ditolak. Masukkan nama kota/area Anda di kolom area di bawah.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const fetchNearby = async (params: { lat?: number; lng?: number; query?: string; menuQuery?: string }) => {
    setLoadingPlaces(true);
    setPlaceError(null);
    const activeMenu = params.menuQuery !== undefined ? params.menuQuery : menuKeyword;
    try {
      const qs = new URLSearchParams();
      if (params.lat !== undefined && params.lng !== undefined) {
        qs.set('lat', String(params.lat));
        qs.set('lng', String(params.lng));
      } else if (params.query) {
        qs.set('query', params.query);
      }
      if (activeMenu.trim()) {
        qs.set('menuQuery', activeMenu.trim());
      }
      qs.set('maxBudget', String(budgetCtx.recommendedMaxPerMeal || budgetCtx.remainingToday));
      qs.set('foodType', foodType);
      qs.set('sortBy', sortPlace);
      qs.set('budgetOnly', String(budgetOnly));

      const res = await fetch(`/api/food/nearby?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setPlaceError(json.error || 'Gagal mencari tempat makan.');
        setPlaces([]);
      } else {
        setPlaces(Array.isArray(json.places) ? json.places : []);
        setResolvedArea(json.resolvedArea || null);
        setPlaceSource(json.source || null);
        setMenuMatchedCount(Number(json.menuMatchedCount || 0));
        if (json.message && (!json.places || json.places.length === 0)) {
          setPlaceError(json.message);
        }
      }
    } catch {
      setPlaceError('Tidak dapat terhubung ke layanan lokasi. Periksa koneksi internet Anda.');
      setPlaces([]);
    } finally {
      setLoadingPlaces(false);
    }
  };

  const extractShortMenuName = (rawTitle: string): string => {
    const cleaned = rawTitle
      .replace(/\b(per\s+\d+\s+pcs|level\s+[\d\-]+|single|double|jumbo|reguler|regular)\b/gi, '')
      .replace(/[()\/\-–,]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const words = cleaned.split(' ').filter(Boolean);
    return words.slice(0, 2).join(' ') || rawTitle;
  };

  const handleFindMenuNearby = (rawTitle: string) => {
    const dish = extractShortMenuName(rawTitle);
    setMenuKeyword(dish);
    setActiveTab('tempat');

    const areaText = frArea.trim() || manualQuery.trim();
    if (lastCoords) {
      fetchNearby({ lat: lastCoords.lat, lng: lastCoords.lng, menuQuery: dish });
      return;
    }
    if (areaText) {
      setManualQuery(areaText);
      fetchNearby({ query: areaText, menuQuery: dish });
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setLoadingPlaces(true);
      setPlaceError(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLastCoords(coords);
          setGeoDenied(false);
          fetchNearby({ lat: coords.lat, lng: coords.lng, menuQuery: dish });
        },
        () => {
          setLoadingPlaces(false);
          setGeoDenied(true);
          setPlaceError(`Izin lokasi ditolak. Ketik kota/area Anda untuk mencari "${dish}" di sekitar Anda.`);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  };

  const handleUseGeolocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoDenied(true);
      setPlaceError('Browser tidak mendukung geolokasi. Silakan ketik nama lokasi secara manual.');
      return;
    }
    // Clear stale results before fetching new location
    setPlaces([]);
    setResolvedArea(null);
    setPlaceSource(null);
    setMenuMatchedCount(0);
    setLoadingPlaces(true);
    setPlaceError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLastCoords(coords);
        setGeoDenied(false);
        fetchNearby(coords);
      },
      () => {
        setLoadingPlaces(false);
        setGeoDenied(true);
        setPlaceError('Izin lokasi ditolak. Masukkan nama kota/area Anda di kolom pencarian manual.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    // Clear stale results from previous location before fetching new one
    setPlaces([]);
    setResolvedArea(null);
    setPlaceSource(null);
    setMenuMatchedCount(0);
    setLastCoords(null);
    fetchNearby({ query: manualQuery.trim() });
  };

  return (
    <div className="space-y-4">
      {/* Banner Anggaran Makanan Dinamis */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-50 via-violet-50/60 to-blue-50/70 border border-indigo-200/80 p-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider">
            Rekomendasi Makanan Hemat
          </span>
          <span className="text-xs font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-full border border-indigo-200 tabular-nums">
            Sisa Harian: {formatRupiah(budgetCtx.remainingToday)}
          </span>
        </div>
        <p className="text-xs text-slate-700">{budgetCtx.statusMessage}</p>
        <p className="text-[11px] text-indigo-700 font-medium tabular-nums">
          Batas harian: {formatRupiah(budgetCtx.dailyLimit)} • Pengeluaran hari ini: {formatRupiah(budgetCtx.spentToday)}
        </p>
      </div>

      {/* 3 Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 bg-slate-100 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('resep')}
          className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
            activeTab === 'resep'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <Utensils className="w-4 h-4" aria-hidden="true" />
          <span>Resep Hemat</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tempat')}
          className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
            activeTab === 'tempat'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <MapPin className="w-4 h-4" aria-hidden="true" />
          <span>Tempat Sekitar</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('foodierate');
            if (frItems.length === 0 && !frLoading) fetchFoodierate();
          }}
          className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
            activeTab === 'foodierate'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <Tag className="w-4 h-4" aria-hidden="true" />
          <span>Menu &amp; Harga</span>
        </button>
      </div>

      {/* TAB 1: REKOMENDASI RESEP */}
      {activeTab === 'resep' && (
        <div className="space-y-3">
          {/* Filter Resep */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={sortRecipe}
              onChange={(e) => setSortRecipe(e.target.value as 'cheapest' | 'fastest')}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg font-medium"
            >
              <option value="cheapest">Budget Terendah</option>
              <option value="fastest">Waktu Memasak Tercepat</option>
            </select>

            <select
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg font-medium"
            >
              <option value={1}>1 Porsi</option>
              <option value={2}>2 Porsi</option>
              <option value={3}>3 Porsi</option>
              <option value={4}>4 Porsi</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={healthyOnly}
                onChange={(e) => setHealthyOnly(e.target.checked)}
                className="accent-indigo-600"
              />
              <span>Makanan Sehat</span>
            </label>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simpleOnly}
                onChange={(e) => setSimpleOnly(e.target.checked)}
                className="accent-indigo-600"
              />
              <span>Bahan Sederhana</span>
            </label>
          </div>

          {recipes.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-gray-200">
              Tidak ada resep yang cocok dengan kombinasi filter Anda. Coba nonaktifkan salah satu filter.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {recipes.map((r) => {
                const isExpanded = expandedRecipeId === r.id;
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-gray-200 bg-white p-3.5 space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center text-2xl flex-shrink-0">
                          {r.emoji}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-gray-900">{r.name}</h4>
                          <p className="text-xs font-semibold text-indigo-700">
                            Estimasi: {formatRupiah(r.totalEstimatedMin)}–{formatRupiah(r.totalEstimatedMax)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] text-gray-600">
                      <span className="inline-flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded-md">
                        <Clock className="w-3 h-3" /> {r.cookMinutes} menit
                      </span>
                      <span className="bg-gray-100 px-2 py-0.5 rounded-md">{r.servings} porsi</span>
                      <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md font-medium">
                        Est. sisa: {formatRupiah(r.estimatedRemainingAfter)}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600">{r.reason}</p>

                    <button
                      type="button"
                      onClick={() => setExpandedRecipeId(isExpanded ? null : r.id)}
                      className="w-full py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1"
                    >
                      {isExpanded ? (
                        <>
                          Tutup Bahan & Cara Masak <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Lihat Bahan & Cara Masak <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>

                    {isExpanded && (
                      <div className="pt-2 border-t border-gray-100 space-y-2 text-xs text-gray-700">
                        <div>
                          <p className="font-bold text-gray-900 mb-1">Bahan ({r.servings} porsi):</p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {r.ingredients.map((ing, idx) => (
                              <li key={idx}>
                                {ing.item} — <span className="text-gray-500">{ing.qty}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 mb-1">Cara Memasak:</p>
                          <ol className="list-decimal pl-4 space-y-0.5">
                            {r.steps.map((st, idx) => (
                              <li key={idx}>{st}</li>
                            ))}
                          </ol>
                        </div>
                        <p className="text-[10px] text-gray-400 italic">{r.isEstimateDisclaimer}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEMPAT MAKAN SEKITAR */}
      {activeTab === 'tempat' && (
        <div className="space-y-3">
          {/* Pencarian Lokasi */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleUseGeolocation}
              disabled={loadingPlaces}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold rounded-xl flex-shrink-0 disabled:opacity-50 shadow-sm active:scale-[0.98]"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              Gunakan Lokasi Saya
            </button>

            <form onSubmit={handleManualSearch} className="flex-1 flex gap-1.5">
              <input
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder={geoDenied ? 'Ketik kota/area Anda (mis. Depok / Bandung)...' : 'Atau cari lokasi manual (mis. Sleman)...'}
                className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
              <button
                type="submit"
                disabled={loadingPlaces}
                className="min-h-[44px] px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1 flex-shrink-0"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" /> Cari
              </button>
            </form>
          </div>

          {/* Filter Tempat Makan */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={sortPlace}
              onChange={(e) => {
                setSortPlace(e.target.value);
                if (lastCoords) fetchNearby(lastCoords);
                else if (manualQuery.trim()) fetchNearby({ query: manualQuery.trim() });
              }}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg font-medium"
            >
              <option value="nearest">Terdekat</option>
              <option value="budget_fit">Sesuai Budget</option>
              <option value="cheapest">Termurah</option>
              <option value="rating">Rating Tertinggi</option>
            </select>

            <select
              value={foodType}
              onChange={(e) => {
                setFoodType(e.target.value);
                if (lastCoords) fetchNearby(lastCoords);
                else if (manualQuery.trim()) fetchNearby({ query: manualQuery.trim() });
              }}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg font-medium"
            >
              <option value="all">Semua Jenis</option>
              <option value="warung">Warung / Nasi</option>
              <option value="cafe">Kafe / Kopi</option>
              <option value="fast_food">Cepat Saji</option>
              <option value="restaurant">Restoran</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={budgetOnly}
                onChange={(e) => setBudgetOnly(e.target.checked)}
                className="accent-indigo-600"
              />
              <span>Sesuai Budget Saja</span>
            </label>
          </div>

          {/* Banner Filter Menu Aktif dari Tab Menu & Harga */}
          {menuKeyword && (
            <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                Filter Menu: <strong>{menuKeyword}</strong>{' '}
                {!loadingPlaces && places.length > 0 && (
                  <span className="text-[11px] text-indigo-700">
                    ({menuMatchedCount > 0 ? `${menuMatchedCount} tempat cocok ditemukan` : 'belum ada nama tempat spesifik di peta, menampilkan tempat makan terdekat'})
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMenuKeyword('');
                  if (lastCoords) fetchNearby({ ...lastCoords, menuQuery: '' });
                  else if (manualQuery.trim()) fetchNearby({ query: manualQuery.trim(), menuQuery: '' });
                }}
                className="text-[11px] font-bold text-indigo-700 hover:underline"
              >
                × Hapus filter menu
              </button>
            </div>
          )}

          {/* Loading State */}
          {loadingPlaces && (
            <div className="p-6 text-center text-xs text-indigo-700 bg-indigo-50 rounded-xl flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Mencari tempat makan nyata di sekitar lokasi Anda...
            </div>
          )}

          {/* Error State */}
          {!loadingPlaces && placeError && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{placeError}</span>
            </div>
          )}

          {/* Empty State sebelum pencarian */}
          {!loadingPlaces && !placeError && places.length === 0 && (
            <div className="p-6 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-gray-200">
              Klik <strong>Gunakan Lokasi Saya</strong> atau masukkan nama area untuk mencari tempat makan terdekat.
            </div>
          )}

          {/* Hasil Tempat Makan */}
          {!loadingPlaces && places.length > 0 && (
            <div className="space-y-2.5">
              {resolvedArea && (
                <div className="text-[11px] text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Lokasi terdeteksi: <strong>{resolvedArea}</strong> (Sumber: {placeSource === 'mapbox' ? 'Mapbox' : placeSource === 'google-places' ? 'Google Places API' : 'OpenStreetMap'})
                  </span>
                  <span className="text-[10px] text-gray-500">
                    Jika meleset (VPN/PC), ketik kecamatan/kota Anda di kolom cari.
                  </span>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                {places.map((p) => (
                  <div key={p.id} className="rounded-xl border border-gray-200 bg-white p-3.5 space-y-2 shadow-sm">
                    {p.photoUrl && (
                      <img
                        src={p.photoUrl}
                        alt={p.name}
                        className="w-full h-32 object-cover rounded-lg"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-sm font-bold text-gray-900">{p.name}</h4>
                          {p.menuMatched && (
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">
                              Cocok Menu
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500">{p.address}</p>
                      </div>
                      <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md flex-shrink-0">
                        {p.distanceKm} km
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {p.rating !== null ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {p.rating} ({p.userRatingsTotal ?? 0})
                        </span>
                      ) : (
                        <span className="text-gray-400 bg-gray-50 px-2 py-0.5 rounded-md">
                          Rating belum tersedia
                        </span>
                      )}

                      {p.isOpenNow !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold ${
                            p.isOpenNow ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {p.isOpenNow ? 'Buka Sekarang' : 'Tutup'}
                        </span>
                      )}
                      {p.openingHoursText && (
                        <span className="text-gray-500 bg-gray-50 px-2 py-0.5 rounded-md">
                          Jam: {p.openingHoursText}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-gray-600">
                      <strong>Harga:</strong> {p.priceEstimateLabel}
                    </p>
                    <p className="text-xs text-gray-700">{p.reason}</p>

                    <a
                      href={p.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg"
                    >
                      Lihat di Google Maps <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MENU & HARGA FOODIERATE */}
      {activeTab === 'foodierate' && (
        <div className="space-y-3">
          {/* Bar Lokasi Sekitar untuk Menu */}
          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <button
              type="button"
              onClick={handleUseLocationForMenu}
              disabled={frLoading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex-shrink-0 disabled:opacity-50"
            >
              <Navigation className="w-3.5 h-3.5" />
              Gunakan Lokasi Saya
            </button>
            <input
              type="text"
              value={frArea}
              onChange={(e) => setFrArea(e.target.value)}
              placeholder="Atau ketik kota/area Anda (mis. Jakarta Selatan, Bandung)..."
              className="flex-1 min-w-0 px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchFoodierate(frCategory, frQuery, frBudgetOnly);
            }}
            className="flex flex-wrap gap-2 text-xs"
          >
            <select
              value={frSource}
              onChange={(e) => {
                const nextSrc = e.target.value as 'all' | 'menumakan' | 'foodierate';
                setFrSource(nextSrc);
                fetchFoodierate(frCategory, frQuery, frBudgetOnly, undefined, nextSrc);
              }}
              className="px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
            >
              <option value="all">Semua (MenuMakan + Foodierate)</option>
              <option value="menumakan">MenuMakan.id</option>
              <option value="foodierate">Foodierate.com</option>
            </select>

            <select
              value={frCategory}
              onChange={(e) => {
                setFrCategory(e.target.value);
                fetchFoodierate(e.target.value, frQuery, frBudgetOnly);
              }}
              className="px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            >
              <option value="all">Populer (Bakmi, Indomie, Sate)</option>
              <option value="bakmi-mie">Bakmi & Mie</option>
              <option value="indomie">Indomie</option>
              <option value="sate">Sate</option>
              <option value="bebek">Bebek</option>
              <option value="steak">Steak</option>
              <option value="lontong-cap-gomeh">Lontong</option>
            </select>

            <input
              type="text"
              value={frQuery}
              onChange={(e) => setFrQuery(e.target.value)}
              placeholder="Cari menu / resto..."
              className="flex-1 min-w-[140px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
            />

            <label className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={frBudgetOnly}
                onChange={(e) => {
                  setFrBudgetOnly(e.target.checked);
                  fetchFoodierate(frCategory, frQuery, e.target.checked);
                }}
                className="accent-indigo-600"
              />
              <span>≤ Sisa Harian</span>
            </label>

            <button
              type="submit"
              disabled={frLoading}
              className="px-3.5 py-2 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl"
            >
              Cari Menu
            </button>
          </form>

          {!frLoading && frResolvedArea && (
            <div className="px-3 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-900 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
              {frMatchedCount > 0 ? (
                <span>
                  Memprioritaskan <strong>{frMatchedCount} menu</strong> di sekitar{' '}
                  <strong>{frResolvedArea}</strong>.
                </span>
              ) : (
                <span>
                  Belum ada outlet Foodierate khusus di <strong>{frResolvedArea}</strong> — menampilkan menu hemat terpopuler.
                </span>
              )}
            </div>
          )}

          {frLoading && (
            <div className="p-6 text-center text-xs text-indigo-700 bg-indigo-50 rounded-xl flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Mengambil data menu & harga aktual dari Foodierate...
            </div>
          )}

          {!frLoading && frError && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {frError}
            </div>
          )}

          {!frLoading && !frError && frItems.length === 0 && (
            <div className="p-6 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-gray-200">
              Tidak ada menu ditemukan untuk filter ini. Coba matikan centang &ldquo;≤ Sisa Harian&rdquo; atau pilih kategori lain.
            </div>
          )}

          {!frLoading && frItems.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-3">
              {frItems.map((item) => {
                const remAfter = Math.max(0, budgetCtx.remainingToday - item.priceNum);
                const srcLabel = item.source === 'menumakan.id' ? 'MenuMakan.id' : 'Foodierate';
                const distKm = 'distanceKm' in item ? item.distanceKm : undefined;
                const nearbyOutlet = 'nearbyOutlet' in item ? item.nearbyOutlet : undefined;
                const mapsUrl = 'mapsUrl' in item ? item.mapsUrl : undefined;

                return (
                  <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-3 flex gap-3 shadow-sm">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-1.5">
                          <h4 className="text-xs font-bold text-gray-900 truncate">{item.title}</h4>
                          {item.locationMatched && (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded flex-shrink-0">
                              {distKm !== undefined ? `${distKm} km` : 'Sekitar Anda'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 truncate">
                          {nearbyOutlet || item.restaurant}
                        </p>
                        <p className="text-sm font-extrabold text-indigo-700 mt-0.5">{item.priceText}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5">
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          Sisa: {formatRupiah(remAfter)}
                        </span>
                        <div className="flex items-center gap-2">
                          {mapsUrl ? (
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-2 py-1 rounded-md inline-flex items-center gap-1"
                            >
                              <MapPin className="w-3 h-3" /> Maps
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleFindMenuNearby(item.title)}
                              className="text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-1 rounded-md inline-flex items-center gap-1"
                            >
                              <MapPin className="w-3 h-3" /> Cari di Sekitar
                            </button>
                          )}
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-bold text-indigo-700 hover:underline inline-flex items-center gap-0.5"
                          >
                            {srcLabel} <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
