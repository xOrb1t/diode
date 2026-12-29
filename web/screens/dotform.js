import "../lib/diode.js";
import { clock } from "./screen.js";
import { layout, parse } from "../studio/drawing.js";

const $ = (id) => document.getElementById(id);
const date = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

function showTime() {
  const now = new Date();
  const hours = now.getHours();
  const full = $("hours").checked;
  const suffix = full ? "" : hours < 12 ? " AM" : " PM";
  const time = clock((full ? hours : hours % 12 || 12) * 60 + now.getMinutes()).padStart(5, "0");
  $("time").text = time;
  $("time").label = time + suffix;
  $("date").textContent = date.format(now) + suffix;
}

$("hours").addEventListener("change", showTime);
showTime();
setInterval(showTime, 1000);

// Project a light onto the visible hemisphere. Larger dots face the light.
function sphere() {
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
  return dots.join("");
}
$("sphere").innerHTML = sphere();

const flower = parse(`
......www......
..ww..www..ww..
.wwww.www.wwww.
.wwww.www.wwww.
..wwww...wwww..
....w.rrr.w....
wwww.rrrrr.wwww
wwww.rrrrr.wwww
wwww.rrrrr.wwww
....w.rrr.w....
..wwww...wwww..
.wwww.www.wwww.
.wwww.www.wwww.
..ww..www..ww..
......www......
`);

function showDrawing() {
  let artwork;
  try {
    const saved = localStorage.getItem("diode-theme-art");
    if (saved) artwork = layout(parse(saved), 240, 240);
  } catch {
    // Storage may be disabled or contain an invalid drawing.
  }
  const { dots, radius } = artwork?.dots.length ? artwork : layout(flower, 240, 240);
  const colors = { w: "text", r: "signal", g: "outline", d: "control" };
  $("drawing").innerHTML = dots.map(({ cx, cy, ink }) =>
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="var(--diode-${colors[ink]})"/>`).join("");
}
showDrawing();
addEventListener("storage", ({ key }) => {
  if (key === "diode-theme-art" || key === null) showDrawing();
});

const duration = 25 * 60 * 1000;
let remaining = duration;
let deadline = 0;
let tick;
$("ticks").innerHTML = Array.from({ length: 60 }, (_, i) =>
  `<line x1="50" y1="1" x2="50" y2="${i % 5 ? 5 : 8}" transform="rotate(${i * 6} 50 50)"/>`).join("");

// A suspended tab may miss ticks. Read the deadline, rather than counting events.
function renderTimer() {
  clearTimeout(tick);
  if (deadline) {
    remaining = Math.max(0, deadline - performance.now());
    if (!remaining) deadline = 0;
  }
  $("remaining").textContent = clock(Math.ceil(remaining / 1000)).padStart(5, "0");
  $("run").firstElementChild.name = deadline ? "pause" : "play";
  $("run").setAttribute("aria-label", deadline ? "Pause timer" : "Start timer");
  const lit = Math.ceil(60 * remaining / duration);
  Array.from($("ticks").children).forEach((line, i) => line.classList.toggle("spent", i >= lit));
  if (deadline) tick = setTimeout(renderTimer, remaining % 1000 || 1000);
}

$("run").addEventListener("click", () => {
  if (deadline) {
    remaining = Math.max(0, deadline - performance.now());
    deadline = 0;
  } else {
    deadline = performance.now() + (remaining || duration);
  }
  renderTimer();
});
$("reset").addEventListener("click", () => {
  remaining = duration;
  deadline = 0;
  renderTimer();
});
