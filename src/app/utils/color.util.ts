/**
 * Returns '#1a1a1a' (dark) or '#ffffff' (light) depending on the
 * perceived luminance of the hex background colour.
 * Returns null when no colour is set so CSS variable fallbacks apply.
 */
export function textColorForBg(hex: string): string | null {
  if (!hex) return null;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Perceived luminance (ITU-R BT.601)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
}
