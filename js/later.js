// Saves handwriting shortly after the pen rests, so that saving never holds up the next stroke.
// The page is remembered with the call: a save for another page writes the waiting one first.
export function later(write, ms = 600) {
  let job = null, timer = 0;
  const now = () => { clearTimeout(timer); const j = job; job = null; if (j) write(...j); };
  const soon = (page, ...rest) => {
    if (job && JSON.stringify(job[0]) !== JSON.stringify(page)) now();
    job = [page, ...rest];
    clearTimeout(timer); timer = setTimeout(now, ms);
  };
  return { soon, now };
}
// Whether a new touch may start while another stroke is still open: the pen beats a resting palm,
// and a first touch (or a second pen) means that the end of the open stroke never arrived.
export const takesOver = (e, openType) => { const pen = e.pointerType !== "touch"; return pen || (openType === "touch" && e.isPrimary); };
export function dropSelection() { const s = window.getSelection?.(); if (s && !s.isCollapsed) s.removeAllRanges(); }
