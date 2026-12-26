// 科目B exam-style questions: how one is answered, run and recorded. A question under way is plain data; every function returns a new one.
import { runSim, show } from "./bsim.js";
import { PAST } from "./bpast.js";
import { ORIG } from "./borig.js";

export const CATS = [
  { n: 1, title: "基本のプログラム", note: "代入・分岐・くり返し", icon: "kb1" },
  { n: 2, title: "配列・文字列", note: "番号の範囲に注意", icon: "kb4" },
  { n: 3, title: "関数と再帰", note: "呼び出した所へ戻る", icon: "kb3" },
  { n: 4, title: "データ構造", note: "スタック・キュー・リスト・木", icon: "kb2" },
  { n: 5, title: "整列と探索", note: "途中の形を追う", icon: "list" },
  { n: 6, title: "いろいろな応用", note: "ビット・計算・データの分析", icon: "book" },
];
// In each group our own questions come first, then the past ones.
export const EXAM_B = CATS.flatMap((c) => [...ORIG, ...PAST].filter((q) => q.cat === c.n));
export const examB = (id) => EXAM_B.find((q) => q.id === id);
export const EXAM_XP = { ok: 30, ng: 10 }; // once a day for each question
export const TARGET_MS = 5 * 60000;

// ---------- the program with one answer put in ----------
export function fillCode(q, k) {
  const parts = [].concat(q.opts[k]), names = [...new Set((q.code.match(/【[a-z]?】/g) || []))].sort();
  const put = (s) => names.reduce((t, n, i) => t.replaceAll(n, parts[i]), s);
  return q.code.split("\n").map((s) => { // an answer of several lines keeps the place of its first line
    const alone = /^( *)(【[a-z]?】)$/.exec(s);
    return alone ? parts[names.indexOf(alone[2])].split("\n").map((x) => alone[1] + x).join("\n") : put(s);
  }).join("\n");
}
export function runWith(q, k, { call = "" } = {}) {
  const code = (q.fix || []).reduce((s, [from, to]) => s.replaceAll(from, to), fillCode(q, k));
  return runSim(code, call || q.cases?.[k] || q.call || q.want?.[0][0] || "", { init: q.init, classes: q.classes });
}
// What the question asks about, as text.
export function outcome(q, r) {
  if (r.error) return "停止";
  if (q.count) return String(r.steps.filter((s) => s.line === q.count[0] && (q.count[1] === undefined || s.cond === q.count[1])).length);
  if (q.look) return show(r.globals[q.look]);
  if (q.first) return r.out[q.first - 1];
  if (q.at) return q.at.map((p) => show(p.reduce((v, i) => v[i - 1], r.results[0]))).join(" / ");
  return r.results.some((v) => v !== null) ? r.results.map((v) => show(v)).join(" / ") : r.out.join(",");
}

// ---------- answering ----------
export const newExam = (id) => ({ id, phase: "ask", pick: null, ok: null, ms: 0, run: null, pos: 0, ran: null });
export const pickOpt = (d, i) => (d.phase === "ask" ? { ...d, pick: i } : d);
export const tickExam = (d, ms) => (d.phase === "ask" ? { ...d, ms: d.ms + ms } : d);
export const answerExam = (d) => (d.phase !== "ask" || d.pick === null ? d : { ...d, phase: "done", ok: d.pick === examB(d.id).ans });
// Runs answer k on a case where the chosen answer goes wrong, so that both can be compared. got / want: the outcome and what it should be.
export function openRun(d, k) {
  const q = examB(d.id), go = (i, call) => runWith(q, i, { call });
  let call = "", want = null;
  if (q.want && !q.cases) [call, want] = q.want.find(([c, w]) => outcome(q, go(d.pick, c)) !== w) || q.want[0];
  else if (q.cases) want = q.want[0][1];
  const run = go(k, call);
  return { ...d, phase: "run", ran: k, run, pos: 0, call: call || q.cases?.[k] || q.call || "", got: outcome(q, run), want };
}
export const moveRun = (d, by) => ({ ...d, pos: Math.max(0, Math.min(d.run.steps.length - 1, d.pos + by)) });
export const closeRun = (d) => ({ ...d, phase: "done", run: null });

export function finishExam(kb, d, today) {
  const old = kb.ex[d.id], rec = { times: (old?.times || 0) + 1, right: (old?.right || 0) + (d.ok ? 1 : 0), last: today, ok: d.ok };
  return { kb: { ...kb, ex: { ...kb.ex, [d.id]: rec } }, xp: old?.last === today ? 0 : d.ok ? EXAM_XP.ok : EXAM_XP.ng };
}
export const okCount = (kb) => EXAM_B.filter((q) => kb.ex[q.id]?.ok).length;
export function nextExam(kb, not = null) {
  const list = EXAM_B.filter((q) => q.id !== not), r = (q) => kb.ex[q.id], oldest = (l) => [...l].sort((a, b) => r(a).last.localeCompare(r(b).last))[0];
  const wrong = list.filter((q) => r(q) && !r(q).ok);
  return list.find((q) => !r(q)) || (wrong.length ? oldest(wrong) : oldest(list));
}
