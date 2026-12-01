/** ISO 3166-1 alpha-2 regions in the EEA, UK, and Switzerland where ad measurement defaults off until enabled. */
export const EEA_UK_CH_REGIONS: ReadonlySet<string> = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
  'GB', 'CH',
]);

export function isEeaRegion(regionCode?: string | null): boolean {
  if (!regionCode) return false;
  return EEA_UK_CH_REGIONS.has(regionCode.trim().toUpperCase());
}

/**
 * Explicit user preference always wins. When unset (`null`), Meta ad-install
 * measurement defaults to off in the EEA/UK/CH and on elsewhere.
 */
export function resolveAdMeasurementEnabled(
  preference: boolean | null,
  regionCode?: string | null,
): boolean {
  if (typeof preference === 'boolean') return preference;
  return !isEeaRegion(regionCode);
}
