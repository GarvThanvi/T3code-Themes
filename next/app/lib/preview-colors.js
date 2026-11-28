import { resolveThemeColors, themeColorToHex } from './t3-palette.mjs';

/** The full set of color roles T3 Code would paint for this theme and appearance, as hex. */
export function previewColors(config, mode) {
  const colors = resolveThemeColors(config, mode);
  return Object.fromEntries(Object.entries(colors).map(([role, value]) => [role, themeColorToHex(value) || value]));
}
