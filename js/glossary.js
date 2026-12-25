// Find glossary terms used in a question's text, choices and explanation.
export function glossaryFor(texts, glossary) {
  const text = texts.filter(Boolean).join("\n");
  const hits = [];
  for (const term of Object.keys(glossary)) {
    let i = text.indexOf(term);
    while (i >= 0) { hits.push({ term, at: i, end: i + term.length }); i = text.indexOf(term, i + 1); }
  }
  hits.sort((a, b) => a.at - b.at || b.term.length - a.term.length);
  const out = [], seen = new Set();
  let covered = -1;
  for (const h of hits) {
    if (h.at < covered) continue; // inside a longer term already taken
    covered = h.end;
    if (!seen.has(h.term)) { seen.add(h.term); out.push({ term: h.term, meaning: glossary[h.term] }); }
  }
  return out;
}

// Chapter of each term: its term check's chapter, else the first question (points, then exam items) that mentions it, else 0.
export function termChapters(glossary, clozes, points) {
  const out = {};
  const byCloze = new Map(clozes.map((c) => [c.term, c.chapter]));
  const words = (x) => [x.text, x.answer, ...(x.wrong || [])];
  const texts = points.map((p) => [p.chapter, [p.sectionTitle, p.explanation, ...words(p), ...(p.variants || []).flatMap(words)].filter(Boolean).join("\n")]);
  for (const term of Object.keys(glossary)) {
    out[term] = byCloze.get(term) || (texts.find(([, t]) => t.includes(term)) || [0])[0];
  }
  return out;
}

// Dictionary save data: { term: { found: "YYYY-MM-DD", master?: true } }
export function addToDex(dex, terms, today) {
  const out = { ...dex };
  for (const t of terms) if (!out[t]) out[t] = { found: today };
  return out;
}
export function masterTerm(dex, term, today) {
  return { ...dex, [term]: { found: (dex[term] && dex[term].found) || today, master: true } };
}
export function dexProgress(dex, chapterOf) {
  const out = {};
  for (const [term, ch] of Object.entries(chapterOf)) {
    const r = (out[ch] ||= { total: 0, found: 0, master: 0 });
    r.total++;
    if (dex[term]) r.found++;
    if (dex[term] && dex[term].master) r.master++;
  }
  return out;
}
