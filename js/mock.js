// 模試: 20 exam-style questions in 30 minutes, answered in a row and graded at the end.
// state.mock = { active: exam in progress | null, last: the last finished exam (for review) | null, history: [{ date, correct, total, sec, ids }] }
import { buildExam } from "./questions.js";

export const MOCK_SIZE = 20;
export const MOCK_SEC = 30 * 60;
export const MOCK_XP = 5;          // per right answer (half of an ordinary question)
export const PASS_RATE = 0.6;
const HISTORY_MAX = 50;
const RECENT_EXAMS = 2;

export const newMockState = () => ({ active: null, last: null, history: [] });

function shuffle(a, rng) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

// Ids of the questions to ask: chapters take turns so none is left out, fresh questions before recently asked ones.
export function pickMock(exams, { recent = [], rng, size = MOCK_SIZE }) {
  const byCh = {};
  for (const e of exams) (byCh[e.chapter] = byCh[e.chapter] || []).push(e);
  const lists = shuffle(Object.keys(byCh), rng).map((ch) => {
    const all = shuffle(byCh[ch], rng);
    return [...all.filter((e) => !recent.includes(e.id)), ...all.filter((e) => recent.includes(e.id))];
  });
  // Fresh questions first across all chapters, then the recent ones; each pass goes round the chapters.
  const out = [];
  for (const freshPass of [true, false]) {
    let added = true;
    while (out.length < size && added) {
      added = false;
      for (const l of lists) {
        if (out.length >= size) break;
        const k = l.findIndex((e) => !out.includes(e.id) && (!freshPass || !recent.includes(e.id)));
        if (k >= 0) { out.push(l[k].id); added = true; }
      }
    }
  }
  return out;
}

export function newMock(items, rng, date) {
  return {
    date, ids: items.map((e) => e.id), qs: items.map((e) => buildExam(e, rng)),
    picks: items.map(() => -1), flags: items.map(() => false), idx: 0, leftMs: MOCK_SEC * 1000,
  };
}

export const tickMock = (m, ms) => ({ ...m, leftMs: Math.max(0, m.leftMs - ms) });
export const chooseMock = (m, i, pick) => ({ ...m, picks: m.picks.map((p, k) => (k === i ? pick : p)) });
export const flagMock = (m, i) => ({ ...m, flags: m.flags.map((f, k) => (k === i ? !f : f)) });

export function gradeMock(m, chapterOf) {
  const ok = m.qs.map((q, i) => m.picks[i] === q.correctIndex);
  const byChapter = {};
  m.ids.forEach((id, i) => {
    const ch = chapterOf(id);
    const b = (byChapter[ch] = byChapter[ch] || { correct: 0, total: 0 });
    b.total++; if (ok[i]) b.correct++;
  });
  const correct = ok.filter(Boolean).length, total = m.qs.length;
  return { ok, correct, total, pass: correct >= Math.ceil(total * PASS_RATE), byChapter };
}

export function finishMock(st, chapterOf) {
  const m = st.active;
  const result = gradeMock(m, chapterOf);
  const sec = Math.round(MOCK_SEC - m.leftMs / 1000);
  const history = [...(st.history || []), { date: m.date, correct: result.correct, total: result.total, sec, ids: m.ids }].slice(-HISTORY_MAX);
  return { active: null, last: { ...m, idx: 0, result, sec }, history };
}

export const recentMockIds = (st) => (st.history || []).slice(-RECENT_EXAMS).flatMap((h) => h.ids || []);

// Fuller explanations live in notes.json ({ id: { notes: { choice text: reason }, steps?, trap } }).
export const withNotes = (exams, notes) => exams.map((e) => (notes && notes[e.id] ? { ...e, ...notes[e.id] } : e));
