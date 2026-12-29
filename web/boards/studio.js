import { toast, closeOnBackdrop } from "../lib/diode.js";
import { readBoard } from "../lib/widgets.js";
import { widgetLimit, widgetTypes, title } from "../lib/board-model.js";
import { defaults, settings } from "../theme/theme.js";
import { Project, makeScreen, setPalette } from "./project.js";
import { icon } from "./icons.js";
import { bindExport, resource } from "./export.js";

const $ = (id) => document.getElementById(id);
const board = $("board");
const key = "diode-boards-1";
const narrow = matchMedia("(max-width:960px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const note = (text) => toast(text, { seconds: 2.5 });
const types = {
  clock: ["Time format", ["12-hour", "24-hour"]],
  timer: ["Duration", " min"],
  breathe: ["Cycle", " sec"],
  level: ["Level", "%"],
  switch: ["State", ["Off", "On"]],
  matrix: ["Drawing", ["Flower", "Heart", "Bolt", "Star"]],
};
let project;
try {
  const saved = localStorage.getItem(key);
  if (saved) project = new Project(JSON.parse(saved));
} catch { /* Storage may be disabled or a previous version may be incompatible. */ }
project ??= new Project();
let selected = project.screen.widgets[0]?.id;
const active = () => project.screen.widgets.find((item) => item.id === selected);
const position = () => project.screen.widgets.indexOf(active());

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(project.data));
    $("saved").textContent = "Saved on this device";
  } catch {
    $("saved").textContent = "Storage unavailable. Export to save.";
  }
  $("undo").disabled = !project.canUndo;
  $("redo").disabled = !project.canRedo;
}

function edit(change, group) {
  project.edit(change, group);
  render();
}

function patch(fields, group) {
  const index = position();
  if (index >= 0) edit((s) => Object.assign(s.widgets[index], fields), group);
}

function showPanel(id) {
  if (!narrow.matches) return;
  if (id) {
    document.body.dataset.panel = id;
    $(id).scrollTop = 0;
    $(id).querySelector(".dismiss").focus();
  } else delete document.body.dataset.panel;
  for (const selector of [".top", ".canvas", "footer"]) document.querySelector(selector).inert = !!id;
}
for (const button of document.querySelectorAll("[data-panel]")) {
  button.onclick = () => showPanel(button.dataset.panel);
}
for (const button of document.querySelectorAll(".dismiss, #shade")) button.onclick = () => showPanel();
narrow.onchange = () => {
  delete document.body.dataset.panel;
  for (const el of document.querySelectorAll(".top, .canvas, footer")) el.inert = false;
};
$("empty").onclick = () => narrow.matches ? showPanel("library") : $("catalog").firstElementChild.focus();

function goToTile() {
  const tile = board.tiles[position()];
  tile?.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "instant" : "smooth" });
}

function select(id) {
  if (id !== selected) project.endEdit();
  selected = id;
  for (const tile of board.tiles) tile.part.toggle("selected", tile.dataset.id === id);
  for (const row of $("layers").children) {
    row.querySelector("button").setAttribute("aria-pressed", row.dataset.id === id);
  }
  inspector();
}

for (const [kind, { label }] of Object.entries(widgetTypes)) {
  const button = document.createElement("button");
  button.innerHTML = icon(kind) + '<diode-icon name="plus"></diode-icon>' + label;
  button.setAttribute("aria-label", "Add " + label);
  button.onclick = () => add(kind);
  $("catalog").append(button);
}
function add(kind, original) {
  selected = project.add(kind, original);
  render();
  showPanel();
  goToTile();
}
$("duplicate").onclick = () => add(active().kind, active());
$("remove").onclick = () => {
  const index = position();
  project.edit(({ widgets }) => widgets.splice(index, 1));
  selected = project.screen.widgets[Math.max(index - 1, 0)]?.id;
  render();
};
function move(from, to) {
  selected = project.screen.widgets[from].id;
  project.move(from, to);
  render();
  goToTile();
}
$("earlier").onclick = () => move(position(), position() - 1);
$("later").onclick = () => move(position(), position() + 1);

function layers() {
  const list = $("layers");
  const widgets = project.screen.widgets;
  const full = widgets.length === widgetLimit;
  $("count").textContent = widgets.length + " / " + widgetLimit;
  $("empty").hidden = widgets.length > 0;
  $("move-hint").hidden = widgets.length < 2;
  for (const button of $("catalog").children) button.disabled = full;
  $("duplicate").disabled = full;
  for (const [index, item] of widgets.entries()) {
    let row = list.children[index];
    if (!row) {
      row = document.createElement("li");
      row.innerHTML = '<span class="grip" aria-hidden="true"></span><button></button>';
      row.querySelector("button").onclick = () => {
        select(row.dataset.id);
        showPanel();
        goToTile();
      };
      list.append(row);
    }
    row.dataset.id = item.id;
    const button = row.querySelector("button");
    button.innerHTML = icon(item.kind) + "<span></span>";
    button.querySelector("span").textContent = item.label;
    button.title = item.label;
  }
  while (list.children.length > widgets.length) list.lastChild.remove();
}

// Drag handles are independent of controls on the live canvas. Keyboard users can move
// the selected widget with the position buttons or Alt + Up/Down in the list.
const list = $("layers");
list.onkeydown = (event) => {
  if (!event.altKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  const from = [...list.children].indexOf(event.target.closest("li"));
  move(from, from + (event.key === "ArrowUp" ? -1 : 1));
  list.children[position()].querySelector("button").focus();
};
list.onpointerdown = (event) => {
  if (!event.target.closest(".grip") || event.button !== 0) return;
  event.preventDefault();
  const start = event.target.closest("li");
  const rows = [...list.children];
  let over;
  list.setPointerCapture(event.pointerId);
  list.onpointermove = (e) => {
    over?.classList.remove("over");
    over = document.elementFromPoint(e.clientX, e.clientY)?.closest("#layers li");
    over?.classList.add("over");
  };
  list.onlostpointercapture = () => {
    over?.classList.remove("over");
    list.onpointermove = list.onpointerup = list.onlostpointercapture = null;
  };
  list.onpointerup = () => {
    if (over) move(rows.indexOf(start), rows.indexOf(over));
    else select(start.dataset.id);
    list.onpointerup = null;
  };
};

function slider(id, value, unit) {
  const input = $(id);
  input.value = value;
  input.parentElement.draw();
  input.closest("label").querySelector("output").value = value + unit;
}

function inspector() {
  const item = active();
  $("properties").hidden = !item;
  $("nothing").hidden = !!item;
  if (!item) return;
  const type = widgetTypes[item.kind];
  $("type").textContent = type.label;
  if (document.activeElement !== $("label")) $("label").value = item.label;
  $("width").querySelector('[value="' + item.span + '"]').checked = true;
  const [label, choices] = types[item.kind];
  const discrete = Array.isArray(choices);
  $("choice").closest("label").hidden = !discrete;
  $("range").closest("label").hidden = discrete;
  if (discrete) {
    $("choice-label").textContent = label;
    $("choice").replaceChildren(...choices.map((name, i) => new Option(name, i)));
    $("choice").value = item.value;
  } else {
    $("range-label").textContent = label;
    $("range").min = type.min;
    $("range").max = type.max;
    slider("range", item.value, choices);
  }
  $("earlier").disabled = position() === 0;
  $("later").disabled = position() === project.screen.widgets.length - 1;
}

let lastIndex = -1;
let lastCount = 0;
let hideDeleteMessage;
function render() {
  hideDeleteMessage?.();
  hideDeleteMessage = null;
  const { screen } = project;
  const { index, screens } = project.data;
  if (index !== lastIndex || lastCount !== screens.length) {
    lastCount = screens.length;
    board.layout = { ...screen, widgets: [] };
    selected = screen.widgets[0]?.id;
    lastIndex = index;
    $("canvas").scrollTop = 0;
  }
  const old = new Map(board.tiles.map((el) => [el, el.getBoundingClientRect()]));
  board.layout = screen;
  if (!reduced.matches) {
    for (const tile of board.tiles) {
      if (!old.has(tile)) {
        tile.animate([{ scale: .9, opacity: .4 }, { scale: 1, opacity: 1 }], { duration: 280, easing: "ease-out" });
        continue;
      }
      const rect = tile.getBoundingClientRect();
      const dx = old.get(tile).left - rect.left, dy = old.get(tile).top - rect.top;
      if (Math.abs(dx) + Math.abs(dy) > 8) {
        tile.animate([{ translate: dx + "px " + dy + "px" }, { translate: "0 0" }], { duration: 330, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
  }
  $("current").textContent = screen.name;
  $("screens").replaceChildren(...screens.map((s, i) => new Option(s.name, i)));
  $("screens").value = index;
  $("delete").disabled = screens.length === 1;
  if (document.activeElement !== $("name")) $("name").value = screen.name;
  $("mode").querySelector('[value="' + screen.mode + '"]').checked = true;
  const swatches = document.querySelectorAll(".palette button");
  for (const b of swatches) b.setAttribute("aria-pressed", b.value === screen.accent);
  $("color").value = screen.accent;
  const custom = $("color").parentElement;
  const matched = [...swatches].some((b) => b.value === screen.accent);
  custom.classList.toggle("chosen", !matched);
  custom.style.setProperty("--ink", matched ? "var(--diode-page)" : screen.accent);
  custom.style.setProperty("--mark", board.style.getPropertyValue("--diode-on-signal"));
  slider("gap", screen.gap, " px");
  slider("radius", screen.radius, " px");
  layers();
  select(active()?.id ?? screen.widgets[0]?.id);
  save();
}

board.addEventListener("pointerdown", (e) => {
  const widget = e.composedPath().find((node) => node.localName === "diode-widget");
  if (widget) select(widget.dataset.id);
});
board.addEventListener("diode-action", ({ detail: { id, action, value } }) => {
  if (action !== "change" && action !== "format") return;
  if (selected !== id) select(id);
  patch({ value }, active().kind === "level" ? "live-" + id : null);
});
board.addEventListener("pointerup", () => project.endEdit());

for (const id of ["label", "name"]) {
  const input = $(id);
  input.oninput = () => {
    const value = input.value;
    try { title(value, id); } catch {
      input.setAttribute("aria-invalid", "true");
      return;
    }
    input.removeAttribute("aria-invalid");
    if (id === "name") edit((s) => { s.name = value; }, id);
    else patch({ label: value }, id);
  };
  input.onblur = () => {
    if (input.getAttribute("aria-invalid") === "true") note("Use 1–24 characters. Previous text restored.");
    input.removeAttribute("aria-invalid");
    input.value = id === "name" ? project.screen.name : active()?.label ?? "";
    project.endEdit();
  };
}
$("mode").onchange = (e) => edit((s) => { s.mode = e.target.value; });
$("width").onchange = (e) => patch({ span: Number(e.target.value) });
$("range").oninput = (e) => patch({ value: e.target.valueAsNumber }, "range");
$("choice").onchange = (e) => patch({ value: Number(e.target.value) });
for (const id of ["gap", "radius"]) {
  $(id).oninput = (e) => edit((s) => { s[id] = e.target.valueAsNumber; }, id);
}
for (const id of ["gap", "radius", "range", "color"]) $(id).onchange = () => project.endEdit();
$("color").oninput = (e) => edit((s) => setPalette(s, { ...s, accent: e.target.value }), "color");
for (const [name, hex] of [["Signal", defaults.accent], ["Amber", "#DC620A"], ["Jade", "#008769"], ["Blue", "#3165E1"], ["Violet", "#784BD9"]]) {
  const button = document.createElement("button");
  button.title = name;
  button.setAttribute("aria-label", name);
  button.style.setProperty("--ink", hex);
  button.value = hex;
  button.onclick = () => edit((s) => { s.accent = hex; });
  $("color").parentElement.before(button);
}
$("theme").onclick = () => {
  let saved;
  try { saved = JSON.parse(localStorage.getItem("diode-theme-lab-1")); } catch {}
  if (!saved) return toast("Save a theme in Theme lab first.", { action: "Open", onAction: () => location.href = "../theme/" });
  edit((s) => setPalette(s, settings(saved)));
  note("Theme lab color and layout applied.");
};

$("undo").onclick = () => { project.undo(); render(); };
$("redo").onclick = () => { project.redo(); render(); };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") showPanel();
  if (e.target.matches("input,select") || document.querySelector("dialog[open]")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
});
$("screens").onchange = (e) => edit((_, data) => { data.index = Number(e.target.value); });
$("new").onclick = () => {
  project.open(makeScreen("Screen " + (project.data.screens.length + 1)));
  render();
  if (!narrow.matches) $("name").select();
};
$("menu").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") return;
  const rect = $("more").getBoundingClientRect();
  $("menu").style.left = Math.max(8, rect.right - 208) + "px";
  $("menu").style.top = rect.bottom + 5 + "px";
});
$("menu").onclick = () => $("menu").hidePopover();
$("clone").onclick = () => {
  const name = Array.from(project.screen.name).slice(0, 19).join("") + " copy";
  project.open({ ...project.screen, name });
  render();
};
$("sample").onclick = async () => {
  try {
    project.open(await resource("./orbit.json"));
    render();
  } catch {
    note("Could not load the Orbit example.");
  }
};
$("delete").onclick = () => {
  lastIndex = -1;
  edit((_, data) => {
    data.screens.splice(data.index, 1);
    data.index = Math.min(data.screens.length - 1, data.index);
  });
  hideDeleteMessage = toast("Screen removed.", { action: "Undo", onAction: () => $("undo").click() });
};

$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  try {
    if (file.size > 32768) throw new Error("Choose a screen under 32 KB.");
    project.open(readBoard(await file.text()));
    render();
    note("Opened as a new screen.");
  } catch (error) {
    toast(error instanceof SyntaxError ? "Choose a valid screen JSON file." : error.message);
  }
};
$("play").onclick = () => {
  const demo = document.createElement("diode-board");
  demo.layout = project.screen;
  $("preview").append(demo);
  $("preview").style.colorScheme = project.screen.mode;
  $("preview").showModal();
};
$("preview").onclose = () => $("preview").querySelector("diode-board")?.remove();
$("exit").onclick = () => $("preview").close();
closeOnBackdrop($("preview"));
bindExport(() => project.screen);
render();
