import { closeOnBackdrop } from "../lib/diode.js";
import { contrast, defaults, hexColor, makeTheme, settings } from "./theme.js";
import { exportTheme } from "./exports.js";

const $ = (id) => document.getElementById(id);
const key = "diode-theme-lab-1";
let options = { ...defaults };
try {
  $("restore").hidden = !localStorage.getItem("diode-theme-art");
  options = settings(JSON.parse(localStorage.getItem(key)));
} catch { /* The lab also works without storage. */ }

const frames = document.querySelectorAll(".screen iframe");
let theme;
let css;

// Keep the demo's DOM (and its timer, switches and other state) alive as the user edits.
function styleFrame(frame) {
  const doc = frame.contentDocument;
  if (!doc?.head) return;
  doc.documentElement.dataset.theme = frame.parentElement.dataset.mode;
  let style = doc.getElementById("lab-tokens");
  if (!style) {
    style = doc.createElement("style");
    style.id = "lab-tokens";
    doc.head.append(style);
  }
  style.textContent = css;
}
for (const frame of frames) frame.addEventListener("load", () => styleFrame(frame));

$("examples").addEventListener("change", ({ target }) => {
  if (!["dotform", "timer", "player", "battery"].includes(target.value)) return;
  const url = new URL("../screens/" + target.value + ".html", document.baseURI);
  for (const frame of frames) frame.contentWindow.location.replace(url);
});
$("mode").addEventListener("change", ({ target }) => {
  document.querySelector(".previews").dataset.view = target.value;
});

function update() {
  theme = makeTheme(options);
  css = exportTheme(theme, "css").text +
    "main { gap: var(--diode-between-cards); padding-inline: var(--diode-edge); }";
  for (const frame of frames) styleFrame(frame);

  for (const sample of document.querySelectorAll(".sample")) {
    const mode = sample.dataset.theme;
    const color = theme.color.signalText[mode];
    sample.style.setProperty("--diode-signal-text", color);
    const ratios = ["page", "card", "control"].map((surface) => contrast(color, theme.color[surface][mode]));
    sample.querySelector("output").value = (Math.floor(Math.min(...ratios) * 100) / 100).toFixed(2) + ":1";
  }
  for (const input of document.querySelectorAll("#layout input")) {
    input.value = options[input.id];
    input.closest("diode-slider").draw();
    input.closest("label").querySelector("output").value = input.value + " px";
  }
  $("picker").value = options.accent;
  for (const swatch of $("swatches").children) {
    swatch.setAttribute("aria-pressed", swatch.value === options.accent);
  }
  try { localStorage.setItem(key, JSON.stringify(options)); } catch {}
}

function selectAccent(value, typing = false) {
  const color = hexColor(value);
  $("hex").setAttribute("aria-invalid", !color);
  $("error").textContent = color ? "" : "Use six hex digits, e.g. #D71921.";
  $("export").disabled = !color;
  if (!color) return;
  if (!typing) $("hex").value = color;
  options.accent = color;
  update();
}

for (const [name, color] of [
  ["Signal red", defaults.accent], ["Orange", "#F56A12"], ["Jade", "#008769"],
  ["Blue", "#2563EB"], ["Violet", "#7445D9"], ["Pink", "#DB2979"],
]) {
  const button = document.createElement("button");
  button.setAttribute("aria-label", name);
  button.title = name + " " + color;
  button.style.setProperty("--swatch", color);
  button.value = color;
  button.addEventListener("click", () => selectAccent(color));
  $("swatches").append(button);
}
$("hex").addEventListener("input", ({ target }) => selectAccent(target.value, true));
$("hex").addEventListener("blur", ({ target }) => {
  if (hexColor(target.value)) target.value = options.accent;
});
$("picker").addEventListener("input", ({ target }) => selectAccent(target.value));
$("layout").addEventListener("input", ({ target }) => {
  options[target.id] = target.valueAsNumber;
  update();
});
$("reset").addEventListener("click", () => {
  options = { ...defaults };
  selectAccent(defaults.accent);
});
selectAccent(options.accent);

// Dotform listens for storage changes. Keep the original Studio drawing intact.
$("restore").addEventListener("click", () => {
  localStorage.removeItem("diode-theme-art");
  $("restore").hidden = true;
});
addEventListener("storage", ({ key, newValue }) => {
  if (key === "diode-theme-art" || key === null) $("restore").hidden = !newValue;
});

const usage = {
  css: "Load tokens.css after diode.css. Use var(--diode-edge) for inline padding and var(--diode-between-cards) for gaps.",
  compose: "Add DiodeTokens.kt to your Compose module and set its package. Use DiodeTokens.lightPage or darkPage.",
  swiftui: "Add DiodeTokens.swift to your app target. Choose lightPage or darkPage using the view’s color scheme.",
  flutter: "Import diode_tokens.dart and select lightPage or darkPage according to the theme brightness.",
  json: "Replace tokens/diode.json in your copy of Diode, then run python3 tokens/generate.py.",
};
let file;
function showCode() {
  const format = $("format").querySelector(":checked").value;
  file = exportTheme(theme, format);
  $("code").textContent = file.text;
  $("code").parentElement.scrollTo(0, 0);
  $("usage").textContent = usage[format];
  $("status").textContent = "";
}
closeOnBackdrop($("sheet"));
$("export").addEventListener("click", () => {
  showCode();
  $("sheet").showModal();
});
$("close").addEventListener("click", () => $("sheet").close());
$("format").addEventListener("change", showCode);
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(file.text);
    $("status").textContent = "Code copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("code"));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $("status").textContent = "Code selected. Use your device’s Copy command.";
  }
});
$("download").addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = file.name;
  link.href = URL.createObjectURL(new Blob([file.text], { type: "text/plain;charset=utf-8" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  $("status").textContent = "Download started for " + file.name + ".";
});
