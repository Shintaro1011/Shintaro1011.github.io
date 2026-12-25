// Passing the record by copy and paste between the Claude version (the hub) and a home-screen version (a device).
// Both sides can have played meanwhile, so a three-way merge needs the state both already hold.
// The device remembers it, one for each text it has sent: bases[n] = what both hold if text n was the last the hub took.
// The hub only notes that number, in its save (state.links), so any device using the Claude version can receive.
import { mergeStates } from "./merge.js";
import { newState, upgrade } from "./save.js";
const KEY = "kihonRpgHandover", MARK = "KRPG2:", MAX_BASES = 4;
const copy = (x) => JSON.parse(JSON.stringify(x));

export function createHandover({ storage, device }) {
  const read = (state) => {
    let h = null;
    try { h = JSON.parse(storage.getItem(KEY) || "null"); } catch { /* start again */ }
    return h || { id: Math.random().toString(36).slice(2, 10), n: 0, hubAt: 0, bases: [{ n: 0, state: newState(state.startDate) }] };
  };
  const write = (h) => { try { storage.setItem(KEY, JSON.stringify(h)); return true; } catch { return false; } };
  const baseFor = (bases, got) => bases.find((b) => b.n >= got);
  const merge = (b, m, t) => { const d = m.startDate; return mergeStates(upgrade(b, d), upgrade(m, d), upgrade(t, d)); };

  return {
    // What the text holds. On a device it only counts once sent() has been called with it.
    make(state) {
      if (!device) return { from: "claude", state: copy(state) };
      const h = read(state), last = h.bases[h.bases.length - 1];
      const n = last.n && last.at === state.updatedAt ? last.n : h.n + 1;
      return { from: h.id, n, bases: h.bases.filter((b) => b.n < n), state: copy(state) };
    },
    sent(code) {
      if (!device) return true;
      const h = read(code.state);
      if (code.n <= h.n) return true;
      const bases = [...h.bases, { n: code.n, at: code.state.updatedAt, state: code.state }];
      if (bases.length > MAX_BASES) bases.splice(1, bases.length - MAX_BASES);
      return write({ ...h, id: code.from, n: code.n, bases });
    },
    // -> { state } with both sides' progress, or { error }
    receive(mine, code) {
      if (device !== (code.from === "claude")) return { error: "sameSide" };
      if (!device) {
        const got = mine.links?.[code.from] || 0;
        if (code.n <= got) return { error: "already" };
        const base = baseFor(code.bases, got);
        if (!base) return { error: "lost" };
        const state = merge(base.state, mine, code.state);
        state.links = { ...(mine.links || {}), [code.from]: code.n };
        return { state };
      }
      const h = read(mine), theirs = code.state, got = theirs.links?.[h.id] || 0;
      if ((theirs.updatedAt || 0) < h.hubAt) return { error: "old" };
      const base = baseFor(h.bases, got);
      if (!base) return { error: "lost" };
      const state = merge(base.state, mine, theirs);
      const bases = [{ n: got, state: theirs }, ...h.bases.filter((b) => b.n > got).map((b) => ({ n: b.n, state: merge(base.state, b.state, theirs) }))];
      return write({ ...h, hubAt: theirs.updatedAt || 0, bases }) ? { state } : { error: "full" };
    },
    everReceived: () => { try { return !!JSON.parse(storage.getItem(KEY) || "null")?.hubAt; } catch { return false; } },
  };
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
// Squeezed text, safe to paste anywhere. "z" = compressed, "p" = plain (older browsers).
export async function pack(code) {
  let bytes = new TextEncoder().encode(JSON.stringify(code)), kind = "p";
  if (typeof CompressionStream === "function") { bytes = await through(bytes, new CompressionStream("gzip")); kind = "z"; }
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const body = btoa(s);
  return `${MARK}${kind}:${body.length}:${body}`; // the length tells a text that was cut off
}
// -> what pack() was given, or { error: "empty" | "other" | "short" | "broken", detail }
export async function unpack(text) {
  const t = String(text ?? "").replace(/\s+/g, "");
  if (!t) return { error: "empty", detail: "" };
  // The last one, should it have been pasted twice. KRPG1 (first release) had no length.
  const at = Math.max(t.lastIndexOf(MARK), t.lastIndexOf("KRPG1:"));
  if (at < 0) return { error: "other", detail: `${t.length}文字・${t.slice(0, 12)}` };
  const m = t.slice(at).match(/^KRPG(?:2:([pz]):(\d+):|1:([pz]))([A-Za-z0-9+/=]*)/);
  const got = m ? m[4].length : 0, want = m && m[2] ? Number(m[2]) : got;
  if (!m || got < want) return { error: "short", detail: `${got}/${want || "?"}文字` };
  try {
    let bytes = Uint8Array.from(atob(m[4].slice(0, want)), (c) => c.charCodeAt(0));
    if ((m[1] || m[3]) === "z") bytes = await through(bytes, new DecompressionStream("gzip"));
    const c = JSON.parse(new TextDecoder().decode(bytes));
    const ok = typeof c.from === "string" && Number.isFinite(c.state?.player?.level) && (c.from === "claude" || (Number.isFinite(c.n) && Array.isArray(c.bases)));
    return ok ? c : { error: "broken", detail: "中身" };
  } catch (e) { return { error: "broken", detail: `${got}文字・${String(e?.message || e).slice(0, 80)}` }; }
}
export const summary = (s) => ({ level: Number(s.player.level), streak: Number(s.streak?.count) || 0, answered: Object.values(s.records || {}).reduce((a, r) => a + (Number(r.answered) || 0), 0), at: Number(s.updatedAt) || 0 });
