import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tokens } from "../lib/tokens.js";
import { exportTheme } from "../theme/exports.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the base theme reproduces the source and the generated CSS rules", () => {
  const css = read("../lib/tokens.css");
  assert.deepEqual(exportTheme(tokens, "css"), { name: "tokens.css", text: css.slice(css.indexOf(":root")) });
  assert.deepEqual(exportTheme(tokens, "json"), { name: "diode.json", text: read("../../tokens/diode.json") });
});

const theme = structuredClone(tokens);
theme.color.signalText.light = "#123456";
theme.color.signalText.dark = "#789ABC40";
theme.space.betweenCards.value = 19;
theme.radius.card.value = 0;
theme.type.display.tracking = -1.5;

test("edits reach both web formats, including zero corners and negative tracking", () => {
  const { text } = exportTheme(theme, "css");
  assert.match(text, /--diode-signal-text: light-dark\(#123456, #789ABC40\);/);
  assert.match(text, /--diode-between-cards: 19px;/);
  assert.match(text, /--diode-radius-card: 0px;/);
  assert.match(text, /--diode-display-tracking: -0\.0268em;/);
  assert.deepEqual(JSON.parse(exportTheme(theme, "json").text), theme);
});

test("Compose and Flutter move the alpha byte to the front", () => {
  const compose = exportTheme(theme, "compose");
  const flutter = exportTheme(theme, "flutter");
  assert.equal(compose.name, "DiodeTokens.kt");
  assert.equal(flutter.name, "diode_tokens.dart");
  for (const { text } of [compose, flutter]) {
    assert.match(text, /lightSignalText = Color\(0xFF123456\)/);
    assert.match(text, /darkSignalText = Color\(0x40789ABC\)/);
    assert.match(text, /monoFamily = "Geist Mono"/);
  }
  assert.match(compose.text, /val spaceBetweenCards = 19\.dp/);
  assert.match(compose.text, /val radiusCard = 0\.dp/);
  assert.match(compose.text, /val displayTracking = \(-1\.5\)\.sp/);
  assert.match(flutter.text, /static const double spaceBetweenCards = 19;/);
  assert.match(flutter.text, /static const double radiusCard = 0;/);
  assert.match(flutter.text, /static const double displayTracking = -1\.5;/);
});

test("SwiftUI uses sRGB components and point sizes", () => {
  const { name, text } = exportTheme(theme, "swiftui");
  assert.equal(name, "DiodeTokens.swift");
  assert.ok(text.includes("darkSignalText = Color(.sRGB, red: 120.0 / 255, green: 154.0 / 255, blue: 188.0 / 255, opacity: 64.0 / 255)"));
  assert.match(text, /lightSignalText = Color\(.*opacity: 255\.0 \/ 255\)/);
  assert.match(text, /static let spaceBetweenCards: CGFloat = 19/);
  assert.match(text, /static let radiusCard: CGFloat = 0/);
  assert.match(text, /static let displayTracking: CGFloat = -1\.5/);
  assert.match(text, /static let monoFamily = "Geist Mono"/);
});

test("unknown formats fail explicitly", () => {
  assert.throws(() => exportTheme(tokens, "constructor"), /Unknown format/);
});
