// Save data: localStorage first (instant, offline), then the artifact db (shared across devices).
import { newCards } from "./cards.js";
import { newMockState } from "./mock.js";
import { newKb } from "./bdrill.js";
import { convertRun } from "./rules.js";
import { makeConfig } from "./config.js";
import { mergeStates } from "./merge.js";
const KEY = "kihonRpgSave";
const BASE_KEY = "kihonRpgSaveBase"; // the last state this device and the db agreed on
const SENT_KEY = "kihonRpgSaveSent"; // versions sent without a reply: they may have arrived

export function newState(today) {
  return {
    schema: 1, updatedAt: 0, startDate: today,
    settings: { progress: { chapter: 3, page: 104 }, overrides: {} },
    player: { level: 1, xp: 0, unspentPoints: 0, stats: { tairyoku: 0, hint: 0, kaifuku: 0, mikiri: 0, kyusoku: 0, chie: 0, kioku: 0, chikara: 0, kouun: 0 } },
    forge: { materials: {}, weapons: [], equipped: null },
    records: {}, sections: {}, run: null, lastRun: null,
    bossCleared: {},
    streak: { count: 0, lastPlayDate: null, charms: 1, lastRefillWeek: null },
    daily: { date: null, done: 0, rewarded: false },
    weekly: { week: null, answered: 0, correct: 0, sections: {}, shownFor: null, last: null },
    secret: {},
    recent: [],
    dex: {},
    misses: { date: null, list: [] },
    tower: { best: 0, run: null },
    studyLog: {},
    cards: newCards(),
    mock: newMockState(),
    kb: newKb(),
    links: {}, // home-screen versions: number of the last text received from each (handover.js)
  };
}

// Fill in fields added in later versions so old saves keep working.
export function upgrade(s, today) {
  const base = newState(today);
  const out = { ...base, ...s };
  for (const k of ["settings", "player", "streak", "daily", "weekly", "forge", "cards", "mock", "kb"]) out[k] = { ...base[k], ...(s[k] || {}) };
  out.player.stats = { ...base.player.stats, ...((s.player || {}).stats || {}) };
  out.settings.progress = { ...base.settings.progress, ...((s.settings || {}).progress || {}) };
  return out;
}

export function merge(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
}

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: "timeout" }), ms))]);

// base = the newest remote version this device has seen (kept on the device, so it survives a restart without a connection).
// If the remote changed since then, another device played: this tab takes that state, with its own unsent progress added.
export function createStore({ storage, db, userId, today, timeoutMs = 10000 }) {
  const ref = db && userId ? db.doc(`data/users/${userId}/save`) : null;
  let pending = false, latest = null, writing = null, base = 0;

  const readLocal = () => { try { const t = storage.getItem(KEY); return t ? JSON.parse(t) : null; } catch { return null; } };
  const writeLocal = (s) => { try { storage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode etc. */ } };
  const setBase = (s) => { base = s.updatedAt || 0; try { storage.setItem(BASE_KEY, JSON.stringify(s)); } catch { try { storage.removeItem(BASE_KEY); } catch { /* private mode etc. */ } } };
  const readSent = () => { try { return JSON.parse(storage.getItem(SENT_KEY) || "[]") || []; } catch { return []; } };
  const writeSent = (l) => { try { storage.setItem(SENT_KEY, JSON.stringify(l.slice(-20))); } catch { /* private mode etc. */ } };
  // The db holds this device's own save whose reply was lost: nothing new, only the starting point moves.
  const ownSave = (remote) => { if (!readSent().includes(remote.updatedAt)) return false; setBase(remote); writeSent([]); return true; };
  const readBase = () => { try { return JSON.parse(storage.getItem(BASE_KEY) || "null"); } catch { return null; } };
  async function readRemote() {
    const snap = await timeout(ref.get(), timeoutMs);
    // A private copy: the db may hand back read-only objects, and the game changes its state in place.
    const st = snap.exists ? snap.data().state : null;
    return st ? JSON.parse(JSON.stringify(st)) : null;
  }
  function adopt(remote) {
    const from = pending && latest ? readBase() : null;
    // Merged progress is not sent yet: the caller shows it first, then flushes.
    latest = from ? mergeStates(upgrade(from, today), latest, upgrade(remote, today)) : upgrade(remote, today);
    setBase(remote);
    pending = !!from;
    writeLocal(latest);
    return latest;
  }

  async function push() {
    if (!ref || !latest) return null;
    while (writing) await writing;
    if (!pending) return null;
    let result = null;
    writing = (async () => {
      const snapshot = JSON.parse(JSON.stringify(latest));
      try {
        const remote = await readRemote();
        if (remote && (remote.updatedAt || 0) > base && !ownSave(remote)) { result = { conflict: adopt(remote) }; return; }
        writeSent([...readSent(), snapshot.updatedAt]);
        await timeout(ref.set({ state: snapshot }), timeoutMs);
        setBase(snapshot); writeSent([]);
        if (latest.updatedAt === snapshot.updatedAt) pending = false;
      } catch { pending = true; }
    })();
    try { await writing; } finally { writing = null; }
    return result;
  }

  return {
    async load() {
      let remote = null;
      if (ref) { try { remote = await readRemote(); } catch { /* offline or slow */ } }
      const local = readLocal();
      const known = ref ? readBase() : null;
      base = known ? known.updatedAt || 0 : 0;
      if (remote && local && known && (local.updatedAt || 0) > base && (remote.updatedAt || 0) > base && !ownSave(remote)) {
        latest = upgrade(local, today); pending = true;
        return adopt(remote);
      }
      if (remote) setBase(remote);
      const chosen = merge(local, remote);
      pending = !!ref && !!chosen && chosen === local && (!remote || (local.updatedAt || 0) > base);
      latest = upgrade(chosen || newState(today), today);
      return latest;
    },
    async save(s) {
      s.updatedAt = Math.max(Date.now(), (s.updatedAt || 0) + 1);
      latest = s;
      writeLocal(s);
      pending = !!ref;
      return push();
    },
    async flush() { return pending ? push() : null; },
    // Returns another device's newer state, or null.
    async refresh() {
      if (!ref) return null;
      while (writing) await writing;
      try {
        const remote = await readRemote();
        if (remote && (remote.updatedAt || 0) > base && !ownSave(remote)) return adopt(remote);
      } catch { /* offline */ }
      return null;
    },
    pendingSync: () => pending,
    hasRemote: () => !!ref,
  };
}

// A saved run that points at questions no longer in questions.json is dropped (the player returns home).
function runOk(run, pointIds) {
  const enemiesOk = run.boss || run.enemies.every((id) => pointIds.has(id));
  const questionOk = !run.question || pointIds.has(run.question.pointId);
  const modelOk = run.enemyHp != null; // runs saved before enemy HP existed
  return enemiesOk && questionOk && modelOk;
}
export function dropBrokenRun(state, pointIds) {
  let out = state;
  if (out.run && !runOk(out.run, pointIds)) out = { ...out, run: null };
  if (out.tower && out.tower.run && !runOk(out.tower.run, pointIds)) out = { ...out, tower: { ...out.tower, run: null } };
  const c = makeConfig();
  if (out.run) out = { ...out, run: convertRun(out.run, c) };
  if (out.tower && out.tower.run) out = { ...out, tower: { ...out.tower, run: convertRun(out.tower.run, c) } };
  return out;
}
