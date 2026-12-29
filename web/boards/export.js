import { closeOnBackdrop } from "../lib/diode.js";

// Bundle three local ES modules and the generated tokens in the downloaded file.
// No build step, dynamic evaluation, remote dependency or file:// module request.
const dataModule = (source) =>
  "data:text/javascript;charset=utf-8;base64," +
  btoa(Array.from(new TextEncoder().encode(source), (b) => String.fromCharCode(b)).join(""));

export async function resource(file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error("Cannot read " + file + ". Check the connection and try again.");
  return response.text();
}

export async function standalone(screen) {
  const [widgets, model, views, css] = await Promise.all(
    ["widgets.js", "board-model.js", "widget-views.js", "tokens.css"].map((file) => resource("../lib/" + file))
  );
  const code = widgets.replace('"./board-model.js"', () => JSON.stringify(dataModule(model)))
    .replace('"./widget-views.js"', () => JSON.stringify(dataModule(views)));
  const json = JSON.stringify(screen).replaceAll("<", "\\u003c");
  return `<!doctype html>
<!--
MIT License

Copyright (c) 2026 Petouha

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
-->
<html lang="en" style="color-scheme:${screen.mode}">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Diode</title>
<style>
${css}
body { margin: 0; background: var(--diode-page); color: var(--diode-text); }
diode-board { max-width: 460px; margin: auto; }
</style>
<diode-board></diode-board>
<script type="module">
import "${dataModule(code)}";
const screen = ${json};
document.title = screen.name;
document.querySelector("diode-board").layout = screen;
</script>
</html>`;
}

export function download(name, text, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const guide = {
  html: "One interactive HTML file. Open it offline in a browser or load it in your app’s web view.",
  json: "Use this layout with DiodeBoard on any platform. Import it here to keep editing a copy.",
  compose: "Add this Kotlin file to an app using this branch’s :design module. Set the package and call MyScreen().",
  flutter: "Save as diode_board.dart in lib/. Import the file and use DiodeBoard(source: diodeScreenSource) in a bounded area.",
};

export function nativeString(screen) {
  // JSON encodes slashes and quotes. Escape interpolation as well for Kotlin and Dart.
  return JSON.stringify(JSON.stringify(screen)).replaceAll("$", "\\$");
}

export async function buildFile(screen, format) {
  const json = JSON.stringify(screen, null, 2) + "\n";
  if (format === "json") return { name: "screen.json", type: "application/json", text: json };
  if (format === "html") return { name: "screen.html", type: "text/html", text: await standalone(screen), preview: json };
  if (format === "compose") return {
    name: "MyScreen.kt",
    text: `import androidx.compose.runtime.Composable
import com.petouha.diode.BoardAction
import com.petouha.diode.DiodeBoard

private const val screenSource = ${nativeString(screen)}

@Composable
fun MyScreen(onAction: (BoardAction) -> Unit = {}) {
    DiodeBoard(source = screenSource, onAction = onAction)
}
`,
  };
  if (format === "flutter") return {
    name: "diode_board.dart",
    text: (await resource("./diode_board.dart")) + "\nconst String diodeScreenSource = " + nativeString(screen) + ";\n",
  };
  throw new Error("Unsupported platform.");
}

export function bindExport(getScreen) {
  const $ = (id) => document.getElementById(id);
  const sheet = $("sheet");
  let file;
  let request = 0;
  async function prepare() {
    const index = ++request;
    const format = $("formats").querySelector(":checked").value;
    $("feedback").textContent = "";
    $("guide").textContent = guide[format];
    $("snippet").textContent = "Preparing…";
    $("copy").disabled = $("download").disabled = true;
    try {
      const current = await buildFile(getScreen(), format);
      if (index !== request) return;
      file = current;
      $("snippet").textContent = file.preview ?? file.text;
      $("snippet").scrollTo(0, 0);
      $("copy").textContent = format === "html" ? "Copy HTML" : "Copy code";
      $("copy").disabled = $("download").disabled = false;
    } catch (error) {
      if (index === request) $("snippet").textContent = error.message;
    }
  }
  closeOnBackdrop(sheet);
  $("export").onclick = () => {
    prepare();
    sheet.showModal();
  };
  $("formats").onchange = prepare;
  $("close").onclick = () => sheet.close();
  $("download").onclick = () => {
    download(file.name, file.text, file.type);
    $("feedback").textContent = "Download started for " + file.name + ".";
  };
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(file.text);
      $("feedback").textContent = "Copied.";
    } catch {
      $("snippet").textContent = file.text;
      const range = document.createRange();
      range.selectNodeContents($("snippet"));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $("feedback").textContent = "Code selected. Use your device’s Copy command.";
    }
  };
}
