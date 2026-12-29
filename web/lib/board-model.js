// The same wire format is read by the Web Components, Compose and Flutter.
export const widgetTypes = {
  clock:  { label: "Clock",   span: 2, value: 1,  min: 0, max: 1 },
  timer:  { label: "Timer",   span: 1, value: 25, min: 1, max: 60 },
  breathe: { label: "Breathe", span: 1, value: 8,  min: 4, max: 12 },
  level:  { label: "Level",   span: 2, value: 64, min: 0, max: 100 },
  switch: { label: "Switch",  span: 1, value: 1,  min: 0, max: 1 },
  matrix: { label: "Matrix",  span: 1, value: 0,  min: 0, max: 3 },
};

export const widgetLimit = 12;

function integer(value, min, max, field) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(field + " must be an integer from " + min + " to " + max + ".");
  }
  return value;
}

export function title(value, field) {
  if (typeof value !== "string" || !value.trim() || Array.from(value).length > 24 ||
      /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(value)) {
    throw new Error(field + " must be a single line of 1–24 characters.");
  }
  return value;
}

// Return plain copies with known fields only. Neither DOM nor storage gets untrusted options.
export function readWidget(input) {
  const { id, kind, label, span, value } = input ?? {};
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,32}$/.test(id)) throw new Error("Invalid widget ID.");
  if (typeof kind !== "string" || !Object.hasOwn(widgetTypes, kind)) throw new Error("Unknown widget type.");
  const { min, max } = widgetTypes[kind];
  return { id, kind, label: title(label, "Label"), span: integer(span, 1, 2, "Width"), value: integer(value, min, max, kind) };
}

export function readBoard(source) {
  const input = typeof source === "string" ? JSON.parse(source) : source;
  const { version, name, mode, accent, radius, gap, widgets } = input ?? {};
  if (version !== 1) throw new Error("Select a Diode screen with version 1.");
  if (mode !== "light" && mode !== "dark") throw new Error("Choose light or dark mode.");
  if (typeof accent !== "string" || !/^#[a-fA-F0-9]{6}$/.test(accent)) throw new Error("Use a six-digit hex accent.");
  if (!Array.isArray(widgets) || widgets.length > widgetLimit) throw new Error("Use at most 12 widgets.");
  const list = Array.from(widgets, readWidget);
  if (new Set(list.map((w) => w.id)).size !== list.length) throw new Error("Widget IDs must be unique.");
  return {
    version, name: title(name, "Screen name"), mode, accent,
    radius: integer(radius, 0, 40, "Radius"), gap: integer(gap, 4, 20, "Gap"), widgets: list,
  };
}
