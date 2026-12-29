import { tokens } from "../lib/tokens.js";

export const defaults = {
  accent: tokens.color.signal.light,
  radius: tokens.radius.card.value,
  gap: tokens.space.betweenCards.value,
  edge: tokens.space.edge.value,
};

export function hexColor(value) {
  return typeof value === "string" && /^#?[0-9a-f]{6}$/i.test(value)
    ? "#" + value.slice(-6).toUpperCase() : null;
}

// Storage is shared with the demos. Accept only the four controls the lab can edit.
export function settings(input) {
  const result = { ...defaults, accent: hexColor(input?.accent) ?? defaults.accent };
  for (const [key, min, max] of [["radius", 0, 40], ["gap", 4, 20], ["edge", 12, 28]]) {
    const value = input?.[key];
    if (Number.isInteger(value) && value >= min && value <= max) result[key] = value;
  }
  return result;
}

const channels = (color) => color.slice(1).match(/../g).map((part) => parseInt(part, 16));

function luminance(color) {
  const [r, g, b] = channels(color).map((n) => {
    const s = n / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const left = luminance(a) + 0.05, right = luminance(b) + 0.05;
  return Math.max(left, right) / Math.min(left, right);
}

// Find the smallest adjustment towards black or white passing every surface.
// Check the quantized sRGB value that will actually reach the exported file.
function fit(accent, surfaces, ratio, target) {
  const rgb = channels(accent);
  const passes = (color) => surfaces.every((surface) => contrast(color, surface) >= ratio);
  if (passes(accent)) return accent;
  const blend = (step) => "#" + rgb.map((c) =>
    Math.round(c + (target - c) * step / 255).toString(16).padStart(2, "0")).join("").toUpperCase();
  let low = 0, high = 255;
  while (low + 1 < high) {
    const mid = Math.floor((high + low) / 2);
    if (passes(blend(mid))) high = mid;
    else low = mid;
  }
  return blend(high);
}

export function makeTheme(input) {
  const { accent, radius, gap, edge } = settings(input);
  const theme = structuredClone(tokens);
  theme.radius.card.value = radius;
  theme.radius.inner.value = Math.min(tokens.radius.inner.value, radius);
  theme.space.betweenCards.value = gap;
  theme.space.edge.value = edge;
  if (accent === defaults.accent) return theme;

  const { signal, signalText, onSignal, page, card, control, text } = theme.color;
  signal.description = "Accent fill for a dot, tile or active mode.";
  signalText.description = "Accent for small text on neutral surfaces.";
  onSignal.description = "Foreground on the accent fill.";
  for (const mode of ["light", "dark"]) {
    const surfaces = [page[mode], card[mode]];
    const target = mode === "light" ? 0 : 255;
    // A “now” dot sits next to lit dots as well as against the card.
    const fill = fit(accent, surfaces, 3, target);
    signal[mode] = fit(fill, [text[mode]], 3, 255 - target);
    signalText[mode] = fit(accent, [...surfaces, control[mode]], 4.5, target);
    const black = "#000000", white = "#FFFFFF";
    onSignal[mode] = contrast(signal[mode], black) > contrast(signal[mode], white) ? black : white;
  }
  return theme;
}
