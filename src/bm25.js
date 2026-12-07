// BM25, ported from the class notebook. Same tokenizer, IDF, and parameters (k1 = 1.2, b = 0.75).
// No stopword removal and no stemming, exactly like the notebook.

export const TOKEN_RE = /[a-z0-9]+(?:'[a-z]+)?/g;
export const tokenize = text => text.toLowerCase().match(TOKEN_RE) || [];

/* ---------- Index ---------- */
export function buildIndex(texts) {
  const N = texts.length;
  const length = new Float64Array(N);          // |D|: number of tokens in each document
  const postings = new Map();                  // word -> { ids: [doc ids], tf: [term frequencies] }
  texts.forEach((text, i) => {
    const tf = new Map();
    for (const w of tokenize(text)) tf.set(w, (tf.get(w) || 0) + 1);
    let len = 0;
    for (const [w, c] of tf) {
      len += c;
      if (!postings.has(w)) postings.set(w, { ids: [], tf: [] });
      const entry = postings.get(w);
      entry.ids.push(i);
      entry.tf.push(c);
    }
    length[i] = len;
  });
  const avgdl = length.reduce((a, b) => a + b, 0) / N;
  return { N, length, postings, avgdl };
}

/* ---------- Scoring ---------- */
export const df = (idx, word) => idx.postings.get(word)?.ids.length ?? 0;   // documents containing the word
export const idf = (idx, word) => Math.log(idx.N / df(idx, word));

const termScore = (tf, docLen, idfValue, avgdl, k1, b) => {
  const lengthNorm = k1 * (1 - b + (b * docLen) / avgdl);
  return (idfValue * (tf * (k1 + 1))) / (tf + lengthNorm);
};

// Returns one score per document (same order as the texts given to buildIndex).
export function bm25(idx, query, k1 = 1.2, b = 0.75) {
  const scores = new Float64Array(idx.N);
  for (const word of new Set(tokenize(query))) {
    const entry = idx.postings.get(word);
    if (!entry) continue;
    const idfValue = idf(idx, word);
    entry.ids.forEach((d, j) => {
      scores[d] += termScore(entry.tf[j], idx.length[d], idfValue, idx.avgdl, k1, b);
    });
  }
  return scores;
}

// Per-word breakdown of one document's score (the notebook's explain()).
export function explain(idx, docId, query, k1 = 1.2, b = 0.75) {
  const norm = k1 * (1 - b + (b * idx.length[docId]) / idx.avgdl);
  let total = 0;
  const rows = [...new Set(tokenize(query))].sort().map(word => {
    const entry = idx.postings.get(word);
    const j = entry ? entry.ids.indexOf(docId) : -1;
    const tf = j >= 0 ? entry.tf[j] : 0;
    const wordIdf = entry ? idf(idx, word) : 0;
    const contribution = tf ? (wordIdf * tf * (k1 + 1)) / (tf + norm) : 0;
    total += contribution;
    return { word, tf, idf: wordIdf, contribution, inCollection: !!entry };
  });
  return { rows, total };
}

/* ---------- Snippets and highlighting ---------- */
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function queryRegex(query, flags) {
  const words = [...new Set(tokenize(query))];
  return words.length ? new RegExp(words.map(w => "\\b" + escapeRe(w) + "\\b").join("|"), flags) : null;
}

// A window of text around the first query word (plain string, with … where text was cut).
export function snippet(text, query, width = 170) {
  const m = queryRegex(query, "i")?.exec(text);
  if (!m) return text.length > width ? text.slice(0, width).trimEnd() + "…" : text;
  const start = Math.max(0, m.index - Math.floor(width / 3));
  return (start > 0 ? "…" : "") + text.slice(start, start + width) + (start + width < text.length ? "…" : "");
}

// Splits text into [{ text, hit }] so the UI can wrap matched words in <mark>.
export function highlightParts(text, query) {
  const re = queryRegex(query, "gi");
  if (!re) return [{ text, hit: false }];
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
