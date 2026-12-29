import { readBoard, readWidget } from "./board-model.js";
import { mountWidget } from "./widget-views.js";
export { readBoard, readWidget };

const ElementBase = globalThis.HTMLElement ?? class {};

export class DiodeWidget extends ElementBase {
  #config;
  #cleanup;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  get widget() { return this.#config && { ...this.#config }; }
  set widget(input) {
    const next = readWidget(input);
    const prev = this.#config;
    this.#config = next;
    this.dataset.id = next.id;
    this.style.gridColumn = "span " + next.span;
    if (prev && Object.keys(next).every((key) => prev[key] === next[key])) return;
    // Timer and breathing state are independent of their label and grid width.
    if (this.#cleanup && prev?.id === next.id && prev.kind === next.kind && prev.value === next.value &&
        (next.kind === "timer" || next.kind === "breathe")) {
      this.#config = Object.assign(prev, next);
      const label = this.shadowRoot.querySelector("[data-label]");
      label.textContent = label.title = next.label;
      this.shadowRoot.querySelector(".frame").classList.toggle("wide", next.span === 2);
      return;
    }
    if (this.isConnected) this.#render();
  }

  connectedCallback() {
    if (!this.#cleanup && this.#config) this.#render();
  }

  disconnectedCallback() {
    // Moving a widget in the same board must not restart a running timer.
    queueMicrotask(() => {
      if (!this.isConnected) {
        this.#cleanup?.();
        this.#cleanup = null;
      }
    });
  }

  #render() {
    this.#cleanup?.();
    this.shadowRoot.replaceChildren();
    const { id, kind } = this.#config;
    this.#cleanup = mountWidget(this.shadowRoot, this.#config, (action, value) => {
      // The inspector can echo a drag or toggle without replacing its source control.
      if (action === "change" || action === "format") this.#config = { ...this.#config, value };
      this.dispatchEvent(new CustomEvent("diode-action", {
        bubbles: true, composed: true, detail: { id, kind, action, value },
      }));
    });
    const base = document.createElement("style");
    base.textContent = `:host { display:block; height:170px; position:relative; overflow:hidden;
      background:var(--diode-card); color:var(--diode-text); border-radius:var(--diode-radius-card); }`;
    this.shadowRoot.prepend(base);
  }
}

// Front color on a solid accent. WCAG relative luminance where white and black meet.
function foreground(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((part) => {
    const c = parseInt(part, 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b > Math.sqrt(.0525) - .05 ? "black" : "white";
}

export class DiodeBoard extends ElementBase {
  #board;
  #grid;
  #heading;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host { display:block; container-type:inline-size; color:var(--diode-text);
        background:var(--diode-page); font:var(--diode-body); }
      section { padding:clamp(12px,4.6cqi,22px); }
      h1 { font:var(--diode-title); font-size:clamp(26px,8cqi,38px); line-height:1.15;
        overflow-wrap:anywhere; letter-spacing:-.045em; margin:4px 2px 18px; }
      div { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--diode-between-cards); }
      diode-widget { min-width:0; height:clamp(156px,42cqi,190px); }
    </style>
    <section><h1 part="title"></h1><div part="grid"></div></section>`;
    this.#heading = root.querySelector("h1");
    this.#grid = root.querySelector("div");
  }

  get layout() {
    return this.#board && { ...this.#board, widgets: this.tiles.map((tile) => tile.widget) };
  }
  set layout(source) {
    const board = readBoard(source);
    this.#board = board;
    this.style.colorScheme = board.mode;
    this.style.setProperty("--diode-signal", board.accent);
    this.style.setProperty("--diode-on-signal", foreground(board.accent));
    this.style.setProperty("--diode-radius-card", board.radius + "px");
    this.style.setProperty("--diode-between-cards", board.gap + "px");
    this.#heading.textContent = board.name;

    const old = new Map(Array.from(this.#grid.children, (node) => [node.dataset.id, node]));
    board.widgets.forEach((widget, index) => {
      const tile = old.get(widget.id) ?? document.createElement("diode-widget");
      old.delete(widget.id);
      tile.widget = widget;
      tile.setAttribute("part", "widget");
      const at = this.#grid.children[index];
      if (at !== tile) this.#grid.insertBefore(tile, at ?? null);
    });
    for (const tile of old.values()) tile.remove();
  }

  get tiles() { return Array.from(this.#grid.children); }
}

if (globalThis.customElements) {
  if (!customElements.get("diode-widget")) customElements.define("diode-widget", DiodeWidget);
  if (!customElements.get("diode-board")) customElements.define("diode-board", DiodeBoard);
}
