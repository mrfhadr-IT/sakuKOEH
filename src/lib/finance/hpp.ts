/**
 * Kalkulasi Harga Pokok Produksi (HPP) untuk UMKM.
 * 
 * HPP = Σ(bahan_baku × harga_per_unit) + biaya_produksi_per_unit
 * Harga Jual Minimal = HPP / (1 - margin/100)
 * Harga Jual Disarankan = HPP × (1 + margin/100) [markup method]
 */

export interface MaterialInput {
  name: string;
  quantity: number;      // jumlah bahan yang dipakai (dalam satuan unit bahan)
  unitPrice: number;     // harga per unit bahan (Rupiah)
}

export interface HppResult {
  materialsCost: number;    // Total biaya bahan baku
  productionCost: number;   // Biaya produksi tambahan (kemasan, gas, dll.)
  hpp: number;              // HPP per unit = materialsCost + productionCost
  suggestedPriceMarkup: number;  // HPP × (1 + margin%)  — metode markup
  suggestedPriceMargin: number;  // HPP / (1 - margin%)  — metode margin
  profitPerUnit: number;    // Jika selling_price diberikan: selisih harga jual – HPP
}

export function hitungHpp(
  materials: MaterialInput[],
  productionCost: number,
  targetMarginPct: number,
  sellingPrice?: number,
): HppResult {
  const materialsCost = materials.reduce(
    (sum, m) => sum + Math.round(m.quantity * m.unitPrice),
    0,
  );
  const hpp = materialsCost + Math.round(productionCost);
  const marginFactor = Math.max(0, Math.min(99, targetMarginPct)) / 100;

  const suggestedPriceMarkup = Math.ceil(hpp * (1 + marginFactor));
  const suggestedPriceMargin = marginFactor < 1
    ? Math.ceil(hpp / (1 - marginFactor))
    : 0;

  const profitPerUnit = sellingPrice != null ? sellingPrice - hpp : 0;

  return {
    materialsCost,
    productionCost: Math.round(productionCost),
    hpp,
    suggestedPriceMarkup,
    suggestedPriceMargin,
    profitPerUnit,
  };
}

/**
 * Menghitung Break Even Point (BEP) dalam unit.
 * 
 * BEP (unit) = Biaya Tetap / (Harga Jual – HPP per unit)
 * BEP (Rupiah) = BEP unit × Harga Jual
 */
export interface BepResult {
  bepUnit: number;
  bepRupiah: number;
  contributionMarginPerUnit: number;
  contributionMarginRatio: number;
}

export function hitungBep(
  fixedCostPerMonth: number,
  hpp: number,
  sellingPrice: number,
): BepResult {
  if (sellingPrice <= hpp) {
    return { bepUnit: Infinity, bepRupiah: Infinity, contributionMarginPerUnit: 0, contributionMarginRatio: 0 };
  }
  const contributionMarginPerUnit = sellingPrice - hpp;
  const contributionMarginRatio = contributionMarginPerUnit / sellingPrice;
  const bepUnit = Math.ceil(fixedCostPerMonth / contributionMarginPerUnit);
  const bepRupiah = bepUnit * sellingPrice;
  return { bepUnit, bepRupiah, contributionMarginPerUnit, contributionMarginRatio };
}
