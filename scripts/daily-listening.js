// Daily listening: fetches today's German news audio and writes comprehension questions.
// Runs every morning on GitHub Actions (.github/workflows/daily-listening.yml), free.
// Needs the secret GEMINI_API_KEY (a free key from https://aistudio.google.com/apikey).
// Without the key it still adds the day's audio, just without questions.
// Output: public/listening/latest.json (the app reads this file).
// Locally: GEMINI_API_KEY=... node scripts/daily-listening.js
"use strict";
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "public", "listening", "latest.json");
const KEEP = 10; // episodes kept per source
const SOURCES = [
  {
    id: "ts100",
    name: "Tagesschau in 100 Sekunden",
    speed: "Normal speed",
    feed: "https://www.tagesschau.de/multimedia/sendung/tagesschau_in_100_sekunden/podcast-ts100-audio-100~podcast.xml"
  },
  {
    id: "dw",
    name: "DW Langsam gesprochene Nachrichten",
    speed: "Slower",
    feed: "https://rss.dw.com/xml/DKpodcast_lgn_de"
  }
];
const KEY = process.env.GEMINI_API_KEY || "";
const MODELS = (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : [])
  .concat(["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]);
const MAX_AUDIO = 18 * 1024 * 1024; // inline audio limit (Gemini allows about 20 MB per request)

const T0 = Date.now();
function log(msg) { console.log("[" + Math.round((Date.now() - T0) / 1000) + "s] " + msg); }
// Every network call has a time limit, so one slow server can't hold up the whole job.
function get(url, opts, seconds) {
  return fetch(url, Object.assign({}, opts, { signal: AbortSignal.timeout(seconds * 1000) }));
}

function decode(s) {
  return String(s || "")
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
}
function stripTags(s) { return decode(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); }
function tag(xml, name) {
  const m = xml.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return m ? decode(m[1]).trim() : "";
}
function berlinDate(d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d); }

function parseFeed(xml) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map((it) => {
    const enc = it.match(/<enclosure\b[^>]*\burl="([^"]+)"[^>]*>/i);
    const type = it.match(/<enclosure\b[^>]*\btype="([^"]+)"/i);
    const pub = new Date(tag(it, "pubDate") || Date.now());
    return {
      title: stripTags(tag(it, "title")),
      audio: enc ? decode(enc[1]).replace(/^http:\/\//, "https://") : "",
      mime: type ? type[1] : "audio/mpeg",
      link: tag(it, "link"),
      guid: tag(it, "guid") || (enc ? enc[1] : ""),
      pub: isNaN(pub) ? new Date() : pub,
      description: stripTags(tag(it, "description") || tag(it, "content:encoded")),
      duration: tag(it, "itunes:duration")
    };
  }).filter((x) => x.audio);
}

const PROMPT = (src, item) => `You are helping an English-speaking man at German level C1 practise listening.
Listen to this German news audio ("${src.name}", ${item.title}).
Return JSON only, in this shape:
{
  "headline": "short German headline for the whole bulletin (max 8 words)",
  "summaryEn": "one plain English sentence saying what the main stories are",
  "transcript": "what is said, in German, word for word, with a new paragraph (\\n\\n) for each story",
  "questions": [
    { "q": "question in German", "options": ["4 short German answers"], "answer": 0, "explain": "one short English sentence explaining the answer" }
  ]
}
Rules: exactly 5 questions, in the order the stories come. Each needs listening (facts, numbers, who, why), not general knowledge.
Exactly one option is right; "answer" is its index (0-3). Mix up where the right answer is. Keep options similar in length.
${item.description ? "The broadcaster's own description (may help with names): " + item.description.slice(0, 1500) : ""}`;

async function askGemini(src, item, audio) {
  const body = {
    contents: [{ role: "user", parts: [
      { inline_data: { mime_type: item.mime || "audio/mpeg", data: audio.toString("base64") } },
      { text: PROMPT(src, item) }
    ] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.4 }
  };
  const errors = [];
  for (let attempt = 0; attempt < 2 * MODELS.length; attempt++) {
    // Go through every model once; if they were all busy or over the free limit, wait and go round once more.
    const model = MODELS[attempt % MODELS.length];
    if (Date.now() - T0 > 11 * 60 * 1000) { errors.push("out of time"); break; }
    if (attempt === MODELS.length) { log("all models failed, waiting 60s before trying again"); await new Promise((r) => setTimeout(r, 60000)); }
    try {
      log("asking " + model);
      const res = await get("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": KEY }, body: JSON.stringify(body)
      }, 180);
      const j = await res.json();
      if (!res.ok) { errors.push(model + ": " + res.status + " " + ((j.error && j.error.message) || "").slice(0, 200)); log(errors[errors.length - 1]); continue; }
      const text = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || "").join("");
      const out = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
      const qs = (out.questions || []).filter((q) => q && q.q && Array.isArray(q.options) && q.options.length >= 2 &&
        Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
      if (qs.length < 3) { errors.push(model + ": not enough valid questions"); continue; }
      return {
        headline: String(out.headline || "").trim(),
        summaryEn: String(out.summaryEn || "").trim(),
        transcript: String(out.transcript || "").trim(),
        questions: qs.slice(0, 5).map((q) => ({ q: String(q.q), options: q.options.map(String), answer: q.answer, explain: String(q.explain || "") })),
        model
      };
    } catch (e) { errors.push(model + ": " + e.message); log(errors[errors.length - 1]); }
  }
  throw new Error(errors.join(" | ") || "no model worked");
}

async function main() {
  let data = { updated: "", sources: {} };
  try { data = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}
  data.sources = data.sources || {};
  if (!KEY) log("No GEMINI_API_KEY set: adding audio only, no questions.");
  let changed = false;
  for (const src of SOURCES) {
    const list = (data.sources[src.id] && data.sources[src.id].episodes) || [];
    try {
      log(src.id + ": reading feed");
      const res = await get(src.feed, { headers: { "User-Agent": "german-practice-app/1.0 (daily listening)" } }, 30);
      if (!res.ok) throw new Error("feed " + res.status);
      const item = parseFeed(await res.text())[0];
      if (!item) throw new Error("no episode with audio in feed");
      const id = src.id + "-" + item.pub.toISOString().slice(0, 16).replace(/[-:T]/g, "");
      // One episode per day per source: the first one found that day stays, so the list isn't full of repeats.
      if (list[0] && list[0].date === berlinDate(item.pub) && list[0].id !== id) log(src.id + ": already have today's episode");
      else if (!list.find((e) => e.id === id || e.audio === item.audio)) {
        list.unshift({
          id, date: berlinDate(item.pub), published: item.pub.toISOString(), title: item.title, mime: item.mime,
          description: item.description.slice(0, 1500), audio: item.audio, link: item.link, duration: item.duration,
          headline: "", summaryEn: "", transcript: "", questions: []
        });
        log(src.id + ": new episode " + item.title);
        changed = true;
      } else log(src.id + ": already have " + item.title);
    } catch (e) {
      log(src.id + ": feed skipped. " + e.message);
    }
    // Make questions for the newest episodes that still have none (also catches up on a day that failed).
    if (KEY) {
      for (const ep of list.slice(0, 3).filter((e) => !e.questions.length)) {
        try {
          log(src.id + ": downloading " + ep.audio);
          const ar = await get(ep.audio, {}, 90);
          if (!ar.ok) throw new Error("audio " + ar.status);
          const buf = Buffer.from(await ar.arrayBuffer());
          if (buf.length > MAX_AUDIO) throw new Error("audio too large (" + Math.round(buf.length / 1048576) + " MB)");
          Object.assign(ep, await askGemini(src, { title: ep.title, mime: ep.mime, description: ep.description || "" }, buf));
          delete ep.qError;
          log(src.id + ": " + ep.questions.length + " questions from " + ep.model + " for " + ep.title);
        } catch (e) {
          ep.qError = new Date().toISOString().slice(0, 16) + " " + e.message.slice(0, 600); // kept so the failure can be read later
          log(src.id + ": questions failed for " + ep.title + ". " + e.message);
        }
        changed = true;
      }
    }
    if (list.length) data.sources[src.id] = { name: src.name, speed: src.speed, episodes: list.slice(0, KEEP) };
  }
  if (!changed) return log("Nothing new.");
  data.updated = new Date().toISOString();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
  log("Wrote " + OUT);
}
main().catch((e) => { console.error(e); process.exit(1); });
