// Finger-drawn scratch pad (the real exam allows paper, not calculators).

import { dropSelection, takesOver } from "./later.js";

// Path through a stroke: straight to the first midpoint, quadratic curves between midpoints, straight to the end.
// "D" marks a single dot.
export function strokePath(s) {
  if (s.length < 2) return [["D", s[0][0], s[0][1]]];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const out = [["M", s[0][0], s[0][1]], ["L", ...mid(s[0], s[1])]];
  for (let i = 1; i < s.length - 1; i++) out.push(["Q", s[i][0], s[i][1], ...mid(s[i], s[i + 1])]);
  out.push(["L", s[s.length - 1][0], s[s.length - 1][1]]);
  return out;
}

// Add a point unless it is jitter (less than 1px from the last one).
export function addPoint(s, p) {
  const last = s[s.length - 1];
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1) return false;
  s.push(p);
  return true;
}

export function createMemo({ onChange = () => {} } = {}) {
  let strokes = [];
  let canvas = null, ctx = null, current = null, activeId = null, activeType = "", sawPen = false;
  let width = 2.5;

  function size() {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }
  function draw(st) {
    ctx.lineWidth = st.w;
    ctx.beginPath();
    for (const [op, ...a] of strokePath(st.pts)) {
      if (op === "D") { ctx.arc(a[0], a[1], st.w / 2 + 0.5, 0, Math.PI * 2); ctx.fill(); return; }
      if (op === "M") ctx.moveTo(a[0], a[1]);
      else if (op === "L") ctx.lineTo(a[0], a[1]);
      else ctx.quadraticCurveTo(a[0], a[1], a[2], a[3]);
    }
    ctx.stroke();
  }
  function redraw() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.strokeStyle = ctx.fillStyle = "#f3ead8"; ctx.lineCap = ctx.lineJoin = "round";
    strokes.forEach(draw);
  }
  // Only the newest piece is drawn while writing; everything is drawn again when the stroke ends.
  function drawEnd(st) {
    const p = st.pts, n = p.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.lineWidth = st.w; ctx.beginPath();
    ctx.moveTo(...(n > 2 ? mid(p[n - 3], p[n - 2]) : p[0]));
    ctx.quadraticCurveTo(...p[n - 2], ...mid(p[n - 2], p[n - 1]));
    ctx.stroke();
  }
  const pt = (e, r = canvas.getBoundingClientRect()) => [e.clientX - r.left, e.clientY - r.top];
  const hold = (e) => { if (e.cancelable) e.preventDefault(); }; // no long press, double tap or scrolling on the pad

  return {
    attach(el) {
      canvas = el; ctx = el.getContext("2d"); current = null; activeId = null;
      for (const t of ["touchstart", "touchmove", "touchend"]) el.addEventListener(t, hold, { passive: false });
      size();
      el.onpointerdown = (e) => {
        if (e.pointerType === "pen") sawPen = true;
        if (sawPen && e.pointerType === "touch") return; // palm resting on the screen while using a pen
        if (current) {
          if (!takesOver(e, activeType)) return; // a second finger
          if (activeType === "touch" && e.pointerType !== "touch") strokes.splice(strokes.indexOf(current), 1); // the palm's mark
          redraw();
        }
        e.preventDefault(); dropSelection();
        try { el.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
        activeId = e.pointerId; activeType = e.pointerType;
        current = { w: width, pts: [pt(e)] }; strokes.push(current); draw(current);
      };
      el.onpointermove = (e) => {
        if (!current || e.pointerId !== activeId) return;
        e.preventDefault();
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        const r = canvas.getBoundingClientRect();
        for (const ev of evs.length ? evs : [e]) if (addPoint(current.pts, pt(ev, r))) drawEnd(current);
      };
      el.onpointerup = el.onpointercancel = (e) => { if (e.pointerId === activeId) { current = null; activeId = null; redraw(); onChange(); } };
      window.onresize = () => { if (canvas && canvas.isConnected) size(); };
    },
    undo() { if (!strokes.length) return; strokes.pop(); if (canvas) redraw(); onChange(); },
    clear() { if (!strokes.length) return; strokes = []; if (canvas) redraw(); onChange(); },
    get: () => JSON.parse(JSON.stringify(strokes)),
    set(list) { strokes = JSON.parse(JSON.stringify(list || [])); current = null; activeId = null; if (canvas && canvas.isConnected) redraw(); },
    reset() { strokes = []; current = null; activeId = null; },
    toggleWidth() { width = width > 3 ? 2.5 : 4.5; return width > 3; },
    thick: () => width > 3,
  };
}
