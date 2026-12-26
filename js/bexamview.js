// 科目B exam-style questions: screens (HTML only; app.js wires the buttons).
import { LEVELS, ITEMS } from "./bitems.js";
import { nextItem } from "./bdrill.js";
import { CATS, EXAM_B, TARGET_MS, examB, fillCode, nextExam, okCount } from "./bexam.js";
import { figureSrc } from "./offline.js";
import { icon } from "./draw.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LABELS = "アイウエオカキクケコ", COLOR = ["--a", "--i", "--u", "--e"];
const srcOf = (q) => (q.src ? `出典：IPA 基本情報技術者試験 ${q.src.replace(" 問", " 科目B 問")}` : "オリジナル問題");
// 【a】 in a text or a program becomes the exam's empty box.
const boxes = (s) => esc(s).replace(/【([a-z]?)】/g, (_, n) => `<span class="blank">${n || "　"}</span>`);
// The printed text has thin gaps between letters and kana ("1 から"); here they would look like spaces.
const tight = (s) => s.replace(/([A-Za-z0-9}]) (?=[ぁ-んァ-ヶ一-龠])/g, "$1");
export const fmtMs = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function kbButton(kb) {
  return `<button class="tile" id="kb">${icon("trace", 24)}<span class="tx"><strong>科目B 実践問題</strong><span>正解 ${okCount(kb)}/${EXAM_B.length}問</span></span></button>`;
}

export function kbHomeView(kb) {
  const ok = okCount(kb), nx = nextExam(kb), drill = nextItem(kb), drilled = ITEMS.filter((x) => kb.done[x.id]).length;
  const num = (q) => { const r = kb.ex[q.id], i = EXAM_B.indexOf(q) + 1; return `<button data-kbx="${q.id}" class="${q.id === nx.id ? "nx" : ""}" title="${esc(q.title)}" aria-label="${i} ${esc(q.title)}${r ? (r.ok ? " 正解した" : " 前回まちがえた") : ""}">${i}<small>${r ? (r.ok ? "✓" : "✕") : q.src ? "過" : "　"}</small></button>`; };
  return `<div class="scr s-plain"><div class="head"><button class="back" data-home aria-label="ホームへ戻る">${icon("back", 26)}</button><h1>科目B 実践問題</h1></div>
  <div class="pad top"><div class="card row" style="gap:14px"><strong class="h gold" style="font-size:30px;line-height:1">${ok}<small style="font-size:17px">/${EXAM_B.length}問 正解</small></strong><div class="f1"><div class="bar gold"><i style="width:${(ok / EXAM_B.length) * 100}%"></i></div></div></div>
    <p class="note">本番と同じ形の問題です。目安は1問5分。　✓ 正解した　✕ 前回まちがえた　過 IPAの公開問題</p>
    ${CATS.map((c) => { const list = EXAM_B.filter((q) => q.cat === c.n); return `<div class="card col"><div class="row"><span class="kbi">${icon(c.icon, 24)}</span><span class="f1"><strong class="h" style="font-size:18px">${esc(c.title)}</strong><br><span class="sub">${esc(c.note)}</span></span><strong>${list.filter((q) => kb.ex[q.id]?.ok).length}/${list.length}</strong></div><div class="kbn">${list.map(num).join("")}</div></div>`; }).join("")}
    <details class="card" data-f="kbbase"><summary class="row"><strong class="f1">基礎練習（1行ずつトレース）</strong><span class="sub">${drilled}/${ITEMS.length}問</span></summary>
      <p class="note" style="margin:8px 0">変数の値を1つずつ埋める練習です。　✓ 最後までできた　★ ノーミスでできた</p>
      ${LEVELS.map((l) => `<p class="b" style="margin:10px 0 6px">${esc(l.title)}</p><div class="kbn">${ITEMS.filter((x) => x.level === l.n).map((x) => { const r = kb.done[x.id], i = ITEMS.indexOf(x) + 1; return `<button data-kb="${x.id}" class="${x.id === drill.id ? "nx" : ""}" title="${esc(x.title)}" aria-label="${i} ${esc(x.title)}${r ? (r.perfect ? " ノーミス" : " できた") : ""}">${i}${r ? `<small>${r.perfect ? "★" : "✓"}</small>` : ""}</button>`; }).join("")}</div>`).join("")}</details></div>
  <div class="dock" style="grid-template-columns:1fr"><button class="btn main" id="kbxNext" data-id="${nx.id}" style="font-size:19px">次の1問：${esc(nx.title)}</button></div></div>`;
}

// line: the one running now. The program is as wide as it needs to be; it slides sideways inside its own box.
const codeView = (code, line = 0) => `<div class="code xcode" data-ink="code" role="group" aria-label="プログラム"><div class="xc">${code.split("\n").map((s, k) => { const pad = /^ */.exec(s)[0].length; return `<div class="${k + 1 === line ? "now" : ""}"${k + 1 === line ? ' aria-current="step"' : ""}><b>${k + 1}</b><span style="padding-left:min(${pad * 0.5}em, 30%)">${boxes(s.trim()) || "&nbsp;"}</span></div>`; }).join("")}</div></div>`;
const tableView = (t) => `<div class="qtab-wrap"><table class="qtab">${t.map((r, k) => `<tr>${r.map((x) => (k ? `<td>${boxes(x)}</td>` : `<th>${boxes(x)}</th>`)).join("")}</tr>`).join("")}</table></div>`;
const optText = (o) => (Array.isArray(o) ? o.map((x, k) => `<span class="ob"><b>${"abc"[k]}</b><span>${esc(x)}</span></span>`).join("") : esc(o));

function optsView(q, d) {
  const done = d.phase === "done";
  return `<div class="col">${q.opts.map((o, i) => {
    const right = i === q.ans, mine = i === d.pick;
    const cls = done ? (right ? " is-ok" : mine ? " is-ng" : " is-dim") : mine ? " is-sel" : "";
    return `<button data-ink="o${i}" class="opt xopt${cls}" data-kopt="${i}" ${done ? "disabled" : `aria-pressed="${mine}"`}><span class="k" style="color:var(${COLOR[i % 4]})">${LABELS[i]}</span><span class="t">${optText(o)}${done && q.n[i] ? `<span class="on">${esc(q.n[i])}</span>` : ""}</span>${done && (right || mine) ? `<span class="mark ${right ? "ok" : "ng"}">${right ? (mine ? "正解・あなたの答え" : "✓ 正解") : "✕ あなたの答え"}</span>` : ""}</button>`;
  }).join("")}</div>`;
}

function varsView(s) {
  const hot = (n, at) => (s.changed && s.changed.name === n && s.changed.at === at ? " hot" : "");
  return s.names.length ? `<div class="vars">${s.names.map((n) => {
    const v = s.vars[n];
    if (Array.isArray(v)) return `<div class="varr${hot(n, null)}"><b>${esc(n)}</b>${v.length ? v.map((x, k) => `<span class="cell${hot(n, k + 1)}"><small>${k + 1}</small>${x === "未定義" ? "―" : esc(x)}</span>`).join("") : `<span class="sub">空</span>`}</div>`;
    return `<div class="vbox${hot(n, null)}"><b>${esc(n)}</b><b class="h v${v.length > 9 ? " lg" : ""}">${v === "未定義" ? "―" : esc(v)}</b></div>`;
  }).join("")}</div>` : "";
}

const frame = (q, back, right, main, side, dock, cols, bar, cls = "") => `<div class="scr s-plain s-kbx"><div class="head">${back}<h1>${esc(q.title)}</h1><span class="b nw">${right}</span></div>
  <div class="pad top kbx${cls}" data-inkpad="main"><div class="col kq">${main}</div><div class="col ks">${side}</div></div><div class="dock" style="grid-template-columns:${cols}">${bar}${dock}</div></div>`;

export function kbExamView(d, xp, bar = "") {
  const q = examB(d.id), list = `<button class="back" id="kbList" aria-label="一覧へ戻る">${icon("back", 26)}</button>`;
  if (d.phase === "run") {
    const steps = d.run.steps, s = steps[d.pos], end = d.pos === steps.length - 1;
    return frame(q, `<button class="back" id="kbxClose" aria-label="解説へ戻る">${icon("back", 26)}</button>`, `${d.pos + 1}/${steps.length}`,
      `<p class="note">${d.ran === q.ans ? "正しい答え" : "あなたの答え"}（${LABELS[d.ran]}）を入れて${d.call ? ` ${esc(d.call.replaceAll("; ", "、"))} を` : ""}動かしています</p>${codeView(fillCode(q, d.ran), s.line)}`,
      `<div class="well row${s.kind === "error" ? " bad" : ""}" style="font-size:16px;min-height:52px" aria-live="polite"><b class="gold nw">${s.line}行目</b><span>${esc(s.note)}</span></div>
      ${end && d.want !== null && !q.cases ? `<div class="well"><b class="gold">結果</b>　${d.got === "停止" ? "途中で止まった" : esc(d.got)}${d.got === d.want ? `　<b class="ok">✓ 正しい結果です</b>` : `<br><b class="gold">正しい結果</b>　${esc(d.want)}`}</div>` : ""}
      ${s.stack.length > 1 ? `<p class="note stack">${s.stack.map(esc).join(" → ")}</p>` : ""}${varsView(s)}${s.out.length ? `<div class="well"><b class="gold">出力</b>　${s.out.map(esc).join(s.out.some((x) => x.length > 6) ? "<br>" : "　")}</div>` : ""}`,
      `<button class="btn" id="kbxBack" ${d.pos ? "" : "disabled"}>戻る</button><button class="btn main" id="${end ? "kbxClose2" : "kbxFwd"}">${end ? "解説へ戻る" : `次の行へ${icon("next", 24)}`}</button><button class="btn" id="kbxSkip" ${end ? "disabled" : ""}>10行進む</button>`, "1fr 1.6fr 1fr", bar, " run");
  }
  const done = d.phase === "done";
  const ask = `<div class="q" data-ink="q"><small>${esc(srcOf(q))}</small><p>${boxes(tight(q.text))}</p>${q.img ? `<img class="qfig" src="${esc(figureSrc(q.img))}" alt="問題の図">` : ""}${q.table ? tableView(q.table) : ""}${q.note ? `<p class="qnote">${boxes(q.note)}</p>` : ""}</div>${q.code ? codeView(q.code) : ""}`;
  const head = done ? `<strong class="h row ${d.ok ? "ok" : "ng"}" style="font-size:26px">${icon(d.ok ? "check" : "cross", 28)}${d.ok ? "正解！" : "不正解"}</strong><p class="b">かかった時間 ${fmtMs(d.ms)}${xp ? `　<span class="gold">経験値 +${xp}</span>` : ""}</p>
    <div class="why"><strong class="h gold">なぜ${LABELS[q.ans]}？</strong><p>${esc(q.why)}</p></div>
    ${q.code ? `<div class="${d.ok ? "col" : "g2"}"><button class="btn" id="kbxRun">1行ずつ動かして見る</button>${d.ok ? "" : `<button class="btn quiet" id="kbxMine">自分の答えで動かす</button>`}</div>` : ""}
    ${q.tip ? `<div class="well"><b class="gold">おぼえどころ</b><p style="font-size:15px">${esc(q.tip)}</p></div>` : ""}` : "";
  return frame(q, list, `<span id="kbxTime" class="${d.ms > TARGET_MS ? "gold" : ""}">${fmtMs(d.ms)}</span><small class="sub">／目安5:00</small>`, ask, `${head}<strong class="aqua">解答群</strong>${optsView(q, d)}`,
    done ? `<button class="btn quiet" id="kbxAgain">もう一度</button><button class="btn main" id="kbxNext" data-id="">次の1問へ${icon("next", 24)}</button>` : `<button class="btn main wide" id="kbxGo" ${d.pick === null ? "disabled" : ""}>${d.pick === null ? "答えを選んでください" : `${LABELS[d.pick]} で答える`}</button>`, done ? "1fr 1.6fr" : "1fr", bar, done ? " done" : "");
}
