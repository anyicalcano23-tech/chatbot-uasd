// Búsqueda inteligente: BM25 sobre los artículos del Estatuto (sin dependencias).
const fs = require("fs");
const path = require("path");

const docs = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/estatuto.json"), "utf8"));
const STOP = new Set("de la el los las un una y o en que es se del al por con para su sus a lo como mas más son sobre cual cuales cuáles qué quien quién quienes quiénes establece estatuto".split(" "));

// Normaliza: minúsculas, sin tildes, sin signos; stemming muy simple (quita plurales).
const tokenize = (t) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ").split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(es|s)$/, ""));

const index = docs.map((d) => {
  const tokens = tokenize(`${d.capitulo} ${d.texto}`);
  const tf = {};
  tokens.forEach((w) => (tf[w] = (tf[w] || 0) + 1));
  return { ...d, tf, len: tokens.length };
});
const avgLen = index.reduce((s, d) => s + d.len, 0) / index.length;
const df = {};
index.forEach((d) => Object.keys(d.tf).forEach((w) => (df[w] = (df[w] || 0) + 1)));

/** Devuelve los k artículos más relevantes para la pregunta. */
function search(query, k = 5) {
  const q = tokenize(query);
  const N = index.length, k1 = 1.5, b = 0.75;
  return index
    .map((d) => {
      let score = 0;
      for (const w of q) {
        if (!d.tf[w]) continue;
        const idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5));
        score += idf * ((d.tf[w] * (k1 + 1)) / (d.tf[w] + k1 * (1 - b + (b * d.len) / avgLen)));
      }
      return { d, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.d);
}
module.exports = { search };
