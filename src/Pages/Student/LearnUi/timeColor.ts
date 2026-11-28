/**
 * Dégradé continu vert → jaune → rouge en fonction de la fraction de temps
 * restant (1 = début de l'exercice, 0 = temps écoulé). Donne une transition
 * de couleur vivante et progressive, pas des paliers figés.
 */
function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function mix(a: readonly [number, number, number], b: readonly [number, number, number], t: number) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)) as [number, number, number];
}

function toHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const GREEN = hexToRgb("#1B7F5C");
const YELLOW = hexToRgb("#E0A526");
const RED = hexToRgb("#D6684F");

export function timeGradientColor(fraction: number) {
  const f = Math.max(0, Math.min(1, fraction));
  if (f > 0.5) return toHex(mix(YELLOW, GREEN, (f - 0.5) * 2));
  return toHex(mix(RED, YELLOW, f * 2));
}

const GREEN_BG = hexToRgb("#E7F2ED");
const YELLOW_BG = hexToRgb("#FDF2D9");
const RED_BG = hexToRgb("#FBE4DE");

export function timeGradientBackground(fraction: number) {
  const f = Math.max(0, Math.min(1, fraction));
  if (f > 0.5) return toHex(mix(YELLOW_BG, GREEN_BG, (f - 0.5) * 2));
  return toHex(mix(RED_BG, YELLOW_BG, f * 2));
}
