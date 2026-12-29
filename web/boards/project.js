import { widgetLimit, widgetTypes, readBoard } from "../lib/board-model.js";
import { defaults, makeTheme } from "../theme/theme.js";

export function newWidget(kind, widgets) {
  const { label, span, value } = widgetTypes[kind];
  let serial = 1;
  while (widgets.some((w) => w.id === "w" + serial)) serial++;
  return { id: "w" + serial, kind, label, span, value };
}

export function makeScreen(name, kinds = []) {
  const widgets = [];
  for (const kind of kinds) widgets.push(newWidget(kind, widgets));
  const { accent, radius, gap } = defaults;
  return { version: 1, name, mode: "dark", accent, radius, gap, widgets };
}

export function starter() {
  const screen = makeScreen("Daily", ["clock", "timer", "breathe", "level"]);
  screen.widgets[0].label = "Local time";
  screen.widgets[1].label = "Focus";
  screen.widgets[3].label = "Volume";
  return screen;
}

export function setPalette(screen, settings) {
  const theme = makeTheme(settings);
  screen.accent = theme.color.signal[screen.mode];
  screen.radius = theme.radius.card.value;
  screen.gap = theme.space.betweenCards.value;
}

export function readProject(value) {
  const { screens, index } = value ?? {};
  if (!Array.isArray(screens) || !screens.length || !Number.isInteger(index) || !screens[index]) {
    throw new Error("Invalid screen list.");
  }
  return { screens: screens.map(readBoard), index };
}

// Runtime actions (a timer tick, for example) stay outside the undo history.
export class Project {
  #past = [];
  #future = [];
  #group = null;

  constructor(saved = { screens: [starter()], index: 0 }) {
    this.data = readProject(saved);
  }

  get screen() { return this.data.screens[this.data.index]; }
  get canUndo() { return this.#past.length > 0; }
  get canRedo() { return this.#future.length > 0; }

  edit(change, group = null) {
    const next = structuredClone(this.data);
    change(next.screens[next.index], next);
    const valid = readProject(next);
    if (JSON.stringify(valid) === JSON.stringify(this.data)) return;
    if (!group || this.#group !== group) {
      this.#past.push(this.data);
      if (this.#past.length > 60) this.#past.shift();
    }
    this.#group = group;
    this.#future = [];
    this.data = valid;
  }

  endEdit() { this.#group = null; }
  undo() { this.#travel(this.#past, this.#future); }
  redo() { this.#travel(this.#future, this.#past); }
  #travel(from, to) {
    if (!from.length) return;
    to.push(this.data);
    this.data = from.pop();
    this.endEdit();
  }

  open(screen) {
    this.edit((_, project) => {
      project.screens.push(readBoard(screen));
      project.index = project.screens.length - 1;
    });
  }

  add(kind, original) {
    const list = this.screen.widgets;
    if (list.length >= widgetLimit) throw new Error("A screen can hold up to 12 widgets.");
    const fresh = newWidget(kind, list);
    this.edit(({ widgets }) => {
      if (!original) widgets.push(fresh);
      else widgets.splice(list.indexOf(original) + 1, 0, { ...original, id: fresh.id });
    });
    return fresh.id;
  }

  move(from, to) {
    this.edit(({ widgets }) => {
      if (!widgets[from] || !widgets[to]) return;
      widgets.splice(to, 0, widgets.splice(from, 1)[0]);
    });
  }
}
