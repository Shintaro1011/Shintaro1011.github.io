// The home-screen version (built by content/build_device.py): kept whole on the device by sw.js, so it opens without a connection.
export const onDevice = document.documentElement.dataset.app === "device";
const usable = onDevice && "serviceWorker" in navigator;
// An iPhone or iPad keeps the home-screen app apart from Safari: playing in Safari would start a second record.
export const inSafari = onDevice && navigator.standalone === false;

let state = "wait"; // wait -> ready | failed
export const deviceNote = () => ({ wait: "電波なしの準備中…（このまま少し待つ）", ready: "電波なしで遊べます", failed: "電波なしの準備がまだです（電波のよいところで開き直す）" })[state];

// A newer version waits until the app is opened again or comes back to its home screen: files of two versions never mix.
function switchTo(worker) {
  return new Promise((done) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
    worker.postMessage("switch");
    setTimeout(done, 3000); // it did not take over: go on with the version at hand
  });
}
export async function updateReady() {
  if (!usable) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg?.waiting && navigator.serviceWorker.controller) await switchTo(reg.waiting);
  } catch { /* the version at hand still works */ }
}

// Which font files the app's characters need (Google splits Japanese fonts into over a hundred).
export function fontFiles(css, chars) {
  const codes = [...new Set(chars)].map((c) => c.codePointAt(0)), out = [];
  for (const face of css.match(/@font-face\s*{[^}]*}/g) || []) {
    const url = face.match(/url\(["']?([^"')]+)/)?.[1], range = face.match(/unicode-range:\s*([^;}]+)/)?.[1];
    if (!url) continue;
    const parts = range ? range.split(",").map((r) => { const [a, b] = r.trim().slice(2).split("-"); return [parseInt(a, 16), parseInt(b || a, 16)]; }) : [[0, 0x10ffff]];
    if (codes.some((c) => parts.some(([a, b]) => c >= a && c <= b))) out.push(url);
  }
  return [...new Set(out)];
}
// The worker keeps every font file that passes through it.
async function keepFonts() {
  const link = document.querySelector('link[href*="fonts.googleapis.com/css"]');
  if (!link) return;
  const css = await (await fetch(link.href)).text(), chars = await (await fetch("chars.txt")).text();
  const list = fontFiles(css, chars);
  await Promise.all(Array.from({ length: 6 }, async () => { while (list.length) await fetch(list.pop()); }));
}

export async function startDevice({ isHome, changed }) {
  const set = (s) => { if (state !== s) { state = s; changed(); } };
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* old browser */ }
  if (!usable) { set("failed"); return; }
  const sw = navigator.serviceWorker;
  const prepare = async () => {
    try {
      const reg = await sw.register("sw.js");
      const worker = reg.active || reg.installing || reg.waiting;
      if (!reg.active) await new Promise((ok, no) => worker.addEventListener("statechange", () => { if (worker.state === "activated") ok(); if (worker.state === "redundant") no(new Error("not kept")); }));
      set("ready");
      if (!sw.controller) await new Promise((ok) => sw.addEventListener("controllerchange", ok, { once: true }));
      if (navigator.onLine !== false) keepFonts().catch(() => {}); // without them the device's own font is used
      return reg;
    } catch { if (sw.controller) set("ready"); else set("failed"); return null; }
  };
  let reg = await prepare();
  const look = async () => {
    if (document.visibilityState !== "visible") return;
    if (!reg) { reg = await prepare(); return; }
    if (reg.waiting && isHome()) switchTo(reg.waiting); else if (navigator.onLine !== false) reg.update().catch(() => {});
  };
  document.addEventListener("visibilitychange", look);
  window.addEventListener("online", look);
}
