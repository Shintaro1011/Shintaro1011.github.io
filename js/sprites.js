// Scenes: a chapter's room with its enemy, and the road to the castle. The shapes come from the finished design (art.js).
import { artBody } from "./draw.js";
import { ART } from "./art.js";

const KIND_ART = { slime: "monster-slime", bat: "monster-bat", mushroom: "monster-kinoko", ghost: "monster-obake", mimic: "monster-mimic", eyeball: "monster-medama",
  spider: "monster-kumo", wisp: "monster-hinotama", snake: "monster-hebi", imp: "monster-koakuma", golem: "boss-golem", dragon: "boss-dragon", knight: "boss-knight" };
export const MONSTER_KINDS = Object.keys(KIND_ART);
// Where the crown sits on each enemy: x, y, size, tilt.
const CROWN = { slime: [100, 60, 0.95, 0], bat: [100, 62, 0.8, 0], mushroom: [100, 30, 0.95, 0], ghost: [100, 34, 0.95, 0], mimic: [96, 22, 0.95, -4], eyeball: [100, 30, 0.95, 0],
  spider: [100, 91, 0.8, 0], wisp: [100, 40, 0.8, 0], snake: [101, 26, 0.95, 0], imp: [100, 40, 0.8, 0], golem: [130, 30, 1, 0], dragon: [130, 30, 1, 0], knight: [130, 30, 1, 0] };

const KINDS_BY_CHAPTER = {
  2: ["slime", "mushroom", "slime"], 3: ["bat", "wisp", "ghost"], 4: ["mimic", "eyeball", "slime"],
  5: ["spider", "ghost", "bat"], 6: ["imp", "snake", "eyeball"], 7: ["snake", "spider", "mushroom"],
  8: ["wisp", "slime", "imp"], 9: ["ghost", "mimic", "mushroom"], 10: ["imp", "bat", "wisp"],
};
const BOSSES = [["golem", "#9aa9b3"], ["dragon", "#4fbf6a"], ["knight", "#5a74b0"], ["dragon", "#e0483a"], ["golem", "#9a6ad0"], ["knight", "#4a5068"]];
const COLORS = ["#4fd0f0", "#7ed957", "#c27df0", "#ff8f5a", "#ffd24a", "#6f95ff", "#ff6fae", "#3fe0b0"];

export function monsterFor(point, isBoss) {
  const chapter = point?.chapter || 2;
  if (isBoss) { const [kind, color] = BOSSES[(chapter - 2) % BOSSES.length]; return { kind, color, chapter, boss: true }; }
  const kinds = KINDS_BY_CHAPTER[chapter] || KINDS_BY_CHAPTER[2];
  const n = [...String(point?.id || "")].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
  return { kind: kinds[n % kinds.length], color: COLORS[Math.floor(n / kinds.length) % COLORS.length], chapter };
}

const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#5fd4e8");
// Being hit: both open eyes become > <.
function shutEyes(body) {
  const eye = /<g transform="translate\((\d+) (\d+)\)[^"]*"><ellipse rx="9"[\s\S]*?<\/g>/g;
  let n = 0;
  return body.replace(eye, (_, x, y) => {
    const d = n++ ? [Number(x) + 7, -11] : [Number(x) - 7, 11];
    return `<path d="M${d[0]} ${y - 7}l${d[1]} 7 ${-d[1]} 7" stroke="#1A1530" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  });
}
// One enemy alone (a row of beaten enemies, say).
export function monsterSvg(monster, size) {
  const name = KIND_ART[monster.kind];
  return `<svg viewBox="${ART[name][0]}" width="${size}" height="${size}" aria-hidden="true" style="--body:${safeColor(monster.color)}">${artBody(name)}</svg>`;
}

// opts: strong (crown), tower (the tower's room), fx ("hit" | "critical" | "defeat"), gone (beaten), fresh (play the motion once), view (crop).
export function sceneSvg(monster, { strong = false, tower = false, fx = "", gone = false, fresh = false, enter = false, view = "0 0 400 260" } = {}) {
  const ch = monster.chapter || 2, room = tower ? "room-tower" : `room-ch${ch >= 2 && ch <= 10 ? ch : 2}`;
  let body = artBody(KIND_ART[monster.kind]);
  if (fx) body = shutEyes(body);
  if (strong) { const [x, y, s, r] = CROWN[monster.kind]; body += `<g class="crown" transform="translate(${x} ${y}) scale(${s}) rotate(${r})">${ART.crown[1]}</g>`; }
  const big = ART[KIND_ART[monster.kind]][0] !== "0 0 200 200";
  const anim = fresh ? (gone ? " go-out" : fx ? " go-hit" : " go-sway") : enter ? " enemy-in" : "";
  return `<svg class="room" viewBox="${view}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g data-room="${room}">${artBody(room)}</g>
    <g class="mon${big ? " boss" : ""}${gone ? " gone" : ""}" style="--body:${safeColor(monster.color)}"><g class="act${anim}${monster.rare ? " rare" : ""}">${body}</g></g>
    ${fx ? `<g class="fx${fresh ? " new" : ""}" data-fx="${fx}"><g>${artBody(`fx-${fx}`)}</g></g>` : ""}</svg>`;
}

// Home: the road to the demon castle. progress 0..1 walks the hero up it.
const ROADS = {
  "scene-home": [[158, 238, 0.92], [214, 214, 0.72], [262, 188, 0.55], [296, 162, 0.42], [314, 138, 0.32]],
  "scene-home-tall": [[198, 392, 1.02], [240, 368, 0.86], [212, 334, 0.62], [240, 312, 0.5], [274, 288, 0.4]],
};
function road(name, p) {
  const at = ROADS[name], t = Math.max(0, Math.min(1, p)) * (at.length - 1), i = Math.min(at.length - 2, Math.floor(t)), f = t - i;
  const [x, y, s] = at[i].map((v, k) => (v + (at[i + 1][k] - v) * f).toFixed(2));
  const hero = `<g transform="translate(${x} ${y}) scale(${s})">${ART.walker[1]}</g>`, scene = artBody(name);
  return scene.includes("<!--hero-->") ? scene.replace("<!--hero-->", hero) : scene + hero;
}
export const roadSvg = (progress) => `<svg class="wide-road" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${road("scene-home", progress)}</svg>
  <svg class="tall-road" viewBox="0 0 390 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${road("scene-home-tall", progress)}</svg>`;
