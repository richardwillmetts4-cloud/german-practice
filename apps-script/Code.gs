/**
 * German Practice — Google Apps Script backend.
 *
 * Paste this into the lesson Sheet (Extensions > Apps Script), then
 * Deploy > New deployment > Web app, "Execute as: Me", "Who has access: Anyone".
 * Copy the /exec URL into public/config.js (SCRIPT_URL).
 *
 * Reads lessons from the tabs Topics, Words, Exercises, Idioms and Placement,
 * and keeps each person's progress in the Progress tab (one row per user name).
 */

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === "level") return json_(levelData_(String(p.level || "A2").toUpperCase()));
    if (p.action === "idioms") return json_({ idioms: idioms_() });
    if (p.action === "placement") return json_({ questions: placement_() });
    if (p.action === "progress") return json_({ data: getProgress_(p.user) });
    return json_({ ok: true, app: "German Practice" });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.action === "saveProgress") { saveProgress_(body.user, body.data); return json_({ ok: true }); }
    return json_({ error: "Unknown action" });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rows_(tabName) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getDisplayValues();
}

function lines_(cell) {
  // "left = right" on each line  ->  [["left","right"], ...]
  return String(cell || "").split(/\n/).map(function (l) { return l.trim(); }).filter(String).map(function (l) {
    var i = l.indexOf(" = ");
    return i === -1 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 3).trim()];
  });
}

function levelData_(level) {
  var prefix = level + "-";
  var topics = {}, order = [];
  // Topics: ID | Level | No | Subject | Title | Summary | Intro | Grammar title | Grammar explanation | Grammar table | Examples
  rows_("Topics").forEach(function (r) {
    if (String(r[0]).indexOf(prefix) !== 0) return;
    var t = {
      id: r[0], level: r[1], n: Number(r[2]), subject: r[3], title: r[4], summary: r[5], intro: r[6],
      grammar: { title: r[7], explain: r[8], table: lines_(r[9]), examples: lines_(r[10]) },
      words: [], exercises: []
    };
    topics[t.id] = t; order.push(t);
  });
  // Words: Topic ID | German | English | Example (German) | Example (English)
  rows_("Words").forEach(function (r) {
    var t = topics[r[0]]; if (!t || !r[1]) return;
    t.words.push({ de: r[1], en: r[2], ex: r[3], exEn: r[4] });
  });
  // Exercises: Topic ID | Type | Question | English | Options | Answer | Explanation | Audio
  rows_("Exercises").forEach(function (r) {
    var t = topics[r[0]]; if (!t || !r[1]) return;
    var q = { type: String(r[1]).trim().toLowerCase(), q: r[2], en: r[3], answer: r[5], explain: r[6] };
    if (r[4]) q.options = String(r[4]).split("|").map(function (s) { return s.trim(); }).filter(String);
    if (r[7]) q.say = r[7];
    t.exercises.push(q);
  });
  return { level: level, topics: order };
}

function idioms_() {
  // Idioms: German | Word for word | Meaning | Wrong answer 1 | Wrong answer 2 | Example (German) | Example (English)
  return rows_("Idioms").filter(function (r) { return r[0]; }).map(function (r) {
    return { de: r[0], literal: r[1], meaning: r[2], wrong: [r[3], r[4]].filter(String), ex: r[5], exEn: r[6] };
  });
}

function placement_() {
  // Placement: Level | Question | English | Options | Answer
  return rows_("Placement").filter(function (r) { return r[1]; }).map(function (r) {
    return { level: r[0], q: r[1], en: r[2], options: String(r[3]).split("|").map(function (s) { return s.trim(); }), answer: r[4] };
  });
}

// ---------- progress (Progress tab: User | Updated | Level | Lessons done | Data) ----------
function userKey_(name) { return String(name || "").trim().toLowerCase(); }

function progressSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Progress");
  if (!sh) { sh = ss.insertSheet("Progress"); sh.appendRow(["User", "Updated", "Level", "Lessons done", "Data"]); }
  return sh;
}

function getProgress_(name) {
  var key = userKey_(name); if (!key) return null;
  var sh = progressSheet_();
  if (sh.getLastRow() < 2) return null;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (userKey_(vals[i][0]) === key) { try { return JSON.parse(vals[i][4]); } catch (e) { return null; } }
  }
  return null;
}

function saveProgress_(name, data) {
  var key = userKey_(name); if (!key || !data) return;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = progressSheet_();
    var row = [name, new Date(), data.level || "", Object.keys(data.done || {}).length, JSON.stringify(data)];
    var n = sh.getLastRow();
    if (n >= 2) {
      var names = sh.getRange(2, 1, n - 1, 1).getValues();
      for (var i = 0; i < names.length; i++) {
        if (userKey_(names[i][0]) === key) { sh.getRange(i + 2, 1, 1, 5).setValues([row]); return; }
      }
    }
    sh.appendRow(row);
  } finally { lock.releaseLock(); }
}
