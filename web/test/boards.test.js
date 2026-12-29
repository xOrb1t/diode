import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readBoard, readWidget } from "../lib/widgets.js";
import { widgetLimit, widgetTypes } from "../lib/board-model.js";
import { makeScreen, Project, setPalette, starter } from "../boards/project.js";
import { buildFile, nativeString, standalone } from "../boards/export.js";

test("the web runtime imports without a DOM and accepts every native widget type", () => {
  const full = makeScreen("Фокус", Object.keys(widgetTypes));
  assert.equal(full.widgets.length, 6);
  assert.deepEqual(readBoard(JSON.stringify(full)), full);
  for (const w of full.widgets) {
    const { min, max } = widgetTypes[w.kind];
    for (const value of [min, max]) assert.equal(readWidget({ ...w, value }).value, value);
    for (const value of [min - 1, max + 1, String(min), min + .1, true]) {
      assert.throws(() => readWidget({ ...w, value }));
    }
  }
});

test("screen imports keep only known data and enforce bounds before replacing a board", () => {
  const screen = starter(), item = screen.widgets[0];
  const invalid = [
    null, {}, { ...screen, version: 2 }, { ...screen, mode: "night" }, { ...screen, name: " " },
    { ...screen, radius: 41 }, { ...screen, gap: 1 }, { ...screen, widgets: [item, item] },
    { ...screen, widgets: "bad" }, { ...screen, accent: "#EE;}" }, { ...screen, widgets: Array(13).fill(item) },
  ];
  for (const input of invalid) assert.throws(() => readBoard(input));
  for (const props of [{ kind: "constructor" }, { label: "a\tb" }, { label: "😃".repeat(25) },
    { label: "\ud800" }, { span: 3 }, { span: false }, { id: "" }, { id: "x/y" }]) {
    assert.throws(() => readWidget({ ...item, ...props }));
  }
  assert.equal(readWidget({ ...item, label: "😃".repeat(24) }).label.length, 48);
  const copy = readBoard({ ...screen, ignored: "arbitrary", widgets: [{ ...item, url: "untrusted" }] });
  assert.equal(copy.ignored, undefined);
  assert.deepEqual(copy.widgets, [item]);
  copy.widgets[0].label = "Other";
  assert.equal(item.label, "Local time");
});

test("reorder, duplicate, delete and switch screens without shared references", () => {
  const project = new Project();
  const first = project.screen;
  project.move(0, 3);
  assert.equal(project.screen.widgets[3].id, first.widgets[0].id);
  project.open(project.screen);
  const duplicate = project.add("timer", project.screen.widgets[0]);
  assert.equal(project.screen.widgets[1].id, duplicate);
  assert.equal(project.data.screens[0].widgets.length, 4);
  project.undo();
  assert.equal(project.screen.widgets.length, 4);
  project.undo();
  project.undo();
  assert.deepEqual(project.screen, first);
  project.redo();
  project.redo();
  assert.equal(project.data.index, 1);
  project.edit((_, data) => { data.screens.pop(); data.index = 0; });
  assert.equal(project.data.screens.length, 1);
  project.undo();
  assert.equal(project.data.screens.length, 2);
});

test("one undo per drag and no changes after a rejected import or thirteenth widget", () => {
  const project = new Project();
  const before = project.screen;
  for (const v of [3, 5, 6]) project.edit((s) => { s.radius = v; }, "radius");
  project.undo();
  assert.deepEqual(project.screen, before);
  project.open(makeScreen("Blank"));
  assert.equal(project.canRedo, false);
  for (let i = 0; i < widgetLimit; i++) project.add("matrix");
  const saved = structuredClone(project.data);
  assert.throws(() => project.add("level"));
  assert.throws(() => project.open({ version: 2 }));
  assert.deepEqual(project.data, saved);
  assert.deepEqual(new Project(saved).data, saved);
});

test("Theme lab settings are resolved into concrete values in the export", async () => {
  const screen = starter();
  setPalette(screen, { radius: 0, gap: 7, accent: "#000000" });
  assert.notEqual(screen.accent, "#000000");
  assert.equal(screen.radius, 0);
  assert.equal(screen.gap, 7);
  const file = await buildFile(screen, "json");
  assert.deepEqual(readBoard(file.text), screen);
});

test("native code generation escapes interpolation and JSON string delimiters", async () => {
  const screen = makeScreen('🌸 ${price} "$" \\\\');
  const escaped = nativeString(screen);
  assert.ok(escaped.includes("\\$"));
  assert.deepEqual(JSON.parse(JSON.parse(escaped.replaceAll("\\$", "$"))), screen);
  const result = await buildFile(screen, "compose");
  assert.ok(result.text.includes(escaped));
});

test("standalone exports contain no external imports or executable labels", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => new Response(readFileSync(url)));
  const screen = makeScreen("</script><b>Hi</b>", ["switch"]);
  const html = await standalone(screen);
  assert.equal(html.match(/<\/script>/gi).length, 1);
  const source = Buffer.from(html.match(/import "data:[^,]+,([^"]+)"/)[1], "base64").toString();
  assert.equal(source.match(/from "data:/g).length, 2);
  assert.ok(!source.includes('from "./'));
  assert.ok(!html.includes("<b>Hi</b>"));
  const dart = await buildFile(screen, "flutter");
  assert.ok(dart.text.includes("class DiodeBoard"));
  assert.ok(dart.text.includes(nativeString(screen)));
});
