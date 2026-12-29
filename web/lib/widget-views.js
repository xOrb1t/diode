// These views also ship inside standalone HTML. Keep their drawing and motion local to each shadow root.
const widgetStyles = `
.frame {
  position: absolute;
  inset: 0;
  container-type: size;
  font: var(--diode-body, 400 1rem/1.3 system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.view {
  --pad: clamp(14px, 9cqw, 21px);
  --heading: min(26cqh, 48px);
  --hint: var(--diode-text-muted);
  --fast: 160ms cubic-bezier(.22, .82, .32, 1);
  position: absolute;
  inset: 0;
}
.wide .view { --pad: clamp(16px, 6cqw, 28px); }
button, input {
  appearance: none;
  background: none;
  color: inherit;
  font: inherit;
  padding: 0;
  border: 0;
  margin: 0;
  cursor: pointer;
  touch-action: manipulation;
}
button { display: grid; place-items: center; }
button:focus-visible, .wave:has(:focus-visible) {
  outline: 2px solid var(--diode-outline);
  outline-offset: -4px;
  border-radius: var(--diode-radius-card);
}
button svg { pointer-events: none; }
svg { display: block; overflow: visible; }
[data-label], .hint, .value {
  position: absolute;
  left: var(--pad);
  text-align: start;
  white-space: nowrap;
}
[data-label] {
  top: 0;
  display: block;
  line-height: var(--heading);
  max-width: calc(100% - var(--pad) - 40px);
  font-size: clamp(.875rem, 10.5cqw, 1.0625rem);
  font-weight: 500;
  letter-spacing: -.025em;
  text-overflow: ellipsis;
  overflow: hidden;
}
.wide [data-label] { max-width: 42%; }
.value {
  top: 50%;
  translate: 0 -50%;
  font-size: min(14cqw, 30cqh);
  line-height: 1;
  letter-spacing: -.055em;
}
.hint { color: var(--hint); font-size: .875rem; bottom: 10cqh; line-height: 1.18; }
.icon { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linejoin: round; stroke-linecap: round; }
.corner { position: absolute; top: 0; right: calc(var(--pad) - 3px); height: var(--heading); display: grid; place-items: center; }
.play, .pause { fill: currentColor; stroke-width: 1; }
.pause, .running .play { display: none; }
.running .pause { display: block; }
.hero {
  position: absolute;
  width: 100%;
  height: 67%;
  bottom: 7%;
  display: grid;
  place-items: center;
  transition: scale var(--fast);
}
.wide .hero { width: 49%; height: 100%; right: 2%; bottom: 0; }
.hero svg { width: 100%; height: 100%; position: absolute; }
button:active .hero, .run:active::before { scale: .94; }
.frame:not(.wide) .extra { display: none; }

/* Clock */
.clock [data-label], .level [data-label] { max-width: calc(100% - 2 * var(--pad)); }
.wide .clock [data-label] { max-width: 42%; }
.digits {
  position: absolute;
  left: var(--pad);
  top: 48%;
  translate: 0 -50%;
  width: calc(100% - 2 * var(--pad));
  height: 32%;
  fill: currentColor;
}
.wide .digits { width: 45%; top: 50%; }
.clock .hint { bottom: 24%; }
.wide .clock .hint { bottom: 12%; }
.seconds { position: absolute; left: var(--pad); bottom: 11%; width: calc(100% - 2 * var(--pad)); }
.seconds path { stroke: var(--diode-outline); stroke-width: 2; stroke-dasharray: 1 4; }
.seconds circle { fill: var(--diode-signal); transition: cx .18s ease-out; }
.planet { position: absolute; width: 46%; height: 94%; right: 2.5%; top: 3%; }
.planet path { stroke: var(--diode-outline); fill: none; stroke-width: 1.6; }
.planet .gap { stroke: var(--diode-card); stroke-width: 8; }
.planet .front { stroke: currentColor; }
.satellite { fill: var(--diode-signal); }
.planet, .digits { transition: scale var(--fast); }
.clock:active :is(.planet, .digits) { scale: .96; }

/* Focus timer */
.reset {
  position: absolute;
  top: 0;
  right: max(0px, var(--pad) - 14px);
  width: 48px;
  height: 48px;
  border-radius: 50%;
}
.reset svg { translate: 0 calc(var(--heading) / 2 - 24px); }
.reset span { display: none; }
.wide .reset {
  top: auto;
  bottom: 4%;
  left: calc(var(--pad) - 3px);
  right: auto;
  width: auto;
  display: flex;
  gap: 5px;
  font-size: .875rem;
  color: var(--hint);
}
.wide .reset svg { translate: none; }
.wide .reset span { display: inline; }
.dial {
  position: absolute;
  left: 50%;
  top: 60%;
  translate: -50% -50%;
  width: min(90cqw, 70cqh);
  aspect-ratio: 1;
  container-type: inline-size;
  pointer-events: none;
}
.wide .dial { left: 73%; top: 50%; width: min(44cqw, 83cqh); }
.dial svg { width: 100%; }
.dial line { stroke: var(--diode-outline); stroke-linecap: round; transition: stroke .25s; }
.dial line:nth-child(5n + 1) { stroke: currentColor; stroke-width: 1.7; }
.dial line.spent { stroke: var(--diode-control); }
.sweep { transform-origin: 50% 50%; fill: var(--diode-signal); }
.run {
  position: absolute;
  top: 64%;
  left: 50%;
  translate: -50% -50%;
  pointer-events: auto;
  width: max(48px, 39cqw);
  height: max(48px, 39cqw);
  color: var(--diode-on-signal);
}
.run::before {
  content: "";
  position: absolute;
  width: 39cqw;
  height: 39cqw;
  border-radius: 50%;
  background: var(--diode-signal);
  transition: scale var(--fast);
}
.run .icon { width: 22cqw; height: 22cqw; position: relative; }
.wide .run { top: 50%; }
.wide .run::before { width: 51cqw; height: 51cqw; }
.wide .run .icon { width: 27cqw; height: 27cqw; }
.frame:not(.wide) .remaining {
  top: calc(60% - min(20cqw, 15cqh));
  left: 50%;
  translate: -50% -50%;
  font-size: min(17cqw, 13.5cqh);
}
.wide .remaining { font-size: min(13.5cqw, 26cqh); }

/* Breathing flower */
.breathe .hero { top: 22%; height: 61%; }
.wide .breathe .hint { display: none; }
.wide .breathe .cycle { display: block; }
.wide .breathe .hero { top: 7%; height: 86%; }
.frame:not(.wide) .breathe .hint { bottom: 5.5%; left: 50%; translate: -50%; }
.breathe .value { font-size: min(12cqw, 24cqh); }
.wide .breathe .corner { right: 54%; }
.wide .breathe [data-label] { max-width: 32%; }
.petals { stroke: currentColor; fill: none; stroke-width: 1.1; }
.core { fill: var(--diode-signal); }

/* Level */
.level .value { top: 40%; font-size: min(26cqw, 21cqh); }
.level .value small { font-size: .62em; margin-left: .1em; }
.wave {
  position: absolute;
  inset: 54% calc(var(--pad) - 5px) 6%;
}
.wave:has(:focus-visible) { outline-offset: 3px; border-radius: 6px; }
.wave svg { position: absolute; inset: 0 5px; width: calc(100% - 10px); height: 100%; }
.wave rect { fill: var(--diode-outline); transform-origin: center; transition: transform .24s cubic-bezier(.22,.85,.31,1), fill .14s; }
.wave .lit { fill: currentColor; }
.wave .cursor { fill: var(--diode-signal); }
.wave input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; touch-action: pan-y; }
.wave input::-webkit-slider-thumb { appearance: none; width: 10px; height: 100%; }
.wave input::-moz-range-thumb { width: 10px; border: 0; }
.wide .level .value { top: 58%; font-size: min(14cqw, 31cqh); }
.wide .level [data-label] { max-width: 40%; }
.wide .wave { inset: 15% calc(var(--pad) - 5px) 15% 45%; }

/* Switch */
.switch .value { top: 39%; font-size: min(22cqw, 19cqh); }
.switch [data-label] { max-width: calc(100% - 2 * var(--pad)); }
.wide .switch [data-label] { max-width: 39%; }
.wide .switch .value { top: 58%; font-size: min(15cqw, 32cqh); }
.rocker {
  position: absolute;
  width: min(79cqw, 77cqh);
  aspect-ratio: 2.08;
  bottom: 9%;
  border-radius: 100px;
  background: var(--diode-control);
}
.wide .rocker { right: var(--pad); top: 50%; width: 49%; translate: 0 -50%; }
.rocker > svg { position: absolute; width: 100%; height: 100%; left: 0; fill: var(--diode-outline); }
.knob {
  position: absolute;
  display: grid;
  place-items: center;
  height: 84%;
  aspect-ratio: 1;
  left: 4%;
  top: 8%;
  border-radius: 50%;
  background: var(--diode-filled);
  color: var(--diode-on-filled);
  transition: left .32s cubic-bezier(.25,.78,.28,1), background .2s, color .2s;
}
.knob .icon { width: 50%; height: 50%; }
[aria-checked="true"] .knob { left: 55.62%; background: var(--diode-signal); color: var(--diode-on-signal); }
.switch:active .knob { scale: .93; }

/* Drawing */
.matrix .hero { height: 65%; bottom: 9%; }
.wide .matrix .hero { height: 75%; bottom: 12.5%; }
.wide .matrix .corner { display: none; }
.matrix .value { font-size: min(12cqw, 25cqh); }
.matrix circle { fill: currentColor; transition: transform var(--fast), fill .18s; transform-box: fill-box; transform-origin: center; }
.matrix .accent { fill: var(--diode-signal); }
.matrix .empty { transform: scale(0); }
.pips { display: flex; gap: 6px; position: absolute; bottom: 15%; left: var(--pad); }
.pips i { width: 6px; height: 6px; background: var(--diode-outline); border-radius: 50%; }
.pips .active { background: var(--diode-signal); }
@media (prefers-reduced-motion: reduce) {
  .frame *, .frame *::before { transition: none !important; }
}
`;

const widgetLabel = '<span data-label id="label"></span>';
const viewIcon = (paths) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const playback = viewIcon('<path class="play" d="M7 4.5L19 12 7 19.5Z"/><path class="pause" d="M6.5 5h3v14h-3zM14.5 5h3v14h-3z"/>');
const repeatView = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");

// The clock face stays legible at five dots per digit, even in a single column.
const clockGlyphs = [
  [14, 17, 17, 17, 17, 17, 14], [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 2, 4, 8, 31], [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2], [31, 16, 16, 30, 1, 1, 30],
  [14, 16, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8],
  [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 1, 14],
];

function clockFace(text) {
  let left = 0;
  let dots = "";
  for (const digit of text) {
    const colon = digit === ":";
    const width = colon ? 1 : 5;
    const rows = colon ? [0, 0, 1, 0, 1, 0, 0] : clockGlyphs[digit];
    rows.forEach((bits, y) => {
      for (let x = 0; x < width; x++) {
        if (bits & (1 << (width - x - 1))) dots += `<circle cx="${left + x + .5}" cy="${y + .5}" r=".421"/>`;
      }
    });
    left += width + 1;
  }
  return dots;
}

function halftonePlanet() {
  // Project a single light on the visible hemisphere. Larger dots face the light.
  const dots = [];
  const step = 100 / 14;
  for (let y = -14; y <= 14; y++) {
    for (let x = -14; x <= 14; x++) {
      const depth = 14 ** 2 - x * x - y * y;
      if (depth < 0) continue;
      const light = Math.max(0, (-.32 * x - .75 * y + .58 * Math.sqrt(depth)) / 14);
      const radius = step * (.086 + .373 * light);
      dots.push(`<circle cx="${x * step}" cy="${y * step}" r="${radius}"/>`);
    }
  }
  return `<svg class="planet" viewBox="-145 -137 290 274" aria-hidden="true">
    <g transform="rotate(-29)">
      <path d="M-153 0A153 45 0 0 1 153 0"/>
      <circle r="100" fill="var(--diode-card)"/>
      <g fill="currentColor">${dots.join("")}</g>
      <path class="gap" d="M153 0A153 45 0 0 1 -153 0"/>
      <path class="front" d="M153 0A153 45 0 0 1 -153 0"/>
      <circle class="satellite" r="13"/>
    </g>
  </svg>`;
}

function mountClock({ widget, paint, emit, calm }) {
  const full = widget.span === 2;
  const seconds = '<svg class="seconds" viewBox="0 0 150 10" aria-hidden="true"><path d="M0 5H150"/><circle cy="5" r="4"/></svg>';
  const view = paint(`<button type="button" class="view clock">
    ${widgetLabel}
    <svg class="digits" viewBox="0 0 25 7" preserveAspectRatio="xMinYMid meet" role="img"></svg>
    <span class="hint"></span>
    ${full ? halftonePlanet() : seconds}
  </button>`);
  const digits = view.querySelector(".digits");
  const hint = view.querySelector(".hint");
  const marker = view.querySelector(full ? ".satellite" : ".seconds circle");
  const date = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
  const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  let is24 = !!widget.value;
  let lastMinute;
  let next;
  function refresh() {
    clearTimeout(next);
    const now = new Date();
    const hour = now.getHours();
    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== lastMinute) {
      lastMinute = minute;
      const time = [is24 ? hour : hour % 12 || 12, now.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
      const suffix = is24 ? "" : hour < 12 ? " AM" : " PM";
      digits.innerHTML = clockFace(time);
      digits.setAttribute("aria-label", time + suffix);
      hint.textContent = is24 ? date.format(now) : shortDate.format(now) + " ·" + suffix;
      view.title = is24 ? "Use 12-hour time" : "Use 24-hour time";
    }
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    if (full) {
      const angle = calm.matches ? .63 : sec * Math.PI / 30;
      marker.setAttribute("cx", 153 * Math.cos(angle));
      marker.setAttribute("cy", 45 * Math.sin(angle));
    } else {
      marker.setAttribute("cx", 3 + Math.floor(sec) * 144 / 59);
    }
    next = setTimeout(refresh, full && !calm.matches && !document.hidden ? 50 : 1000 - now.getMilliseconds());
  }
  view.onclick = () => {
    is24 = !is24;
    lastMinute = null;
    refresh();
    emit("format", Number(is24));
  };
  refresh();
  return () => clearTimeout(next);
}

function mountTimer({ widget, paint, emit, calm }) {
  const ticks = repeatView(60, i =>
    `<line x1="50" y1="4" x2="50" y2="${i % 5 ? 7.5 : 11}" transform="rotate(${i * 6} 50 50)"/>`);
  const view = paint(`<section class="view timer" aria-labelledby="label">
    ${widgetLabel}
    <button class="reset" type="button" aria-label="Reset timer">
      ${viewIcon('<path d="M4 10A8.25 8.25 0 1 1 6 18M4 4.5V10H9.5"/>')}<span>Reset</span>
    </button>
    <div class="dial">
      <svg viewBox="0 0 100 100" aria-hidden="true">${ticks}<circle class="sweep" cx="50" cy="5" r="3.1"/></svg>
      <button class="run" type="button">${playback}</button>
    </div>
    <span class="value remaining" role="timer"></span>
  </section>`);
  const run = view.querySelector(".run");
  const display = view.querySelector(".remaining");
  const sweep = view.querySelector(".sweep");
  const lines = view.querySelectorAll("line");
  const total = widget.value * 60;
  let remaining = total;
  let deadline = 0;
  let next;
  let progress;
  function render() {
    const seconds = Math.ceil(remaining);
    display.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
    view.classList.toggle("running", !!deadline);
    run.setAttribute("aria-label", deadline ? "Pause timer" : "Start timer");
    lines.forEach((line, i) => line.classList.toggle("spent", i * total >= seconds * 60));
    sweep.style.transform = `rotate(${6 * (total - remaining)}deg)`;
    if (deadline) next = setTimeout(update, (remaining - seconds + 1) * 1000);
  }
  function update() {
    remaining = Math.max(0, (deadline - Date.now()) / 1000);
    if (!remaining) {
      deadline = 0;
      progress?.cancel();
      render();
      emit("finish", 0);
    } else {
      render();
    }
  }
  function stop() {
    clearTimeout(next);
    progress?.cancel();
    deadline = 0;
  }
  run.onclick = () => {
    if (deadline) {
      remaining = Math.max(0, (deadline - Date.now()) / 1000);
      stop();
    } else {
      if (!remaining) remaining = total;
      deadline = Date.now() + remaining * 1000;
      if (!calm.matches) {
        const angle = 6 * (total - remaining);
        progress = sweep.animate(
          [{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${angle + 360}deg)` }],
          { duration: 60000, iterations: Infinity },
        );
      }
    }
    render();
    emit(deadline ? "start" : remaining ? "pause" : "finish", Math.ceil(remaining));
  };
  view.querySelector(".reset").onclick = () => {
    stop();
    remaining = total;
    render();
    emit("reset", total);
  };
  render();
  return stop;
}

function mountBreathe({ widget, paint, emit, calm }) {
  const petals = repeatView(20, i => `<use href="#petal" transform="rotate(${i * 18})"/>`);
  const view = paint(`<button class="view breathe" type="button">
    ${widgetLabel}<span class="corner">${playback}</span>
    <span class="extra value"></span><span class="hint"></span><span class="hint cycle extra">${widget.value}s cycle</span>
    <span class="hero"><svg viewBox="-100 -100 200 200" aria-hidden="true">
      <defs><ellipse id="petal"/></defs>
      <g class="petals">${petals}</g><circle class="core" r="8"/>
    </svg></span>
  </button>`);
  const group = view.querySelector(".petals");
  const petal = view.querySelector("#petal");
  const core = view.querySelector(".core");
  const hint = view.querySelector(".hint");
  const value = view.querySelector(".value");
  const cycle = widget.value * 1000;
  let offset = 0;
  let start = null;
  let frame;
  let phaseTick;
  let lastPhase;
  function animate() {
    const running = start !== null;
    const elapsed = offset + (running ? performance.now() - start : 0);
    const phase = elapsed % cycle / cycle;
    const state = running ? (phase < .5 ? "Inhale" : "Exhale") : offset ? "Paused" : "Ready";
    if (lastPhase !== state) {
      lastPhase = state;
      value.textContent = state;
      hint.textContent = state === "Ready" ? `${widget.value}s cycle` : state;
      view.setAttribute("aria-label", running ? `Pause breathing · ${state}` : "Start breathing");
    }
    // A rotating set of ellipses slides apart on the inhale, then closes into a denser rosette.
    const breath = calm.matches ? .45 : .5 - .5 * Math.cos(phase * 2 * Math.PI);
    const radius = 30 + 18 * breath;
    group.setAttribute("transform", `rotate(${breath * 27})`);
    petal.setAttribute("cy", -radius);
    petal.setAttribute("rx", 24 - 8 * breath);
    petal.setAttribute("ry", 49 - 2 * breath);
    core.setAttribute("r", 9 + 4 * breath);
    if (!running) return;
    if (calm.matches) phaseTick = setTimeout(animate, cycle / 2 - elapsed % (cycle / 2));
    else frame = requestAnimationFrame(animate);
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(phaseTick);
  }
  view.onclick = () => {
    if (start !== null) {
      offset += performance.now() - start;
      start = null;
      stop();
    } else {
      start = performance.now();
    }
    view.classList.toggle("running", start !== null);
    animate();
    emit(start !== null ? "start" : "pause", widget.value);
  };
  animate();
  return stop;
}

function mountLevel({ widget, paint, emit }) {
  const count = widget.span === 2 ? 43 : 29;
  const bars = repeatView(count, i =>
    `<rect x="${4 * i}" y="0" width="2.7" height="100" rx="1.35" ry="3"/>`);
  const view = paint(`<label class="view level">
    ${widgetLabel}
    <span class="value" aria-hidden="true"><span></span><small>%</small></span>
    <span class="wave">
      <svg viewBox="0 0 ${4 * count - 1.3} 100" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>
      <input type="range" min="0" max="100" step="1" aria-labelledby="label">
    </span>
  </label>`);
  const slider = view.querySelector("input");
  const segments = view.querySelectorAll("rect");
  const figure = view.querySelector(".value span");
  function setLevel(value) {
    figure.textContent = value;
    slider.setAttribute("aria-valuetext", value + "%");
    const cursor = Math.round((count - 1) * value / 100);
    segments.forEach((bar, i) => {
      // The peaks travel with the thumb while the ends taper away.
      const offset = (i - cursor) / count;
      const envelope = Math.sin(i * Math.PI / (count - 1));
      const wave = .14 + .53 * Math.cos(offset * 13) ** 2 + .25 * Math.cos(offset * 31) ** 2;
      const amplitude = i === cursor ? 1 : .08 + envelope * wave * (.4 + value / 180);
      bar.style.transform = `scaleY(${amplitude})`;
      bar.setAttribute("class", i < cursor ? "lit" : i === cursor ? "cursor" : "");
    });
  }
  slider.value = widget.value;
  setLevel(widget.value);
  slider.oninput = () => {
    setLevel(slider.valueAsNumber);
    emit("change", slider.valueAsNumber);
  };
}

function mountSwitch({ widget, paint, emit }) {
  const holes = repeatView(2, side => repeatView(12, i =>
    `<circle cx="${14.5 + side * 52 + i % 4 * 5}" cy="${19 + Math.floor(i / 4) * 5}" r="1.35"/>`));
  const view = paint(`<button class="view switch" type="button" role="switch" aria-labelledby="label">
    ${widgetLabel}
    <span class="value" aria-hidden="true"></span>
    <span class="rocker">
      <svg viewBox="0 0 100 48" aria-hidden="true">${holes}</svg>
      <span class="knob">${viewIcon('<path d="M12 3v9M7 6.5a8 8 0 1 0 10 0"/>')}</span>
    </span>
  </button>`);
  let checked = !!widget.value;
  function render() {
    view.setAttribute("aria-checked", checked);
    view.querySelector(".value").textContent = checked ? "On" : "Off";
  }
  view.onclick = () => {
    checked = !checked;
    render();
    emit("change", Number(checked));
  };
  render();
}

// All four drawings share the same 15 × 15 cells, so a lit dot stays in place between motifs.
const dotMotifs = [
  ["Flower", [
    "......ooo......",
    "..oo..ooo..oo..",
    ".oooo.ooo.oooo.",
    ".oooo.ooo.oooo.",
    "..oooo...oooo..",
    "....o.xxx.o....",
    "oooo.xxxxx.oooo",
    "oooo.xxxxx.oooo",
    "oooo.xxxxx.oooo",
    "....o.xxx.o....",
    "..oooo...oooo..",
    ".oooo.ooo.oooo.",
    ".oooo.ooo.oooo.",
    "..oo..ooo..oo..",
    "......ooo......",
  ]],
  ["Heart", [
    "...............",
    "..ooo.....ooo..",
    ".oooooo.oooooo.",
    "ooooooooooooooo",
    "oooo..ooo..oooo",
    "ooo.........ooo",
    "ooo..xx.xx..ooo",
    ".ooo.xxxxx.ooo.",
    ".oooo.xxx.oooo.",
    "..oooo.x.oooo..",
    "...oooo.oooo...",
    "....ooooooo....",
    ".....ooooo.....",
    "......ooo......",
    ".......o.......",
  ]],
  ["Bolt", [
    ".....ooo.......",
    "...ooooo..x....",
    "..ooo....xx.o..",
    ".ooo....xx..oo.",
    ".oo....xxx..oo.",
    "oo....xxx....oo",
    "oo...xxxxxx..oo",
    "oo..xxxxxxx..oo",
    "oo..xxxxxx...oo",
    "oo....xxx....oo",
    ".oo..xxx....oo.",
    ".oo..xx....ooo.",
    "..o.xx....ooo..",
    "....x..ooooo...",
    ".......ooo.....",
  ]],
  ["Star", [
    "......o........",
    "......o.....x..",
    ".....ooo...xxx.",
    ".....ooo..xxxxx",
    "....ooooo..xxx.",
    "..ooooooooo.x..",
    "ooooooooooooo..",
    "..ooooooooo....",
    "....ooooo......",
    ".....ooo....o..",
    "..x..ooo...ooo.",
    ".xxx..o...ooooo",
    "xxxxx.o....ooo.",
    ".xxx........o..",
    "..x............",
  ]],
];

function mountMatrix({ widget, paint, emit }) {
  const cells = repeatView(225, i => `<circle cx="${i % 15 + .5}" cy="${Math.floor(i / 15) + .5}" r=".423"/>`);
  const view = paint(`<button class="view matrix" type="button" title="Next drawing">
    ${widgetLabel}
    <span class="corner">${viewIcon('<path d="M4 10V7h16l-3.5-3.5M20 14v3H4l3.5 3.5"/>')}</span>
    <span class="hero"><svg viewBox="0 0 15 15" aria-hidden="true">${cells}</svg></span>
    <span class="value extra"></span>
    <span class="pips extra" aria-hidden="true">${repeatView(4, () => "<i></i>")}</span>
  </button>`);
  const grid = view.querySelectorAll("circle");
  const pips = view.querySelectorAll("i");
  let index = widget.value;
  function show() {
    const [name, motif] = dotMotifs[index];
    view.querySelector(".value").textContent = name;
    view.setAttribute("aria-label", `${widget.label} · ${name}. Next drawing`);
    pips.forEach((pip, i) => pip.classList.toggle("active", i === index));
    grid.forEach((dot, i) => {
      const row = Math.floor(i / 15);
      const col = i % 15;
      const ink = motif[row][col];
      dot.style.transitionDelay = Math.round(14 * Math.hypot(row - 7, col - 7)) + "ms";
      dot.setAttribute("class", ink === "." ? "empty" : ink === "x" ? "accent" : "");
    });
  }
  view.onclick = () => {
    index = (index + 1) % dotMotifs.length;
    show();
    emit("change", index);
  };
  show();
}

const widgetViews = {
  clock: mountClock, timer: mountTimer, breathe: mountBreathe,
  level: mountLevel, switch: mountSwitch, matrix: mountMatrix,
};

export function mountWidget(root, widget, emit) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // All HTML is static or calculated geometry. Labels are untrusted plain text.
  function paint(markup) {
    root.innerHTML = `<style>${widgetStyles}</style><div class="frame ${widget.span === 2 ? "wide" : ""}">${markup}</div>`;
    const view = root.querySelector(".view");
    const label = view.querySelector("[data-label]");
    label.textContent = widget.label;
    label.title = widget.label;
    return view;
  }
  const stop = widgetViews[widget.kind]({ widget, paint, emit, calm });
  return () => {
    stop?.();
    root.replaceChildren();
  };
}
