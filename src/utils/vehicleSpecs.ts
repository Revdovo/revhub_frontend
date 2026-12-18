import type { AppLanguage, CategoryType, SpecMmOption, SpecWeightOption, VehicleSpecs } from '../types';

export interface NumericSpecValue {
  label: string;
  numeric: number;
  min: number;
  max: number;
}

export interface VerifiedSpecSource {
  name?: string;
  url?: string;
  checkedAt?: string;
}

const CATEGORY_LABELS: Record<CategoryType, { vi: string; en: string }> = {
  SCOOTER: { vi: 'Xe tay ga', en: 'Scooter' },
  UNDERBONE: { vi: 'Xe số', en: 'Underbone' },
  MANUAL: { vi: 'Côn tay', en: 'Manual clutch' },
  ELECTRIC: { vi: 'Xe điện', en: 'Electric' },
};

/** Returns a localized category label with optional English override from DB metadata. */
export const formatCategoryName = (
  category: CategoryType | string,
  language: AppLanguage,
  categoryEn?: string,
): string => {
  if (language === 'en' && categoryEn?.trim()) {
    return categoryEn.trim();
  }
  const entry = CATEGORY_LABELS[category as CategoryType];
  if (!entry) return category;
  return language === 'en' ? entry.en : entry.vi;
};

interface ParsedOptionEntry {
  variant?: string;
  val: number;
}

const parseOptionEntries = (
  options: Array<SpecWeightOption | SpecMmOption> | undefined,
  key: 'kg' | 'mm',
): ParsedOptionEntry[] => {
  if (!Array.isArray(options) || options.length === 0) return [];
  const entries: ParsedOptionEntry[] = [];
  for (const item of options) {
    if (typeof item === 'number') {
      if (Number.isFinite(item) && item > 0) entries.push({ val: item });
      continue;
    }
    if (item && typeof item === 'object') {
      const raw = (item as { kg?: number; mm?: number })[key];
      if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
        const variant = item.variant?.trim();
        entries.push({ variant: variant || undefined, val: raw });
      }
    }
  }
  return entries;
};

const buildNumericOptionSpec = (
  entries: ParsedOptionEntry[],
  unit: 'kg' | 'mm',
): NumericSpecValue | null => {
  if (entries.length === 0) return null;
  const nums = entries.map((e) => e.val);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const hasVariant = entries.some((e) => Boolean(e.variant));

  const label = hasVariant
    ? entries
        .map((e) => (e.variant ? `${e.variant}: ${e.val} ${unit}` : `${e.val} ${unit}`))
        .join('; ')
    : `${Array.from(new Set(nums)).join(' / ')} ${unit}`;

  return { label, numeric: min, min, max };
};

const isPositiveFinite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Extracts curb/wet/variant/battery weight cleanly from DB specs JSONB. */
export const extractWeightSpec = (
  specs: VehicleSpecs | undefined,
  language: AppLanguage = 'vi',
): NumericSpecValue | null => {
  if (!specs) return null;

  const curbOptions = buildNumericOptionSpec(parseOptionEntries(specs.curbWeightOptionsKg, 'kg'), 'kg');
  if (curbOptions) return curbOptions;

  const scalarWeight = specs.curbWeightKg ?? specs.wetWeightKg;
  if (isPositiveFinite(scalarWeight)) {
    return {
      label: `${scalarWeight} kg`,
      numeric: scalarWeight,
      min: scalarWeight,
      max: scalarWeight,
    };
  }

  const wetOptions = buildNumericOptionSpec(parseOptionEntries(specs.wetWeightOptionsKg, 'kg'), 'kg');
  if (wetOptions) return wetOptions;

  const en = language === 'en';
  const batteryWeights: Array<[string, number]> = [];
  if (isPositiveFinite(specs.bodyWeightWithoutBatteryKg)) {
    batteryWeights.push([en ? 'Without battery' : 'Chưa kèm pin', specs.bodyWeightWithoutBatteryKg]);
  }
  if (isPositiveFinite(specs.bodyWeightWithOneBatteryKg)) {
    batteryWeights.push([en ? '1 battery' : 'Kèm 1 pin', specs.bodyWeightWithOneBatteryKg]);
  }
  if (isPositiveFinite(specs.bodyWeightWithThreeBatteriesKg)) {
    batteryWeights.push([en ? '3 batteries' : 'Kèm 3 pin', specs.bodyWeightWithThreeBatteriesKg]);
  }

  if (batteryWeights.length > 0) {
    const nums = batteryWeights.map(([, v]) => v);
    const min = Math.min(...nums);
    return {
      label: batteryWeights.map(([lbl, v]) => `${lbl}: ${v} kg`).join('; '),
      numeric: min,
      min,
      max: Math.max(...nums),
    };
  }

  return null;
};

/** Extracts seat height (scalar or variant options) in mm. */
export const extractSeatHeightSpec = (specs: VehicleSpecs | undefined): NumericSpecValue | null => {
  if (!specs) return null;
  const options = buildNumericOptionSpec(parseOptionEntries(specs.seatHeightOptionsMm, 'mm'), 'mm');
  if (options) return options;
  if (isPositiveFinite(specs.seatHeightMm)) {
    return {
      label: `${specs.seatHeightMm} mm`,
      numeric: specs.seatHeightMm,
      min: specs.seatHeightMm,
      max: specs.seatHeightMm,
    };
  }
  return null;
};

/** Extracts length × width × height string from scalar or variant dimensions. */
export const extractDimensionsSpec = (specs: VehicleSpecs | undefined): string | null => {
  if (!specs) return null;

  if (Array.isArray(specs.dimensionOptionsMm) && specs.dimensionOptionsMm.length > 0) {
    const valid = specs.dimensionOptionsMm.filter(
      (o) => o && isPositiveFinite(o.lengthMm) && isPositiveFinite(o.widthMm) && isPositiveFinite(o.heightMm),
    );
    if (valid.length > 0) {
      return valid
        .map((o) => `${o.variant?.trim() ? `${o.variant.trim()}: ` : ''}${o.lengthMm} × ${o.widthMm} × ${o.heightMm} mm`)
        .join('; ');
    }
  }

  if (isPositiveFinite(specs.lengthMm) && isPositiveFinite(specs.widthMm)) {
    if (isPositiveFinite(specs.heightMm)) {
      return `${specs.lengthMm} × ${specs.widthMm} × ${specs.heightMm} mm`;
    }
    const heightEntries = parseOptionEntries(specs.heightOptionsMm, 'mm');
    if (heightEntries.length > 0) {
      const hasVariant = heightEntries.some((h) => Boolean(h.variant));
      if (hasVariant) {
        return heightEntries
          .map((h) => `${h.variant ? `${h.variant}: ` : ''}${specs.lengthMm} × ${specs.widthMm} × ${h.val} mm`)
          .join('; ');
      }
      const uniqueHeights = Array.from(new Set(heightEntries.map((h) => h.val)));
      return `${specs.lengthMm} × ${specs.widthMm} × ${uniqueHeights.join(' / ')} mm`;
    }
  }

  return null;
};

/** Extracts wheelbase in mm. */
export const extractWheelbaseSpec = (specs: VehicleSpecs | undefined): NumericSpecValue | null => {
  if (!specs || !isPositiveFinite(specs.wheelbaseMm)) return null;
  return {
    label: `${specs.wheelbaseMm} mm`,
    numeric: specs.wheelbaseMm,
    min: specs.wheelbaseMm,
    max: specs.wheelbaseMm,
  };
};

/** Extracts ground clearance (scalar or variant options) in mm. */
export const extractGroundClearanceSpec = (specs: VehicleSpecs | undefined): NumericSpecValue | null => {
  if (!specs) return null;
  const options = buildNumericOptionSpec(parseOptionEntries(specs.groundClearanceOptionsMm, 'mm'), 'mm');
  if (options) return options;
  if (isPositiveFinite(specs.groundClearanceMm)) {
    return {
      label: `${specs.groundClearanceMm} mm`,
      numeric: specs.groundClearanceMm,
      min: specs.groundClearanceMm,
      max: specs.groundClearanceMm,
    };
  }
  return null;
};

/** Extracts fuel tank capacity in liters for non-electric vehicles. */
export const extractFuelTankSpec = (
  specs: VehicleSpecs | undefined,
  category?: CategoryType | string,
): NumericSpecValue | null => {
  if (!specs || category === 'ELECTRIC') return null;
  if (!isPositiveFinite(specs.fuelTankL)) return null;
  return {
    label: `${specs.fuelTankL} L`,
    numeric: specs.fuelTankL,
    min: specs.fuelTankL,
    max: specs.fuelTankL,
  };
};

/** Extracts verified manufacturer/specification source metadata with safe HTTP(S) URLs only. */
export const extractVerifiedSource = (specs: VehicleSpecs | undefined): VerifiedSpecSource | null => {
  if (!specs) return null;
  const name = specs.sourceName?.trim() || specs.physicalSpecsSourceName?.trim() || undefined;
  const rawUrl = specs.sourceUrl?.trim() || specs.physicalSpecsSourceUrl?.trim() || undefined;
  const url = rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : undefined;
  const checkedAt = specs.specsCheckedAt?.trim() || undefined;
  if (!name && !url && !checkedAt) return null;
  return { name, url, checkedAt };
};
