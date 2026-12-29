import assert from "node:assert/strict";
import { test } from "node:test";
import { tokens } from "../lib/tokens.js";
import { contrast, defaults, hexColor, makeTheme, settings } from "../theme/theme.js";
import { exportTheme } from "../theme/exports.js";

test("reset is identical to Diode, and experiments cannot change the base", () => {
  const initial = structuredClone(tokens);
  const theme = makeTheme({ accent: "8340aa", gap: 20, radius: 2, edge: 13 });
  assert.equal(theme.radius.card.value, 2);
  assert.equal(theme.radius.inner.value, 2);
  assert.equal(theme.space.edge.value, 13);
  assert.equal(theme.space.betweenCards.value, 20);
  assert.deepEqual(theme.type, tokens.type);
  assert.deepEqual(tokens, initial);
  assert.deepEqual(makeTheme(defaults), initial);
});

test("stored themes must match the editable controls", () => {
  assert.deepEqual(settings(null), defaults);
  assert.deepEqual(settings({ radius: -1, gap: "4", edge: 29, accent: "#FF" }), defaults);
  assert.equal(hexColor("88abcd"), "#88ABCD");
  assert.equal(hexColor("#00beef"), "#00BEEF");
  assert.equal(hexColor("red; background:none"), null);
});

test("accent fills and accent text keep their separate contrast targets after export", () => {
  assert.equal(contrast("#000000", "#FFFFFF"), 21);
  const samples = ["#000000", "#FFFFFF", "#1C1C1C", "#808080", "#FFEE00", "#0000FF", defaults.accent];
  for (let n = 0; n < 128; n++) samples.push("#" + (n * 130987).toString(16).padStart(6, "0"));
  for (const accent of samples) {
    const { color } = JSON.parse(exportTheme(makeTheme({ accent }), "json").text);
    for (const mode of ["light", "dark"]) {
      for (const surface of ["page", "card", "control"]) {
        const bg = color[surface][mode];
        assert.ok(contrast(color.signalText[mode], bg) >= 4.5, accent + " on " + surface);
        if (surface !== "control") assert.ok(contrast(color.signal[mode], bg) >= 3, accent + " on " + surface);
      }
      assert.ok(contrast(color.signal[mode], color.text[mode]) >= 3, accent + " next to a lit dot");
      assert.ok(contrast(color.onSignal[mode], color.signal[mode]) >= 4.5);
    }
  }
});
