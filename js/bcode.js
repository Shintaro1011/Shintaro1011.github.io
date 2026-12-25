// 科目B: a small interpreter for the exam's pseudo-language. It runs a program and records every step.
// step = { line, kind, vars, names, changed, note, hint, ask }  (vars: the values AFTER the step)

const SPEC = /\s+|の要素数|の商|の余り|[A-Za-z_]\w*|\d+|[←＋－×÷＝≠＜＞≤≥()（）[\]{},，]/y;
function tokens(src) {
  const out = [];
  SPEC.lastIndex = 0;
  while (SPEC.lastIndex < src.length) {
    const at = SPEC.lastIndex, m = SPEC.exec(src);
    if (!m) throw new Error(`読めない文字: ${src.slice(at)}`);
    if (m[0].trim()) out.push(m[0]);
  }
  return out;
}

// ---------- expressions ----------
const LEVELS = [["or"], ["and"], ["＝", "≠", "＜", "＞", "≤", "≥"], ["＋", "－"], ["×", "÷", "mod"]];
export function parseExpr(src) {
  const t = tokens(src);
  let i = 0;
  const eat = (x) => { if (t[i] !== x) throw new Error(`${x} がない: ${src}`); i++; };
  function level(n) {
    if (n === LEVELS.length) return unary();
    let a = level(n + 1);
    while (LEVELS[n].includes(t[i])) {
      const op = t[i++], b = level(n + 1);
      a = { op, a, b };
      if (op === "÷") {
        if (t[i] !== "の商" && t[i] !== "の余り") throw new Error(`÷ には の商／の余り が必要: ${src}`);
        a.tail = t[i++];
      }
    }
    return a;
  }
  function unary() {
    if (t[i] === "not") { i++; return { not: unary() }; }
    if (t[i] === "－") { i++; return { num: -Number(t[i++]) }; }
    return atom();
  }
  function atom() {
    const x = t[i++];
    if (x === "(") { const e = level(0); eat(")"); return { paren: e }; }
    if (x === "{") {
      const list = [];
      while (t[i] !== "}") { list.push(level(0)); if (t[i] === ",") i++; }
      i++;
      return { list };
    }
    if (/^\d/.test(x)) return { num: Number(x) };
    if (!/^[A-Za-z_]/.test(x || "")) throw new Error(`式が読めない: ${src}`);
    if (t[i] === "[") { i++; const idx = level(0); eat("]"); return { name: x, idx }; }
    if (t[i] === "の要素数") { i++; return { len: x }; }
    return { name: x };
  }
  const e = level(0);
  if (i !== t.length) throw new Error(`式の余り: ${src}`);
  return e;
}

export const fmt = (v) => (v === undefined ? "未定" : v === true ? "真" : v === false ? "偽" : Array.isArray(v) ? `{${v.map(fmt).join(", ")}}` : String(v).replace("-", "－"));

function element(e, vars) {
  const arr = vars[e.name], k = evaluate(e.idx, vars);
  if (!Array.isArray(arr) || k < 1 || k > arr.length) throw new Error(`${e.name}[${k}] は範囲の外`);
  return k;
}
export function evaluate(e, vars) {
  if ("num" in e) return e.num;
  if (e.paren) return evaluate(e.paren, vars);
  if (e.not) return !evaluate(e.not, vars);
  if (e.list) return e.list.map((x) => evaluate(x, vars));
  if (e.len) return vars[e.len].length;
  if (e.idx) return vars[e.name][element(e, vars) - 1];
  if (e.name) {
    if (vars[e.name] === undefined) throw new Error(`${e.name} に値がない`);
    return vars[e.name];
  }
  const a = evaluate(e.a, vars);
  if (e.op === "and") return a && evaluate(e.b, vars);
  if (e.op === "or") return a || evaluate(e.b, vars);
  const b = evaluate(e.b, vars);
  switch (e.op) {
    case "＋": return a + b;
    case "－": return a - b;
    case "×": return a * b;
    case "÷": return e.tail === "の商" ? Math.trunc(a / b) : a % b;
    case "mod": return a % b;
    case "＝": return a === b;
    case "≠": return a !== b;
    case "＜": return a < b;
    case "＞": return a > b;
    case "≤": return a <= b;
    default: return a >= b;
  }
}
// The expression with the current values written in: "sum ＋ data[i]" -> "7 ＋ 2".
export function filled(e, vars) {
  if (e.paren) return `(${filled(e.paren, vars)})`;
  if (e.not) return `not ${filled(e.not, vars)}`;
  if (e.op) return `${filled(e.a, vars)} ${e.op} ${filled(e.b, vars)}${e.tail ? ` ${e.tail}` : ""}`;
  return fmt(evaluate(e, vars));
}
// What each name in the expression is right now: ["sum＝7", "data[2]＝2"].
export function lookups(e, vars, out = []) {
  const add = (s) => { if (!out.includes(s)) out.push(s); };
  if (e.paren) lookups(e.paren, vars, out);
  else if (e.not) lookups(e.not, vars, out);
  else if (e.op) { lookups(e.a, vars, out); lookups(e.b, vars, out); }
  else if (e.len) add(`${e.len}の要素数＝${vars[e.len].length}`);
  else if (e.idx) { lookups(e.idx, vars, out); add(`${e.name}[${element(e, vars)}]＝${fmt(evaluate(e, vars))}`); }
  else if (e.name) add(`${e.name}＝${fmt(vars[e.name])}`);
  return out;
}
const isLiteral = (e) => "num" in e || !!e.list;
const isPlain = (e) => isLiteral(e) || (!!e.name && !e.idx);

// ---------- statements ----------
const TYPE = "(?:整数型|論理型)(?:の配列)?";
const RE = {
  head: new RegExp(`^○(?:${TYPE}: )?(\\w+)\\((.*)\\)$`),
  decl: new RegExp(`^${TYPE}: (.+)$`),
  for: /^for \((\w+) を (.+) から (.+) まで (.+) ずつ(増やす|減らす)\)$/,
  cond: /^(if|elseif|while) \((.+)\)$/,
  append: /^(\w+)の末尾 に (.+) の値 を追加する$/,
  assign: /^(\w+)(?:\[(.+)\])? ← (.+)$/,
  ret: /^return (.+)$/,
};
export function parseProgram(code) {
  const rows = code.split("\n").map((s, k) => ({ s: s.trim(), line: k + 1 })).filter((r) => r.s);
  const h = RE.head.exec(rows[0].s);
  if (!h) throw new Error("1行目は ○ で始める");
  const params = h[2] ? h[2].split(", ").map((p) => p.split(": ")[1]) : [];
  let i = 1;
  function block(stops) {
    const out = [];
    while (i < rows.length && !stops.test(rows[i].s)) out.push(stmt(rows[i++]));
    return out;
  }
  function close(word, open) { if (!rows[i] || rows[i].s !== word) throw new Error(`${open}行目に ${word} がない`); i++; }
  function stmt({ s, line }) {
    let m;
    if (s === "do") {
      const body = block(/^while \(/);
      const end = rows[i++], c = end && RE.cond.exec(end.s);
      if (!c) throw new Error(`${line}行目の do に while がない`);
      return { k: "do", line, body, cond: parseExpr(c[2]), condLine: end.line };
    }
    if ((m = RE.for.exec(s))) {
      const body = block(/^endfor$/);
      close("endfor", line);
      return { k: "for", line, v: m[1], from: parseExpr(m[2]), to: parseExpr(m[3]), by: parseExpr(m[4]), up: m[5] === "増やす", body };
    }
    if ((m = RE.cond.exec(s)) && m[1] === "while") {
      const body = block(/^endwhile$/);
      close("endwhile", line);
      return { k: "while", line, cond: parseExpr(m[2]), body };
    }
    if (m && m[1] === "if") {
      const arms = [{ line, cond: parseExpr(m[2]), body: block(/^(elseif \(|else$|endif$)/) }];
      let other = null;
      while (rows[i] && rows[i].s !== "endif") {
        const r = rows[i++], c = RE.cond.exec(r.s);
        if (c) arms.push({ line: r.line, cond: parseExpr(c[2]), body: block(/^(elseif \(|else$|endif$)/) });
        else other = block(/^endif$/);
      }
      close("endif", line);
      return { k: "if", arms, other };
    }
    if ((m = RE.ret.exec(s))) return { k: "return", line, e: parseExpr(m[1]) };
    if ((m = RE.append.exec(s))) return { k: "append", line, name: m[1], e: parseExpr(m[2]) };
    if ((m = RE.decl.exec(s))) {
      const a = /^(\w+) ← (.+)$/.exec(m[1]);
      return a ? { k: "assign", line, name: a[1], idx: null, e: parseExpr(a[2]) } : { k: "decl", line, names: m[1].split(", ") };
    }
    if ((m = RE.assign.exec(s))) return { k: "assign", line, name: m[1], idx: m[2] ? parseExpr(m[2]) : null, e: parseExpr(m[3]) };
    throw new Error(`${line}行目が読めない: ${s}`);
  }
  const body = block(/^$/);
  return { name: h[1], params, body };
}

// ---------- run ----------
export function runProgram(code, args, limit = 400) {
  const prog = parseProgram(code), vars = {}, steps = [];
  const clone = () => JSON.parse(JSON.stringify(vars, (_, v) => v)); // undefined values drop out; names keep them
  const names = [];
  const declare = (n) => { if (!names.includes(n)) names.push(n); };
  function push(line, kind, note, extra = {}) {
    if (steps.length >= limit) throw new Error("終わらないプログラム");
    steps.push({ line, kind, note, vars: clone(), names: [...names], changed: null, ask: null, hint: "", ...extra });
  }
  const DONE = { done: true };
  const reads = (e) => `${lookups(e, vars).join("、")}`;
  function test(line, e, yes, no) {
    const v = evaluate(e, vars);
    push(line, "cond", `${filled(e, vars)} は ${fmt(v)} → ${v ? yes : no}`, { hint: reads(e), ask: { type: "bool", label: "この条件は 真？ 偽？", value: v } });
    return v;
  }
  function runBlock(list) { for (const s of list) { const r = exec(s); if (r) return r; } return null; }
  function exec(s) {
    if (s.k === "decl") {
      s.names.forEach((n) => { declare(n); vars[n] = undefined; });
      push(s.line, "decl", `${s.names.join(" と ")} を用意する（まだ値は入っていない）`);
      return null;
    }
    if (s.k === "assign") {
      const v = evaluate(s.e, vars), hint = reads(s.e), work = `（${s.e.idx ? `${s.e.name}[${element(s.e, vars)}] の値` : s.e.name ? `${s.e.name} の値` : s.e.len ? `${s.e.len}の要素数` : filled(s.e, vars)}）`;
      let target = s.name, at = null;
      if (s.idx) { at = element({ name: s.name, idx: s.idx }, vars); target = `${s.name}[${at}]`; vars[s.name][at - 1] = v; }
      else { declare(s.name); vars[s.name] = v; }
      const idxHint = s.idx && !isLiteral(s.idx) ? `入れる場所は ${target}` : "";
      push(s.line, "assign", `${target} に ${fmt(v)} を入れる${isLiteral(s.e) ? "" : work}`, {
        changed: { name: s.name, at }, hint: [hint, idxHint].filter(Boolean).join("、"),
        ask: isLiteral(s.e) || Array.isArray(v) ? null : { type: "num", label: `${target} に入る値は？`, value: v },
      });
      return null;
    }
    if (s.k === "append") {
      const v = evaluate(s.e, vars), hint = reads(s.e);
      vars[s.name] = [...vars[s.name], v];
      push(s.line, "assign", `${s.name} の末尾に ${fmt(v)} を追加する`, { changed: { name: s.name, at: vars[s.name].length }, hint, ask: { type: "num", label: `${s.name} の末尾に追加される値は？`, value: v } });
      return null;
    }
    if (s.k === "return") {
      const v = evaluate(s.e, vars), hint = reads(s.e);
      push(s.line, "return", `${fmt(v)} を返して終わる${isPlain(s.e) ? "" : `（${filled(s.e, vars)}）`}`, { hint, value: v, ask: isPlain(s.e) || Array.isArray(v) ? null : { type: "num", label: "返す値（戻り値）は？", value: v } });
      return DONE;
    }
    if (s.k === "if") {
      for (const [k, a] of s.arms.entries()) {
        const next = k < s.arms.length - 1 ? "次の elseif へ" : s.other ? "else の中へ" : "endif の次へ";
        if (test(a.line, a.cond, "すぐ下の行へ", next)) return runBlock(a.body);
      }
      return s.other ? runBlock(s.other) : null;
    }
    if (s.k === "while") {
      while (test(s.line, s.cond, "中へ入る", "くり返しを抜ける")) { const r = runBlock(s.body); if (r) return r; }
      return null;
    }
    if (s.k === "do") {
      do { const r = runBlock(s.body); if (r) return r; } while (test(s.condLine, s.cond, "do へ戻ってもう1回", "くり返しを抜ける"));
      return null;
    }
    // for: the bounds are fixed when the loop starts
    const from = evaluate(s.from, vars), to = evaluate(s.to, vars), by = evaluate(s.by, vars);
    declare(s.v);
    for (let x = from; s.up ? x <= to : x >= to; x += s.up ? by : -by) {
      vars[s.v] = x;
      push(s.line, "for", x === from ? `${s.v} を ${fmt(x)} にして始める（${fmt(to)} まで）` : `${s.v} を ${fmt(x)} にして、もう1回`, { changed: { name: s.v, at: null } });
      const r = runBlock(s.body);
      if (r) return r;
    }
    delete vars[s.v];
    names.splice(names.indexOf(s.v), 1);
    push(s.line, "for", `${fmt(to)} まで終わったので、くり返しを抜ける`);
    return null;
  }
  prog.params.forEach((p) => {
    if (!(p in args)) throw new Error(`引数 ${p} がない`);
    declare(p); vars[p] = Array.isArray(args[p]) ? [...args[p]] : args[p];
  });
  const call = `${prog.name}(${prog.params.map((p) => fmt(args[p])).join(", ")})`;
  push(1, "call", `${call} で呼び出す`);
  const r = runBlock(prog.body);
  if (!r) push(code.trimEnd().split("\n").length, "end", "最後まで来たので終わる");
  const last = steps[steps.length - 1];
  return { call, steps, result: last.value, vars: last.vars };
}
