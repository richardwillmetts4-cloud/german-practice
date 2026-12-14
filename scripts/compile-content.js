// Turns the compact lesson sources in content-src/ into the app's JSON files (public/content/)
// and into rows for the Google Sheet (sheet-export/). Run: node scripts/compile-content.js
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const SRC = path.join(root, "content-src"), OUT = path.join(root, "public", "content"), SHEET = path.join(root, "sheet-export");
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SHEET, { recursive: true });
const LEVELS = ["A2", "B1", "B2", "C1", "C2"];
const problems = [];
const rows = { Topics: [], Words: [], Exercises: [], Idioms: [], Placement: [] };

function exercise(x, id) {
  const k = x[0];
  if (k === "c") { if (!x[3].includes(x[4])) problems.push(id + ": answer not in options: " + x[1]); return { type: "choice", q: x[1], en: x[2], options: x[3], answer: x[4], explain: x[5] }; }
  if (k === "t") return { type: "type", q: x[1], en: x[2], answer: x[3], explain: x[4] };
  if (k === "o") return { type: "order", q: "", en: x[2], answer: x[1], explain: x[3] || "" };
  if (k === "l") { if (!x[2].includes(x[3])) problems.push(id + ": listen answer not in options"); return { type: "listen", q: "", en: "", say: x[1], options: x[2], answer: x[3], explain: "“" + x[1] + "” means: " + x[3] }; }
  problems.push(id + ": unknown exercise type " + k); return null;
}

for (const level of LEVELS) {
  const dir = path.join(SRC, level);
  if (!fs.existsSync(dir)) continue;
  const topics = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    let data;
    try { data = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch (e) { problems.push(level + "/" + f + ": bad JSON " + e.message); continue; }
    for (const t of data.t) {
      const n = topics.length + 1, id = level + "-" + String(n).padStart(3, "0");
      const g = t.g || [];
      const topic = {
        id, level, n, subject: data.s, title: t.t, summary: t.sum || "", intro: t.in || "",
        grammar: { title: g[0] || "", explain: g[1] || "", table: g[2] || [], examples: g[3] || [] },
        words: (t.w || []).map((w) => ({ de: w[0], en: w[1], ex: w[2] || "", exEn: w[3] || "" })),
        exercises: (t.x || []).map((x) => exercise(x, id)).filter(Boolean)
      };
      if (topic.words.length < 6) problems.push(id + ": only " + topic.words.length + " words");
      if (topic.exercises.length < 5) problems.push(id + ": only " + topic.exercises.length + " exercises");
      topics.push(topic);
      const lines = (a) => a.map((r) => r[0] + " = " + r[1]).join("\n");
      rows.Topics.push([id, level, n, topic.subject, topic.title, topic.summary, topic.intro, topic.grammar.title, topic.grammar.explain, lines(topic.grammar.table), lines(topic.grammar.examples)]);
      topic.words.forEach((w) => rows.Words.push([id, w.de, w.en, w.ex, w.exEn]));
      topic.exercises.forEach((q) => rows.Exercises.push([id, q.type, q.q || "", q.en || "", (q.options || []).join(" | "), q.answer, q.explain || "", q.say || ""]));
    }
  }
  fs.writeFileSync(path.join(OUT, level + ".json"), JSON.stringify({ level, topics }));
  console.log(level + ": " + topics.length + " topics");
}

const idioms = JSON.parse(fs.readFileSync(path.join(SRC, "idioms.json"), "utf8")).map((r) => ({ de: r[0], literal: r[1], meaning: r[2], wrong: [r[3], r[4]], ex: r[5], exEn: r[6] }));
fs.writeFileSync(path.join(OUT, "idioms.json"), JSON.stringify({ idioms }));
idioms.forEach((i) => rows.Idioms.push([i.de, i.literal, i.meaning, i.wrong[0], i.wrong[1], i.ex, i.exEn]));
console.log("Idioms: " + idioms.length);

const questions = JSON.parse(fs.readFileSync(path.join(SRC, "placement.json"), "utf8")).map((r) => {
  if (!r[3].includes(r[4])) problems.push("placement answer not in options: " + r[1]);
  return { level: r[0], q: r[1], en: r[2], options: r[3], answer: r[4] };
});
fs.writeFileSync(path.join(OUT, "placement.json"), JSON.stringify({ questions }));
questions.forEach((q) => rows.Placement.push([q.level, q.q, q.en, q.options.join(" | "), q.answer]));

for (const k in rows) fs.writeFileSync(path.join(SHEET, k + ".json"), JSON.stringify(rows[k]));
if (problems.length) { console.log("PROBLEMS:\n" + problems.join("\n")); process.exitCode = 1; } else console.log("All content checks passed.");
