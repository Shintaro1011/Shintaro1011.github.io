// 科目B screens (HTML only; app.js wires the buttons).
import { fmt } from "./bcode.js";
import { LEVELS, ITEMS, itemById } from "./bitems.js";
import { nextItem } from "./bdrill.js";
import { icon } from "./draw.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LABELS = ["ア", "イ", "ウ", "エ"];

export function kbButton(kb) {
  const n = ITEMS.filter((x) => kb.done[x.id]).length;
  return `<button class="tile" id="kb">${icon("trace", 24)}<span class="tx"><strong>科目B トレース練習</strong><span>${n}/${ITEMS.length}問</span></span></button>`;
}
const page = (title, right, body, dock, cols, cls = "", bar = "") => `<div class="scr s-plain ${cls}"><div class="head">${right === null ? `<button class="back" data-home aria-label="ホームへ戻る">${icon("back", 26)}</button>` : `<button class="back" id="kbList" aria-label="一覧へ戻る">${icon("back", 26)}</button>`}<h1>${title}</h1>${right ? `<span class="b nw">${right}</span>` : ""}</div>
  <div class="pad top"${right === null ? "" : ' data-inkpad="main"'}>${body}</div><div class="dock" style="grid-template-columns:${cols}">${bar}${dock}</div></div>`;

export function kbListView(kb) {
  const nx = nextItem(kb), done = ITEMS.filter((x) => kb.done[x.id]).length;
  return page("科目B トレース練習", null, `<div class="card row" style="gap:14px"><strong class="h gold" style="font-size:30px;line-height:1">${done}<small style="font-size:17px">/${ITEMS.length}問</small></strong><div class="f1"><div class="bar gold"><i style="width:${(done / ITEMS.length) * 100}%"></i></div></div></div>
    <p class="note">1問1〜3分。数字は毎回かわります。　✓ 最後までできた　★ ノーミスでできた</p>
    ${LEVELS.map((l) => { const list = ITEMS.filter((x) => x.level === l.n); return `<div class="card col"><div class="row"><span class="kbi">${icon(`kb${l.n}`, 24)}</span><span class="f1"><strong class="h" style="font-size:18px">${esc(l.title)}</strong><br><span class="sub">${esc(l.note)}</span></span><strong>${list.filter((x) => kb.done[x.id]).length}/${list.length}</strong></div>
      <div class="kbn">${list.map((x) => { const r = kb.done[x.id]; return `<button data-kb="${x.id}" class="${x.id === nx.id ? "nx" : ""}" title="${esc(x.title)}" aria-label="${ITEMS.indexOf(x) + 1} ${esc(x.title)}${r ? (r.perfect ? " ノーミス" : " できた") : ""}">${ITEMS.indexOf(x) + 1}${r ? `<small>${r.perfect ? "★" : "✓"}</small>` : ""}</button>`; }).join("")}</div></div>`; }).join("")}`,
    `<button class="btn main" id="kbNext" data-id="${nx.id}" style="font-size:19px">次の1問：${esc(nx.title)}</button>`, "1fr");
}

const codeView = (item, line) => `<div class="code" data-ink="code" role="group" aria-label="プログラム">${item.code.split("\n").map((s, k) => { const pad = /^ */.exec(s)[0].length; return `<div class="${k + 1 === line ? "now" : ""}"${k + 1 === line ? ' aria-current="step"' : ""}><b>${k + 1}</b><span style="padding-left:${pad * 0.5}em">${esc(s.trim())}</span></div>`; }).join("")}</div>`;

// The variables as boxes; an array is a row of numbered boxes.
function boxes(step) {
  if (!step.names.length) return "";
  const hot = (n, at) => (step.changed && step.changed.name === n && step.changed.at === at ? " hot" : "");
  return `<div class="vars">${step.names.map((n) => {
    const v = step.vars[n];
    if (Array.isArray(v)) return `<div class="varr"><b>${n}</b>${v.length ? v.map((x, k) => `<span class="cell${hot(n, k + 1)}"><small>${k + 1}</small>${fmt(x)}</span>`).join("") : `<span class="sub">空</span>`}</div>`;
    return `<div class="vbox${hot(n, null)}"><b>${n}</b><b class="h v">${v === undefined ? "―" : fmt(v)}</b></div>`;
  }).join("")}</div>`;
}

// The trace table so far (what you would write on paper). ask: the row being filled in.
function table(steps, upto, ask = null) {
  const rows = steps.slice(0, upto).filter((s) => s.kind !== "decl");
  const names = [...new Set(steps.flatMap((s) => s.names))];
  return `<strong class="aqua">トレース表</strong><div class="kb-table"><table class="qtab"><tr><th>行</th>${names.map((n) => `<th>${n}</th>`).join("")}<th>条件</th></tr>
    ${rows.map((s) => `<tr><td>${s.line}</td>${names.map((n) => `<td class="${s.changed?.name === n ? "hot" : ""}">${s.names.includes(n) && s.vars[n] !== undefined ? fmt(s.vars[n]) : ""}</td>`).join("")}<td>${s.kind === "cond" ? fmt(s.ask.value) : ""}</td></tr>`).join("")}${ask ? `<tr><td class="hot">${ask.line}</td><td class="hot" colspan="${names.length + 1}">？</td></tr>` : ""}</table></div>`;
}

export function kbDrillView(d, xp, bar = "") {
  const item = itemById(d.id), steps = d.run.steps, title = esc(item.title);
  if (d.mode === "see") {
    const s = steps[d.pos], end = d.pos === steps.length - 1;
    return page(title, `見る ${d.pos + 1}/${steps.length}`, `${codeView(item, s.line)}
      <div class="well row" style="font-size:16px;min-height:52px" aria-live="polite"><b class="gold nw">${s.line}行目</b><span>${esc(s.note)}</span></div>${boxes(s)}`,
      `<button class="btn" id="kbBack" style="min-height:60px" ${d.pos ? "" : "disabled"}>戻る</button><button class="btn main" id="${end ? "kbFill" : "kbFwd"}">${end ? "自分で埋めてみる" : `次の行へ${icon("next", 24)}`}</button>${end ? "" : `<button class="btn wide" id="kbFill">もう埋める練習へ</button>`}`, "104px 1fr", "", bar);
  }
  if (d.phase === "trace") {
    const s = steps[d.pos], before = steps[d.pos - 1], l = d.last;
    const between = steps.slice(d.from, d.pos).filter((x) => x.kind !== "decl" && x.kind !== "call");
    const done = steps.slice(0, d.pos).filter((x) => x.ask).length, all = steps.filter((x) => x.ask).length;
    const said = l?.ok ? `<p class="say ok">✓ ${esc(l.note)}</p>` : "";
    const num = s.ask.type !== "bool" && !l?.reveal;
    const ask = `<div class="well kask wide"><span class="f1"><b class="gold">${s.line}行目</b>　${esc(s.ask.label)}</span>${num ? `<b class="h kout" aria-live="polite">${d.input ? esc(d.input.replace("-", "－")) : "?"}</b>` : ""}</div>`;
    const key = (k) => `<button data-kkey="${k}" class="${k === "del" ? "fn" : ""}"${k === "del" ? ' aria-label="1文字消す"' : k === "-" ? ' aria-label="マイナス"' : ""}>${k === "del" ? icon("undo", 22) : k === "-" ? "－" : k}</button>`;
    const dock = l?.reveal ? `${ask}<div class="wide"><p class="say ng">正しくは：${esc(l.note)}</p>${l.hint ? `<p class="note" style="padding:0 4px">${esc(l.hint)}</p>` : ""}</div><button class="btn main wide" id="kbOn">わかった、次へ</button>`
      : `${ask}${l && !l.ok ? `<p class="say ng wide">おしい！ 今の値は ${esc(l.hint)}。もう一度どうぞ</p>` : ""}
        ${num ? `<div class="keypad wide">${["1", "2", "3", "4", "5", "del", "6", "7", "8", "9", "0", "-"].map(key).join("")}</div><button class="btn main wide" id="kbOk" ${/\d/.test(d.input) ? "" : "disabled"}>決定${icon("check", 24)}</button>`
        : `<button class="btn main" data-kbool="1">真</button><button class="btn main" data-kbool="0">偽</button>`}`;
    return page(title, `${done + 1}/${all}か所目`, `${codeView(item, s.line)}${boxes(l?.reveal ? s : before)}
      ${said}${between.length ? `<p class="note" style="padding:0 4px">${between.map((x) => `${x.line}行目：${esc(x.note)}`).join("<br>")}</p>` : ""}
      ${table(steps, l?.reveal ? d.pos + 1 : d.pos, l?.reveal ? null : s)}`, dock, "1fr 1fr", "s-trace", bar);
  }
  const res = d.run.result, ended = steps[steps.length - 1], g = item.goal, done = d.phase === "done";
  const COLOR = ["--a", "--i", "--u", "--e"];
  const opts = d.choices.map((t, i) => { const right = t === g.a, mine = i === d.pick; return `<button data-ink="o${i}" class="opt${t.length > 24 ? " long" : ""}${done ? (right ? " is-ok" : mine ? " is-ng" : " is-dim") : ""}" data-kgoal="${i}" ${done ? "disabled" : ""}><span class="k" style="color:var(${COLOR[i]})">${LABELS[i]}</span><span class="t">${esc(t)}</span>${done && (right || mine) ? `<span class="mark ${right ? "ok" : "ng"}">${right ? (mine ? "正解・あなたの答え" : "✓ 正解") : "✕ あなたの答え"}</span>` : ""}</button>`; }).join("");
  return page(title, done ? "結果" : "最後の1問", `<p class="say ok">トレース完了！ ${res === undefined ? "最後の値は下のとおり" : `${esc(d.run.call)} の戻り値は ${fmt(res)}`}</p>
    ${done ? `<strong class="h row ${d.goalOk ? "ok" : "ng"}" style="font-size:26px">${icon(d.goalOk ? "check" : "cross", 28)}${d.goalOk ? "正解！" : "不正解"}</strong><p class="b">${d.miss ? `トレースのまちがい ${d.miss}か所` : d.goalOk ? "ノーミス！ ★" : "トレースはノーミス！"}${xp ? `　<span class="gold">経験値 +${xp}</span>` : ""}</p>` : ""}
    <div class="q" data-ink="q"><p>${esc(g.q)}</p></div><div class="col">${opts}</div>
    ${done ? `<div class="why"><strong class="h gold">なぜ？</strong><p>${esc(g.why)}</p></div><div class="well"><b class="gold">おぼえどころ</b><p style="font-size:15px">${esc(item.tip)}</p></div><div class="g2"><button class="btn quiet" id="kbAgain">数字を変えて再挑戦</button><button class="btn quiet" id="kbSee">1行ずつ見直す</button></div>` : ""}
    ${codeView(item, 0)}${boxes({ ...ended, changed: null })}${table(steps, steps.length)}`,
    done ? `<button class="btn main" id="kbNext" data-id="">次の1問へ${icon("next", 24)}</button>` : `<button class="btn tall" id="kbList2">一覧へ</button>`, "1fr", "", bar);
}
