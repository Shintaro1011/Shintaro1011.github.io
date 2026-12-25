// Puts the finished design's pictures (art.js) on a page: inline SVG with ids that never clash.
import { ART } from "./art.js";

let count = 0;
// Shapes of one picture, for use inside a bigger SVG.
export function artBody(name) {
  const body = ART[name][1];
  if (!/ id="/.test(body)) return body;
  const k = `-${++count}`;
  return body.replace(/ id="([\w-]+)"/g, ` id="$1${k}"`).replace(/url\(#([\w-]+)\)/g, `url(#$1${k})`);
}
export function art(name, w, h = w, attrs = "") {
  return `<svg viewBox="${ART[name][0]}" width="${w}" height="${h}" aria-hidden="true" ${attrs}>${artBody(name)}</svg>`;
}

// Small line marks the screens use besides the icon files.
const MARKS = {
  check: "M4.500 13l5 5L20 6.500", cross: "M6 6l12 12M18 6L6 18", next: "M5 12h14M13 6l6 6-6 6", down: "M6 9.500l6 6 6-6", plus: "M12 5v14M5 12h14",
  undo: "M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4", trash: "M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13", pen: "M4 18c4-6 7 4 11-2s3-8 5-9",
  eraser: "M8.500 19.500L3.500 14.500 14 4l6.500 6.500-9 9zM9 9l6.500 6.500M8.500 19.500H21",
  big: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7", small: "M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1", warn: "M12 4l9 16H3zM12 10v5M12 17.500v.1", book: "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3", flag: "M5 21V4M5 5h12l-2.500 4L17 13H5", quest: "M5 4h14v14l-7 3-7-3zM10 9a2 2 0 1 1 2.500 2v1.500M12 15v.1",
  kb1: "M4 7h16v11H4zM8 12.500h8M12 9v7", kb2: "M12 3v5M12 8L5 14v6M12 8l7 6v6", kb3: "M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5", kb4: "M3 8h18v8H3zM9 8v8M15 8v8",
};
export function icon(name, size = 20, attrs = "") {
  const shape = MARKS[name] ? `<path d="${MARKS[name]}"/>` : ART[`icon-${name}`][1];
  return `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${name === "hp" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${attrs}>${shape}</svg>`;
}
export const starArt = (size) => `<svg viewBox="0 0 28 28" width="${size}" height="${size}" aria-hidden="true"><path d="M14 2l3.400 8.600 8.600 3.400-8.600 3.400-3.400 8.600-3.400-8.600-8.600-3.400 8.600-3.400z" fill="#F2C46D"/></svg>`;

// Game ids -> pictures.
export const medalArt = (rank, size = 26) => art(`medal-${["", "copper", "silver", "gold"][rank]}`, size);

// A ring gauge with its label in the middle.
export function ring(rate, inner, size = 128) {
  const len = 2 * Math.PI * 54;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true"><circle cx="64" cy="64" r="54" fill="none" stroke="#0A2320" stroke-width="13"/>
    ${rate > 0 ? `<circle cx="64" cy="64" r="54" fill="none" stroke="#F2C46D" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(len * Math.min(1, rate)).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 64 64)"/>` : ""}</svg><div>${inner}</div></div>`;
}
