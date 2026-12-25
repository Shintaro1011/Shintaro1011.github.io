// English abbreviations in a question, with what each letter stands for (shown under the explanation).
// data: { abbr: { KEY: [{ full, ja, when? }] } }. `when`: a word that must appear for that reading.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isWordChar = (c) => !!c && /[A-Za-z0-9]/.test(c);

export function abbrFor(texts, data) {
  const text = texts.filter(Boolean).join("\n");
  const dict = (data && data.abbr) || {};
  const hits = [];
  for (const key of Object.keys(dict)) {
    let i = text.indexOf(key);
    while (i >= 0) {
      if (!isWordChar(text[i - 1]) && !isWordChar(text[i + key.length])) hits.push({ key, at: i, end: i + key.length });
      i = text.indexOf(key, i + 1);
    }
  }
  hits.sort((a, b) => a.at - b.at || b.end - a.end);
  const out = [], seen = new Set();
  let covered = -1;
  for (const h of hits) {
    if (h.at < covered) continue; // part of a longer abbreviation (CA in CSMA/CA)
    covered = h.end;
    if (seen.has(h.key)) continue;
    seen.add(h.key);
    const vs = dict[h.key];
    const v = vs.find((x) => x.when && text.includes(x.when)) || vs.find((x) => !x.when) || vs[0];
    out.push({ abbr: h.key, full: v.full, ja: v.ja });
  }
  return out;
}

// "Domain Name System" -> "<b>D</b>omain <b>N</b>ame <b>S</b>ystem" (HTML-escaped).
export const boldCaps = (s) => esc(s).replace(/[A-Z]/g, (c) => `<b>${c}</b>`);
