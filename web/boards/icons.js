// Static miniatures for the palette. The live views are mounted only on a screen.
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const red = "var(--diode-signal)";
const dot = (x, y, r, color = "currentColor") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="none"/>`;
const clock = repeat(12, (i) => {
  const angle = i * Math.PI / 6;
  return dot(32 + Math.sin(angle) * 19, 24 - Math.cos(angle) * 19, i ? 1.65 : 2.4, i ? "currentColor" : red);
});
const icons = {
  clock: clock + '<path d="M22 18l10 6 8-11" stroke-width="3"/>' + dot(32, 24, 2.4),
  timer: repeat(36, (i) => `<path transform="rotate(${i * 10} 32 24)" d="M32 4v${i % 3 ? 3 : 6}" stroke="${i < 9 ? red : 'currentColor'}"/>`)
    + '<path d="M30 19l7 5-7 5z" fill="currentColor"/>',
  breathe: repeat(12, (i) => `<ellipse rx="7" ry="13" cx="32" cy="16" stroke-width="1.25" transform="rotate(${i * 30} 32 24)"/>`),
  level: [4, 9, 14, 9, 5, 11, 18, 8, 13, 6, 9, 5, 2].map((n, i) =>
    `<path d="M${8 + 4*i} ${24-n}v${n*2}" stroke-width="2.8" stroke="${i === 6 ? red : 'currentColor'}"/>`).join(""),
  switch: '<rect x="7" y="11" width="50" height="26" rx="13" stroke-width="2.5"/>' + dot(44, 24, 9, red),
  matrix: repeat(8, (i) => {
    const angle = i * Math.PI / 4;
    return repeat(4, (j) => {
      const dx = (j % 2 - .5) * 4.5, dy = Math.floor(j/2) * 4.5 + 13.5;
      return dot(32 + dx * Math.cos(angle) - dy * Math.sin(angle), 24 + dy * Math.cos(angle) + dx * Math.sin(angle), 1.95);
    });
  }) + dot(32, 24, 6, red),
};
export const icon = (kind) => `<svg viewBox="0 0 64 48" aria-hidden="true">${icons[kind]}</svg>`;
