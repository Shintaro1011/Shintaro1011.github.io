// Finger-drawn scratch pad (the real exam allows paper, not calculators).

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
  let canvas = null, ctx = null, current = null, activeId = null, sawPen = false;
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
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  return {
    attach(el) {
      canvas = el; ctx = el.getContext("2d");
      size();
      el.onpointerdown = (e) => {
        if (e.pointerType === "pen") sawPen = true;
        if (sawPen && e.pointerType === "touch") return; // palm resting on the screen while using a pen
        if (current) return;                              // a second finger
        e.preventDefault(); el.setPointerCapture(e.pointerId);
        activeId = e.pointerId;
        current = { w: width, pts: [pt(e)] }; strokes.push(current); redraw();
      };
      el.onpointermove = (e) => {
        if (!current || e.pointerId !== activeId) return;
        e.preventDefault();
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        let moved = false;
        for (const ev of evs.length ? evs : [e]) moved = addPoint(current.pts, pt(ev)) || moved;
        if (moved) redraw();
      };
      el.onpointerup = el.onpointercancel = (e) => { if (e.pointerId === activeId) { current = null; activeId = null; onChange(); } };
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
