import { makeConfig, STATS } from "./config.js";
import { makeRng } from "./random.js";
import { pickQuestion, pointsInRange, CHAPTERS, bossChapters, chapterPoints, clozeOk, recentKey, rememberRecent } from "./questions.js";
import * as R from "./rules.js";
import { sceneSvg, roadSvg, monsterSvg, monsterFor } from "./sprites.js";
import { art, icon, starArt, medalArt, ring } from "./draw.js";
import { createStore, dropBrokenRun } from "./save.js";
import { createMemo } from "./memo.js";
import { createInk } from "./ink.js";
import { later } from "./later.js";
import { fetchFigures, figureSrc } from "./offline.js";
import { createHandover, pack, unpack, summary } from "./handover.js";
import { onDevice, inSafari, deviceNote, startDevice, updateReady } from "./device.js";
import { todayJst, refillCharms, updateStreak, updateDaily, recordWeekly, weeklyToShow, weekKey } from "./streak.js";
import { pauseClock, resumeClock } from "./pause.js";
import { abbrFor, boldCaps } from "./abbr.js";
import { addMiss, todayMisses, clearMiss, reshuffle } from "./revenge.js";
import { addStudy, studySeconds, studySummary, fmtStudy } from "./studytime.js";
import { isGuardianFloor, strongChance, guardianHeal, parkTower, unparkTower, finishTower } from "./tower.js";
import { glossaryFor, termChapters, addToDex, masterTerm, dexProgress } from "./glossary.js";
import { tutorMessages, cardMessages } from "./tutor.js";
import { SESSION_MAX, RETRY_XP, RANKS, addHot, missTerms, missCards, seenText, knownTerms, dueTerms, cardRank, cardXp, buildSession, currentItem, gradeFlip, answerTell, answerRetry, skipRetry, tellAsk } from "./cards.js";
import { specialDay, newTitles, TITLES, openChest, CHEST_CHANCE, jstHour } from "./surprise.js";
import { MOCK_SIZE, MOCK_SEC, MOCK_XP, pickMock, newMock, tickMock, chooseMock, flagMock, finishMock, recentMockIds, withNotes } from "./mock.js";
import { isRare, RARE_TIME_SEC, RARE_XP_MULT, pendingLetter, letterText } from "./secret.js";
import { newDrill, seeMove, typeKey, answerStep, goOn, pickGoal, finishDrill, nextItem } from "./bdrill.js";
import { kbDrillView } from "./bview.js";
import { EXAM_B, newExam, pickOpt, tickExam, answerExam, openRun, moveRun, closeRun, finishExam, nextExam, examB } from "./bexam.js";
import { kbButton, kbHomeView, kbExamView, fmtMs } from "./bexamview.js";

{
  const app = document.getElementById("app");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pad = (n) => String(n).padStart(2, "0");
  const localToday = () => todayJst(new Date());
  const LABELS = ["ア", "イ", "ウ", "エ"];
  const NUMS = ["①", "②", "③", "④", "⑤"];

  let POINTS = [];
  let EXAMS = [];        // exam-style questions for strong enemies and bosses
  let CLOZES = [];       // fill-in-the-blank term checks
  let GLOSSARY = {};
  let ABBR = { abbr: {} }; // English abbreviation breakdowns
  let GROUPS = [];        // look-alike terms, for the term cards
  let TERM_CH = {};       // term -> chapter, for the term dictionary
  let sample = null;      // Claude, for the "ask AI" skill (null when unavailable)
  let tutor = { open: false, history: [], busy: false, note: "" };
  let S = null;          // whole game state (saved later)
  let timer = null;
  let view = { screen: "home", answered: null, hit: false };

  const cfg = () => makeConfig(S.settings.overrides || {});
  const pointById = (id) => POINTS.find((p) => p.id === id);
  const examById = (id) => EXAMS.find((e) => e.id === id);
  const clozeById = (id) => CLOZES.find((e) => e.id === id);
  const allIds = () => new Set([...POINTS, ...EXAMS, ...CLOZES].map((p) => p.id));
  // Where the current question came from (records and section stats use it).
  const sourceOf = (q) => (q.exam ? examById(q.pointId) : q.cloze ? clozeById(q.pointId) : pointById(q.pointId));
  // The enemy standing in front of the player.
  const enemyOf = (run) => (run.boss ? { id: `boss-${run.boss}`, chapter: run.boss } : pointById(run.enemies[run.index]));
  const isStrong = (run) => !run.boss && !run.rare && !!(run.strong && run.strong[run.index]);

  let store = null;
  const memo = createMemo();
  let memoOpen = false;
  let memoBig = false;
  let syncNote = "";
  let handover = null;    // passing the record to and from the other version
  let ho = { code: null, text: "", note: "", bad: false, incoming: null };
  const synced = (r) => { if (r && r.conflict) applyRemote(r.conflict); };
  const flush = () => store.flush().then(synced);
  function persist() { store.save(S).then(synced); }

  // Another device saved newer progress: switch to it.
  function applyRemote(state, note = "別の端末の進み具合を読み込みました") {
    stopTimer();
    S = dropBrokenRun(state, allIds());
    syncNote = note;
    Object.assign(S.player, R.applyXp(S.player, 0, cfg()));
    memoOpen = false;
    view = enterRunView();
    render();
    setTimeout(() => { syncNote = ""; }, 4000);
    flush(); // progress of both devices, put together, still has to be sent
  }

  // Where to land when a saved run is loaded: home if the player left it there.
  function enterRunView() {
    if (!S.run || !S.run.question || S.run.atHome) return { screen: "home" };
    resumeClock(S.run, Date.now(), qTime() * 1000);
    return { screen: "battle", answered: S.run.answeredInfo || null };
  }
  function suspendRun() {
    if (!S.run) return;
    stopTimer();
    pauseClock(S.run, Date.now());
    S.run.atHome = true;
    if (S.run.tower) S = parkTower(S); // the climb waits apart, so quests can be played meanwhile
    memoOpen = false;
    view = { screen: "home" };
    persist(); render();
  }
  function resumeRun() {
    if (!S.run) return;
    delete S.run.atHome;
    view = enterRunView();
    persist(); render();
  }
  // Asked inside the game: browser confirm() dialogs can be blocked where the app is embedded.
  let quitAsk = false;
  function quitRun() { if (!S.run) return; quitAsk = true; render(); }
  function quitYes() { quitAsk = false; if (S.run) endRun(false); }
  function quitNo() { quitAsk = false; render(); }

  // ---------- run ----------
  function startRun(bossChapter = null) {
    const c = cfg();
    const st = STATS;
    const road = bossChapter ? "boss" : S.settings.road || "normal";
    const pool = pointsInRange(POINTS, S.settings.progress);
    const rng = makeRng(Date.now() % 2147483647);
    const pickCfg = { ...c, retryPerRun: (st.kioku || 0) >= 5 ? 3 : 2 };
    const enemies = bossChapter ? [{ id: `boss-${bossChapter}` }] : R.pickEnemies(pool, S.records, S.sections, rng, pickCfg, S.settings.focus || {});
    if (!enemies.length) { view = { screen: "empty" }; return render(); }
    S.run = { enemies: enemies.map((p) => p.id), strong: bossChapter ? [false] : R.strongFlags(enemies.length, road, rng), road,
      index: 0, hp: R.maxHp(st, c), enemyHp: 0, enemyMax: 0, combo: 0, used: [], hits: true, asked: 0,
      hintsLeft: R.hintsPerRun(st, c), healsLeft: R.healsPerRun(st, c), question: null, levelFrom: S.player.level, won: [], removed: [], deadline: 0, gained: 0, defeated: 0, boss: bossChapter };
    nextEnemy(true);
  }

  // 今日のリベンジ: today's missed questions again, one per enemy; no HP loss.
  function startRevenge() {
    const list = todayMisses(S.misses, localToday());
    if (!list.length || S.run) return;
    const c = cfg(), st = STATS;
    S.run = { revenge: true, revengeKeys: list.map((x) => x.key), revengeQs: list.map((x) => x.q), enemies: list.map((x) => x.enemyId), strong: list.map(() => false), road: "revenge",
      index: 0, hp: R.maxHp(st, c), enemyHp: 0, enemyMax: 0, combo: 0, used: [], hits: true, asked: 0,
      hintsLeft: R.hintsPerRun(st, c), healsLeft: R.healsPerRun(st, c), question: null, levelFrom: S.player.level, won: [], removed: [], deadline: 0, gained: 0, defeated: 0, boss: null };
    nextEnemy(true);
  }

  // タワー: one enemy per floor until HP runs out; a guardian every 10 floors.
  let towerQuitAsk = false;
  function startTower() {
    if (S.run) return;
    if (S.tower && S.tower.run) { S = unparkTower(S); return resumeRun(); }
    const c = cfg(), st = STATS;
    S.run = { tower: true, floor: 1, enemies: [], strong: [], road: "tower",
      index: 0, hp: R.maxHp(st, c), enemyHp: 0, enemyMax: 0, combo: 0, used: [], hits: true, asked: 0,
      hintsLeft: R.hintsPerRun(st, c), healsLeft: R.healsPerRun(st, c), question: null, levelFrom: S.player.level, won: [], removed: [], deadline: 0, gained: 0, defeated: 0, boss: null };
    nextEnemy(true);
  }
  // The next 10 floors' enemies, from every unlocked chapter.
  function addTowerFloors(run) {
    const c = cfg(), rng = makeRng((Date.now() + run.enemies.length * 104729) % 2147483647);
    const pool = pointsInRange(POINTS, S.settings.progress);
    const last = run.enemies[run.enemies.length - 1];
    let next = R.pickEnemies(pool, S.records, S.sections, rng, { ...c, enemiesPerRun: 10, retryPerRun: (STATS.kioku || 0) >= 5 ? 3 : 2 });
    if (next.length > 1 && next[0].id === last) next = [...next.slice(1), next[0]];
    for (const p of next) {
      const floor = run.enemies.length + 1;
      run.enemies.push(p.id);
      run.strong.push(isGuardianFloor(floor) || rng() < strongChance(floor));
    }
  }
  function giveUpTower() {
    towerQuitAsk = false;
    if (S.run || !S.tower || !S.tower.run) return;
    S = unparkTower(S);
    endRun(false);
  }

  const qTime = () => (S.run?.rare ? RARE_TIME_SEC + cfg().mikiriSecPerLevel * STATS.mikiri : R.timeLimit(STATS, cfg()));

  function enemyAffinity(point) { return R.affinity(S.sections[point.section], cfg()); }

  function nextEnemy(first) {
    const run = S.run, c = cfg();
    if (!first) run.index++;
    if (run.tower) {
      if (run.index >= run.enemies.length) addTowerFloors(run);
      run.floor = run.index + 1;
      run.guardian = isGuardianFloor(run.floor);
    }
    if (run.index >= run.enemies.length) return endRun(false);
    run.rare = run.boss || run.revenge || run.guardian ? false : isRare(Math.random);
    run.enemyMax = run.rare || run.revenge ? 1 : R.enemyMaxHp({ strong: isStrong(run), boss: !!run.boss, guardian: !!run.guardian }, c);
    run.enemyHp = run.enemyMax;
    newQuestion(true);
  }

  function newQuestion(enter = false) {
    const run = S.run;
    const rng = makeRng((Date.now() + run.index * 7919) % 2147483647);
    run.question = run.revenge ? reshuffle(run.revengeQs[run.index], rng) : pickQuestion({ enemy: run.boss ? null : enemyOf(run), strong: isStrong(run), boss: run.boss, exams: EXAMS, clozes: CLOZES, points: POINTS,
      progress: S.settings.progress, used: run.used || (run.used = []), recent: S.recent || [], clozeOnly: run.road === "term", rng });
    const key = recentKey(run.question);
    run.used.push(key);
    S.recent = rememberRecent(S.recent, key);
    run.removed = [];
    run.clozePicks = [];
    run.answeredInfo = null;
    delete run.pausedLeft; delete run.atHome;
    tutor = { open: false, history: [], busy: false, note: "" };
    memo.reset();
    run.deadline = Date.now() + qTime() * 1000;
    view = { screen: "battle", answered: null, enter };
    persist();
    render();
  }

  function answer(i) {
    const run = S.run;
    if (!run || view.answered) return;
    stopTimer();
    const c = cfg();
    const q = run.question;
    const p = sourceOf(q);
    const enemy = enemyOf(run);
    const st = STATS;
    const strong = isStrong(run);
    const ok = q.cloze ? i >= 0 && clozeOk(q, run.clozePicks || []) : i === q.correctIndex;
    const today = localToday();
    const rec = S.records[p.id] || { answered: 0, correct: 0, lastCorrectDate: null, inRetryList: false };
    const sec = S.sections[p.section] || { answered: 0, correct: 0 };
    const aff = run.boss ? "yellow" : enemyAffinity(enemy);
    if (run.pausedLeft != null) resumeClock(run, Date.now(), qTime() * 1000);
    const answerSec = Math.max(0, qTime() - (run.deadline - Date.now()) / 1000);
    const sd = specialDay(today, c.battleDate);
    let seedUsed = false;
    rec.answered++; sec.answered++;
    const right = q.cloze ? "" : q.choices[q.correctIndex];
    const remembered = knownTerms(S.cards, q.cloze ? [q.term] : glossaryFor([q.text, right], GLOSSARY).map((x) => x.term));
    const hpFrom = (run.enemyHp / (run.enemyMax || 1)) * 100;
    let gain = 0, hitInfo = null, hurt = 0;
    if (ok) {
      run.combo++;
      gain = R.xpForCorrect({ lastCorrectDate: rec.lastCorrectDate, wasInRetryList: rec.inRetryList, combo: run.combo, stats: STATS, known: !run.rare && remembered.length > 0 }, today, c);
      if (strong) gain = Math.round(gain * c.strongXpMult);
      gain = Math.round(gain * R.speedBonus(st, answerSec));
      if (run.rare) { gain *= RARE_XP_MULT; S.secret.rareKills = (S.secret.rareKills || 0) + 1; }
      if (sd) gain *= sd.xpMult;
      if (S.secret.seed) { gain *= 2; S.secret.seed = false; seedUsed = true; }
      var retryCleared = rec.inRetryList;
      if (retryCleared) S.secret.retryClears = (S.secret.retryClears || 0) + 1;
      rec.correct++; sec.correct++; rec.lastCorrectDate = today; rec.inRetryList = false;
      run.enemyHp = Math.max(0, run.enemyHp - 1);
      hitInfo = { known: remembered, combo: run.combo >= 2 && !run.boss };
      run.gained += gain;
      Object.assign(S.player, R.applyXp(S.player, gain, c));
    } else {
      run.combo = 0;
      if (!q.exam && !q.cloze) rec.inRetryList = true;
      else if (!run.boss && enemy) { // a missed exam-style question or term check puts the enemy's own topic on the retry list
        const er = S.records[enemy.id] || { answered: 0, correct: 0, lastCorrectDate: null, inRetryList: false };
        S.records[enemy.id] = { ...er, inRetryList: true };
      }
      hurt = R.damageTaken({ aff, rare: !!run.rare, revenge: !!run.revenge });
      if (hurt) {
        run.hp -= hurt; run.hurt = true;
      }
    }
    S.records[p.id] = rec; S.sections[p.section] = sec;
    // 今日のリベンジ: remember today's misses; one answered right in revenge leaves the list.
    if (!ok && !run.revenge) {
      const enemyId = run.boss ? (chapterPoints(POINTS, run.boss)[0] || {}).id : enemy.id;
      if (enemyId) S.misses = addMiss(S.misses, today, { key: recentKey(q), enemyId, q });
    }
    if (ok && run.revenge) S.misses = clearMiss(S.misses || { date: today, list: [] }, run.revengeKeys[run.index]);
    // Term dictionary: the terms shown under the explanation are found; a term check answered right masters its term.
    const before = S.dex || {};
    let dex = addToDex(before, glossaryFor([q.text, ...q.choices, q.explanation], GLOSSARY).map((x) => x.term).filter((t) => TERM_CH[t] != null), today);
    if (q.cloze && TERM_CH[q.term] != null) dex = ok ? masterTerm(dex, q.term, today) : addToDex(dex, [q.term], today);
    const dexNew = Object.keys(dex).filter((t) => !before[t]);
    const dexMaster = q.cloze && ok && !(before[q.term] && before[q.term].master) ? q.term : null;
    S.dex = dex;
    // Term cards: a miss puts the question's terms in the pile.
    const cardNew = ok ? [] : missTerms(q, i, GLOSSARY).filter((t) => TERM_CH[t] != null);
    if (cardNew.length) S.cards = missCards(S.cards, { q, key: recentKey(q), terms: cardNew, today, now: Date.now() });
    S.weekly = recordWeekly(S.weekly, today, p.section, ok);
    const cap = R.charmsPerWeek(STATS, c);
    const prevStreak = S.streak;
    S.streak = updateStreak(S.streak, today, cap);
    const streakNote = S.streak === prevStreak ? null : S.streak.usedCharms ? `お守りを${S.streak.usedCharms}個使って継続がつながった` : S.streak.broken ? "継続が途切れた…今日からまた1日目" : null;
    const dq = updateDaily(S.daily, today, c);
    S.daily = dq.daily;
    if (dq.reward) { run.gained += dq.reward; Object.assign(S.player, R.applyXp(S.player, dq.reward, c)); }
    const escaped = run.rare && !ok;
    const defeated = (ok && run.enemyHp <= 0) || escaped;
    if (defeated && !escaped) { run.defeated++; (run.won ||= []).push(run.index); }
    if (defeated && run.boss && !S.bossCleared[run.boss]) {
      S.bossCleared[run.boss] = today;
      run.gained += c.bossClearXp;
      Object.assign(S.player, R.applyXp(S.player, c.bossClearXp, c));
      gain += c.bossClearXp;
    }
    let guardianHealed = false;
    if (defeated && !escaped && run.guardian) {
      const max = R.maxHp(st, c);
      guardianHealed = run.hp < max;
      run.hp = guardianHeal(run.hp, max);
    }
    let chest = null;
    if (defeated && !escaped && !run.boss && !run.rare && !run.revenge && Math.random() < CHEST_CHANCE) {
      chest = openChest(Math.random);
      if (chest.kind === "hint") run.hintsLeft++; // AI question charge
      else if (chest.kind === "heal") run.healsLeft++;
      else if (chest.kind === "hp") run.hp = R.maxHp(STATS, c);
      else S.secret.seed = true;
    }
    const titles = ok ? earnTitles({ combo: run.combo, answerSec, hour: jstHour(new Date()), perfectRun: false }) : [];
    run.answeredInfo = { picked: i, ok, gain, defeated, timeout: i < 0, retryCleared: ok && !!retryCleared, explainRead: false, dailyReward: dq.reward, streakNote, escaped, rare: !!run.rare,
      special: ok && sd ? sd.name : null, seedUsed, dexNew, dexMaster, cardNew, chest: chest && chest.text, titles, hitInfo, guardianHealed, hurt };
    view = { screen: "battle", answered: run.answeredInfo, fresh: true, hpFrom };
    persist();
    render();
  }

  function readExplanation() {
    const a = S.run?.answeredInfo;
    if (!a || a.ok || a.explainRead) return;
    const c = cfg(), x = R.explainXp(STATS, c);
    a.explainRead = true; a.explainGain = x;
    S.run.gained += x;
    Object.assign(S.player, R.applyXp(S.player, x, c));
    view.answered = a;
    persist(); render();
  }

  function afterAnswer() {
    const run = S.run;
    const step = R.nextStep({ ok: view.answered.ok, defeated: view.answered.defeated, boss: !!run.boss || !!run.guardian, hp: run.hp });
    if (step === "retreat") return endRun(true);
    if (step === "nextEnemy") return nextEnemy(false);
    newQuestion();
  }

  // ---------- ask AI (the skill that replaced hints) ----------
  // Before answering, each question uses one charge and the clock stops; after answering, it is free.
  function openTutor() {
    const run = S.run;
    if (!run || !sample) return;
    if (!view.answered && run.hintsLeft <= 0) return;
    tutor.open = true;
    if (!view.answered) { stopTimer(); pauseClock(run, Date.now()); persist(); }
    render();
    document.getElementById("tutorQ")?.focus();
  }
  function closeTutor() {
    tutor.open = false;
    if (S.run && !view.answered && S.run.pausedLeft != null) resumeClock(S.run, Date.now(), qTime() * 1000);
    render();
  }
  async function askTutor() {
    const run = S.run, box = document.getElementById("tutorQ");
    const ask = (box?.value || "").trim();
    if (!run || !sample || tutor.busy || !ask) return;
    const answered = !!view.answered;
    let charged = false;
    if (!answered) {
      if (run.hintsLeft <= 0) return;
      run.asked = (run.asked || 0) + 1;
      const free = (STATS.hint || 0) >= 5 && run.asked % 3 === 0; // 問いかけ5
      if (!free) { run.hintsLeft--; charged = true; }
      persist();
    }
    tutor.busy = true; tutor.note = ""; tutor.pending = ask;
    render();
    try {
      const res = await sample(tutorMessages({ question: run.question, answered, history: tutor.history, ask }), {
        cache: false,
        onText: ({ text }) => { const el = document.getElementById("tutorLive"); if (el) el.textContent = text; },
      });
      tutor.history.push({ q: ask, a: res.text });
    } catch (e) {
      if (charged) { run.hintsLeft++; persist(); }
      tutor.note = e && e.code === "not_granted" ? "AIへの質問が許可されていません。" : e && e.code === "rate_limited" ? "質問が続いたので、少し待ってからもう一度どうぞ。" : "うまく聞けませんでした。電波のよいところでもう一度どうぞ。";
      if (e && e.code === "not_granted") sample = null;
    }
    tutor.busy = false; tutor.pending = "";
    if (S.run === run) render();
  }
  // The AI question sheet (battle and exam review share it).
  function tutorSheet({ title, note = "", canAsk, placeholder, send, close }) {
    const said = tutor.history.map((h) => `<p class="you">Q. ${esc(h.q)}</p><p>${esc(h.a)}</p>`).join("")
      + (tutor.busy ? `<p class="you">Q. ${esc(tutor.pending)}</p><p id="tutorLive" class="sub">考えています…</p>` : "");
    return `<div class="sheet"><div class="row"><strong class="h aqua f1">${title}</strong><button class="btn sm quiet" id="${close}">${icon("cross", 18)}閉じる</button></div>
      ${note ? `<p class="sub">${note}</p>` : ""}${said ? `<div class="talk">${said}</div>` : ""}${tutor.note ? `<p class="ng">${esc(tutor.note)}</p>` : ""}
      ${canAsk ? `<textarea id="tutorQ" rows="2" aria-label="質問" placeholder="${placeholder}" ${tutor.busy ? "disabled" : ""}></textarea><button class="btn go" id="${send}" ${tutor.busy ? "disabled" : ""}>${tutor.busy ? "回答中…" : "質問する"}</button>`
        : `<p class="sub">この冒険で答える前に聞ける回数は使い切りました。答えた後なら何度でも聞けます。</p>`}</div>`;
  }
  function tutorView(answered) {
    if (!sample || !tutor.open) return "";
    return tutorSheet({ title: "AIに質問", canAsk: answered || S.run.hintsLeft > 0, placeholder: "例：サブネットマスクって何？", send: "askSend", close: "askClose",
      note: answered ? "" : `残り${S.run.hintsLeft}回・答えは教えてくれません・時間は止まっています` });
  }

  const chev = () => icon("down", 18, 'style="flex:none"').replace('class="ic"', 'class="ic chev"');
  // A card that opens and closes; render() remembers which ones are open.
  const foldBox = (id, ic, label, body, open = false) => `<details class="foldbox" data-f="${id}"${open ? " open" : ""}><summary class="fold">${ic ? icon(ic, 20) : ""}<span class="f1">${label}</span>${chev()}</summary><div class="fold-body">${body}</div></details>`;
  // English abbreviations in the question, letter by letter: DNS = Domain Name System.
  function abbrView(q) {
    const items = abbrFor([q.text, ...q.choices, q.explanation], ABBR);
    if (!items.length) return "";
    return foldBox("abbr", "zukan", `略語：${esc(items.map((x) => x.abbr).join("、"))}`, `<dl class="dl">${items.map((x) => `<dt>${esc(x.abbr)}</dt><dd><span class="full"><span>${boldCaps(x.full)}</span></span>${esc(x.ja)}</dd>`).join("")}</dl>`);
  }
  function glossaryView(q) {
    const items = glossaryFor([q.text, ...q.choices, q.explanation], GLOSSARY).filter((x) => x.term !== q.term); // a term check already shows its own meaning
    if (!items.length) return "";
    return foldBox("terms", "book", `用語：${esc(items.map((x) => x.term).join("、"))}`, `<dl class="dl">${items.map((x) => `<dt><span>${esc(x.term)}</span>${TERM_CH[x.term] == null ? "" : (S.cards.terms[x.term] || {}).hot ? `<small class="sub">カードに入れた✓</small>` : `<button class="btn sm" data-card="${esc(x.term)}">${icon("plus", 16)}カード</button>`}</dt><dd>${esc(x.meaning)}</dd>`).join("")}</dl>`);
  }

  function useHeal() {
    const run = S.run;
    const max = R.maxHp(STATS, cfg());
    if (run.healsLeft <= 0 || run.hp >= max || view.answered) return;
    run.hp = Math.min(max, run.hp + 1); run.healsLeft--; persist(); render();
  }

  // Hidden titles: record new ones and return their names.
  function earnTitles(ctx) {
    S.secret.titles = S.secret.titles || {};
    const ids = newTitles(S.secret.titles, { combo: 0, answerSec: 999, hour: 12, perfectRun: false, ...ctx,
      streak: S.streak.count || 0, bossCleared: Object.keys(S.bossCleared || {}).length, rareKills: S.secret.rareKills || 0,
      level: S.player.level, retryClears: S.secret.retryClears || 0 });
    for (const id of ids) { S.secret.titles[id] = localToday(); S.secret.titleNow = id; }
    return ids.map((id) => TITLES[id].name);
  }

  function endRun(retreated) {
    stopTimer();
    const perfect = !retreated && !S.run.hurt && !S.run.boss && !S.run.revenge && !S.run.tower && S.run.defeated >= 3;
    const titles = perfect ? earnTitles({ perfectRun: true }) : [];
    S.lastRun = { retreated, gained: S.run.gained, defeated: S.run.defeated, total: S.run.enemies.length, titles, levelFrom: S.run.levelFrom || null,
      foes: S.run.tower ? [] : S.run.enemies.map((id, i) => { const { kind, color } = S.run.boss ? monsterFor({ chapter: S.run.boss }, true) : monsterFor(pointById(id)); return { kind, color, won: (S.run.won || []).includes(i) }; }) };
    if (S.run.tower) {
      const prevBest = (S.tower && S.tower.best) || 0;
      S.tower = finishTower(S.tower, S.run.floor);
      Object.assign(S.lastRun, { tower: true, floor: S.run.floor, best: S.tower.best, newBest: S.run.floor > prevBest });
    }
    S.run = null;
    view = { screen: "summary" };
    persist(); render();
  }

  // ---------- timer ----------
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    const total = qTime() * 1000;
    const tick = () => {
      if (!S.run || view.answered) return stopTimer();
      const left = Math.max(0, S.run.deadline - Date.now());
      const bar = document.getElementById("tbar"), num = document.getElementById("tnum");
      if (bar) bar.style.width = `${(Math.ceil(left / 1000) * 1000 / total) * 100}%`;
      document.getElementById("tpill")?.classList.toggle("low", left <= 10000);
      if (num) num.textContent = Math.ceil(left / 1000);
      if (left <= 0) answer(-1);
    };
    tick();
    timer = setInterval(tick, 250);
  }

  // ---------- views ----------
  const lvNote = () => { const p = S.player; return `<div class="row nw" style="gap:6px"><span class="h gold" style="font-size:18px">Lv${p.level}</span><span class="sub">あと ${R.xpToNext(p.level, cfg()) - p.xp}</span></div>`; };
  const saveNote = () => (syncNote ? esc(syncNote) : onDevice ? deviceNote() : navigator.onLine === false ? "オフライン中：記録はこの端末に保存" : store && !store.hasRemote() ? "この端末だけに保存中" : "");
  // A plain screen: title bar with a back button, the body, and buttons fixed at the bottom.
  const homeBtn = `<button class="btn tall" data-home>ホームへ</button>`;
  function page(title, body, { right = lvNote(), dock = homeBtn, cols = "", cls = "" } = {}) {
    return `<div class="scr s-plain ${cls}"><div class="head"><button class="back" data-home aria-label="ホームへ戻る">${icon("back", 26)}</button><h1>${title}</h1>${right}</div>
      <div class="pad top">${body}</div><div class="dock"${cols ? ` style="grid-template-columns:${cols}"` : ""}>${dock}</div></div>`;
  }
  const chTitle = (n) => (CHAPTERS.find((x) => x.n === Number(n)) || { title: "その他" }).title;
  const chName = (n) => chTitle(n).replace(/^第\d+章\s*/, "");
  const CH_COLOR = { 2: "#5fd4e8", 3: "#c792ea", 4: "#ffb347", 5: "#6fe0c8", 6: "#ff6b8a", 7: "#7aa2ff", 8: "#ffd34a", 9: "#a6e36f", 10: "#ffc94a" };
  const bar = (rate, cls = "") => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(1, rate)) * 100}%"></i></div>`;

  const dailyDone = () => (S.daily.date === localToday() ? S.daily.done : 0);
  // Streak as it stands today (without consuming charms yet).
  function streakShown() {
    const st = S.streak;
    if (!st.lastPlayDate) return 0;
    const missed = R.daysBetween(st.lastPlayDate, localToday()) - 1;
    return missed <= st.charms ? st.count : 0;
  }

  const sectionTitle = (sec) => POINTS.find((p) => p.section === sec)?.sectionTitle || sec;
  function bestWorst() {
    const c = cfg();
    const rated = Object.entries(S.sections).filter(([, v]) => v.answered >= c.affinityMinAnswers).map(([k, v]) => [k, v.correct / v.answered]);
    if (!rated.length) return [null, null];
    rated.sort((a, b) => b[1] - a[1]);
    const worst = rated[rated.length - 1];
    return [sectionTitle(rated[0][0]), R.affinity(S.sections[worst[0]], c) === "green" ? null : sectionTitle(worst[0])];
  }

  // One notice at a time on the home screen: a letter first, then last week's result.
  function currentNotice() {
    const c = cfg(), today = localToday();
    const key = pendingLetter(S.secret, S.player.level, c.battleDate, today);
    if (key) {
      const [best, worst] = bestWorst();
      return { kind: "letter", key, text: letterText(key, c.maouName, best, worst) };
    }
    const w = weeklyToShow(S.weekly, today);
    if (w) return { kind: "weekly", w };
    return null;
  }

  function noticeView(n) {
    if (n.kind === "letter") return `<div class="letter"><strong>一通の手紙が届いた</strong><p class="pre">${esc(n.text)}</p><button class="btn wide" id="closeNotice" style="margin-top:12px;width:100%">手紙をしまう</button></div>`;
    const w = n.w, rate = w.answered ? Math.round((w.correct / w.answered) * 100) : 0;
    const secs = Object.entries(w.sections).filter(([, v]) => v.answered >= 2).sort((a, b) => a[1].correct / a[1].answered - b[1].correct / b[1].answered);
    const weak = secs.length ? sectionTitle(secs[0][0]) : null;
    return `<div class="card hi col"><strong class="h gold" style="font-size:20px">先週の戦績</strong>
      <p class="b">${w.week} の週　${w.answered}問に挑戦　正答率 ${rate}%</p>
      ${weak ? `<p>いちばん苦戦したのは「${esc(weak)}」。今週はここを攻めよう。</p>` : ""}
      <button class="btn" id="closeNotice">閉じる</button></div>`;
  }

  function closeNotice() {
    const n = currentNotice();
    if (!n) return;
    if (n.kind === "letter") S.secret.lettersShown = { ...(S.secret.lettersShown || {}), [n.key]: n.text };
    else S.weekly = { ...S.weekly, shownFor: weekKey(localToday()) };
    persist(); render();
  }

  const MEDAL = { combo5: 1, combo10: 3, speed: 2, night: 1, morning: 1, streak7: 2, streak30: 3, boss3: 2, rare3: 3, lv50: 3, retry10: 2, perfect: 2 };
  function recordView() {
    const c = cfg();
    const secs = [...new Set(POINTS.map((p) => p.section))].sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
    const byCh = {};
    for (const sec of secs) (byCh[POINTS.find((p) => p.section === sec).chapter] ||= []).push(sec);
    const pct = (v) => (v.answered ? `${Math.round((v.correct / v.answered) * 100)}%` : "―");
    const rows = Object.entries(byCh).map(([ch, list]) => {
      const vs = list.map((sec) => S.sections[sec] || { answered: 0, correct: 0 });
      const t = vs.reduce((a, v) => ({ answered: a.answered + v.answered, correct: a.correct + v.correct }), { answered: 0, correct: 0 }), rate = t.answered ? t.correct / t.answered : 0;
      return `<details class="secd" data-f="r${ch}"><summary><div class="kv"><span class="b">${esc(chName(ch))}</span><span class="nw"><span class="sub">${t.answered}問</span> <b class="h" style="font-size:16px">${pct(t)}</b> ${chev()}</span></div>${bar(rate, rate < 0.6 ? "gold" : "")}</summary>
        <div style="margin-top:6px">${list.map((sec, k) => `<div class="sect"><span>${esc(sec)} ${esc(sectionTitle(sec))}</span><span class="nw">${vs[k].answered}問 ${pct(vs[k])}</span>${affTag(R.affinity(vs[k], c))}</div>`).join("")}</div></details>`;
    }).join("");
    const retry = Object.values(S.records).filter((r) => r.inRetryList).length;
    const letters = Object.values(S.secret.lettersShown || {}), got = S.secret.titles || {};
    const rk = S.secret.rareKills || 0;
    return page("戦績", `${studyView()}
      <div class="card trio"><div><span class="sub">再戦リスト</span><br><strong class="h ng">${retry}</strong></div><div><span class="sub">ボス撃破</span><br><strong class="h gold">${Object.keys(S.bossCleared).length}</strong></div><div><span class="sub">はぐれビット</span><br><strong class="h">${rk ? rk : "？？？"}</strong></div></div>
      <div class="card col" style="gap:12px"><div class="kv"><strong class="h" style="font-size:17px">分野ごとの正答率</strong><span class="sub">押すと節ごとに見られます</span></div>${rows}</div>
      <div class="card"><div class="kv"><strong class="h" style="font-size:17px">集めた称号</strong><strong>${Object.keys(got).length}/${Object.keys(TITLES).length}</strong></div>
        <div class="g3" style="margin-top:8px">${Object.entries(TITLES).map(([id, t]) => got[id]
          ? `<button class="well medal${S.secret.titleNow === id ? " on" : ""}" data-title="${id}" aria-pressed="${S.secret.titleNow === id}">${medalArt(MEDAL[id] || 1, 44)}<span>${esc(t.name)}</span></button>`
          : `<div class="well medal no">${icon("lock", 34)}<span>？？？<br>${esc(t.hint)}</span></div>`).join("")}</div>
        <p class="note" style="margin-top:8px">手に入れた称号を押すと、ホームに表示する称号を切り替えられます</p></div>
      ${letters.length ? foldBox("letters", "memo", `届いた手紙（${letters.length}通）`, letters.map((t) => `<div class="letter pre" style="margin-top:8px">${esc(t)}</div>`).join("")) : ""}`);
  }

  // Term dictionary: found terms with their meaning, per chapter; ★ = answered right in a term check.
  function dexView() {
    const dex = S.dex || {}, prog = dexProgress(dex, TERM_CH);
    const all = Object.values(prog).reduce((t, r) => ({ total: t.total + r.total, found: t.found + r.found, master: t.master + r.master }), { total: 0, found: 0, master: 0 });
    const chs = Object.keys(prog).map(Number).sort((a, b) => a - b);
    const rows = chs.map((n) => {
      const r = prog[n], full = r.found === r.total, rest = r.total - r.found;
      const found = Object.keys(TERM_CH).filter((t) => TERM_CH[t] === n && dex[t]).sort((a, b) => a.localeCompare(b, "ja"));
      const list = found.map((t) => `<div class="well row" style="align-items:flex-start;gap:10px">${cardRank(S.cards, t) ? medalArt(cardRank(S.cards, t), 26) : ""}<div class="f1"><strong class="h${dex[t].master ? " gold" : ""}" style="font-size:17px">${dex[t].master ? "★ " : ""}${esc(t)}</strong>${fullOf(t)}<p>${esc(GLOSSARY[t])}</p></div></div>`).join("");
      return `<details class="card dexch" data-f="d${n}"><summary><i style="background:${CH_COLOR[n] || "#86E3C8"}"></i><strong class="f1">${esc(chTitle(n))}</strong><span class="b${full ? " gold" : ""}">${r.found}/${r.total}</span>${chev()}</summary>
        <div class="in">${bar(r.found / r.total)}${full ? `<strong class="gold">コンプリート！</strong>` : ""}${list}${rest ? `<div class="unk"><span class="h">？？？ ×${rest}</span><span class="sub">問題で出会うと登録されます</span></div>` : ""}</div></details>`;
    }).join("");
    return page("用語図鑑", `<div class="card row" style="gap:16px">${ring(all.found / Math.max(1, all.total), `<strong class="h gold" style="font-size:32px">${all.found}</strong><span class="b" style="font-size:13px">/${all.total}語</span>`, 104)}
        <div class="f1 col" style="gap:6px"><span class="b">★マスター <strong class="h gold" style="font-size:22px">${all.master}</strong></span><span class="row wrap">${[1, 2, 3].map((r) => `<span class="rankt">${medalArt(r, 24)}${RANKS[r]}</span>`).join("")}</span><span class="sub">用語カードで覚えた度合い</span></div></div>
      <p class="note">問題や解説に出てきた用語が登録されます。「用語の意味チェック」で正解すると★マスターになります（冒険の準備の「ことばの道」なら用語の問題だけが出ます）。</p>${rows}`);
  }

  // ---------- term cards ----------
  const cardCtx = () => ({ today: localToday(), chapterOf: TERM_CH, upto: S.settings.progress.chapter, groups: GROUPS, rng: Math.random });
  const groupFor = (term) => GROUPS.find((g) => g.terms.includes(term));
  const cardsWaiting = () => Math.min(SESSION_MAX, dueTerms(S.cards, localToday()).filter((t) => TERM_CH[t] != null).length);
  const openSession = () => { const s = S.cards.session; return s && s.date === localToday() && s.queue.length ? s : null; };
  const rankTag = (t) => { const r = cardRank(S.cards, t); return r ? `<span class="rankt">${medalArt(r, 22)}${RANKS[r]}</span>` : ""; };
  let fable = { busy: false, note: "" }; // the analogy Claude is writing

  function startCards() {
    if (!openSession()) S.cards = buildSession(S.cards, cardCtx());
    view = { screen: "cards" };
    persist(); render();
  }
  function cardGain(xp) {
    if (!xp) return;
    Object.assign(S.player, R.applyXp(S.player, xp, cfg()));
    S.cards = { ...S.cards, session: { ...S.cards.session, xp: S.cards.session.xp + xp } };
  }
  function termGain(term) { const r = cardXp(S.cards, term, localToday()); S.cards = r.cards; cardGain(r.xp); }
  function flipGrade(grade) {
    const it = currentItem(S.cards);
    if (!it || it.t !== "flip" || !view.flipped) return;
    S.cards = gradeFlip(S.cards, grade, cardCtx());
    termGain(it.term);
    fable = { busy: false, note: "" };
    view = { screen: "cards" };
    persist(); render();
  }
  // Answers are saved at once; view.done keeps the answered card on screen until 次へ.
  function tellPick(term) {
    const it = currentItem(S.cards);
    if (!it || it.t !== "tell" || view.done) return;
    S.cards = answerTell(S.cards, term, cardCtx());
    if (term === it.term) termGain(term);
    view = { screen: "cards", done: { it, picked: term } };
    persist(); render();
  }
  function retryPick(i) {
    const it = currentItem(S.cards);
    if (!it || it.t !== "retry" || view.done || !view.open) return;
    const ok = i === it.q.correctIndex;
    S.cards = answerRetry(S.cards, ok, cardCtx());
    if (ok) cardGain(RETRY_XP);
    view = { screen: "cards", done: { it, picked: i } };
    persist(); render();
  }
  async function askFable(term) {
    if (!sample || fable.busy) return;
    const mine = (fable = { busy: true, note: "", term });
    render();
    const others = (groupFor(term) || { terms: [] }).terms.filter((t) => t !== term).map((t) => ({ term: t, meaning: GLOSSARY[t] }));
    try {
      const res = await sample(cardMessages({ term, meaning: GLOSSARY[term], others }), {
        cache: false,
        onText: ({ text }) => { const el = document.getElementById("fableLive"); if (el && fable === mine) el.textContent = text; },
      });
      S.cards = { ...S.cards, fables: { ...(S.cards.fables || {}), [term]: res.text } };
      persist();
    } catch (e) {
      mine.note = e && e.code === "not_granted" ? "AIの利用が許可されていません。" : e && e.code === "rate_limited" ? "続けて聞いたので、少し待ってからもう一度どうぞ。" : "うまく聞けませんでした。電波のよいところでもう一度どうぞ。";
      if (e && e.code === "not_granted") sample = null;
    }
    mine.busy = false;
    if (fable === mine && view.screen === "cards") render();
  }

  // English full form of an abbreviated term (DNS -> Domain Name System), so it can be learned in English too.
  const fullOf = (t) => { const xs = abbrFor([t], ABBR); return xs.length ? `<span class="full">${xs.map((x) => `<span><i>${esc(x.abbr)}</i> ${boldCaps(x.full)}</span>`).join("")}</span>` : ""; };
  const alikeList = (terms, mark = () => "") => `<dl class="dl">${terms.map((t) => `<dt class="${mark(t)}">${esc(t)}</dt><dd>${fullOf(t)}${esc(GLOSSARY[t])}</dd>`).join("")}</dl>`;
  const pointLine = (g) => `<div class="well"><b class="gold">見分け方</b><p style="font-size:15px">${esc(g.point)}</p></div>`;

  function cardsPage(left, rate, body, dock, cols) {
    return page("用語カード", `<div class="row" style="flex:none">${bar(rate, "gold")}</div>${body}`, { right: `<span class="b">あと${left}枚</span>`, dock, cols, cls: "s-cards" });
  }
  function cardsView() {
    const s = S.cards.session;
    const it = view.done ? view.done.it : currentItem(S.cards);
    if (!s || !it) return cardsEndView();
    const left = s.queue.length + (view.done ? 1 : 0), all = s.done + s.queue.length;
    const [body, dock, cols] = it.t === "flip" ? flipView(it) : it.t === "tell" ? tellView(it) : retryView(it);
    return cardsPage(left, (all - left) / Math.max(1, all), body, dock, cols);
  }
  const cardNext = `<button class="btn main" id="cardNext">次へ${icon("next", 24)}</button>`;
  function flipView(it) {
    const c = S.cards.terms[it.term] || {}, g = groupFor(it.term), rank = cardRank(S.cards, it.term);
    const kind = `<span class="tag">${it.repeat ? "もう一度" : c.hot ? "まちがえた問題などの用語" : c.day ? "復習" : "新しい用語"}</span>${rankTag(it.term)}`;
    if (!view.flipped) return [`<button class="flip r${rank}" data-flip><span class="row wrap" style="justify-content:center">${kind}</span><strong class="h term">${esc(it.term)}</strong><span class="sub">意味を思い出してから押してめくる</span></button>`,
      `<button class="btn main" data-flip>意味を見る</button>`];
    const told = (S.cards.fables || {})[it.term];
    const ai = told ? `<div class="card pre">${esc(told)}</div>` : fable.busy ? `<div class="card pre" id="fableLive">考えています…</div>`
      : `${sample ? `<button class="btn quiet" id="fable">${icon("ai", 20)}たとえ話で聞く（AI）</button>` : ""}${fable.note ? `<p class="ng">${esc(fable.note)}</p>` : ""}`;
    const grade = (key, cls, name, note) => `<button class="gradeb ${cls}" data-grade="${key}"><strong class="h">${name}</strong><br><span>${note}</span></button>`;
    return [`<div class="fback r${rank}"><div class="row wrap" style="justify-content:center;margin-bottom:6px">${kind}</div><strong class="h term">${esc(it.term)}</strong>${fullOf(it.term)}<p class="mean">${esc(GLOSSARY[it.term])}</p></div>
      ${g ? `<div class="card col"><strong class="aqua h" style="font-size:16px">まぎらわしい用語</strong>${alikeList(g.terms.filter((t) => t !== it.term))}${pointLine(g)}</div>` : ""}
      ${c.seen ? `<div class="card"><span class="sub">この用語が出た問題</span><p>${esc(c.seen).split(esc(it.term)).join(`<b class="gold">${esc(it.term)}</b>`)}</p></div>` : ""}
      ${ai}`,
      `${grade("again", "g-ng", "✕ まだ", "すぐもう一度")}${it.repeat ? "" : grade("unsure", "g-mid", "△ あやしい", "あした")}${it.repeat ? grade("good", "g-ok", "○ わかった", "あした確認") : grade("good", "g-ok", "○ 覚えた", "日をあけて")}`, `repeat(${it.repeat ? 2 : 3},1fr)`];
  }
  const verdictLine = (ok, text) => `<strong class="h row ${ok ? "ok" : "ng"}" style="font-size:26px">${icon(ok ? "check" : "cross", 28)}${text}</strong>`;
  function tellView(it) {
    const g = GROUPS[it.group] && GROUPS[it.group].terms.includes(it.term) ? GROUPS[it.group] : groupFor(it.term) || { terms: it.choices, point: "" };
    const d = view.done;
    const q = { choices: it.choices, correctIndex: it.choices.indexOf(it.term) };
    return [`<div class="q"><small class="aqua">見分けカード：どの用語のこと？</small><p>${esc(tellAsk(g, it.term, GLOSSARY))}</p></div>
      ${optsView(q, { attr: (i) => `data-tell="${esc(it.choices[i])}"`, picked: d ? it.choices.indexOf(d.picked) : null, done: !!d })}
      ${d ? `<div class="card col">${verdictLine(d.picked === it.term, d.picked === it.term ? "見分けられた！" : "おしい…")}
        ${d.picked === it.term ? "" : `<p>「${esc(it.term)}」と「${esc(d.picked)}」は、あしたもう一度出ます</p>`}
        ${alikeList(g.terms, (t) => (t === it.term ? "ok" : ""))}${g.point ? pointLine(g) : ""}</div>` : ""}`, d ? cardNext : `<button class="btn tall" data-home>ホームへ（あとで続きから）</button>`];
  }
  function retryView(it) {
    const d = view.done, q = it.q;
    if (!d && !view.open) return [`<div class="card hi col"><strong class="h gold" style="font-size:22px">用語がそろった！</strong>
      <p>前にまちがえた問題の用語を全部覚えました。あのときの問題に再挑戦しますか？（正解で経験値 +${RETRY_XP}。時間制限なし、まちがえてもHPは減りません）</p></div>`,
      `<button class="btn" id="retrySkip" style="min-height:60px">あとで</button><button class="btn main" id="retryGo">挑戦する</button>`, "1fr 1.5fr"];
    const ok = d && d.picked === q.correctIndex;
    return [`<div class="q"><small>あのときの問題</small><p>${esc(q.text)}</p>${figView(q)}</div>${optsView(q, { attr: (i) => `data-retry="${i}"`, picked: d ? d.picked : null, done: !!d })}
      ${d ? `<div class="card col">${verdictLine(ok, ok ? "解けた！" : "あと少し…")}${ok ? `<p class="gold b">経験値 +${RETRY_XP}</p>` : `<p>正解は ${LABELS[q.correctIndex]}。この問題の用語は、あしたもう一度出ます</p>`}</div>
        ${explainBlock(q)}${q.src ? `<p class="note">${esc(q.src)}</p>` : ""}` : ""}`, d ? cardNext : `<button class="btn tall" data-home>ホームへ（あとで続きから）</button>`];
  }
  function cardsEndView() {
    const s = S.cards.session || { done: 0, xp: 0 }, ranks = [1, 2, 3].map((r) => Object.keys(TERM_CH).filter((t) => cardRank(S.cards, t) === r).length);
    const more = cardsWaiting();
    return page("用語カード", `<div class="card hi col" style="gap:10px"><strong class="h gold" style="font-size:24px">${s.done ? "おつかれさま！" : "いま出せるカードはありません"}</strong>
        ${s.done ? `<div class="kv"><span>めくった・答えた</span><b>${s.done}枚</b></div><div class="kv"><span>手に入れた経験値</span><b class="gold">+${s.xp}</b></div>` : ""}</div>
      <div class="card"><strong class="b">覚えた用語</strong><div class="trio" style="margin-top:8px">${[1, 2, 3].map((r) => `<div>${medalArt(r, 44)}<br><span class="sub">${RANKS[r]}</span><br><strong class="h">${ranks[r - 1]}</strong></div>`).join("")}</div>
        <p class="note" style="margin-top:8px">覚えるほど、銅→銀→金に育ちます。覚えた用語が問題に出て正解すると、経験値が1.3倍になります。</p></div>`,
      s.done ? { dock: `<button class="btn" id="cards" style="min-height:60px">もう1回${more ? `（あと${more}枚）` : "（新しい用語）"}</button><button class="btn main" data-home>ホームへ</button>`, cols: "1fr 1fr" } : {});
  }

  const tile = (id, ic, name, note, off = false) => `<button class="tile" id="${id}" ${off ? "disabled" : ""}>${icon(ic, 27)}<strong>${name}</strong><span>${note}</span></button>`;
  const askBox = (text, yes, yesText, no, noText) => `<div class="card warnc col"><strong>${text}</strong><div class="g2"><button class="btn danger" id="${yes}">${yesText}</button><button class="btn" id="${no}">${noText}</button></div></div>`;
  function homeTop() {
    const c = cfg(), p = S.player, need = R.xpToNext(p.level, c), left = R.daysBetween(localToday(), c.battleDate);
    const title = S.secret?.titleNow && TITLES[S.secret.titleNow] ? TITLES[S.secret.titleNow].name : "";
    return `<div class="home-top">${roadSvg((p.level - 1) / (c.targetLevel - 1))}<div class="home-info">
        <div class="lvrow"><strong class="h lv">Lv${p.level}</strong>${bar(p.xp / need)}<span class="left">次のレベルまで ${need - p.xp}</span></div>
        <div class="gname">${title ? `<b class="gold">${esc(title)}</b>` : ""}<span>${esc(c.gameName)}</span>${saveNote() ? `<span>${saveNote()}</span>` : ""}</div>
        <div class="count"><span class="h c1">${esc(c.maouName)}の城まで</span><span class="h c2"><b>${left}</b>日</span></div>
        <div class="chips"><span class="chip">${icon("streak", 18)}継続<strong class="h">${streakShown()}日</strong></span><span class="chip">${icon("omamori", 18)}お守り<strong class="h">${S.streak.charms}個</strong></span></div></div></div>`;
  }
  function homeView() {
    const notice = currentNotice();
    if (notice) return `<div class="scr s-home">${homeTop()}<div class="home-main pad">${noticeView(notice)}</div></div>`;
    const c = cfg(), today = localToday(), run = S.run, t = S.tower || { best: 0, run: null };
    const ideal = R.idealLevel(S.startDate, c.battleDate, today, c), lv = S.player.level;
    const sd = specialDay(today, c.battleDate), miss = todayMisses(S.misses, today).length;
    const goal = c.dailyQuestCount, done = Math.min(goal, dailyDone()), bosses = bossList();
    const session = openSession(), waiting = cardsWaiting();
    const nav = [["toRecord", "record", "戦績"], ["toDex", "zukan", "用語図鑑"], ["toSettings", "setting", "設定"]];
    return `<div class="scr s-home">${homeTop()}<div class="home-main pad">
      ${inSafari ? `<div class="card hi"><strong class="gold">先にホーム画面へ追加してください</strong><br>Safariの共有ボタン（四角に上向き矢印）から「ホーム画面に追加」を選び、できたアイコンから遊びます。ここで遊んだ記録は、アイコンのほうには入りません。</div>` : ""}
      ${sd ? `<div class="card hi sparkle"><strong class="gold">${esc(sd.name)}</strong><br>${esc(sd.note)}</div>` : ""}
      <div class="card quest"><div class="f1"><span class="b">今日の討伐 <strong class="h gold" style="font-size:19px">${done}/${goal}</strong></span><br><span class="sub">${done >= goal ? "達成済み！" : `あと${goal - done}問で 経験値 +${c.dailyQuestXp}`}</span>${goal > 5 ? bar(done / goal, "gold") : ""}</div>
        ${goal <= 5 ? `<div class="lamps">${Array.from({ length: goal }, (_, i) => art(i < done ? "lantern-on" : "lantern-off", 24, 30)).join("")}</div>` : ""}
        <div class="stu"><span class="sub">今日の勉強</span><br><strong class="h">${fmtStudy((S.studyLog || {})[today] || 0)}</strong></div></div>
      <div class="pace">${icon("flag", 18)}<span>${lv < ideal ? `理想のペースは Lv${ideal}。あと ${ideal - lv} レベル` : `順調！ いまの理想は Lv${ideal}（目標 Lv${c.targetLevel}）`}</span></div>
      ${run ? `<div class="start"><button class="btn main cont" id="resume">${icon("adventure", 28)}${run.tower ? "タワー" : run.revenge ? "リベンジ" : "冒険"}のつづきへ <small>${run.tower ? `${run.floor}階` : run.boss ? "ボス戦" : `${run.index + 1}/${run.enemies.length}体目`}</small></button></div>`
        : `<div class="start${miss ? " two" : ""}"><button class="btn main" id="toPrep">${icon("adventure", 30)}冒険へ</button>${miss ? `<button class="rev" id="revenge" aria-label="今日のリベンジ まちがえた${miss}問">${icon("revenge", 20)}<span>今日の<br>リベンジ</span><b class="badge">${miss}問</b></button>` : ""}</div>`}
      ${run && quitAsk ? askBox(run.tower ? "タワーをおりますか？（ここまでの階が記録になります）" : "この冒険をやめますか？（ここまでの経験値はそのまま残ります）", "quitYes", "やめる", "quitNo", "続ける") : ""}
      ${!run && t.run && towerQuitAsk ? askBox(`タワーをおりますか？（${t.run.floor}階が記録になり、次は1階から）`, "towerQuitYes", "おりる", "towerQuitNo", "やめておく") : ""}
      <div class="tiles">${tile("tower", "tower", "タワー", t.run ? `つづき ${t.run.floor}階` : t.best ? `最高 ${t.best}階` : "1階から", !!run)}
        ${bosses.length ? tile("toBoss", "boss", "ボス戦", `★${bosses.filter((n) => S.bossCleared[n]).length}/${bosses.length}`, !!run) : ""}
        ${tile("cards", "card", "用語カード", session ? `つづき ${session.queue.length}枚` : waiting ? `今日 ${waiting}枚` : "新しい用語")}</div>
      <div class="tiles flat">${mockButton()}${kbButton(S.kb)}</div>
      <div class="links">${run && !quitAsk ? `<button class="btn quiet sm" id="quitRun">${run.tower ? "タワーをおりる" : "この冒険をやめる"}</button>` : ""}${!run && t.run && !towerQuitAsk ? `<button class="btn quiet sm" id="towerQuit">タワーをおりる（${t.run.floor}階を記録）</button>` : ""}${onDevice ? `<button class="btn quiet sm" id="toHandover">${handover.everReceived() ? "記録の受け渡し" : "Claude版の記録を受け取る"}</button>` : ""}${S.mock.last ? `<button class="btn quiet sm" id="mockReview">前回の模試を見直す（${S.mock.last.result.correct}/${S.mock.last.result.total}問）</button>` : ""}</div>
      </div><nav>${nav.map(([id, ic, name]) => `<button id="${id}">${icon(ic, 24)}${name}</button>`).join("")}</nav></div>`;
  }

  const bossList = () => bossChapters(S.settings.progress).filter((n) => chapterPoints(POINTS, n).length);
  function bossView() {
    const list = bossList(), won = list.filter((n) => S.bossCleared[n]).length;
    return page("ボス戦", `<p class="sub">どの章のボスに挑む？</p><div class="g2 bosses" style="gap:10px">${list.map((n) => {
      const ok = !!S.bossCleared[n];
      return `<button class="bossc${ok ? " won" : ""}" data-boss="${n}">${sceneSvg(monsterFor({ chapter: n }, true), { view: "60 36 280 224" })}<span class="tx"><span class="kv"><b class="h" style="font-size:16px">第${n}章</b><b class="${ok ? "gold" : "aqua"}">${ok ? "★ たおした" : "いどむ →"}</b></span><span class="sub">${esc(chName(n))}の門番</span></span></button>`;
    }).join("")}</div>`, { right: `<span class="h gold" style="font-size:18px">★${won}/${list.length}</span>` });
  }

  const FOCUS = { undefined: ["● ふつう", ""], more: ["▲ 多め", "more"], off: ["― なし", "off"] };
  function prepView() {
    const road = S.settings.road || "normal", focus = S.settings.focus || {};
    const pool = pointsInRange(POINTS, S.settings.progress);
    const chs = CHAPTERS.filter((ch) => pool.some((p) => p.chapter === ch.n));
    const short = (n) => ({ 7: "アルゴリズム", 8: "技術の計算", 9: "ビジネス", 10: "経営の計算" })[n] || chName(n);
    const roadBtn = (key, ic, name, note) => `<button class="card row roadb${road === key ? " on" : ""}" data-road="${key}" aria-pressed="${road === key}"><span class="ib">${icon(ic, 28)}</span><span class="f1"><strong class="h${road === key ? " gold" : ""}">${name}</strong><br><span class="sub">${note}</span></span>${road === key ? `<span class="tag gold">✓ えらび中</span>` : ""}</button>`;
    return page("冒険の準備", `<strong>どの道を進む？</strong>
      ${roadBtn("normal", "flag", "ふつうの道", "ときどき強敵（本番形式の問題を出す敵）があらわれる")}
      ${roadBtn("hard", "strong", "けわしい道", "すべて強敵。本番形式の問題に2問正解で1体たおせる。経験値1.5倍")}
      ${roadBtn("term", "book", "ことばの道", "すべて「用語の意味チェック」（説明文の穴埋め）。強敵は出ない。用語の意味を固めたいときに")}
      <strong style="margin-top:4px">出てくる章 <span class="sub" style="font-weight:500">押すたびに ふつう → 多め → なし</span></strong>
      <div class="g3">${chs.map((ch) => { const f = FOCUS[focus[ch.n]]; return `<button class="chp ${f[1]}" data-focus="${ch.n}"><span class="h">${ch.n}章</span><span class="n">${esc(short(ch.n))}</span><span class="s">${f[0]}</span></button>`; }).join("")}</div>`,
      { dock: `<button class="btn main" id="go">出発する${icon("adventure", 24)}</button>` });
  }
  function cycleFocus(n) {
    const f = { ...(S.settings.focus || {}) };
    f[n] = f[n] === undefined ? "more" : f[n] === "more" ? "off" : undefined;
    if (f[n] === undefined) delete f[n];
    S.settings.focus = f;
    persist(); render();
  }

  function settingsView() {
    const c = cfg(), pr = S.settings.progress, o = S.settings.overrides || {};
    const num = (k, label, unit = "") => `<label class="field"><span>${label}</span><span class="u"><input id="o-${k}" inputmode="decimal" value="${esc(o[k] ?? "")}" placeholder="${esc(c[k])}">${unit}</span></label>`;
    return `<form id="settings" class="scr s-plain"><div class="head"><button type="button" class="back" data-home aria-label="ホームへ戻る">${icon("back", 26)}</button><h1>設定</h1></div>
      <div class="pad top" style="gap:16px">
        <div class="card col" style="gap:16px">
          <label class="field"><span>ゲームの名前</span><input id="s-gameName" value="${esc(c.gameName)}" maxlength="30"></label>
          <label class="field"><span>魔王の名前</span><input id="s-maouName" value="${esc(c.maouName)}" maxlength="30"></label>
          <label class="field"><span>決戦日（受験日）</span><input id="s-battleDate" type="date" value="${esc(c.battleDate)}"></label>
        </div>
        <div class="card col" style="gap:16px">
          <p>教科書のどこまで終わったか（ここまでの問題だけ出ます）</p>
          <label class="field"><span>章</span><select id="s-chapter">${CHAPTERS.map((c) => `<option value="${c.n}" ${c.n === pr.chapter ? "selected" : ""}>${c.title}（${c.start}〜${c.end}ページ）</option>`).join("")}</select></label>
          <label class="field"><span>ページ（本に印刷された番号）</span><input id="s-page" inputmode="numeric" value="${esc(pr.page)}"></label>
        </div>
        ${foldBox("tuning", "setting", "経験値・バランスの調整", `<div class="col" style="gap:14px">
            ${num("timeLimitSec", "制限時間", "秒")}${num("xpPerCorrect", "1問の経験値")}${num("recencyFullDays", "経験値が満額に戻る日数", "日")}
            ${num("targetLevel", "目標レベル")}${num("enemiesPerRun", "1回の冒険の敵の数", "体")}${num("dailyQuestCount", "デイリークエストの問題数", "問")}
            ${num("affinityRed", "苦手（赤）になる正答率の上限", "未満")}${num("affinityGreen", "得意（緑）になる正答率", "以上")}
            <button type="button" class="btn" id="resetTuning">初期値に戻す</button></div>`)}
        <button type="button" class="btn tall" id="toHandover">記録の受け渡し</button>
        <p class="sub">${saveNote()}</p></div>
      <div class="dock"><button class="btn main" type="submit">保存する${icon("check", 24)}</button></div></form>`;
  }

  // ---------- passing the record between the Claude version and the home-screen version ----------
  const OTHER = onDevice ? "Claude版" : "ホーム画面版";
  const HO_ERR = {
    unread: "記録を読み取れませんでした。",
    empty: "枠が空です。枠を長押しして「ペースト」を選んでください。",
    other: `貼り付けた文字は記録ではないようです。${OTHER}で「記録をコピー」を押してから、もう一度貼り付けてください。`,
    short: "貼り付けた記録が途中で切れています。もう一度コピーして貼り付けてください。",
    broken: "記録の文字を読み取れませんでした。この画面の写真をClaudeに見せてください。",
    sameSide: `これは${OTHER}の記録ではありません。${OTHER}でコピーした記録を貼り付けてください。`,
    already: "この記録は、もう受け取っています。",
    old: "前に受け取ったものより古い記録です。もう一度コピーし直してください。",
    lost: "前に受け渡した記録の控えが見つからないため、合わせられませんでした。先にClaude版の記録を、ホーム画面版で受け取ってください。",
    full: "この端末の空きが足りず、受け渡しの控えを残せませんでした。",
  };
  function openHandover() {
    const code = handover.make(S);
    ho = { code, text: "", note: "", bad: false, incoming: null };
    view = { screen: "handover" };
    render();
    // Packed ahead: the copy has to happen right inside the tap.
    const mine = ho;
    pack(code).then((t) => { mine.text = t; const b = document.getElementById("hoCopy"); if (b && ho === mine) b.disabled = false; });
  }
  function handoverView() {
    const x = ho.incoming && summary(ho.incoming.state);
    const note = ho.note ? `<p role="status" class="${ho.bad ? "ng" : "ok"} b">${esc(ho.note)}</p>` : "";
    if (x) {
      return page("記録の受け渡し", `<div class="card hi col"><strong>この記録を受け取りますか？</strong>
        <p class="h gold" style="font-size:22px">Lv${x.level}　継続${x.streak}日</p>
        <p>解いた問題 ${x.answered}問${x.at ? `<br>最後に遊んだ日時 ${esc(new Date(x.at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }))}` : ""}</p>
        <p class="note">いまの記録は消えません。両方で解いた分が足されます。とちゅうの冒険や模試は、最後に使った側のものになります。</p>
        <div class="g2"><button class="btn go" id="hoYes">受け取る</button><button class="btn" id="hoNo">やめておく</button></div></div>`);
    }
    return page("記録の受け渡し", `<p>${onDevice ? "Claude版と、このホーム画面版" : "このClaude版と、ホーム画面版（電波なしで開ける版）"}の記録を合わせます。</p>${note}
      <div class="card col"><strong class="h" style="font-size:17px">${OTHER}へ渡す</strong><p class="note">記録をコピーして、${OTHER}の「記録の受け渡し」に貼り付けます。</p>
        <button class="btn go" id="hoCopy" ${ho.text ? "" : "disabled"}>記録をコピー</button></div>
      <div class="card col"><strong class="h" style="font-size:17px">${OTHER}から受け取る</strong><p class="note">${OTHER}で「記録をコピー」を押してから、下の枠を長押しして「ペースト」を選びます。貼ると中身が出ます。</p>
        <textarea id="hoIn" rows="3" aria-label="受け取る記録" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        <button class="btn" id="hoCheck">中身を確かめる</button></div>`);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here: the old way */ }
    const t = document.createElement("textarea");
    t.value = text; t.readOnly = true; t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.append(t); t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch { /* no */ }
    t.remove(); return ok;
  }
  const hoSay = (note, bad = false) => { ho.note = note; ho.bad = bad; if (view.screen === "handover") { render(); window.scrollTo(0, 0); } };
  async function copyRecord() {
    const ok = await copyText(ho.text);
    if (!ok) return hoSay("コピーできませんでした。もう一度押してください。", true);
    if (!handover.sent(ho.code)) return hoSay(HO_ERR.full, true);
    hoSay(`コピーしました（${ho.text.length}文字）。${OTHER}で貼り付けてください。`);
  }
  async function checkRecord() {
    const code = await unpack(document.getElementById("hoIn")?.value);
    if (code.error) return hoSay(HO_ERR[code.error] + (code.detail ? `（${code.detail}）` : ""), true);
    if (onDevice !== (code.from === "claude")) return hoSay(HO_ERR.sameSide, true);
    ho.incoming = code; ho.note = ""; render(); window.scrollTo(0, 0);
  }
  function receiveRecord() {
    let r;
    try { r = handover.receive(S, ho.incoming); } catch (e) { ho.incoming = null; return hoSay(`${HO_ERR.unread}（${String(e?.message || e).slice(0, 80)}）`, true); }
    ho.incoming = null;
    if (r.error) return hoSay(HO_ERR[r.error], true);
    S = r.state;
    persist();
    applyRemote(S, "記録を合わせました");
  }

  function saveSettings(e) {
    e.preventDefault();
    const val = (id) => document.getElementById(id)?.value ?? "";
    const raw = { gameName: val("s-gameName"), maouName: val("s-maouName"), battleDate: val("s-battleDate") };
    for (const k of Object.keys(R.TUNABLE)) raw[k] = val(`o-${k}`);
    S.settings.overrides = R.sanitizeOverrides(raw);
    const ch = Number(val("s-chapter")), page = Number(val("s-page"));
    const info = CHAPTERS.find((x) => x.n === ch);
    S.settings.progress = { chapter: ch, page: Number.isFinite(page) && page > 0 ? Math.round(page) : info.start };
    persist();
    view = { screen: "home" };
    render();
  }

  const AFF = { red: ["不利", "bad", "▲"], yellow: ["普通", "", "●"], green: ["有利", "good", "▼"] };
  const affTag = (aff) => `<span class="tag ${AFF[aff][1]}">${AFF[aff][2]} ${AFF[aff][0]}</span>`;
  const KCOLOR = ["--a", "--i", "--u", "--e"];
  const isImg = (t) => String(t).startsWith("img:");
  // Four choices; while answering, after answering (picked = the player's), or in the mock exam (sel).
  function optsView(q, { attr = () => "", picked = null, done = false, sel = -1, only = null, two = false } = {}) {
    const figs = isImg(q.choices[0]), long = q.choices.some((t) => !isImg(t) && t.length > 24);
    const rows = q.choices.map((t, i) => {
      if (only && !only.includes(i)) return "";
      const right = i === q.correctIndex, mine = i === picked;
      const cls = done ? (right ? " is-ok" : mine ? " is-ng" : " is-dim") : i === sel ? " is-sel" : "";
      const mark = !done ? "" : right ? `<span class="mark ok">${mine ? "正解・あなたの答え" : "✓ 正解"}</span>` : mine ? `<span class="mark ng">✕ あなたの答え</span>` : "";
      return `<button data-ink="o${i}" class="opt${long ? " long" : ""}${figs ? " figopt" : ""}${cls}" ${attr(i)} ${done ? "disabled" : ""}${i === sel ? ' aria-pressed="true"' : ""}><span class="k" style="color:var(${KCOLOR[i]})">${LABELS[i]}</span>${figs ? choiceBody(t) : `<span class="t">${choiceBody(t)}</span>`}${mark}</button>`;
    }).join("");
    return `<div class="${figs ? "figs" : `opts ${long || done ? "" : "even "}${two && !long ? "g2" : "col"}`}">${rows}</div>`;
  }
  const qLabel = (q) => (q.cloze ? `<small class="aqua">用語の意味チェック</small>` : q.exam ? srcLabel(q) : "");

  function hudView(run, a, max) {
    const hp = Math.max(0, run.hp), left = a ? 0 : Math.max(0, Math.min(1, ((run.pausedLeft ?? run.deadline - Date.now()) / 1000) / qTime()));
    return `<div class="hud"><button class="back" id="suspend" aria-label="ホームへ戻る（あとで続きから）">${icon("back", 24)}</button>
      <div class="pill${a && a.hurt && view.fresh ? " hurt" : ""}" role="img" aria-label="HP ${hp}/${max}"><span class="${hp <= 1 ? "ng" : "ok"}" style="display:flex">${icon("hp", 18)}</span>${max <= 8 ? `<span class="seg">${Array.from({ length: max }, (_, i) => `<i class="${i < hp ? "on" : ""}"></i>`).join("")}</span>` : bar(hp / max)}${hp}/${max}</div>
      <div class="pill" id="tpill"><span style="display:flex;color:var(--main)">${icon("time", 18)}</span><div class="bar time"><i id="tbar" style="width:${left * 100}%"></i></div><span id="tnum">${a ? "–" : Math.ceil(left * qTime())}</span></div></div>`;
  }
  // How much room the words need decides how tall the picture is.
  function stageSize(q) {
    if (q.img || q.table || isImg(q.choices[0]) || (q.cloze && q.blanks.length > 1)) return "short";
    const lines = Math.ceil(q.text.length / 20) + q.choices.reduce((n, t) => n + Math.ceil(t.length / 18), 0);
    return lines > 10 ? "short" : lines > 7 || q.cloze ? "mid" : "";
  }
  function floorsView(floor) {
    const base = Math.floor((floor - 1) / 10) * 10;
    return `<div class="row" style="align-items:flex-end"><strong class="h gold" style="font-size:24px;line-height:1.1">${floor}階</strong>${S.tower && S.tower.best ? `<span class="sub nw">最高 ${S.tower.best}階</span>` : ""}
      <div class="f1 floors" aria-label="${floor}階。${base + 10}階に番人">${Array.from({ length: 9 }, (_, i) => `<i class="${base + i + 1 < floor ? "did" : base + i + 1 === floor ? "now" : ""}" style="height:${10 + Math.round(i * 1.6)}px"></i>`).join("")}<span class="${floor === base + 10 ? "now" : ""}">${icon("boss", 20)}${base + 10}階</span></div></div>`;
  }

  function battleView() {
    const run = S.run, q = run.question, p = enemyOf(run), a = view.answered, strong = isStrong(run);
    const c = cfg(), max = R.maxHp(STATS, c), noteOn = memoOpen && !a;
    const monster = run.rare ? { kind: "slime", color: "#d9e2e6", rare: true, chapter: p.chapter } : monsterFor(p, !!run.boss);
    const fx = a && a.ok ? (a.defeated ? "defeat" : "hit") : "";
    const scene = sceneSvg(monster, { strong, tower: !!run.tower, fx, gone: !!a && a.defeated, fresh: !!a && view.fresh, enter: !a && view.enter });
    const hpNow = (run.enemyHp / (run.enemyMax || 1)) * 100;
    const hpBar = `<div class="row b"><span>敵HP</span><div class="bar hp"><i class="${view.fresh && view.hpFrom != null ? "from" : ""}" style="--from:${view.hpFrom ?? hpNow}%;width:${hpNow}%"></i></div><span class="nw">${run.enemyHp ? `あと${run.enemyHp}問` : "0"}</span></div>`;
    const count = run.rare ? "はぐれビットがあらわれた！" : run.boss ? "ボス" : run.revenge ? `リベンジ ${run.index + 1}/${run.enemies.length}問目` : run.tower ? (run.guardian ? "番人" : "") : `${run.index + 1}/${run.enemies.length}体目`;
    const where = run.rare ? "" : run.boss ? `${chTitle(run.boss)}の門番` : p.sectionTitle || p.section;
    const label = `<div class="row" style="gap:6px">${count ? `<span class="gold nw" style="font-weight:800">${count}</span>` : ""}<span class="f1 b" style="font-size:13px;line-height:1.35">${esc(where)}</span>${strong ? `<span class="tag gold">${icon("strong", 15)}強敵</span>` : ""}${run.boss ? "" : affTag(enemyAffinity(p))}</div>`;
    const hud = hudView(run, a, max);
    const side = noteOn
      ? `<div class="hudbar">${hud}</div><div class="pad"><div class="memo${memoBig ? " big" : ""}"><canvas id="memoPad" aria-label="計算メモ（指で書けます）"></canvas></div>
          <div class="tools">${toolBtn("memoBig", memoBig ? "small" : "big", memoBig ? "小さく" : "大きく")}${toolBtn("memoWidth", "pen", memo.thick() ? "細く" : "太く", memo.thick())}${toolBtn("memoUndo", "undo", "戻す")}${toolBtn("memoClear", "trash", "全消し")}${toolBtn("memoClose", "cross", "閉じる")}</div>${label}</div>`
      : `<div${a ? "" : ' data-inkpad="stage"'} class="stage ${a ? "ans res" : stageSize(q)}${run.rare && !a ? " sparkle" : ""}">${scene}${hud}${a ? verdictView(q, a) : ""}</div>
        <div class="pad" style="padding-top:4px;gap:8px">${!a && run.tower ? floorsView(run.floor) : ""}${a && !a.ok ? `<div class="only-l">${hpBar}</div>` : hpBar}${a ? getsView(a) : label}</div>`;
    const askBtn = sample ? `<button class="btn quiet" id="askOpen" style="padding:0 6px${a ? ";min-height:60px" : ""}" ${tutor.open || (!a && !run.hintsLeft) ? "disabled" : ""}>${icon("ai", 20)}AIに質問${a ? "" : `<strong class="gold">${run.hintsLeft}</strong>`}</button>` : "";
    let main, dock, cols;
    if (a) {
      main = answeredView(q, a);
      const step = R.nextStep({ ok: a.ok, defeated: a.defeated, boss: !!run.boss || !!run.guardian, hp: run.hp });
      const next = { retreat: run.tower ? "タワーを出る" : "撤退する", nextEnemy: "次の敵へ", sameEnemy: a.ok ? "もう一撃" : "次の問題へ" }[step];
      dock = `${askBtn}<button class="btn main" id="next">${next}${icon("next", 24)}</button>`;
      cols = sample ? "122px 1fr" : "1fr";
    } else {
      main = q.cloze ? clozeView(q) : `<div class="q" data-ink="q">${qLabel(q)}<p>${esc(q.text)}</p>${figView(q)}</div>${optsView(q, { attr: (i) => `data-i="${i}"`, two: noteOn })}`;
      const ready = q.cloze && q.blanks.every((_, k) => (run.clozePicks || [])[k] != null);
      const btns = [askBtn, `<button class="btn quiet" id="heal" style="padding:0 6px" ${run.healsLeft && run.hp < max ? "" : "disabled"}>${icon("heal", 20)}回復 ${run.healsLeft}</button>`, noteOn ? "" : `<button class="btn quiet" id="memoOpen" style="padding:0 6px">${icon("memo", 20)}メモ</button>`].filter(Boolean);
      cols = btns.map((_, i) => (i === 0 && sample ? "1.450fr" : "1fr")).join(" ");
      dock = `${btns.join("")}${q.cloze ? `<button class="btn main wide" id="clozeGo" style="font-size:${ready ? 22 : 18}px" ${ready ? "" : "disabled"}>${ready ? "これで決定" : "すべての空欄を選んでね"}</button>` : ""}`;
    }
    return `<div class="scr s-battle"><div class="side">${side}</div><div class="main pad top"${a ? "" : ' data-inkpad="main"'}>${main}</div><div class="dock" style="grid-template-columns:${cols}">${tutorView(!!a)}${a ? "" : inkBar()}${dock}</div></div>`;
  }
  const toolBtn = (id, ic, text, on = false) => `<button class="btn quiet${on ? " on" : ""}" id="${id}">${icon(ic, 20)}<span>${text}</span></button>`;

  // The result over the picture: what happened and the damage.
  function verdictView(q, a) {
    const head = a.escaped ? "逃げられた…" : a.ok ? "正解！" : a.timeout ? "時間切れ…" : "ミス！";
    const lines = a.ok ? [a.defeated ? "たおした！" : `あと${S.run.enemyHp}問でたおせる！`] : [a.hurt ? `${a.hurt}のダメージを受けた` : ""];
    return `<div class="verdict" role="status"><span class="h v1 ${a.ok ? "ok" : "ng"}"${head.length > 4 ? ' style="font-size:27px"' : ""}>${icon(a.ok ? "check" : a.timeout ? "time" : "cross", head.length > 4 ? 28 : 38)}${head}</span>${lines.filter(Boolean).map((t) => `<span class="h v2">${t}</span>`).join("")}</div>`;
  }
  function getsView(a) {
    if (!a.ok) return "";
    return `<div class="gets"><div class="get">${starArt(28)}<span><span class="sub">経験値</span><br><strong class="h gold">+${a.gain}</strong></span></div></div>`;
  }
  // Everything else that happened with this answer, one line each: [icon, colour, text].
  function newsView(q, a) {
    const run = S.run, h = a.hitInfo || {}, out = [], say = (ic, cls, text) => out.push(`<span class="${cls}">${ic ? icon(ic, 17) : ""}<span>${text}</span></span>`);
    if (a.ok && !a.rare && h.combo) say("adventure", "gold", `${run.combo}連撃！ 経験値アップ`);
    if ((h.known || []).length && !a.rare) say("card", "gold", `カードで覚えた「${esc(h.known[0])}」の力で経験値1.3倍！`);
    if (run.revenge && a.ok) say("revenge", "gold", "リベンジ成功！");
    if (a.guardianHealed) say("hp", "ok", "番人をたおした！ HPが1回復した");
    if (a.dailyReward) say("daily", "gold", `今日の討伐を達成！ 経験値 +${a.dailyReward}`);
    if (a.streakNote) say("omamori", "aqua", esc(a.streakNote));
    if (a.retryCleared) say("revenge", "aqua", "再戦の誓い達成！ 前に間違えた問題を克服した");
    if (a.special) say("", "gold", `${esc(a.special)}：経験値2倍！`);
    if (a.seedUsed) say("", "gold", "力の種の効果で経験値2倍！");
    if (a.chest) say("", "gold", `宝箱を見つけた！ ${esc(a.chest)}`);
    for (const t of a.titles || []) say("strong", "gold sparkle", `称号「${esc(t)}」を手に入れた！`);
    if (a.dexMaster) say("zukan", "aqua", `用語図鑑：「${esc(a.dexMaster)}」をマスターした！`);
    const found = (a.dexNew || []).filter((t) => t !== a.dexMaster);
    if (found.length) say("zukan", "aqua", `用語図鑑に登録：${found.map((t) => `「${esc(t)}」`).join("")}`);
    if ((a.cardNew || []).length) say("card", "gold", `用語カードに入れた：${a.cardNew.map((t) => `「${esc(t)}」`).join("")}`);
    if (!a.ok) say("", "plain", `${run.revenge ? "この問題はリベンジ待ちに残る" : `${q.exam && run.boss ? "" : q.exam || q.cloze ? "この敵の分野が再戦リストに入った" : "この問題は再戦リストに入った"}${run.boss || run.guardian || a.escaped ? "" : "。敵は去っていった"}`}` || "もう一度挑もう");
    return out.length ? `<div class="news">${out.join("")}</div>` : "";
  }
  function answeredView(q, a) {
    const wide = window.matchMedia("(min-width:768px)").matches;
    const all = q.cloze ? `${q.blanks.map((b, k) => `<div class="qmini"><b class="aqua">${NUMS[k]}</b><span>${b.choices.map(esc).join("／")}</span></div>`).join("")}`
      : q.choices.map((t, i) => `<div class="qmini"><b style="color:var(${KCOLOR[i]})">${LABELS[i]}</b>${isImg(t) ? choiceBody(t) : `<span>${esc(t)}</span>`}</div>`).join("");
    const text = q.cloze ? `「${esc(q.term)}」の説明の空欄を埋めよ。${clozeText(q, null)}` : `<p>${esc(q.text)}</p>${figView(q)}`;
    const only = [q.correctIndex, ...(a.picked >= 0 && !a.ok ? [a.picked] : [])];
    return `${foldBox("q", "quest", "問題文", text + all, wide)}
      ${q.cloze ? `<div class="q">${clozeText(q, S.run.clozePicks || [])}</div>${q.blanks.map((b, k) => { const pick = (S.run.clozePicks || [])[k]; return pick === b.correctIndex ? "" : `<div class="opt is-ok"><span class="k">${NUMS[k]}</span><span class="t">${esc(b.choices[b.correctIndex])}</span><span class="mark ok">✓ 正解</span></div>`; }).join("")}`
        : optsView(q, { picked: a.picked, done: true, only })}
      ${explainBlock(q)}
      ${!a.ok ? (a.explainRead ? `<p class="gold b" style="padding:0 4px">解説の書：経験値 +${a.explainGain}</p>` : `<button class="btn" id="readExp">${icon("book", 20)}解説を読んだ（解説の書 +${R.explainXp(STATS, cfg())}）</button>`) : ""}
      ${newsView(q, a)}${glossaryView(q)}${abbrView(q)}
      ${q.src ? `<p class="note">${esc(q.src)}</p>` : ""}`;
  }

  // Fill-in-the-blank: the sentence with numbered blanks, then four buttons per blank; the decide button is in the dock.
  // picks: null shows empty blanks; after answering each blank is marked right or wrong.
  function clozeText(q, picks) {
    const a = view.answered;
    return `<p class="cloze">${q.parts.map((x) => {
      if (typeof x === "string") return esc(x);
      const pick = picks ? picks[x] : null, b = q.blanks[x];
      const cls = !picks ? "" : a ? (pick === b.correctIndex ? " ok" : " ng") : pick != null ? " on" : "";
      return `<span class="blank${cls}">${NUMS[x]} ${pick != null ? `${a ? (pick === b.correctIndex ? "✓" : "✕") : ""}${esc(b.choices[pick])}` : ""}</span>`;
    }).join("")}</p>`;
  }
  function clozeView(q) {
    const picks = S.run.clozePicks || [];
    return `<div class="q" data-ink="q">${qLabel(q)}<p>「${esc(q.term)}」の説明の空欄を埋めよ。</p>${clozeText(q, picks)}</div>
      ${q.blanks.map((b, k) => `<div class="brow" data-ink="b${k}"><span class="h aqua no">${NUMS[k]}</span>${b.choices.map((t, i) => `<button class="pick${picks[k] === i ? " is-sel" : ""}" data-b="${k}" data-c="${i}" aria-pressed="${picks[k] === i}">${picks[k] === i ? "✓ " : ""}${esc(t)}</button>`).join("")}</div>`).join("")}`;
  }

  function summaryView() {
    const r = S.lastRun, up = r.levelFrom && r.levelFrom < S.player.level;
    const head = r.tower ? (r.retreated ? `${r.floor}階で力尽きた` : `${r.floor}階でおりた`) : r.retreated ? "体力が尽きて撤退した" : "冒険から帰ってきた";
    const box = (label, value) => `<div class="card" style="text-align:center"><span class="sub">${label}</span><br><strong class="h gold" style="font-size:28px">${value}</strong></div>`;
    return `<div class="scr s-plain"><div class="stage resscene">${roadSvg((S.player.level - 1) / (cfg().targetLevel - 1))}</div><div class="pad" style="margin-top:-28px;gap:12px;z-index:1">
      <div style="text-align:center;text-shadow:0 2px 8px #0F2D29"><h1 class="h" style="font-size:28px">${r.tower ? "タワーの結果" : "冒険の結果"}</h1><span class="b">${head}</span></div>
      ${(r.foes || []).length ? `<div class="card foes">${r.foes.map((f) => `<div class="${f.won ? "" : "not"}">${monsterSvg(f, 50)}<br><span class="${f.won ? "ok" : "sub"}">${f.won ? "✓" : "―"}</span></div>`).join("")}</div>` : ""}
      <div class="g2">${r.tower ? box("到達した階", `${r.floor}階`) + box("最高記録", `${r.best}階`) : ""}${box("たおした敵", `${r.defeated}<small style="font-size:17px">${r.tower ? "体" : `/${r.total}体`}</small>`)}${box("もらった経験値", `+${r.gained}`)}</div>
      ${r.newBest ? `<div class="card hi sparkle" style="text-align:center"><strong class="h gold" style="font-size:18px">記録更新！</strong></div>` : ""}
      ${(r.titles || []).map((t) => `<div class="card hi sparkle"><strong class="gold">称号「${esc(t)}」を手に入れた！</strong></div>`).join("")}
      ${up ? `<div class="card hi row" style="gap:12px">${art("fx-levelup", 76)}<div class="f1"><strong class="h gold" style="font-size:22px">Lv${r.levelFrom} → Lv${S.player.level}</strong><br>魔王の城に近づいた！</div></div>` : ""}</div>
      <div class="dock"><button class="btn main" data-home>ホームへ</button></div></div>`;
  }

  function emptyView() {
    return page("冒険", `<div class="card"><p>いまの出題範囲には、まだ問題がありません。設定で「どこまで終わったか」を確認してください。</p></div>`);
  }


  // ---------- 模試: 20 questions in 30 minutes, graded at the end, then reviewed one by one ----------
  const MEMO_KEY = "kihonRpgMockMemo"; // handwriting stays on this device only (too big for the synced save)
  const memoKey = (m) => m.ids.join(",");
  function loadMemos(m) {
    try { const x = JSON.parse(localStorage.getItem(MEMO_KEY) || "null"); return x && x.key === memoKey(m) ? x.list || [] : []; } catch { return []; }
  }
  function saveMemos(m, list) { try { localStorage.setItem(MEMO_KEY, JSON.stringify({ key: memoKey(m), list })); } catch { /* full or private */ } }
  const memoSaver = later(({ ids, idx }, strokes) => { const list = loadMemos({ ids }); list[idx] = strokes; saveMemos({ ids }, list); });
  function keepMockMemo() { const m = S && S.mock && S.mock.active; if (m) memoSaver.soon({ ids: m.ids, idx: m.idx }, mockMemo.get()); }
  function saveMockMemo() { keepMockMemo(); memoSaver.now(); }
  const mockMemo = createMemo({ onChange: keepMockMemo });
  const reviewMemo = createMemo();
  let numsOpen = false, mockAsk = false, mockClock = null, mockLast = 0, mockUnsaved = 0;
  const fmtLeft = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };

  function stopMockClock() {
    if (!mockClock) return;
    clearInterval(mockClock); mockClock = null;
    const m = S.mock.active;
    if (m) S.mock.active = tickMock(m, Date.now() - mockLast);
  }
  function startMockClock() {
    mockLast = Date.now();
    mockClock = setInterval(() => {
      const m = S.mock.active;
      if (!m || view.screen !== "mock") return stopMockClock();
      const now = Date.now();
      S.mock.active = tickMock(m, now - mockLast);
      mockUnsaved += now - mockLast; mockLast = now;
      const el = document.getElementById("mockLeft");
      if (el) { el.textContent = fmtLeft(S.mock.active.leftMs); el.classList.toggle("low", S.mock.active.leftMs < 5 * 60000); }
      if (S.mock.active.leftMs <= 0) return finishMockNow(true);
      if (mockUnsaved >= 15000) { mockUnsaved = 0; persist(); }
    }, 1000);
  }

  function startMock() {
    if (!S.mock.active) {
      const ids = pickMock(EXAMS, { recent: recentMockIds(S.mock), rng: Math.random });
      S.mock.active = newMock(ids.map(examById), Math.random, localToday());
      saveMemos(S.mock.active, []);
    }
    mockAsk = false;
    mockMemo.set(loadMemos(S.mock.active)[S.mock.active.idx] || []);
    view = { screen: "mock" };
    persist(); render();
  }
  function gotoMock(i) {
    const m = S.mock.active;
    if (!m || i < 0 || i >= m.qs.length) return;
    saveMockMemo();
    S.mock.active = { ...m, idx: i };
    mockMemo.set(loadMemos(m)[i] || []);
    mockAsk = false;
    persist(); render();
  }
  function pickMockChoice(i) {
    const m = S.mock.active;
    if (!m) return;
    S.mock.active = chooseMock(m, m.idx, m.picks[m.idx] === i ? -1 : i); // tap again to clear
    persist();
    render();
  }
  function suspendMock() { stopMockClock(); saveMockMemo(); mockAsk = false; view = { screen: "home" }; persist(); render(); }

  function finishMockNow(timeUp) {
    stopMockClock(); saveMockMemo(); mockAsk = false;
    const m = S.mock.active;
    if (!m) return;
    const c = cfg(), today = localToday();
    S.mock = finishMock(S.mock, (id) => (examById(id) || {}).chapter);
    const last = S.mock.last, res = last.result;
    // The answers count like any other: records, weekly results, term dictionary and term cards.
    last.qs.forEach((q, i) => {
      const p = examById(last.ids[i]);
      if (!p) return;
      const ok = res.ok[i];
      const rec = S.records[p.id] || { answered: 0, correct: 0, lastCorrectDate: null, inRetryList: false };
      const sec = S.sections[p.section] || { answered: 0, correct: 0 };
      rec.answered++; sec.answered++;
      if (ok) { rec.correct++; sec.correct++; rec.lastCorrectDate = today; }
      S.records[p.id] = rec; S.sections[p.section] = sec;
      S.weekly = recordWeekly(S.weekly, today, p.section, ok);
      S.dex = addToDex(S.dex || {}, glossaryFor([q.text, ...q.choices, q.explanation], GLOSSARY).map((x) => x.term).filter((t) => TERM_CH[t] != null), today);
      const terms = ok ? [] : missTerms(q, last.picks[i], GLOSSARY).filter((t) => TERM_CH[t] != null);
      if (terms.length) S.cards = missCards(S.cards, { q, key: recentKey(q), terms, today, now: Date.now() });
    });
    const xp = res.correct * MOCK_XP;
    if (xp) Object.assign(S.player, R.applyXp(S.player, xp, c));
    const prev = S.streak;
    S.streak = updateStreak(S.streak, today, R.charmsPerWeek(STATS, c));
    last.xp = xp; last.timeUp = !!timeUp;
    last.streakNote = S.streak === prev ? null : S.streak.usedCharms ? `お守りを${S.streak.usedCharms}個使って継続がつながった` : S.streak.broken ? "継続が途切れた…今日からまた1日目" : null;
    view = { screen: "mockResult" };
    persist(); render();
  }

  // Figures and tables of past questions; a choice may be a picture ("img:path"). SQL is shown in a code font.
  const choiceBody = (t) => (isImg(t) ? `<img src="${esc(figureSrc(t.slice(4)))}" alt="選択肢の図">` : /^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE)\b/.test(t) ? `<span class="sqlf">${esc(t)}</span>` : esc(t));
  const figView = (q) => `${q.img ? `<img class="qfig" src="${esc(figureSrc(q.img))}" alt="問題の図">` : ""}${q.table ? `<div class="qtab-wrap"><table class="qtab">${q.table.map((r, k) => `<tr>${r.map((x) => (k ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`)).join("")}</tr>`).join("")}</table></div>` : ""}`;
  const srcLabel = (q) => `<small>${q.src ? esc(q.src.replace("出典：IPA 基本情報技術者試験 ", "過去問：")) : "本番形式の問題"}</small>`;
  // The explanation: why, working, then each choice and the trap to open.
  function explainBlock(q) {
    const notes = q.notes ? q.choices.map((t, i) => ({ t, i, n: q.notes[t] })).filter((x) => x.n) : [];
    const steps = q.steps && q.steps.length ? `<div class="well steps"><strong class="aqua">途中式</strong>${q.steps.map((x, k) => `<div><b>${k + 1}</b><span>${esc(x)}</span></div>`).join("")}</div>` : "";
    const folds = `${notes.length ? foldBox("each", "list", "選択肢ごとの説明", `<dl class="dl">${notes.map((x) => `<dt class="${x.i === q.correctIndex ? "ok" : "ng"}"><span>${LABELS[x.i]}${x.i === q.correctIndex ? "（正解）" : ""}</span></dt><dd>${esc(x.n)}</dd>`).join("")}</dl>`) : ""}${q.trap ? foldBox("trap", "warn", "引っかけ注意", esc(q.trap)) : ""}`;
    return `<div class="why"><strong class="h gold">なぜ？</strong><p>${esc(q.explanation)}</p></div>${steps}${folds ? `<div class="g2 folds">${folds}</div>` : ""}`;
  }

  // A saved exam keeps its choice order; the explanation, figure and table come from the current data (they may have been improved since).
  function freshQ(q, id) {
    const src = examById(id);
    if (!src) return q;
    const out = { ...q, explanation: src.explanation };
    for (const k of ["notes", "steps", "trap", "img", "table"]) if (src[k] != null) out[k] = src[k];
    return out;
  }
  function mockButton() {
    if (EXAMS.length < 20) return "";
    const m = S.mock.active;
    return `<button class="tile" id="mock">${icon("exam", 24)}<span class="tx"><strong>模試</strong><span>${m ? `つづき ${m.idx + 1}/${m.qs.length}・${fmtLeft(m.leftMs)}` : `${MOCK_SIZE}問・${MOCK_SEC / 60}分`}</span></span></button>`;
  }
  const FLAG = () => icon("later", 15);
  function mockNums(m, cls) {
    return `<div class="nums">${m.qs.map((_, i) => `<button class="${cls(i)}${i === m.idx ? " cur" : ""}" data-mq="${i}"${i === m.idx ? ' aria-current="true"' : ""}>${i + 1}${m.flags[i] ? `<span class="fl">${FLAG()}</span>` : ""}</button>`).join("")}</div>`;
  }
  const mockKeys = (list) => `<div class="keys">${list.map(([style, text]) => `<span><i style="${style}"></i>${text}</span>`).join("")}<span><span class="gold" style="display:flex">${FLAG()}</span>あとで見直す</span></div>`;
  // The number bar (phone) opens into the number panel; on a wide screen the panel is always there.
  function numsBlock(m, cls, keys) {
    const segs = `<span class="segs">${m.qs.map((_, i) => `<i class="${i === m.idx ? "cur" : cls(i)}"></i>`).join("")}</span>`;
    return numsOpen ? `<div class="card col only-p" style="gap:12px"><div class="kv" style="align-items:center"><strong class="h" style="font-size:18px">問題番号</strong><button class="btn sm quiet" id="mockNumsBtn">${icon("cross", 18)}閉じる</button></div>${mockNums(m, cls)}${mockKeys(keys)}</div>`
      : `<button class="card segbar only-p" id="mockNumsBtn" aria-label="問題番号を開く"><strong class="h gold" style="font-size:18px">${m.idx + 1}/${m.qs.length}</strong>${segs}<span class="row nw" style="gap:3px;font-size:13px;font-weight:700">問題番号${icon("down", 18)}</span></button>`;
  }
  const mockHead = (back, title, m, right) => `<div class="m-head"><button class="back" ${back} aria-label="ホームへ戻る（あとで続きから）">${icon("back", 26)}</button><strong class="h">${title}</strong><strong class="h gold only-l">${m.idx + 1}/${m.qs.length}</strong></div><div class="m-clock">${right}</div>`;

  function mockView() {
    const m = S.mock.active;
    if (!m) { view = { screen: "home" }; return homeView(); }
    const q = freshQ(m.qs[m.idx], m.ids[m.idx]);
    const left = m.picks.filter((p) => p < 0).length, cls = (i) => (m.picks[i] >= 0 ? "done" : "");
    const keys = [["background:#33695C", "答えた"], ["border:2px solid var(--gold)", "いまの問題"]];
    return `<div class="scr s-mock">${mockHead('id="mockPause"', "模試", m, `<span class="t">${icon("time", 20)}<strong class="h${m.leftMs < 5 * 60000 ? " low" : ""}" id="mockLeft">${fmtLeft(m.leftMs)}</strong></span><button class="btn" id="mockEnd">採点する</button>`)}
      ${mockAsk ? `<div class="m-ask">${askBox(`${left ? `まだ答えていない問題が${left}問あります。` : ""}採点しますか？（採点したら答えは変えられません）`, "mockYes", "採点する", "mockNo", "続ける").replace("btn danger", "btn go")}</div>` : ""}
      <div class="m-main pad" data-inkpad="main">${numsBlock(m, cls, keys)}<div class="q" data-ink="q">${srcLabel(q)}<p>${esc(q.text)}</p>${figView(q)}</div>${optsView(q, { attr: (i) => `data-mpick="${i}"`, sel: m.picks[m.idx] })}</div>
      <div class="m-side pad"><div class="only-l">${mockNums(m, cls)}<div style="height:10px"></div>${mockKeys(keys)}</div>
        <strong class="row">${icon("memo", 20)}手書きメモ<span class="sub">（この問題用）</span></strong><div class="memo exam"><canvas id="mockPad" aria-label="計算メモ（ペンや指で書けます）"></canvas></div>
        <div class="tools t3">${toolBtn("mockWidth", "pen", mockMemo.thick() ? "細く" : "太く", mockMemo.thick())}${toolBtn("mockUndo", "undo", "戻す")}${toolBtn("mockClear", "trash", "全消し")}</div></div>
      <div class="dock">${inkBar()}<button class="btn quiet" id="mockPrev" ${m.idx ? "" : "disabled"}>前へ</button><button class="btn quiet" id="mockFlag" style="padding:0 4px" aria-pressed="${!!m.flags[m.idx]}"><span class="gold" style="display:flex">${icon("later", 20)}</span>${m.flags[m.idx] ? "印をはずす" : "あとで見直す"}</button><button class="btn go" id="mockNext" ${m.idx < m.qs.length - 1 ? "" : "disabled"}>次へ</button></div></div>`;
  }

  function mockResultView() {
    const l = S.mock.last, r = l.result, need = Math.ceil(r.total * 0.6);
    const chs = Object.keys(r.byChapter).map(Number).sort((a, b) => a - b);
    const hist = S.mock.history.slice(-6).reverse();
    const wrong = l.qs.map((_, i) => i).filter((i) => !r.ok[i]);
    return page("模試の結果", `${l.timeUp ? `<p class="gold b">時間切れ！</p>` : ""}
      <div class="card row" style="gap:16px">${ring(r.correct / r.total, `<strong class="h gold" style="font-size:34px">${r.correct}</strong><span class="b" style="font-size:13px">/${r.total}問 正解</span>`)}
        <div class="f1"><span class="sub">正答率</span><br><strong class="h" style="font-size:34px;line-height:1.1">${Math.round((r.correct / r.total) * 100)}%</strong><br><b class="${r.pass ? "ok" : "gold"}">${r.pass ? `✓ 合格ライン（${need}問）クリア！` : `合格ライン（${need}問）まで あと${need - r.correct}問`}</b></div></div>
      <div class="card col"><div class="kv"><span>かかった時間</span><b>${fmtLeft(l.sec * 1000)} / ${MOCK_SEC / 60}:00</b></div><div class="kv"><span>手に入れた経験値</span><b class="gold">+${l.xp}</b></div>${l.streakNote ? `<p class="aqua b">${esc(l.streakNote)}</p>` : ""}</div>
      <div class="card col" style="gap:9px"><strong class="h" style="font-size:17px">分野ごとの正答率</strong>${chs.map((n) => { const b = r.byChapter[n], rate = b.correct / b.total; return `<div><div class="kv b"><span>${esc(chName(n))}</span><span>${b.correct}/${b.total}問　<b class="h" style="font-size:16px">${Math.round(rate * 100)}%</b></span></div>${bar(rate, rate < 0.6 ? "gold" : "")}</div>`; }).join("")}</div>
      ${hist.length > 1 ? `<div class="card"><strong class="h" style="font-size:17px">これまでの模試</strong><table class="rec"><tbody>${hist.map((h) => `<tr><td>${Number(h.date.slice(5, 7))}/${Number(h.date.slice(8))}</td><td class="num">${h.correct}/${h.total}問</td><td class="num">${fmtLeft(h.sec * 1000)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${wrong.length ? `<strong class="h" style="font-size:17px;margin-top:4px">まちがえた問題 ${wrong.length}問</strong>${wrong.map((i) => {
        const q = freshQ(l.qs[i], l.ids[i]), pick = l.picks[i];
        return foldBox(`w${i}`, "", `<strong class="h gold" style="font-size:16px;margin-right:12px">問${i + 1}</strong>${esc(chName((examById(l.ids[i]) || {}).chapter))}`, `<div class="col"><p>${esc(q.text)}</p>${figView(q)}${optsView(q, { picked: pick, done: true, only: [q.correctIndex, pick] })}<div class="well"><b class="gold">なぜ？</b><p>${esc(q.explanation)}</p></div><button class="btn sm quiet" data-mq="${i}">この問題をくわしく見る</button></div>`);
      }).join("")}` : ""}`, { dock: `<button class="btn" data-home style="min-height:60px">ホームへ</button><button class="btn main" id="mockReview" style="font-size:19px">1問ずつ見直す</button>`, cols: "1fr 1.6fr" });
  }

  function mockReviewView() {
    const l = S.mock.last;
    if (!l) { view = { screen: "home" }; return homeView(); }
    const i = Math.min(view.idx || 0, l.qs.length - 1), q = freshQ(l.qs[i], l.ids[i]), pick = l.picks[i], ok = l.result.ok[i];
    const m = { ...l, idx: i }, cls = (k) => (l.result.ok[k] ? "ok" : "ng");
    const keys = [["background:var(--ok-bg)", "正解"], ["background:var(--ng-bg)", "まちがい"], ["border:2px solid var(--gold)", "いまの問題"]];
    const memoList = loadMemos(l)[i] || [];
    return `<div class="scr s-mock">${mockHead("data-home", "見直し", m, `<span class="t"><b>${l.result.correct}/${l.result.total}問 正解</b></span>`)}
      <div class="m-main pad" data-inkpad="main">${numsBlock(m, cls, keys)}<div class="q" data-ink="q">${srcLabel(q)}<p>${esc(q.text)}</p>${figView(q)}</div>
        ${verdictLine(ok, ok ? "正解！" : pick < 0 ? "未回答" : "不正解")}${optsView(q, { picked: pick, done: true })}
        ${explainBlock(q)}${glossaryView(q)}${abbrView(q)}${q.src ? `<p class="note">${esc(q.src)}</p>` : ""}${mockTutorView()}</div>
      <div class="m-side pad"><div class="only-l">${mockNums(m, cls)}<div style="height:10px"></div>${mockKeys(keys)}</div>
        ${memoList.length ? `<strong class="row">${icon("memo", 20)}あなたのメモ</strong><div class="memo exam review"><canvas id="reviewPad" aria-label="解いたときのメモ"></canvas></div>` : ""}</div>
      <div class="dock"><button class="btn quiet" id="revPrev" ${i ? "" : "disabled"}>前へ</button><button class="btn quiet" data-home>ホームへ</button><button class="btn go" id="revNext" ${i < l.qs.length - 1 ? "" : "disabled"}>次へ</button></div></div>`;
  }
  function gotoReview(i) { tutor = { open: false, history: [], busy: false, note: "" }; view = { screen: "mockReview", idx: i }; render(); }

  // AI questions on the review screen (the answer is already known, so any question is fine).
  function mockTutorView() {
    if (!sample) return "";
    if (!tutor.open) return `<button class="btn quiet" id="mtOpen">${icon("ai", 20)}AIの先生に質問する</button>`;
    return tutorSheet({ title: "AIの先生に質問", canAsk: true, placeholder: "例：イが違う理由をもっとくわしく", send: "mtSend", close: "mtClose" });
  }

  // AI questions on the review screen (the answer is already known, so any question is fine).
  async function askMockTutor() {
    const l = S.mock.last, box = document.getElementById("tutorQ");
    const ask = (box?.value || "").trim();
    if (!l || !sample || tutor.busy || !ask) return;
    const i = view.idx || 0, q = freshQ(l.qs[i], l.ids[i]), mine = tutor;
    const pick = l.picks[i];
    const extra = `${pick >= 0 ? `プレイヤーは${LABELS[pick]}を選びました。` : "プレイヤーは答えませんでした。"}${q.steps ? `途中式：${q.steps.join(" → ")}` : ""}`;
    tutor.busy = true; tutor.note = ""; tutor.pending = ask;
    render();
    try {
      const res = await sample(tutorMessages({ question: { ...q, explanation: `${q.explanation} ${extra}` }, answered: true, history: tutor.history, ask }), {
        cache: false, onText: ({ text }) => { const el = document.getElementById("tutorLive"); if (el) el.textContent = text; },
      });
      mine.history.push({ q: ask, a: res.text });
    } catch (e) {
      mine.note = e && e.code === "not_granted" ? "AIへの質問が許可されていません。" : e && e.code === "rate_limited" ? "質問が続いたので、少し待ってからもう一度どうぞ。" : "うまく聞けませんでした。電波のよいところでもう一度どうぞ。";
      if (e && e.code === "not_granted") sample = null;
    }
    mine.busy = false; mine.pending = "";
    if (tutor === mine && view.screen === "mockReview") { render(); }
  }

  // ---------- 科目B ----------
  let drill = null, drillXp = 0;
  function openDrill(id, mode, args = null) { drill = newDrill(id, mode, Math.random, args); drillXp = 0; view = { screen: "kbDrill" }; render(); }
  function setDrill(d) { drill = d; render(); }
  function finishGoal(i) {
    if (drill.phase !== "goal") return;
    const today = localToday(), c = cfg();
    const d = pickGoal(drill, i), r = finishDrill(S.kb, d, today);
    S.kb = r.kb; drillXp = r.xp;
    if (r.xp) Object.assign(S.player, R.applyXp(S.player, r.xp, c));
    S.streak = updateStreak(S.streak, today, R.charmsPerWeek(STATS, c));
    persist(); setDrill(d);
  }
  // Exam-style questions. The time runs only while the page is on screen.
  let kbx = null, kbxXp = 0, kbxClock = null, kbxLast = 0;
  function stopKbx() { if (!kbxClock) return; clearInterval(kbxClock); kbxClock = null; tickKbx(); }
  function tickKbx() { const now = Date.now(); if (kbx) kbx = tickExam(kbx, Math.min(now - kbxLast, 2000)); kbxLast = now; } // a page put aside is not counted
  function startKbx() {
    if (view.screen !== "kbExam" || kbx?.phase !== "ask") return;
    kbxLast = Date.now();
    kbxClock = setInterval(() => {
      if (view.screen !== "kbExam") return stopKbx();
      if (document.hidden) { kbxLast = Date.now(); return; }
      tickKbx();
      const el = document.getElementById("kbxTime"); if (el) el.textContent = fmtMs(kbx.ms);
    }, 1000);
  }
  function openExam(id) { stopKbx(); kbx = newExam(id); kbxXp = 0; view = { screen: "kbExam" }; render(); }
  function setExam(d) { kbx = d; render(); }
  function answerKbx() {
    if (kbx?.phase !== "ask" || kbx.pick === null) return;
    stopKbx();
    const today = localToday(), c = cfg(), d = answerExam(kbx), r = finishExam(S.kb, d, today);
    S.kb = r.kb; kbxXp = r.xp;
    if (r.xp) Object.assign(S.player, R.applyXp(S.player, r.xp, c));
    S.streak = updateStreak(S.streak, today, R.charmsPerWeek(STATS, c));
    persist(); setExam(d);
  }
  function wireKb(on) {
    on("kbxNext", (e) => openExam(e.currentTarget.dataset.id || nextExam(S.kb, kbx?.id).id));
    app.querySelectorAll("[data-kbx]").forEach((b) => (b.onclick = () => openExam(b.dataset.kbx)));
    app.querySelectorAll("[data-kopt]").forEach((b) => (b.onclick = () => setExam(pickOpt(kbx, Number(b.dataset.kopt)))));
    on("kbxGo", answerKbx);
    on("kbxAgain", () => openExam(kbx.id));
    on("kbxRun", () => setExam(openRun(kbx, examB(kbx.id).ans)));
    on("kbxMine", () => setExam(openRun(kbx, kbx.pick)));
    on("kbxClose", () => setExam(closeRun(kbx)));
    on("kbxClose2", () => setExam(closeRun(kbx)));
    on("kbxBack", () => setExam(moveRun(kbx, -1)));
    on("kbxFwd", () => setExam(moveRun(kbx, 1)));
    on("kbxSkip", () => setExam(moveRun(kbx, 10)));
    const now = app.querySelector(".xcode .now"), box = now?.closest(".xcode"); // keep the running line in sight
    if (now && box.scrollHeight > box.clientHeight) box.scrollTop = now.offsetTop - box.clientHeight / 2;
    on("kb", () => { view = { screen: "kb" }; render(); });
    on("kbList", () => { view = { screen: "kb" }; render(); });
    on("kbList2", () => { view = { screen: "kb" }; render(); });
    on("kbNext", (e) => { const id = e.currentTarget.dataset.id || nextItem(S.kb, drill?.id).id; openDrill(id, S.kb.done[id] ? "fill" : "see"); });
    app.querySelectorAll("[data-kb]").forEach((b) => (b.onclick = () => openDrill(b.dataset.kb, S.kb.done[b.dataset.kb] ? "fill" : "see")));
    on("kbBack", () => setDrill(seeMove(drill, -1)));
    on("kbFwd", () => setDrill(seeMove(drill, 1)));
    on("kbFill", () => openDrill(drill.id, "fill"));
    on("kbAgain", () => openDrill(drill.id, "fill"));
    on("kbSee", () => openDrill(drill.id, "see", drill.args));
    on("kbOk", () => setDrill(answerStep(drill, Number(drill.input))));
    on("kbOn", () => setDrill(goOn(drill)));
    app.querySelectorAll("[data-kkey]").forEach((b) => (b.onclick = () => setDrill(typeKey(drill, b.dataset.kkey))));
    app.querySelectorAll("[data-kbool]").forEach((b) => (b.onclick = () => setDrill(answerStep(drill, b.dataset.kbool === "1"))));
    app.querySelectorAll("[data-kgoal]").forEach((b) => (b.onclick = () => finishGoal(Number(b.dataset.kgoal))));
    const t = app.querySelector(".kb-table"); if (t && drill?.phase === "trace") t.scrollTop = t.scrollHeight;
  }

  // ---------- writing on the question page (kept on this device only, like the exam's scratch pad) ----------
  const INK_KEY = "kihonRpgInk";
  const readInk = () => { try { return JSON.parse(localStorage.getItem(INK_KEY) || "{}") || {}; } catch { return {}; } };
  let inkAt = null; // the page the ink belongs to: { slot, key, idx }
  function inkPage() {
    const v = view.screen, r = S.run, m = v === "mock" ? S.mock.active : v === "mockReview" ? S.mock.last : null;
    if (v === "battle" && r && !view.answered) return { slot: "battle", key: `${(r.used || []).length}|${r.index}|${r.question.text || r.question.term}|${(r.question.choices || []).join("|")}`, idx: 0 };
    if (m) return { slot: "mock", key: memoKey(m), idx: v === "mock" ? m.idx : Math.min(view.idx || 0, m.qs.length - 1) };
    if (v === "kbDrill" && drill) return { slot: "", key: `${drill.id}|${drill.mode}|${JSON.stringify(drill.args)}`, idx: 0 };
    if (v === "kbExam" && kbx) return { slot: "", key: `${kbx.id}|${kbx.phase === "run" ? "run" : "ask"}`, idx: 0 };
    return null;
  }
  const inkSaver = later((at, strokes) => {
    const all = readInk(), old = all[at.slot];
    const pages = old && old.key === at.key ? old.pages : {};
    pages[at.idx] = strokes;
    try { localStorage.setItem(INK_KEY, JSON.stringify({ ...all, [at.slot]: { key: at.key, pages } })); } catch { /* full or private */ }
  });
  const saveInk = () => { if (inkAt?.slot) inkSaver.soon(inkAt, ink.get()); };
  const ink = createInk({ root: app, onChange: saveInk, onMode: () => {
    for (const [id, now] of [["inkFinger", ink.finger()], ["inkErase", ink.erase()]]) { const b = document.getElementById(id); if (b) { b.classList.toggle("on", now); b.setAttribute("aria-pressed", now); } }
  } });
  function placeInk() {
    const at = inkPage();
    // While a page can be written on, none of its text can be selected (the long press of a resting pen).
    app.classList.toggle("writing", !!app.querySelector("[data-inkpad],.memo"));
    if (JSON.stringify(at) !== JSON.stringify(inkAt)) {
      inkSaver.now();
      const kept = at?.slot ? readInk()[at.slot] : null;
      ink.set(kept && kept.key === at.key ? kept.pages[at.idx] : []);
      ink.setErase(false);
    }
    inkAt = at;
    ink.attach({ locked: view.screen === "mockReview" });
  }
  const inkBar = () => {
    const b = (id, ic, text, on) => `<button class="btn quiet${on ? " on" : ""}" id="${id}"${on == null ? "" : ` aria-pressed="${on}"`}>${icon(ic, 18)}${text}</button>`;
    return `<div class="inkbar wide" role="group" aria-label="ページへの書き込み">${b("inkFinger", "pen", "指で書く", ink.finger())}${b("inkErase", "eraser", "消しゴム", ink.erase())}${b("inkUndo", "undo", "戻す")}${b("inkClear", "trash", "全消し")}</div>`;
  };

  let lastKey = "";
  function widthBtn(b, m) { const thick = m.toggleWidth(); b.querySelector("span").textContent = thick ? "細く" : "太く"; b.classList.toggle("on", thick); }
  const pageKey = () => {
    const v = view.screen, r = S.run;
    if (v === "battle" && r) return `b${(r.used || []).length}-${r.index}-${!!view.answered}`;
    if (v === "cards") return `c${S.cards.session?.done}-${S.cards.session?.queue.length}-${!!view.flipped}-${!!view.done}-${!!view.open}`;
    if (v === "mock") return `m${S.mock.active?.idx}`;
    if (v === "mockReview") return `r${view.idx || 0}`;
    if (v === "kbDrill" && drill) return `k${drill.id}-${drill.mode}-${drill.phase}`;
    if (v === "kbExam" && kbx) return `x${kbx.id}-${kbx.phase}`;
    return v;
  };
  function render() {
    stopTimer();
    stopMockClock();
    stopKbx();
    studyTick();
    const v = view.screen;
    // The same page drawn again keeps its place and its open cards; a new page starts at the top.
    const key = pageKey(), same = key === lastKey, keepY = same ? window.scrollY : 0;
    const open = same ? new Map([...app.querySelectorAll("details[data-f]")].map((d) => [d.dataset.f, d.open])) : new Map();
    lastKey = key;
    const views = { prep: prepView, battle: battleView, summary: summaryView, empty: emptyView, settings: settingsView, handover: handoverView, record: recordView, dex: dexView, boss: bossView, cards: cardsView, mock: mockView, mockResult: mockResultView, mockReview: mockReviewView, kb: () => kbHomeView(S.kb), kbDrill: () => (drill ? kbDrillView(drill, drillXp, inkBar()) : kbHomeView(S.kb)), kbExam: () => (kbx ? kbExamView(kbx, kbxXp, inkBar()) : kbHomeView(S.kb)), home: homeView };
    app.innerHTML = (views[v] || homeView)();
    view.fresh = view.enter = false; // motion plays once
    app.querySelectorAll("details[data-f]").forEach((d) => { if (open.has(d.dataset.f)) d.open = open.get(d.dataset.f); });
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    on("go", () => startRun());
    on("revenge", startRevenge);
    on("tower", startTower);
    on("cards", startCards);
    app.querySelectorAll("[data-flip]").forEach((b) => (b.onclick = () => { view = { screen: "cards", flipped: true }; render(); }));
    on("fable", () => askFable(currentItem(S.cards).term));
    on("cardNext", () => { view = { screen: "cards" }; render(); });
    on("retryGo", () => { view = { screen: "cards", open: true }; render(); });
    on("retrySkip", () => { S.cards = skipRetry(S.cards, cardCtx()); view = { screen: "cards" }; persist(); render(); });
    app.querySelectorAll("[data-grade]").forEach((b) => (b.onclick = () => flipGrade(b.dataset.grade)));
    app.querySelectorAll("[data-card]").forEach((b) => (b.onclick = () => {
      const q = S.run && S.run.question;
      S.cards = addHot(S.cards, b.dataset.card, localToday(), Date.now(), q && !q.cloze && q.text.includes(b.dataset.card) ? seenText(q.text, b.dataset.card) : "");
      persist(); render();
    }));
    on("towerQuit", () => { towerQuitAsk = true; render(); });
    on("towerQuitYes", giveUpTower);
    on("towerQuitNo", () => { towerQuitAsk = false; render(); });
    on("toPrep", () => { view = { screen: "prep" }; render(); });
    app.querySelectorAll("[data-road]").forEach((b) => (b.onclick = () => { S.settings.road = b.dataset.road; persist(); render(); }));
    app.querySelectorAll("[data-focus]").forEach((b) => (b.onclick = () => cycleFocus(Number(b.dataset.focus))));
    app.querySelectorAll("[data-boss]").forEach((b) => (b.onclick = () => startRun(Number(b.dataset.boss))));
    on("next", afterAnswer);
    on("suspend", suspendRun);
    on("resume", resumeRun);
    on("quitRun", quitRun);
    on("quitYes", quitYes);
    on("quitNo", quitNo);
    app.querySelectorAll("[data-home]").forEach((b) => (b.onclick = () => { quitAsk = false; towerQuitAsk = false; view = { screen: "home" }; render(); }));
    on("askOpen", openTutor);
    on("askClose", closeTutor);
    on("askSend", askTutor);
    on("heal", useHeal);
    on("readExp", readExplanation);
    on("memoOpen", () => { memoOpen = true; render(); });
    on("memoClose", () => { memoOpen = false; render(); });
    on("memoUndo", () => memo.undo());
    on("memoBig", () => { memoBig = !memoBig; render(); });
    on("memoWidth", (e) => widthBtn(e.currentTarget, memo));
    on("memoClear", () => memo.clear());
    const pad = document.getElementById("memoPad"); if (pad) memo.attach(pad);
    on("toRecord", () => { view = { screen: "record" }; render(); });
    on("toDex", () => { view = { screen: "dex" }; render(); });
    on("toBoss", () => { view = { screen: "boss" }; render(); });
    on("closeNotice", closeNotice);
    on("toHandover", openHandover);
    on("hoCopy", copyRecord);
    on("hoCheck", checkRecord);
    const hoIn = document.getElementById("hoIn"); if (hoIn) hoIn.onpaste = () => setTimeout(checkRecord, 50); // no second tap needed
    on("hoYes", receiveRecord);
    on("hoNo", () => { ho.incoming = null; render(); });
    on("toSettings", () => { view = { screen: "settings" }; render(); });
    on("resetTuning", () => { for (const k of Object.keys(R.TUNABLE)) { const el = document.getElementById(`o-${k}`); if (el) el.value = ""; } });
    const form = document.getElementById("settings"); if (form) form.onsubmit = saveSettings;
    app.querySelectorAll("[data-title]").forEach((b) => (b.onclick = () => { S.secret.titleNow = b.dataset.title; persist(); render(); }));
    app.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => answer(Number(b.dataset.i))));
    app.querySelectorAll("[data-tell]").forEach((b) => (b.onclick = () => tellPick(b.dataset.tell)));
    app.querySelectorAll("[data-retry]").forEach((b) => (b.onclick = () => retryPick(Number(b.dataset.retry))));
    app.querySelectorAll("[data-b]").forEach((b) => (b.onclick = () => {
      if (view.answered || !S.run) return;
      (S.run.clozePicks ||= [])[Number(b.dataset.b)] = Number(b.dataset.c);
      render();
    }));
    on("clozeGo", () => answer(0));
    on("mock", startMock);
    wireKb(on);
    on("inkFinger", () => ink.setFinger(!ink.finger()));
    on("inkErase", () => ink.setErase(!ink.erase()));
    on("inkUndo", () => ink.undo());
    on("inkClear", () => ink.clear());
    on("mockEnd", () => { mockAsk = true; render(); });
    on("mockNo", () => { mockAsk = false; render(); });
    on("mockYes", () => finishMockNow(false));
    on("mockPrev", () => gotoMock(S.mock.active.idx - 1));
    on("mockNext", () => gotoMock(S.mock.active.idx + 1));
    on("mockFlag", () => { S.mock.active = flagMock(S.mock.active, S.mock.active.idx); persist(); render(); });
    on("mockPause", suspendMock);
    on("mockWidth", (e) => widthBtn(e.currentTarget, mockMemo));
    on("mockNumsBtn", () => { numsOpen = !numsOpen; render(); });
    on("mockUndo", () => mockMemo.undo());
    on("mockClear", () => mockMemo.clear());
    on("mockReview", () => gotoReview(0));
    on("revPrev", () => gotoReview((view.idx || 0) - 1));
    on("revNext", () => gotoReview((view.idx || 0) + 1));
    on("mtOpen", () => { tutor.open = true; render(); document.getElementById("tutorQ")?.focus(); });
    on("mtClose", () => { tutor.open = false; render(); });
    on("mtSend", askMockTutor);
    app.querySelectorAll("[data-mpick]").forEach((b) => (b.onclick = () => pickMockChoice(Number(b.dataset.mpick))));
    app.querySelectorAll("[data-mq]").forEach((b) => (b.onclick = () => (v === "mock" ? gotoMock(Number(b.dataset.mq)) : gotoReview(Number(b.dataset.mq)))));
    const mpad = document.getElementById("mockPad"); if (mpad) mockMemo.attach(mpad);
    const rpad = document.getElementById("reviewPad"); if (rpad) { reviewMemo.set(loadMemos(S.mock.last)[view.idx || 0] || []); reviewMemo.attach(rpad); }
    if (v === "mock" && S.mock.active) startMockClock();
    startKbx();
    if (v === "battle" && !view.answered && !(tutor.open && S.run?.pausedLeft != null)) startTimer();
    window.scrollTo(0, keepY);
    placeInk();
  }

  // Show unexpected errors instead of failing silently, so they can be reported.
  function showError(msg) {
    let el = document.getElementById("errbox");
    if (!el) { el = document.createElement("div"); el.id = "errbox"; document.body.appendChild(el); }
    el.textContent = `うまく動かないところがありました。開き直してください。（${msg}）`;
    el.onclick = () => el.remove();
  }
  window.addEventListener("error", (e) => showError(e.message || "error"));
  window.addEventListener("unhandledrejection", (e) => showError(String(e.reason && e.reason.message || e.reason)));

  // ---------- study time: counted on the battle, term card and term dictionary screens while the player is active ----------
  // was: whether the screen since the last tick is a study screen (a tick on a screen change counts the time before it).
  const studyScreen = () => ["battle", "dex", "cards", "mock", "mockResult", "mockReview", "kbDrill", "kbExam"].includes(view.screen);
  const study = { last: Date.now(), lastInput: Date.now(), unsaved: 0, was: false };
  function studyTick() {
    if (!S) return;
    const now = Date.now();
    const sec = studySeconds({ last: study.last, lastInput: study.lastInput, now, studying: study.was, visible: document.visibilityState === "visible" });
    const left = study.was && !studyScreen();
    study.last = now;
    study.was = !left && studyScreen();
    if (sec) { S.studyLog = addStudy(S.studyLog, localToday(), sec); study.unsaved += sec; }
    if (study.unsaved >= 60 || (left && study.unsaved)) { study.unsaved = 0; persist(); }
  }
  function startStudyClock() {
    const touched = () => { study.lastInput = Date.now(); };
    for (const ev of ["pointerdown", "keydown", "scroll", "touchmove"]) window.addEventListener(ev, touched, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { studyTick(); if (study.unsaved) { study.unsaved = 0; persist(); } }
      else { study.last = Date.now(); study.lastInput = Date.now(); }
    });
    setInterval(studyTick, 15000);
  }
  function studyView() {
    const t = studySummary(S.studyLog, localToday());
    const max = Math.max(...t.days.map((d) => d.sec), 1);
    const bars = t.days.map((d, i) => {
      const day = Number(d.date.slice(8)), m = Number(d.date.slice(5, 7));
      const h = d.sec ? Math.max(4, Math.round((d.sec / max) * 100)) : 2;
      return `<div class="sbar${i === 13 ? " today" : ""}" title="${m}/${day}　${fmtStudy(d.sec)}" tabindex="0"><span class="sbar-v">${m}/${day} ${fmtStudy(d.sec)}</span><i style="height:${h}%"></i><small>${i === 13 ? "今日" : i % 2 === 1 ? day : ""}</small></div>`;
    }).join("");
    const box = (name, sec, cls = "") => `<div><span class="sub">${name}</span><br><strong class="h ${cls}" style="font-size:18px">${fmtStudy(sec)}</strong></div>`;
    return `<div class="card col"><div class="kv"><strong class="h" style="font-size:17px">勉強時間</strong><span class="sub">この2週間</span></div>
      <div class="sbars" aria-label="この2週間の勉強時間">${bars}</div><p class="sub">棒を押すと時間が出ます</p>
      <div class="quad">${box("今日", t.today, "gold")}${box("今週", t.week)}${box("今月", t.month)}${box("合計", t.total)}</div>
      ${t.months.length ? `<table class="rec"><thead><tr><th>月</th><th class="num">勉強時間</th></tr></thead><tbody>${t.months.map((x) => `<tr><td>${Number(x.month.slice(0, 4))}年${Number(x.month.slice(5))}月</td><td class="num">${fmtStudy(x.sec)}</td></tr>`).join("")}</tbody></table>` : ""}
      <p class="note">問題を解いている画面・用語カード・用語図鑑を見ている時間を数えます。3分以上さわっていないときとホーム画面にいるときは数えません。（勉強した日 ${t.studyDays}日）</p></div>`;
  }

  async function boot() {
    try {
      const res = await fetch("questions.json");
      POINTS = (await res.json()).points;
      try { GLOSSARY = await (await fetch("glossary.json")).json(); } catch { GLOSSARY = {}; }
      try { EXAMS = (await (await fetch("exam.json")).json()).items; } catch { EXAMS = []; }
      try { EXAMS = withNotes(EXAMS, (await (await fetch("notes.json")).json()).items); } catch { /* the short explanations still work */ }
      try { CLOZES = (await (await fetch("cloze.json")).json()).items; } catch { CLOZES = []; }
      try { ABBR = await (await fetch("abbr.json")).json(); } catch { ABBR = { abbr: {} }; }
      try { GROUPS = (await (await fetch("groups.json")).json()).groups; } catch { GROUPS = []; }
      TERM_CH = termChapters(GLOSSARY, CLOZES, [...POINTS, ...EXAMS]);
    } catch (e) {
      app.innerHTML = `<p class="loading">問題データを読み込めませんでした。電波のよいところで開き直してください。</p>`;
      return;
    }
    const withTimeout = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), 10000))]);
    let db = null, userId = null;
    try {
      if (window.claude?.use) {
        const [d, u] = await withTimeout(Promise.all([window.claude.use("db"), window.claude.use("user")])) || [];
        db = d || null;
        userId = u ? await withTimeout(u.id()) : null;
      }
    } catch { db = null; }
    if (window.claude?.use) window.claude.use("sample").then((x) => { sample = x || null; if (sample && (view.screen === "battle" || view.screen === "cards")) render(); }).catch(() => {});
    let storage;
    try { storage = window.localStorage; storage.getItem("x"); } catch { const m = {}; storage = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; }
    handover = createHandover({ storage, device: onDevice });
    store = createStore({ storage, db, userId, today: localToday() });
    S = dropBrokenRun(await store.load(), allIds());
    flush();
    Object.assign(S.player, R.applyXp(S.player, 0, makeConfig(S.settings.overrides || {}))); // XP left over from an older level curve
    S.streak = refillCharms(S.streak, localToday(), R.charmsPerWeek(STATS, makeConfig(S.settings.overrides || {})));
    const onReturn = async () => { const st = await store.refresh(); if (st) applyRemote(st); else flush(); };
    // Connection back: send what was kept on the device, fetch figures that were missed, and update the note on the home screen.
    const onNet = () => { if (navigator.onLine !== false) { onReturn(); fetchFigures([...EXAMS, ...EXAM_B]); } if (view.screen === "home") render(); };
    window.addEventListener("online", onNet);
    window.addEventListener("offline", onNet);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        inkSaver.now();
        if (view.screen === "battle" && S.run && !view.answered) { stopTimer(); pauseClock(S.run, Date.now()); persist(); }
        if (view.screen === "mock") { stopMockClock(); saveMockMemo(); persist(); }
        return;
      }
      if (view.screen === "battle" && S.run && S.run.pausedLeft != null && !tutor.open) { resumeClock(S.run, Date.now(), qTime() * 1000); render(); }
      if (view.screen === "mock" && !mockClock && S.mock.active) startMockClock();
      onReturn();
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) onReturn(); });
    view = enterRunView();
    startStudyClock();
    render();
    fetchFigures([...EXAMS, ...EXAM_B]);
    if (onDevice) startDevice({ isHome: () => view.screen === "home", changed: () => { if (view.screen === "home") render(); } });
  }

  (onDevice ? updateReady() : Promise.resolve()).then(boot);
}
