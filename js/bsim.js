// 科目B exam questions: runs a program written the way the exam prints it (functions, recursion, lists, queues, bits, output).
// runSim never throws for a program that goes wrong: the last step says why it stopped.
// step = { line, kind, note, vars, names, changed, out, stack }  (vars: name -> text, or a list of texts for an array)

const WORD = /\s+|"[^"]*"|の要素数|の文字数|の行数|の列数|の商|の余り|の値|の結果|の戻り値|の2乗|の正の平方根|の整数部分|の小数点以下を切り上げた値|個の|行|列の|未定義の値|未定義|と等しくない|と等しい|で割り切れる|より大きい|より小さい|以上|以下|が|と|[A-Za-z_]\w*|\d+(?:\.\d+)?|<<|>>|[＋－×÷＝≠＜＞≤≥≦≧∧∨▽∞()[\]{},.]/y;
function words(src) {
  const out = [];
  WORD.lastIndex = 0;
  while (WORD.lastIndex < src.length) {
    const at = WORD.lastIndex, m = WORD.exec(src);
    if (!m) throw new Error(`読めない文字: ${src.slice(at)}`);
    if (m[0].trim()) out.push(m[0]);
  }
  return out;
}

// ---------- expressions ----------
const OPS = [["or"], ["and"], ["＝", "≠", "＜", "＞", "≤", "≥", "≦", "≧"], ["∨", "▽"], ["∧"], ["<<", ">>"], ["＋", "－"], ["×", "÷", "mod"]];
const SAME = { "≦": "≤", "≧": "≥" };
const PLAIN = ["の値", "の結果", "の戻り値"]; // words that add nothing
const TAILS = { "の要素数": "len", "の文字数": "len", "の行数": "len", "の列数": "cols", "の2乗": "sq", "の正の平方根": "root", "の整数部分": "int", "の小数点以下を切り上げた値": "ceil" };
export function parse(src) {
  const t = words(src);
  let i = 0;
  const bad = () => new Error(`式が読めない: ${src}`);
  const eat = (x) => { if (t[i] !== x) throw bad(); i++; };
  const args = (end) => { const out = []; while (t[i] !== end) { out.push(level(0)); if (t[i] === ",") i++; else if (t[i] !== end) throw bad(); } i++; return out; };
  function level(n) {
    if (n === OPS.length) return unary();
    let a = level(n + 1);
    while (OPS[n].includes(t[i])) {
      const op = t[i++], b = level(n + 1);
      a = { op, a, b };
      if (op === "÷" && (t[i] === "の商" || t[i] === "の余り")) a.tail = t[i++];
    }
    if (n === 2 && t[i] === "が") { // 「a が b と等しい」
      i++;
      if (t[i] === "未定義") { i++; return { undef: a }; }
      const b = level(3);
      if (t[i] === "と") { i++; const c = level(3); eat("で割り切れる"); return { op: "and", a: { by: b, a }, b: { by: c, a } }; }
      const w = t[i++];
      if (w === "で割り切れる") return { by: b, a };
      const op = { "と等しい": "＝", "と等しくない": "≠", "より大きい": "＞", "より小さい": "＜", "以上": "≥", "以下": "≤" }[w];
      if (!op) throw bad();
      return { op, a, b };
    }
    return a;
  }
  function unary() {
    if (t[i] === "not") { i++; return { not: unary() }; }
    if (t[i] === "－") { i++; const e = unary(); return "num" in e ? { num: -e.num } : { op: "－", a: { num: 0 }, b: e }; }
    return after(atom());
  }
  function atom() {
    const x = t[i++];
    if (x === undefined) throw bad();
    if (x === "(") { const e = level(0); eat(")"); return { paren: e }; }
    if (x === "{") {
      if (t[i] === "}") { i++; return { list: [] }; }
      const a = level(0);
      if (t[i] === "個の") { i++; const v = level(0); eat("}"); return { times: a, v }; }
      if (t[i] === "行") { i++; const c = level(0); eat("列の"); const v = level(0); eat("}"); return { rows: a, cols: c, v }; }
      if (t[i] === ",") i++;
      return { list: [a, ...args("}")] };
    }
    if (x[0] === '"') return { num: x.slice(1, -1) };
    if (/^[01]{8}$/.test(x)) return { num: { bits: x } };
    if (/^\d/.test(x)) return { num: Number(x) };
    if (x === "∞") return { num: Infinity };
    if (x === "true" || x === "false") return { num: x === "true" };
    if (x === "未定義の値" || x === "未定義") return { num: null };
    if (!/^[A-Za-z_]/.test(x)) throw bad();
    if (t[i] === "(") { i++; return { call: x, args: args(")") }; }
    return { name: x };
  }
  function after(e) {
    for (;;) {
      if (PLAIN.includes(t[i])) i++;
      else if (TAILS[t[i]]) e = { fn: TAILS[t[i]], word: t[i++], a: e };
      else if (t[i] === "[") { i++; e = { of: e, idx: args("]") }; }
      else if (t[i] === ".") { i++; const f = t[i++]; if (t[i] === "(") { i++; e = { of: e, call: f, args: args(")") }; } else e = { of: e, field: f }; }
      else return e;
    }
  }
  const e = level(0);
  if (i !== t.length) throw bad();
  return e;
}

// ---------- values ----------
export function show(v, deep = 0) {
  if (v === null || v === undefined) return "未定義";
  if (typeof v === "number") return Number.isFinite(v) ? String(Number(v.toFixed(6))).replace("-", "－") : v > 0 ? "∞" : "－∞";
  if (typeof v === "string") return deep ? `"${v}"` : v;
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `{${v.map((x) => show(x, 1)).join(", ")}}`;
  if (v.bits) return v.bits;
  if (v.items) return `{${v.items.map((x) => `"${x.s ?? x}"${x.prio ? `(優先度${x.prio})` : ""}`).join(", ")}}`;
  const out = []; // a linked list: follow the last field
  let p = v;
  for (let k = 0; p && k < 7; k++) { const f = Object.values(p.f); out.push(show(f[0])); p = f[f.length - 1]; }
  return out.join(" → ") + (p ? " → …" : "");
}
const boxed = (v) => (Array.isArray(v) ? v.map((x) => show(x, 1)) : show(v, 1));
const bin = (n) => ({ bits: ((n % 256) + 256).toString(2).slice(-8).padStart(8, "0") });

class Stop extends Error {}
const need = (v, what) => { if (v === null || v === undefined) throw new Stop(`${what} に値が入っていない（未定義）`); return v; };

const MAKE = { PrioQueue: () => ({ cls: "PrioQueue", items: [] }), Queue: () => ({ cls: "Queue", items: [] }), Stack: () => ({ cls: "Stack", items: [] }) };
function method(o, name, a) {
  if (name === "size") return o.items.length;
  if (name === "push") return void o.items.push(a[0]);
  if (name === "enqueue") {
    if (o.cls === "Queue") return void o.items.push(a[0]);
    const k = o.items.findIndex((x) => x.prio > a[1]);
    return void o.items.splice(k < 0 ? o.items.length : k, 0, { s: a[0], prio: a[1] });
  }
  if (!o.items.length) throw new Stop("空なのに取り出そうとした");
  const x = name === "pop" ? o.items.pop() : o.items.shift();
  return x.s ?? x;
}
const total = (l) => l.reduce((s, x) => s + x, 0);
const BUILT = {
  pow: (a, b) => a ** b, int: (s) => Number(s), charAt: (s, k) => s[k - 1], has: (l, x) => l.includes(x),
  sumAll: (d) => total(d.flat()), sumRow: (d, r) => total(d[r - 1]), sumCol: (d, c) => total(d.map((r) => r[c - 1])),
  kinds: (l) => [...new Set(l.flat())].sort(), without: (l, x) => l.filter((y) => y !== x),
};

function binary(op, a, b, tail, na, nb) {
  op = SAME[op] || op;
  if (op === "＝" || op === "≠") { need(a, na); need(b, nb); return (show(a) === show(b)) === (op === "＝"); }
  need(a, na); need(b, nb);
  if (a.bits || b.bits) {
    const x = parseInt(a.bits, 2), y = b.bits ? parseInt(b.bits, 2) : b;
    return bin({ "∧": x & y, "∨": x | y, "▽": x ^ y, "<<": x << y, ">>": x >> y, "＋": x + y }[op]);
  }
  switch (op) {
    case "＋": return a + b;
    case "－": return a - b;
    case "×": return a * b;
    case "÷": if (!b) throw new Stop("0 で割ろうとした"); return tail === "の商" ? Math.trunc(a / b) : tail ? a % b : a / b;
    case "mod": if (!b) throw new Stop("0 で割ろうとした"); return a % b;
    case "＜": return a < b;
    case "＞": return a > b;
    case "≤": return a <= b;
    case "≥": return a >= b;
    default: throw new Error(`計算できない: ${op}`);
  }
}

// ---------- statements ----------
// Comments go, the line numbers stay; a line with an open bracket runs on into the next one.
function rowsOf(code) {
  const lines = code.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, "")).split("\n").map((s) => s.replace(/\/\/.*$/, "").trim()), rows = [];
  const open = (s) => (s.replace(/"[^"]*"/g, "").match(/[({[]/g) || []).length - (s.replace(/"[^"]*"/g, "").match(/[)}\]]/g) || []).length;
  for (let k = 0; k < lines.length; k++) {
    if (!lines[k]) continue;
    let s = lines[k]; const line = k + 1;
    while ((open(s) > 0 || /[＋－×÷]$/.test(s)) && k + 1 < lines.length) s += ` ${lines[++k]}`;
    rows.push({ s, line, last: k + 1 });
  }
  return rows;
}
function splitTop(s) {
  const out = [""]; let d = 0;
  for (const c of s) { if ("({[".includes(c)) d++; if (")}]".includes(c)) d--; if (c === "," && !d) out.push(""); else out[out.length - 1] += c; }
  return out.map((x) => x.trim()).filter(Boolean);
}
const FOR = /^(\w+)\s*を\s*(.+?)\s*から\s*(.+?)\s*まで\s*(.+?)\s*ずつ\s*(増やす|減らす)$/, FOR2 = /^(\w+)\s*を\s*(.+?)\s*から始めて\s*(.+?)\s*を超えない範囲で\s*(.+?)\s*ずつ\s*増やす$/;
export function parseCode(code) {
  const rows = rowsOf(code), funcs = {};
  let i = 0;
  const block = (stops) => { const out = []; while (i < rows.length && !stops.test(rows[i].s) && !/^(○|大域)/.test(rows[i].s)) out.push(stmt(rows[i++])); return out; };
  const close = (word, line) => { if (!rows[i] || rows[i].s !== word) throw new Error(`${line}行目に ${word} がない`); return rows[i++].line; };
  const inside = (s) => /^\w+ ?\((.*)\)$/.exec(s)[1];
  function stmt({ s, line }) {
    let m;
    s = s.replace(/^大域: /, "");
    if (s === "do") { const body = block(/^while \(/), w = rows[i++]; return { k: "do", line, body, cond: parse(inside(w.s)), at: w.line }; }
    if (/^for ?\(/.test(s)) {
      const c = inside(s), body = block(/^endfor$/); close("endfor", line);
      if ((m = FOR2.exec(c))) return { k: "for", line, v: m[1], from: parse(m[2]), to: parse(m[3]), by: parse(m[4]), up: true, body };
      if ((m = FOR.exec(c))) return { k: "for", line, v: m[1], from: parse(m[2]), to: parse(m[3]), by: parse(m[4]), up: m[5] === "増やす", body };
      if ((m = /^(\w+)に(\w+)の要素を順に代入する$/.exec(c))) return { k: "each", line, v: m[1], list: m[2], body };
      throw new Error(`${line}行目の for が読めない: ${c}`);
    }
    if (/^while ?\(/.test(s)) { const cond = parse(inside(s)), body = block(/^endwhile$/); close("endwhile", line); return { k: "while", line, cond, body }; }
    if (/^if ?\(/.test(s)) {
      const stop = /^(elseif ?\(|else$|endif$)/, arms = [{ line, cond: parse(inside(s)), body: block(stop) }];
      let other = null;
      while (rows[i] && rows[i].s !== "endif") {
        const r = rows[i];
        if (/^elseif/.test(r.s)) { i++; arms.push({ line: r.line, cond: parse(inside(r.s)), body: block(stop) }); }
        else if (r.s === "else") { i++; other = block(/^endif$/); } else break;
      }
      close("endif", line);
      return { k: "if", arms, other };
    }
    if (/繰返し処理を終了する$/.test(s)) return { k: "break", line };
    if (s === "return") return { k: "return", line, e: null };
    if ((m = /^return (.+)$/.exec(s))) return { k: "return", line, e: parse(m[1]) };
    if ((m = /^(.+?)の末尾 ?に ?(.+?) ?を追加する$/.exec(s))) return { k: "append", line, to: parse(m[1]), e: parse(m[2]) };
    if ((m = /^(\w+)の全要素の値を要素番号の順に空白区切りで出力する$/.exec(s))) return { k: "print", line, all: parse(m[1]) };
    if ((m = /^(.+?) ?と ?(.+?) ?をこの順にコンマ区切りで出力する$/.exec(s))) return { k: "print", line, list: [parse(m[1]), parse(m[2])] };
    if ((m = /^(.+?) ?を出力(する)?$/.exec(s))) return { k: "print", line, list: [parse(m[1])] };
    if ((m = /^(.+?) ?と ?(.+?)の値を入れ替える$/.exec(s))) return { k: "swap", line, a: parse(m[1]), b: parse(m[2]) };
    if ((m = /^(.+?)の値を ?1 ?増やす$/.exec(s))) { const to = parse(m[1]); return { k: "set", line, to, e: { op: "＋", a: to, b: { num: 1 } } }; }
    if ((m = /^[^:←"(]+: (.+)$/.exec(s))) return { k: "decl", line, vars: splitTop(m[1]).map((x) => { const [n, e] = x.split(" ← "); return { n, e: e ? parse(e) : null }; }) };
    if ((m = /^(.+?) ← (.+)$/.exec(s))) return { k: "set", line, to: parse(m[1]), e: parse(m[2]) };
    return { k: "do1", line, e: parse(s) };
  }
  const main = [];
  while (i < rows.length) {
    if (!rows[i].s.startsWith("○")) { main.push(stmt(rows[i++])); continue; }
    const r = rows[i++], m = /^○(?:[^:(]+: )?(\w+)\((.*)\)$/.exec(r.s);
    if (!m) throw new Error(`${r.line}行目が読めない: ${r.s}`);
    const body = block(/^$/);
    funcs[m[1]] = { name: m[1], line: r.line, end: rows[i - 1].last, params: splitTop(m[2]).map((p) => p.split(": ")[1]), body };
  }
  return { main, funcs };
}

// ---------- run ----------
// call: one or more calls such as "push(7); pop()". init: global name -> expression. classes: name -> its fields.
export function runSim(code, call = "", { init = {}, classes = {}, limit = 400 } = {}) {
  const prog = parseCode(code), steps = [], out = [], globals = { vars: {}, names: [], label: "" };
  let frames = [globals], results = [], error = null;
  const top = () => frames[frames.length - 1];
  const home = (n) => (n in top().vars ? top() : n in globals.vars ? globals : null);
  const put = (n, v) => { const f = home(n) || top(); if (!f.names.includes(n)) f.names.push(n); f.vars[n] = v; };
  function push(line, kind, note, more = {}) {
    if (steps.length >= limit) throw new Stop("いつまでも終わらない（無限ループ）");
    const f = top(), names = f === globals ? [...globals.names] : [...f.names, ...globals.names.filter((n) => !f.names.includes(n))], vars = {};
    for (const n of names) vars[n] = boxed((n in f.vars ? f : globals).vars[n]);
    steps.push({ line, kind, note, vars, names, changed: null, out: [...out], stack: frames.slice(1).map((x) => x.label), ...more });
  }
  // Every value comes with its working, "2 ＋ 3", so that nothing is run twice. src: how a place is written, "data[3]".
  function ev(e) {
    const V = (v, t = show(v, 1), src = "") => ({ v, t, src });
    if ("num" in e) return V(e.num);
    if (e.paren) { const x = ev(e.paren); return V(x.v, `(${x.t})`); }
    if (e.not) { const x = ev(e.not); return V(!x.v, `not ${x.t}`); }
    if (e.list) return V(e.list.map((x) => ev(x).v));
    if (e.times) { const n = ev(e.times).v, v = ev(e.v).v; return V(Array(n).fill(v)); }
    if (e.rows) { const r = ev(e.rows).v, c = ev(e.cols).v, v = ev(e.v).v; return V(Array.from({ length: r }, () => Array(c).fill(v))); }
    if (e.undef) { const x = ev(e.undef); return V(x.v === null, `${x.t} が 未定義`); }
    if (e.by) { const a = ev(e.a), b = ev(e.by); return V(a.v % b.v === 0, `${a.t} が ${b.t} で割り切れる`); }
    if (e.fn) {
      const a = ev(e.a), v = need(a.v, a.src || a.t);
      return V({ len: () => v.length, cols: () => v[0].length, sq: () => v * v, root: () => Math.sqrt(v), int: () => Math.floor(v), ceil: () => Math.ceil(Number(v.toFixed(9))) }[e.fn](), e.fn === "len" || e.fn === "cols" ? undefined : `${a.t}${e.word}`);
    }
    if (e.op) {
      const a = ev(e.a);
      if ((e.op === "and" && !a.v) || (e.op === "or" && a.v)) return V(a.v, `${a.t} ${e.op} …`);
      const b = ev(e.b);
      if (e.op === "and" || e.op === "or") return V(b.v, `${a.t} ${e.op} ${b.t}`);
      return V(binary(e.op, a.v, b.v, e.tail, a.src || a.t, b.src || b.t), `${a.t} ${e.op} ${b.t}${e.tail ? ` ${e.tail}` : ""}`);
    }
    if (e.of) {
      const o = ev(e.of), base = o.src || o.t;
      if (e.idx) {
        let v = o.v; const at = e.idx.map((x) => { const y = ev(x); return need(y.v, y.src || y.t); }), src = `${base}[${at.map((x) => show(x)).join(", ")}]`;
        for (const k of at) { if (!Array.isArray(v)) throw new Stop(`${base} は配列ではない`); if (!(k >= 1 && k <= v.length)) throw new Stop(`${src} は配列の範囲の外`); v = v[k - 1]; }
        return V(v, undefined, src);
      }
      need(o.v, base);
      if (e.call) { const a = e.args.map((x) => ev(x).v), v = method(o.v, e.call, a); return V(v ?? null, undefined, `${base}.${e.call}(${a.map((x) => show(x, 1)).join(", ")})`); }
      return V(o.v.f[e.field] ?? null, undefined, `${base}.${e.field}`);
    }
    if (e.call) {
      const a = e.args.map((x) => ev(x).v), src = `${e.call}(${a.map((x) => show(x, 1)).join(", ")})`;
      if (prog.funcs[e.call]) return V(invoke(prog.funcs[e.call], a, src), undefined, src);
      if (MAKE[e.call]) return V(MAKE[e.call](), src);
      if (classes[e.call]) return V({ cls: e.call, f: Object.fromEntries(classes[e.call].map((n, k) => [n, a[k] ?? null])) }, src);
      if (!BUILT[e.call]) throw new Error(`知らない関数: ${e.call}`);
      return V(BUILT[e.call](...a.map((x) => need(x, e.call))), undefined, src);
    }
    const f = home(e.name);
    if (!f) throw new Error(`知らない変数: ${e.name}`);
    return V(f.vars[e.name], undefined, e.name);
  }
  // Puts v where e points; returns { src, changed }.
  function store(e, v) {
    if (e.name) { put(e.name, v); return { src: e.name, changed: { name: e.name, at: null } }; }
    const o = ev(e.of), base = o.src || o.t;
    let root = e.of; while (root.of) root = root.of;
    if (e.field) { need(o.v, base).f[e.field] = v; return { src: `${base}.${e.field}`, changed: { name: root.name, at: null } }; }
    const at = e.idx.map((x) => { const y = ev(x); return need(y.v, y.src || y.t); }), src = `${base}[${at.map((x) => show(x)).join(", ")}]`;
    let arr = o.v;
    at.forEach((k, n) => { if (!(k >= 1 && k <= arr.length)) throw new Stop(`${src} は配列の範囲の外`); if (n === at.length - 1) arr[k - 1] = v; else arr = arr[k - 1]; });
    return { src, changed: { name: root.name, at: e.of.name ? at[0] : null } };
  }
  const work = (x) => (x.src ? `（${x.src} の値）` : x.t === show(x.v, 1) || x.t === show(x.v) ? "" : `（${x.t}）`);
  function invoke(fn, args, label) {
    const f = { vars: {}, names: [], label };
    fn.params.forEach((p, k) => { f.names.push(p); f.vars[p] = args[k]; });
    frames.push(f);
    push(fn.line, "call", `${label} を呼び出す`);
    const r = run(fn.body);
    if (!r?.ret) push(fn.end, "end", `${label} はここで終わり`);
    frames.pop();
    return r?.ret ? r.ret.v : null;
  }
  function test(line, e, yes, no) {
    const x = ev(e);
    push(line, "cond", `${x.t} は ${x.v ? "真" : "偽"} → ${x.v ? yes : no}`, { cond: x.v });
    return x.v;
  }
  function run(list) { for (const s of list) { const r = exec(s); if (r) return r; } return null; }
  // r: what the body of a loop ended with. "break" ends only the loop itself.
  function exec(s) {
    if (s.k === "decl") {
      const done = [];
      let last = null;
      for (const { n, e } of s.vars) {
        const x = e ? ev(e) : init[n] && top() === globals ? ev(parse(init[n])) : null;
        if (!top().names.includes(n)) top().names.push(n);
        top().vars[n] = x ? x.v : null;
        if (x) { done.push(`${n} に ${show(x.v, 1)} を入れる${work(x)}`); last = n; }
      }
      push(s.line, "decl", done.join("、") || `${s.vars.map((v) => v.n).join(" と ")} を用意する（まだ値は入っていない）`, { changed: last ? { name: last, at: null } : null });
      return null;
    }
    if (s.k === "set") { const x = ev(s.e), p = store(s.to, x.v); push(s.line, "set", `${p.src} に ${show(x.v, 1)} を入れる${work(x)}`, { changed: p.changed }); return null; }
    if (s.k === "append") { const l = ev(s.to), x = ev(s.e); need(l.v, l.src).push(x.v); push(s.line, "set", `${l.src} の末尾に ${show(x.v, 1)} を追加する`, { changed: { name: l.src, at: l.v.length } }); return null; }
    if (s.k === "swap") { const a = ev(s.a), b = ev(s.b); store(s.a, b.v); const p = store(s.b, a.v); push(s.line, "set", `${a.src}（${a.t}）と ${b.src}（${b.t}）を入れ替える`, { changed: p.changed }); return null; }
    if (s.k === "print") {
      const text = s.all ? ev(s.all).v.map((v) => show(v)).join(" ") : s.list.map((e) => show(ev(e).v)).join(",");
      out.push(text); push(s.line, "print", `「${text}」を出力する`); return null;
    }
    if (s.k === "do1") { const x = ev(s.e); if (!(s.e.call && !s.e.of && prog.funcs[s.e.call])) push(s.line, "set", `${x.src} を実行する${x.v === null ? "" : `（戻り値は ${show(x.v, 1)}）`}`); return null; }
    if (s.k === "break") { push(s.line, "break", "くり返しを途中で終わる"); return { brk: true }; }
    if (s.k === "return") { const x = s.e ? ev(s.e) : null; push(s.line, "return", x ? `${show(x.v, 1)} を返す${work(x)}` : "ここで終わる", { value: x?.v }); return { ret: { v: x ? x.v : null } }; }
    if (s.k === "if") {
      for (const [k, a] of s.arms.entries()) {
        if (test(a.line, a.cond, "すぐ下の行へ", k < s.arms.length - 1 ? "次の elseif へ" : s.other ? "else の中へ" : "endif の次へ")) return run(a.body);
      }
      return s.other ? run(s.other) : null;
    }
    if (s.k === "while") { while (test(s.line, s.cond, "中へ入る", "くり返しを抜ける")) { const r = run(s.body); if (r?.brk) return null; if (r) return r; } return null; }
    if (s.k === "do") { do { const r = run(s.body); if (r?.brk) return null; if (r) return r; } while (test(s.at, s.cond, "do へ戻る", "くり返しを抜ける")); return null; }
    if (s.k === "each") {
      for (const x of ev({ name: s.list }).v) { put(s.v, x); push(s.line, "for", `${s.v} に ${show(x, 1)} を入れて、中へ入る`, { changed: { name: s.v, at: null } }); const r = run(s.body); if (r?.brk) return null; if (r) return r; }
      push(s.line, "for", "全部の要素が終わったので、くり返しを抜ける"); return null;
    }
    const from = need(ev(s.from).v, "はじめの値"), to = need(ev(s.to).v, "終わりの値"), by = need(ev(s.by).v, "ふえる量");
    let x = from, times = 0;
    for (; s.up ? x <= to : x >= to; x += s.up ? by : -by) {
      put(s.v, x);
      push(s.line, "for", times++ ? `${s.v} を ${show(x)} にして、もう1回` : `${s.v} を ${show(x)} にして始める（${show(to)} まで）`, { changed: { name: s.v, at: null } });
      const r = run(s.body);
      if (r?.brk) return null;
      if (r) return r;
    }
    push(s.line, "for", times ? `${show(to)} まで終わったので、くり返しを抜ける` : `${show(from)} から ${show(to)} までなので、中へは1回も入らない`);
    return null;
  }
  try {
    run(prog.main);
    for (const c of call.split(";").map((x) => x.trim()).filter(Boolean)) results.push(ev(parse(c)).v);
  } catch (err) {
    if (!(err instanceof Stop) && !(err instanceof RangeError)) throw err;
    error = err.message;
    const at = steps[steps.length - 1];
    steps.push({ ...at, kind: "error", changed: null, note: `この次で止まる：${error}` });
  }
  return { steps, out, error, results, globals: Object.fromEntries(globals.names.map((n) => [n, globals.vars[n]])) };
}
