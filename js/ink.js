// Writing straight on the question page, like a printed question sheet.
// The pen always writes; fingers scroll and choose as usual, unless finger writing is turned on.
// A stroke belongs to the block it starts on ([data-ink]: the question, one choice...), so it moves with that block.
import { dropSelection, takesOver } from "./later.js";
import { addPoint, strokePath } from "./memo.js";

const INK = "#FF7F57", WIDTH = 2.6, ERASE_R = 14, TAP_MOVE = 6, TAP_REST = 1000, GHOST_MS = 400;

// A short still touch presses what is under it. Right after writing it is ink (the dots of が, ず...).
export function isTap(pts, sinceInk) {
  const [x, y] = pts[0];
  return sinceInk >= TAP_REST && pts.every((p) => Math.hypot(p[0] - x, p[1] - y) < TAP_MOVE);
}
export function hitStroke(pts, [x, y], r) {
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
    if (Math.hypot(ax + t * dx - x, ay + t * dy - y) <= r) return true;
  }
  return false;
}
export const scaled = (pts, from, to) => (!from || Math.abs(from - to) < 1 ? pts : pts.map(([x, y]) => [(x * to) / from, (y * to) / from]));

export function createInk({ root, onChange = () => {}, onMode = () => {} }) {
  let strokes = [], past = [], regions = [], cur = null, pan = null;
  let finger = false, erase = false, readOnly = false, lastInk = -Infinity, ghostUntil = 0;
  const now = () => performance.now();
  const round = (n) => Math.round(n * 10) / 10;

  const blockOf = (region, name) => (region.dataset.inkpad === name ? region : region.querySelector(`[data-ink="${name}"]`));
  const regionOf = (t) => (t instanceof Element && !t.closest("canvas,input,textarea,.sheet") ? t.closest("[data-inkpad]") : null);
  const local = (block, x, y) => { const r = block.getBoundingClientRect(); return [round(x - r.left), round(y - r.top)]; };

  function trace(ctx, pts) {
    ctx.beginPath();
    for (const [op, ...a] of strokePath(pts)) {
      if (op === "D") { ctx.arc(a[0], a[1], WIDTH / 2 + 0.6, 0, Math.PI * 2); ctx.fill(); return; }
      if (op === "M") ctx.moveTo(...a); else if (op === "L") ctx.lineTo(...a); else ctx.quadraticCurveTo(...a);
    }
    ctx.stroke();
  }
  function redraw() {
    for (const g of regions) {
      const box = g.canvas.getBoundingClientRect();
      g.ctx.clearRect(0, 0, box.width, box.height);
      for (const s of strokes) {
        const block = blockOf(g.el, s.a);
        if (!block) continue;
        const r = block.getBoundingClientRect();
        g.ctx.save();
        g.ctx.translate(r.left - box.left, r.top - box.top);
        trace(g.ctx, scaled(s.pts, s.w, r.width));
        g.ctx.restore();
      }
    }
  }
  function size(g) {
    const w = g.el.clientWidth, h = g.el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    g.canvas.width = Math.round(w * dpr); g.canvas.height = Math.round(h * dpr);
    g.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.ctx.strokeStyle = g.ctx.fillStyle = INK; g.ctx.lineWidth = WIDTH; g.ctx.lineCap = g.ctx.lineJoin = "round";
  }
  const watch = new ResizeObserver(() => { regions.forEach(size); redraw(); });
  const keep = () => { past.push(strokes); if (past.length > 60) past.shift(); };
  const modes = () => { root.classList.toggle("ink-finger", finger && !readOnly); onMode(); };

  function down(e) {
    const region = !readOnly && regionOf(e.target);
    if (!region) return;
    const pen = e.pointerType === "pen" || e.pointerType === "stylus";
    if (pen && finger) { finger = false; modes(); }
    if (!pen && !finger) return;
    if (pen) { pan = null; dropSelection(); }
    if (cur && takesOver(e, cur.type)) { if (pen && cur.type === "touch") cancel(); else finish(cur); }
    if (cur) { // a second finger scrolls instead of writing
      if (!pen && cur.id !== e.pointerId && cur.type === "touch") { cancel(); pan = { id: e.pointerId, y: e.clientY }; }
      return;
    }
    if (pan) return;
    const block = e.target.closest("[data-ink]") || region;
    cur = { id: e.pointerId, type: e.pointerType, target: e.target, block, raw: [[e.clientX, e.clientY]], before: strokes, erasing: erase,
      s: { a: block.dataset.ink || region.dataset.inkpad, w: round(block.getBoundingClientRect().width), pts: [local(block, e.clientX, e.clientY)] } };
    if (erase) rub(e.clientX, e.clientY);
  }
  function rub(x, y) {
    const left = strokes.filter((s) => !regions.some((g) => {
      const block = blockOf(g.el, s.a);
      if (!block) return false;
      const r = block.getBoundingClientRect();
      return hitStroke(scaled(s.pts, s.w, r.width), [x - r.left, y - r.top], ERASE_R);
    }));
    if (left.length !== strokes.length) { strokes = left; redraw(); }
  }
  function move(e) {
    if (pan && e.pointerId === pan.id) { window.scrollBy(0, pan.y - e.clientY); pan.y = e.clientY; return; }
    if (!cur || e.pointerId !== cur.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const g = regions.find((x) => x.el.contains(cur.block));
    for (const ev of evs.length ? evs : [e]) {
      cur.raw.push([ev.clientX, ev.clientY]);
      if (cur.erasing) { rub(ev.clientX, ev.clientY); continue; }
      const pts = cur.s.pts;
      if (!addPoint(pts, local(cur.block, ev.clientX, ev.clientY)) || !g) continue;
      // Only the newest piece is drawn while writing; the whole page is redrawn when the stroke ends.
      const box = g.canvas.getBoundingClientRect(), r = cur.block.getBoundingClientRect(), n = pts.length;
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], from = n > 2 ? mid(pts[n - 3], pts[n - 2]) : pts[0];
      g.ctx.save(); g.ctx.translate(r.left - box.left, r.top - box.top);
      g.ctx.beginPath(); g.ctx.moveTo(...from); g.ctx.quadraticCurveTo(...pts[n - 2], ...mid(pts[n - 2], pts[n - 1])); g.ctx.stroke();
      g.ctx.restore();
    }
  }
  function cancel() { if (cur) strokes = cur.before; cur = null; redraw(); }
  // Keeps what was written so far.
  function finish(c) {
    cur = null;
    if (c.erasing) { if (strokes !== c.before) { past.push(c.before); onChange(); } return; }
    keep(); strokes = [...strokes, c.s]; lastInk = now();
    redraw(); onChange();
  }
  function up(e) {
    if (pan) { if (e.pointerId === pan.id) pan = null; return; }
    if (!cur || e.pointerId !== cur.id) return;
    const c = cur;
    if (e.type === "pointercancel") return c.type !== "touch" && c.s.pts.length > 1 ? finish(c) : cancel();
    cur = null;
    ghostUntil = now() + GHOST_MS;
    const button = c.target.closest("button,summary,a[href]");
    if (button && !button.disabled && isTap(c.raw, now() - lastInk)) { strokes = c.before; redraw(); button.click(); return; }
    finish(c);
  }
  // The browser's own click after a pen stroke (or from the palm) must not press anything; taps are pressed in up().
  function ghost(e) { if (e.isTrusted && (cur || now() < ghostUntil)) { e.preventDefault(); e.stopPropagation(); } }
  function touch(e) {
    if (readOnly || !regionOf(e.target)) return;
    const stylus = [...e.changedTouches].some((t) => t.touchType === "stylus");
    if (stylus || finger || cur || now() - lastInk < 300) { if (e.cancelable) e.preventDefault(); }
  }

  const on = [[root, "pointerdown", down], [window, "pointermove", move], [window, "pointerup", up], [window, "pointercancel", up], [document, "click", ghost, true],
    [root, "touchstart", touch, { passive: false }], [root, "touchmove", touch, { passive: false }]];
  on.forEach(([t, ...a]) => t.addEventListener(...a));

  return {
    // Called after every render: puts a clear sheet over each writable part of the page.
    attach({ locked = false } = {}) {
      watch.disconnect(); cur = pan = null; readOnly = locked;
      regions = [...root.querySelectorAll("[data-inkpad]")].map((el) => {
        const canvas = document.createElement("canvas");
        canvas.className = "ink"; canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3";
        el.appendChild(canvas);
        return { el, canvas, ctx: canvas.getContext("2d") };
      });
      regions.forEach((g) => { size(g); watch.observe(g.el); });
      root.classList.toggle("ink-finger", finger && !readOnly);
      redraw();
    },
    get: () => strokes,
    set(list) { strokes = list || []; past = []; cur = null; },
    undo() { if (!past.length) return; strokes = past.pop(); redraw(); onChange(); },
    clear() { if (!strokes.length) return; keep(); strokes = []; redraw(); onChange(); },
    setFinger(v) { finger = v; modes(); }, finger: () => finger,
    setErase(v) { erase = v; modes(); }, erase: () => erase,
    destroy() { watch.disconnect(); on.forEach(([t, ...a]) => t.removeEventListener(...a)); },
  };
}
