// 科目B trace drill: how one practice goes. A drill is plain data; every function returns a new one.
import { runProgram } from "./bcode.js";
import { ITEMS, itemById } from "./bitems.js";
import { shuffle } from "./random.js";

export const DRILL_XP = 10; // once a day for each item

const nextAsk = (steps, from) => { for (let i = from; i < steps.length; i++) if (steps[i].ask) return i; return -1; };

// mode: "see" (step through) or "fill" (answer each value)
export function newDrill(id, mode, rng, args = null) {
  const item = itemById(id);
  args = args || item.args(rng);
  const run = runProgram(item.code, args);
  const choices = shuffle([item.goal.a, ...item.goal.w], rng);
  const d = { id, mode, args, run, pos: 0, from: 0, input: "", tries: 0, miss: 0, asked: 0, phase: "trace", last: null, choices, pick: null };
  return mode === "see" ? d : { ...d, pos: nextAsk(run.steps, 0) };
}

export const seeMove = (d, by) => ({ ...d, pos: Math.max(0, Math.min(d.run.steps.length - 1, d.pos + by)) });

export function typeKey(d, k) {
  if (d.phase !== "trace" || d.last?.reveal) return d;
  let s = d.input;
  if (k === "del") s = s.slice(0, -1);
  else if (k === "-") s = s.startsWith("-") ? s.slice(1) : `-${s}`;
  else if (s.replace("-", "").length < 5) s += k;
  return { ...d, input: s };
}

function advance(d) {
  const pos = nextAsk(d.run.steps, d.pos + 1);
  return pos < 0 ? { ...d, from: d.pos + 1, input: "", tries: 0, phase: "goal" } : { ...d, from: d.pos + 1, pos, input: "", tries: 0 };
}

// v: a number or true/false. A number may be tried twice (a hint in between); true/false only once.
export function answerStep(d, v) {
  if (d.phase !== "trace" || d.last?.reveal) return d;
  const st = d.run.steps[d.pos], ok = v === st.ask.value;
  if (ok) return advance({ ...d, asked: d.asked + 1, last: { ok: true, note: st.note } });
  if (st.ask.type === "num" && !d.tries) return { ...d, tries: 1, miss: d.miss + 1, input: "", last: { ok: false, hint: st.hint } };
  return { ...d, asked: d.asked + 1, miss: d.miss + (d.tries ? 0 : 1), last: { ok: false, reveal: true, note: st.note, hint: st.hint } };
}
export const goOn = (d) => (d.last?.reveal ? advance({ ...d, last: null }) : d);
export const pickGoal = (d, i) => (d.phase !== "goal" ? d : { ...d, phase: "done", pick: i, goalOk: d.choices[i] === itemById(d.id).goal.a });

export const newKb = () => ({ done: {}, ex: {} }); // done: trace drills, ex: exam questions (bexam.js)
// Records a finished "fill" drill. first: the first time today, so it earns XP.
export function finishDrill(kb, d, today) {
  const old = kb.done[d.id], perfect = !d.miss && d.goalOk;
  const rec = { times: (old?.times || 0) + 1, last: today, perfect: !!old?.perfect || perfect };
  return { kb: { ...kb, done: { ...kb.done, [d.id]: rec } }, xp: old?.last === today ? 0 : DRILL_XP };
}
// What to do next: the first item not finished yet, then the one not yet perfect, then the one left longest.
export function nextItem(kb, not = null) {
  const list = ITEMS.filter((x) => x.id !== not), r = (x) => kb.done[x.id];
  return list.find((x) => !r(x)) || list.find((x) => !r(x).perfect) || [...list].sort((a, b) => r(a).last.localeCompare(r(b).last))[0];
}
