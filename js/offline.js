// The app cannot be started without a connection (its host allows no service worker), but once open it plays on:
// questions and code are already in memory, and the figures are fetched ahead here.
const FIG = /^img:/;
export function figureFiles(items) {
  const out = new Set();
  for (const q of items) {
    if (q.img) out.add(q.img);
    for (const c of [q.answer, ...(q.wrong || [])]) if (FIG.test(c)) out.add(c.slice(4));
  }
  return [...out];
}

const ready = new Map(); // file -> blob: address
export const figureSrc = (file) => ready.get(file) || file;
export async function fetchFigures(items) {
  let ok = true;
  for (const file of figureFiles(items)) {
    if (ready.has(file)) continue;
    try {
      const res = await fetch(file);
      if (!res.ok) throw new Error(String(res.status));
      ready.set(file, URL.createObjectURL(await res.blob()));
    } catch { ok = false; }
  }
  return ok;
}
