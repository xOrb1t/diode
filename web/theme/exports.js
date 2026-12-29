// Keep the CSS names and units in sync with tokens/generate.py.
const kebab = (name) => name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const capitalize = (name) => name[0].toUpperCase() + name.slice(1);

function css(theme) {
  const lines = [":root {"];
  const add = (name, value) => lines.push(`  --diode-${name}: ${value};`);
  for (const [name, { light, dark }] of Object.entries(theme.color)) {
    add(kebab(name), `light-dark(${light}, ${dark})`);
  }
  for (const [name, t] of Object.entries(theme.type)) {
    const family = t.family === "mono" ? '"Geist Mono", ui-monospace, monospace' : "Geist, system-ui, sans-serif";
    add(name, `${t.weight} ${t.size / 16}rem/${t.line / 16}rem ${family}`);
    add(name + "-tracking", `${(t.tracking / t.size).toFixed(4)}em`);
  }
  for (const [name, t] of Object.entries(theme.space)) add(kebab(name), t.value + "px");
  for (const [name, t] of Object.entries(theme.radius)) add("radius-" + name, t.value + "px");
  return lines.join("\n") + "\n}\n";
}

// The source uses RGBA. Both Compose and Flutter take packed ARGB.
function argb(hex) {
  return `Color(0x${hex.slice(7) || "FF"}${hex.slice(1, 7)})`;
}

function swiftColor(hex) {
  const [r, g, b, a = 255] = hex.slice(1).match(/../g).map((part) => parseInt(part, 16));
  return `Color(.sRGB, red: ${r}.0 / 255, green: ${g}.0 / 255, blue: ${b}.0 / 255, opacity: ${a}.0 / 255)`;
}

const platforms = {
  compose: {
    name: "DiodeTokens.kt",
    header: `import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object DiodeTokens`,
    color: argb,
    field(name, value, unit) {
      if (!unit) return `val ${name} = ${value}`;
      const number = value < 0 ? `(${value})` : value;
      return `val ${name} = ${number}.${unit}`;
    },
  },
  swiftui: {
    name: "DiodeTokens.swift",
    header: "import SwiftUI\n\nenum DiodeTokens",
    color: swiftColor,
    field: (name, value, unit) => `static let ${name}${unit ? ": CGFloat" : ""} = ${value}`,
  },
  flutter: {
    name: "diode_tokens.dart",
    header: "import 'dart:ui' show Color;\n\nabstract final class DiodeTokens",
    color: argb,
    field: (name, value, unit) => `static const ${unit ? "double " : ""}${name} = ${value};`,
  },
};

function nativeTokens(theme, { header, field, color }) {
  const lines = [header + " {"];
  const add = (...args) => lines.push("    " + field(...args));
  for (const mode of ["light", "dark"]) {
    for (const [name, t] of Object.entries(theme.color)) add(mode + capitalize(name), color(t[mode]));
    lines.push("");
  }
  for (const group of ["space", "radius"]) {
    for (const [name, t] of Object.entries(theme[group])) add(group + capitalize(name), t.value, "dp");
    lines.push("");
  }
  lines.push("    // Font names are metadata. Register your own fonts or use a system fallback.");
  for (const [name, t] of Object.entries(theme.type)) {
    add(name + "Family", t.family === "mono" ? '"Geist Mono"' : '"Geist"');
    add(name + "Size", t.size, "sp");
    add(name + "Line", t.line, "sp");
    add(name + "Weight", t.weight);
    add(name + "Tracking", t.tracking, "sp");
  }
  return lines.join("\n") + "\n}\n";
}

export function exportTheme(theme, format) {
  if (format === "json") return { name: "diode.json", text: JSON.stringify(theme, null, 2) + "\n" };
  if (format === "css") return { name: "tokens.css", text: css(theme) };
  if (!Object.hasOwn(platforms, format)) throw new Error(`Unknown format: ${format}`);
  const platform = platforms[format];
  return { name: platform.name, text: nativeTokens(theme, platform) };
}
