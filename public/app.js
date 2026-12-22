/* German Practice — app logic. Plain JavaScript, no build step needed. */
(function () {
  "use strict";

  var BUILD = "__BUILD__";
  var LEVELS = ["A2", "B1", "B2", "C1", "C2"];
  var LEVEL_NAMES = { A2: "Elementary", B1: "Intermediate", B2: "Upper intermediate", C1: "Advanced", C2: "Fluent" };
  var SCRIPT_URL = (window.GP_CONFIG && window.GP_CONFIG.SCRIPT_URL) || "";
  var SRS_DAYS = [0, 1, 3, 7, 14, 30, 60]; // review gaps (days) for boxes 0..6
  var app = document.getElementById("app");
  var nav = document.getElementById("nav");

  // ---------- small helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Allow **bold** in content written in the sheet.
  function rich(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }
  function paras(s) { return String(s || "").split(/\n\s*\n|\n/).filter(Boolean).map(function (p) { return "<p>" + rich(p) + "</p>"; }).join(""); }
  function todayStr(d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(str, n) { var p = str.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return todayStr(d); }
  function dayNumber() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[.,!?;:"'„“”‚‘’«»()\-–—]/g, " ").replace(/\s+/g, " ").trim();
  }
  function userKey(name) { return norm(name).replace(/\s/g, "_"); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var ICON = {
    speaker: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    mic: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    close: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    chevron: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    cards: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/></svg>',
    today: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
    topics: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    idioms: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    listen: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z"/></svg>',
    progress: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/></svg>'
  };

  // ---------- speech ----------
  var germanVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    var vs = window.speechSynthesis.getVoices() || [];
    germanVoice = vs.find(function (v) { return /^de(-|_)DE/i.test(v.lang); }) || vs.find(function (v) { return /^de/i.test(v.lang); }) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); window.speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, slow) {
    if (!("speechSynthesis" in window) || !text) return;
    try {
      var u = new SpeechSynthesisUtterance(String(text).replace(/\(.*?\)/g, ""));
      u.lang = "de-DE"; if (germanVoice) u.voice = germanVoice;
      u.rate = slow ? 0.7 : 0.88;
      window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  var Recog = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen(onResult) {
    if (!Recog) { onResult(null, "Speaking practice does not work in this browser. Try Chrome or Safari."); return; }
    var r = new Recog(); r.lang = "de-DE"; r.interimResults = false; r.maxAlternatives = 3;
    var done = false;
    r.onresult = function (e) {
      done = true;
      var alts = []; for (var i = 0; i < e.results[0].length; i++) alts.push(e.results[0][i].transcript);
      onResult(alts);
    };
    r.onerror = function (e) { if (!done) { done = true; onResult(null, e.error === "not-allowed" ? "Please allow the microphone to use speaking practice." : "I didn't catch that. Try again."); } };
    r.onend = function () { if (!done) onResult(null, "I didn't catch that. Try again."); };
    try { r.start(); } catch (e) { onResult(null, "Speaking practice could not start."); }
  }

  // ---------- users and progress ----------
  var user = null;   // display name
  var prog = null;   // progress object for current user

  function blankProgress(name) {
    return { name: name, level: "A2", placed: false, done: {}, srs: {}, days: [], idioms: {}, listening: {}, speaking: false, updated: 0 };
  }
  function loadProgress(name) {
    var p = lsGet("gp_progress_" + userKey(name), null) || blankProgress(name);
    var b = blankProgress(name); for (var k in b) if (!(k in p)) p[k] = b[k];
    return p;
  }
  var syncTimer = null;
  function saveProgress(skipSync) {
    if (!user || !prog) return;
    prog.updated = Date.now();
    lsSet("gp_progress_" + userKey(user), prog);
    if (!skipSync && SCRIPT_URL) { clearTimeout(syncTimer); syncTimer = setTimeout(pushProgress, 1500); }
  }
  function pushProgress() {
    if (!SCRIPT_URL || !user) return;
    fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "saveProgress", user: user, data: prog }) }).catch(function () {});
  }
  function pullProgress(name) {
    if (!SCRIPT_URL) return Promise.resolve(null);
    return fetch(SCRIPT_URL + "?action=progress&user=" + encodeURIComponent(name))
      .then(function (r) { return r.json(); })
      .then(function (d) { return d && d.data ? d.data : null; })
      .catch(function () { return null; });
  }
  function knownUsers() { return lsGet("gp_users", []); }
  function rememberUser(name) {
    var list = knownUsers().filter(function (n) { return userKey(n) !== userKey(name); });
    list.unshift(name); lsSet("gp_users", list.slice(0, 6));
  }
  function markActiveToday() {
    var t = todayStr();
    if (prog.days.indexOf(t) === -1) { prog.days.push(t); prog.days = prog.days.slice(-400); }
  }
  function streak() {
    var set = {}; prog.days.forEach(function (d) { set[d] = 1; });
    var d = todayStr(), n = 0;
    if (!set[d]) d = addDays(d, -1);
    while (set[d]) { n++; d = addDays(d, -1); }
    return n;
  }

  // ---------- content (Google Sheet via Apps Script, with bundled files as backup) ----------
  var levelCache = {};
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function fromSheetOrFile(sheetQuery, file, cacheKey) {
    var local = function () { return getJSON("content/" + file + "?v=" + BUILD); };
    if (!SCRIPT_URL) return local();
    var fresh = getJSON(SCRIPT_URL + "?" + sheetQuery).then(function (d) {
      var empty = !d || d.error || (d.topics && !d.topics.length) || (d.idioms && !d.idioms.length) || (d.questions && !d.questions.length);
      if (empty) throw new Error((d && d.error) || "empty");
      lsSet(cacheKey, d); return d;
    });
    var cached = lsGet(cacheKey, null);
    if (cached) { fresh.catch(function () {}); return Promise.resolve(cached); } // show saved copy now, refresh quietly for next time
    return fresh.catch(function () { return local(); });
  }
  function loadLevel(level) {
    if (levelCache[level]) return Promise.resolve(levelCache[level]);
    return fromSheetOrFile("action=level&level=" + level, level + ".json", "gp_c_" + level)
      .then(function (d) { var t = (d && d.topics) || []; t.sort(function (a, b) { return a.n - b.n; }); levelCache[level] = t; return t; })
      .catch(function () { levelCache[level] = []; return []; });
  }
  var idiomsCache = null, placementCache = null;
  function loadIdioms() {
    if (idiomsCache) return Promise.resolve(idiomsCache);
    return fromSheetOrFile("action=idioms", "idioms.json", "gp_c_idioms").then(function (d) { idiomsCache = (d && d.idioms) || []; return idiomsCache; }).catch(function () { return []; });
  }
  function loadPlacement() {
    if (placementCache) return Promise.resolve(placementCache);
    return fromSheetOrFile("action=placement", "placement.json", "gp_c_placement").then(function (d) { placementCache = (d && d.questions) || []; return placementCache; }).catch(function () { return []; });
  }
  function nextTopic(topics) {
    for (var i = 0; i < topics.length; i++) if (!prog.done[topics[i].id]) return topics[i];
    return null;
  }

  // ---------- spaced repetition ----------
  function addWords(words) {
    var t = todayStr();
    words.forEach(function (w) {
      var k = norm(w.de);
      if (!prog.srs[k]) prog.srs[k] = { de: w.de, en: w.en, box: 0, due: addDays(t, 1) };
    });
  }
  function dueWords() {
    var t = todayStr();
    return Object.keys(prog.srs).map(function (k) { return prog.srs[k]; }).filter(function (c) { return c.due <= t; });
  }
  function gradeWord(card, knew) {
    card.box = knew ? Math.min(card.box + 1, SRS_DAYS.length - 1) : 0;
    card.due = addDays(todayStr(), Math.max(1, SRS_DAYS[card.box]));
  }

  // ---------- navigation ----------
  var tab = "today";
  function showNav(on) {
    nav.classList.toggle("hidden", !on);
    app.classList.toggle("no-nav", !on);
    if (!on) return;
    var items = [["today", "Today"], ["topics", "Topics"], ["idioms", "Idioms"], ["progress", "Progress"]];
    nav.innerHTML = items.map(function (it) {
      return '<button class="nav-btn' + (tab === it[0] ? " active" : "") + '" data-tab="' + it[0] + '" type="button">' + ICON[it[0]] + it[1] + "</button>";
    }).join("");
  }
  nav.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]"); if (!b) return;
    tab = b.getAttribute("data-tab"); route();
  });
  function route() {
    window.scrollTo(0, 0);
    if (!user) return renderLogin();
    if (tab === "topics") return renderTopics();
    if (tab === "idioms") return renderIdioms();
    if (tab === "progress") return renderProgress();
    return renderHome();
  }
  function setScreen(html, withNav) { app.innerHTML = html; showNav(withNav); }

  // Delegated click handling: elements carry data-act="name" and optional data-arg.
  var actions = {};
  app.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    var fn = actions[el.getAttribute("data-act")]; if (fn) fn(el.getAttribute("data-arg"), el, e);
  });
  actions.say = function (arg) { say(arg); };
  actions.saySlow = function (arg) { say(arg, true); };
  actions.tab = function (arg) { tab = arg; route(); };

  // ---------- login ----------
  function renderLogin(msg) {
    var known = knownUsers();
    var html = '<div class="stack" style="padding-top:36px;gap:24px">' +
      '<div class="stack center" style="gap:10px"><div class="logo">DE</div><h1>German Practice</h1>' +
      '<p class="soft" style="margin:0;font-size:19px">Type your user name to see your lessons.</p></div>' +
      '<form id="login-form" class="stack" style="gap:8px" autocomplete="off">' +
      '<label class="field" for="username">User name</label>' +
      '<input class="text" id="username" type="text" placeholder="e.g. Dad" autocapitalize="words" maxlength="30">' +
      (msg ? '<div class="error">' + esc(msg) + "</div>" : "") +
      '<button class="btn btn-primary" type="submit" style="margin-top:8px">Continue</button></form>';
    if (known.length) {
      html += '<div class="stack" style="gap:10px"><span class="soft" style="font-weight:700">Or tap your name</span>' +
        known.map(function (n, i) {
          var p = loadProgress(n);
          return '<button class="card card-link" data-act="pickUser" data-arg="' + esc(n) + '" type="button">' +
            '<span class="avatar' + (i % 2 ? " alt" : "") + '">' + esc(n.charAt(0).toUpperCase()) + "</span>" +
            '<span class="grow"><span style="display:block;font-size:21px;font-weight:800">' + esc(n) + "</span>" +
            '<span class="soft" style="font-size:15px;font-weight:600">Level ' + esc(p.level) + (streakFor(p) ? " · " + streakFor(p) + " days in a row" : "") + "</span></span>" +
            '<span style="color:var(--accent)">' + ICON.chevron + "</span></button>";
        }).join("") + "</div>";
    }
    html += '<p class="soft center" style="font-size:15px;margin:0">New here? Just type a name you like. A short test then finds the right level for you.</p></div>';
    setScreen(html, false);
    document.getElementById("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("username").value.trim().replace(/\s+/g, " ");
      if (name.length < 2) return renderLogin("Please type a name with at least 2 letters.");
      signIn(name.charAt(0).toUpperCase() + name.slice(1));
    });
  }
  function streakFor(p) { var saved = prog; prog = p; var s = streak(); prog = saved; return s; }
  actions.pickUser = function (name) { signIn(name); };
  function signIn(name) {
    app.innerHTML = '<div class="loading">Getting your lessons ready…</div>';
    var local = loadProgress(name);
    pullProgress(name).then(function (remote) {
      prog = remote && remote.updated > (local.updated || 0) ? remote : local;
      var b = blankProgress(name); for (var k in b) if (!(k in prog)) prog[k] = b[k];
      user = prog.name || name;
      rememberUser(user);
      lsSet("gp_current_user", user);
      saveProgress(true);
      tab = "today";
      if (!prog.placed && Object.keys(prog.done).length === 0) return renderPlacementIntro();
      route();
    });
  }
  actions.signOut = function () { user = null; prog = null; localStorage.removeItem("gp_current_user"); route(); };

  // ---------- home ----------
  function renderHome() {
    setScreen('<div class="loading">Loading…</div>', true);
    loadLevel(prog.level).then(function (topics) {
      var t = nextTopic(topics);
      var doneCount = topics.filter(function (x) { return prog.done[x.id]; }).length;
      var due = dueWords().length;
      var hour = new Date().getHours();
      var greet = hour < 12 ? "Guten Morgen," : hour < 18 ? "Guten Tag," : "Guten Abend,";
      var html = '<div class="stack">' +
        '<div class="row"><div class="grow"><div class="soft" style="font-weight:600">' + greet + "</div><h1>" + esc(user) + "</h1></div>" +
        '<button class="btn btn-outline btn-small" style="border-width:1px;border-color:var(--border);color:var(--soft)" data-act="signOut" type="button">Not you?</button></div>';
      if (t) {
        html += '<div class="hero"><span class="eyebrow">Today\'s lesson · ' + esc(prog.level) + " · " + t.n + " of " + topics.length + "</span>" +
          '<span class="hero-title">' + esc(t.title) + "</span>" +
          (t.summary ? "<p>" + rich(t.summary) + "</p>" : "") +
          '<p style="font-size:15px;opacity:.85">' + esc(t.subject) + " · about 10 minutes</p>" +
          '<button class="btn btn-white" style="margin-top:6px" data-act="startLesson" data-arg="' + esc(t.id) + '" type="button">Start today\'s lesson</button></div>';
      } else if (topics.length) {
        var nextLevel = LEVELS[LEVELS.indexOf(prog.level) + 1];
        html += '<div class="hero"><span class="eyebrow">Level ' + esc(prog.level) + " finished</span>" +
          '<span class="hero-title">Wunderbar! You have done every ' + esc(prog.level) + " topic.</span>" +
          (nextLevel ? '<button class="btn btn-white" data-act="setLevel" data-arg="' + nextLevel + '" type="button">Move up to ' + nextLevel + "</button>" : "") + "</div>";
      } else {
        html += '<div class="card">The ' + esc(prog.level) + ' lessons are not ready yet. Try the Topics tab, or change level on the Progress tab.</div>';
      }
      html += '<button class="card card-link" data-act="review" type="button"><span class="tile-ico">' + ICON.cards + "</span>" +
        '<span class="grow"><span style="display:block;font-size:19px;font-weight:800">Review your words</span>' +
        '<span class="soft" style="font-size:15px">' + (due ? due + (due === 1 ? " word is" : " words are") + " ready to practise" : Object.keys(prog.srs).length ? "All done for today. Well done!" : "Words from your lessons appear here") + "</span></span>" +
        '<span class="soft">' + ICON.chevron + "</span></button>";
      html += '<button class="card card-link" data-act="listening" type="button"><span class="tile-ico teal">' + ICON.listen + "</span>" +
        '<span class="grow"><span style="display:block;font-size:19px;font-weight:800">Daily listening</span>' +
        '<span class="soft" style="font-size:15px">Today\'s news in German, then 5 questions</span></span>' +
        '<span class="soft">' + ICON.chevron + "</span></button>";
      html += weekCard() + '<p class="soft center" style="font-size:14px;margin:0">' + doneCount + " of " + topics.length + " " + esc(prog.level) + " topics done</p></div>";
      setScreen(html, true);
    });
  }
  function weekCard() {
    var s = streak();
    var set = {}; prog.days.forEach(function (d) { set[d] = 1; });
    var t = todayStr(), labels = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], cells = "";
    for (var i = 6; i >= 0; i--) {
      var d = addDays(t, -i), p = d.split("-"), wd = new Date(+p[0], +p[1] - 1, +p[2]).getDay();
      var cls = set[d] ? "dot on" : (i === 0 ? "dot today" : "dot");
      cells += '<div><span class="' + cls + '"></span>' + labels[wd] + "</div>";
    }
    return '<div class="card stack" style="gap:10px"><div class="level-row"><span style="font-size:19px;font-weight:800">' +
      (s ? s + (s === 1 ? " day" : " days") + " in a row" : "Start a streak today") + '</span><span style="font-size:14px;color:var(--amber);font-weight:700">' +
      (s ? "Keep it going!" : "") + '</span></div><div class="week">' + cells + "</div></div>";
  }
  actions.setLevel = function (lv) { prog.level = lv; saveProgress(); route(); };

  // ---------- lesson ----------
  var L = null; // current lesson state
  actions.startLesson = function (id) {
    var level = id.split("-")[0];
    loadLevel(level).then(function (topics) {
      var t = topics.find(function (x) { return x.id === id; });
      if (!t) return;
      L = { topic: t, step: 1, qi: 0, score: 0, answered: false, picked: null, built: [], typed: "", heard: {} };
      renderLesson();
    });
  };
  function lessonTop(backAct, backIcon, step) {
    var s = ""; for (var i = 1; i <= 3; i++) s += '<span class="' + (i <= step ? "on" : "") + '"></span>';
    return '<div class="row"><button class="icon-btn" data-act="' + backAct + '" aria-label="' + (backIcon === "close" ? "Close lesson" : "Back") + '" type="button">' + ICON[backIcon] + '</button><div class="steps">' + s + "</div></div>";
  }
  actions.closeLesson = function () { L = null; route(); };
  actions.lessonBack = function () { if (L.step > 1) { L.step--; renderLesson(); } else actions.closeLesson(); };
  actions.lessonNext = function () { L.step++; L.qi = 0; L.score = 0; resetQ(); renderLesson(); };
  function resetQ() { L.answered = false; L.picked = null; L.built = []; L.typed = ""; }

  function renderLesson() {
    window.scrollTo(0, 0);
    var t = L.topic;
    if (L.step === 1) {
      var html = '<div class="stack">' + lessonTop("closeLesson", "close", 1) +
        '<span class="pill">Step 1 of 3 · New words</span><h1>' + esc(t.title) + "</h1>" +
        (t.intro ? '<div class="card explain">' + paras(t.intro) + "</div>" : "") +
        '<p class="soft" style="margin:0">Tap the speaker to hear each word.' + (prog.speaking && Recog ? " Tap the microphone to practise saying it." : "") + "</p>" +
        (t.words || []).map(function (w, i) {
          return '<div class="word-row"><button class="say-btn" data-act="say" data-arg="' + esc(w.de) + '" aria-label="Hear ' + esc(w.de) + '" type="button">' + ICON.speaker + "</button>" +
            '<div class="grow"><div class="word-de">' + esc(w.de) + '</div><div class="word-en">' + esc(w.en) + "</div>" +
            (w.ex ? '<div class="word-ex">' + esc(w.ex) + (w.exEn ? " · " + esc(w.exEn) : "") + "</div>" : "") +
            (L.heard[i] ? '<div style="font-size:15px;font-weight:700;color:' + (L.heard[i].ok ? "var(--good)" : "var(--amber)") + '">' + esc(L.heard[i].msg) + "</div>" : "") + "</div>" +
            (prog.speaking && Recog ? '<button class="say-btn mic-btn" data-act="speakWord" data-arg="' + i + '" aria-label="Say it" type="button">' + ICON.mic + "</button>" : "") + "</div>";
        }).join("") +
        '<button class="btn btn-primary" data-act="lessonNext" type="button">Next</button></div>';
      return setScreen(html, false);
    }
    if (L.step === 2) {
      var g = t.grammar || {};
      var html2 = '<div class="stack">' + lessonTop("lessonBack", "back", 2) +
        '<span class="pill">Step 2 of 3 · Grammar</span><h1>' + esc(g.title || "Grammar") + "</h1>" +
        '<div class="card explain">' + paras(g.explain) + "</div>" +
        (g.table && g.table.length ? '<div class="card gtable">' + g.table.map(function (r) { return "<span>" + rich(r[0]) + "</span><span>" + rich(r[1]) + "</span>"; }).join("") + "</div>" : "") +
        (g.examples || []).map(function (ex) {
          return '<div class="example"><button class="say-btn solid" data-act="say" data-arg="' + esc(ex[0]) + '" aria-label="Hear the example" type="button">' + ICON.speaker + "</button>" +
            '<div><div class="de">' + rich(ex[0]) + "</div><div>" + esc(ex[1]) + "</div></div></div>";
        }).join("") +
        '<button class="btn btn-primary" data-act="lessonNext" type="button">Next: practise</button></div>';
      return setScreen(html2, false);
    }
    if (L.step === 3) return renderQuestion();
    return renderLessonDone();
  }

  actions.speakWord = function (i, el) {
    var w = L.topic.words[+i];
    el.classList.add("listening");
    listen(function (alts, err) {
      if (err) L.heard[i] = { ok: false, msg: err };
      else {
        var target = norm(w.de.replace(/^(der|die|das)\s+/i, "").replace(/\(.*?\)/g, ""));
        var ok = alts.some(function (a) { return norm(a).indexOf(target) !== -1; });
        L.heard[i] = { ok: ok, msg: ok ? "Sehr gut! That sounded right." : "I heard \"" + alts[0] + "\". Try once more." };
      }
      renderLesson();
    });
  };

  function renderQuestion() {
    var ex = L.topic.exercises || [];
    if (!ex.length) { L.step = 4; return renderLessonDone(); }
    var q = ex[L.qi];
    var head = '<div class="stack">' + lessonTop("lessonBack", "back", 3) +
      '<div class="level-row"><span class="pill">Step 3 of 3 · Practice</span><span class="soft" style="font-weight:700;font-size:15px">Question ' + (L.qi + 1) + " of " + ex.length + "</span></div>";
    var body = "", kind = "";
    if (q.type === "choice") {
      kind = "Choose the right answer";
      body = qBox(kind, q.q, q.en) + optionsHtml(q.options, q.answer);
    } else if (q.type === "listen") {
      kind = "Listen, then choose what it means";
      body = '<div class="question"><span class="q-kind">' + kind + '</span><div class="row">' +
        '<button class="say-btn solid" style="width:64px;height:64px;border-radius:32px" data-act="say" data-arg="' + esc(q.say) + '" aria-label="Play" type="button">' + ICON.speaker + "</button>" +
        '<button class="link-btn" data-act="saySlow" data-arg="' + esc(q.say) + '" type="button">Play slowly</button></div>' +
        (L.answered ? '<div class="q-text" style="font-size:20px">' + esc(q.say) + "</div>" : "") + "</div>" + optionsHtml(q.options, q.answer);
      if (!L.answered && !L.autoplayed) { L.autoplayed = true; setTimeout(function () { say(q.say); }, 300); }
    } else if (q.type === "type") {
      kind = "Type the answer in German";
      body = qBox(kind, q.q, q.en) +
        '<input class="text" id="typed" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type here" value="' + esc(L.typed) + '"' + (L.answered ? " disabled" : "") + ">" +
        (L.answered ? "" : '<div class="umlauts">' + ["ä", "ö", "ü", "ß"].map(function (c) { return '<button type="button" data-act="addChar" data-arg="' + c + '">' + c + "</button>"; }).join("") + "</div>" +
          '<button class="btn btn-primary" data-act="checkTyped" type="button">Check</button>');
    } else if (q.type === "order") {
      kind = "Put the words in the right order";
      var words = q._tiles || (q._tiles = shuffle(q.answer.replace(/[.!?]$/, "").split(/\s+/)));
      body = qBox(kind, q.en || "", "") +
        '<div class="answer-line">' + L.built.map(function (wi, pos) { return '<button class="tile" type="button" data-act="unTile" data-arg="' + pos + '"' + (L.answered ? " disabled" : "") + ">" + esc(words[wi]) + "</button>"; }).join("") + "</div>" +
        '<div class="tiles">' + words.map(function (w, wi) { return '<button class="tile' + (L.built.indexOf(wi) !== -1 ? " used" : "") + '" type="button" data-act="addTile" data-arg="' + wi + '"' + (L.answered ? " disabled" : "") + ">" + esc(w) + "</button>"; }).join("") + "</div>" +
        (L.answered ? "" : '<button class="btn btn-primary" data-act="checkOrder" type="button"' + (L.built.length === words.length ? "" : " disabled") + ">Check</button>");
    }
    var fb = "";
    if (L.answered) {
      var shown = q.type === "type" ? String(q.answer).split("|")[0] : q.answer;
      fb = '<div class="feedback ' + (L.correct ? "good" : "bad") + '"><b class="big">' + (L.correct ? "Richtig! That is right." : "Not quite. The answer is: " + esc(shown)) + "</b>" +
        (q.explain ? "<span>" + rich(q.explain) + "</span>" : "") + "</div>" +
        '<button class="btn btn-primary" data-act="nextQ" type="button">' + (L.qi + 1 < ex.length ? "Next question" : "See my score") + "</button>";
    }
    setScreen(head + body + fb + "</div>", false);
    var inp = document.getElementById("typed");
    if (inp && !L.answered) {
      inp.addEventListener("input", function () { L.typed = inp.value; });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") actions.checkTyped(); });
    }
  }
  function qBox(kind, text, en) {
    return '<div class="question"><span class="q-kind">' + esc(kind) + '</span><span class="q-text">' + rich(text) + "</span>" +
      (en ? '<span class="soft">' + esc(en) + "</span>" : "") + "</div>";
  }
  function optionsHtml(options, answer) {
    var opts = L.opts || (L.opts = shuffle(options || []));
    return '<div class="stack" style="gap:10px">' + opts.map(function (o) {
      var cls = "option";
      if (L.answered && o === answer) cls += " correct"; else if (L.answered && o === L.picked) cls += " wrong";
      return '<button class="' + cls + '" type="button" data-act="pick" data-arg="' + esc(o) + '"' + (L.answered ? " disabled" : "") + ">" + esc(o) + "</button>";
    }).join("") + "</div>";
  }
  function answer(ok) {
    L.answered = true; L.correct = ok; if (ok) L.score++;
    renderQuestion();
    var fbEl = app.querySelector(".feedback"); if (fbEl) fbEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  actions.pick = function (o) { if (L.answered) return; L.picked = o; answer(o === L.topic.exercises[L.qi].answer); };
  actions.addChar = function (c) { var inp = document.getElementById("typed"); inp.value += c; L.typed = inp.value; inp.focus(); };
  actions.checkTyped = function () {
    if (L.answered) return;
    var q = L.topic.exercises[L.qi], v = norm(L.typed);
    if (!v) return;
    answer(String(q.answer).split("|").some(function (a) { return norm(a) === v; }));
  };
  actions.addTile = function (wi) { wi = +wi; if (L.built.indexOf(wi) === -1) { L.built.push(wi); renderQuestion(); } };
  actions.unTile = function (pos) { L.built.splice(+pos, 1); renderQuestion(); };
  actions.checkOrder = function () {
    var q = L.topic.exercises[L.qi];
    var built = L.built.map(function (wi) { return q._tiles[wi]; }).join(" ");
    answer(norm(built) === norm(q.answer));
  };
  actions.nextQ = function () {
    var ex = L.topic.exercises;
    L.opts = null; L.autoplayed = false;
    if (L.qi + 1 < ex.length) { L.qi++; resetQ(); renderQuestion(); }
    else { L.step = 4; finishLesson(); renderLessonDone(); }
  };
  function finishLesson() {
    var t = L.topic, total = (t.exercises || []).length || 1;
    var pct = Math.round(100 * L.score / total);
    var before = prog.done[t.id];
    prog.done[t.id] = { score: pct, best: Math.max(pct, before ? before.best || before.score : 0), date: todayStr() };
    addWords(t.words || []);
    markActiveToday();
    saveProgress();
  }
  function renderLessonDone() {
    var t = L.topic, total = (t.exercises || []).length;
    var pct = total ? Math.round(100 * L.score / total) : 100;
    var html = '<div class="stack center" style="padding-top:30px;gap:18px">' +
      '<span class="pill" style="align-self:center">Lesson finished</span>' +
      '<div class="done-big">' + L.score + " / " + total + "</div>" +
      "<h1>" + (pct >= 80 ? "Ausgezeichnet! Excellent work." : pct >= 50 ? "Gut gemacht! Well done." : "Good effort! Practice makes perfect.") + "</h1>" +
      '<p class="soft" style="margin:0">' + (t.words || []).length + " new words from “" + esc(t.title) + "” are now in your word review.</p>" +
      '<button class="btn btn-primary" data-act="closeLesson" type="button">Back to Today</button>' +
      '<button class="btn btn-outline" data-act="startLesson" data-arg="' + esc(t.id) + '" type="button">Do this lesson again</button></div>';
    setScreen(html, false);
  }

  // ---------- review (flashcards) ----------
  var R = null;
  actions.review = function () {
    var cards = shuffle(dueWords());
    R = { cards: cards, i: 0, shown: false, known: 0 };
    renderReview();
  };
  function renderReview() {
    window.scrollTo(0, 0);
    var top = '<div class="stack"><div class="row"><button class="icon-btn" data-act="closeReview" aria-label="Close" type="button">' + ICON.close + '</button><h1 class="grow">Review your words</h1></div>';
    if (!R.cards.length || R.i >= R.cards.length) {
      var msg = !R.cards.length
        ? (Object.keys(prog.srs).length ? "No words are due today. Come back tomorrow!" : "Finish a lesson and its words will appear here.")
        : "All done! You knew " + R.known + " of " + R.cards.length + ".";
      return setScreen(top + '<div class="card center" style="font-size:19px;font-weight:700;padding:30px 18px">' + esc(msg) + '</div><button class="btn btn-primary" data-act="closeReview" type="button">Back to Today</button></div>', false);
    }
    var c = R.cards[R.i];
    var html = top + '<p class="soft" style="margin:0">Words come back just before you would forget them. Card ' + (R.i + 1) + " of " + R.cards.length + ".</p>" +
      '<button class="flashcard" data-act="flip" type="button"><span class="eyebrow soft">' + (R.shown ? "English" : "German") + '</span><span class="big">' + esc(R.shown ? c.en : c.de) + "</span>" +
      '<span style="color:var(--accent);font-weight:700">' + (R.shown ? esc(c.de) : "Tap the card to turn it over") + "</span></button>" +
      '<button class="btn btn-outline" style="border-width:1px;border-color:var(--border)" data-act="say" data-arg="' + esc(c.de) + '" type="button">' + ICON.speaker + " Hear it</button>" +
      (R.shown
        ? '<div class="two-btns"><button class="btn btn-outline" data-act="grade" data-arg="0" type="button">Not yet</button><button class="btn btn-primary" data-act="grade" data-arg="1" type="button">I knew it</button></div>'
        : '<button class="btn btn-primary" data-act="flip" type="button">Show the answer</button>') + "</div>";
    setScreen(html, false);
  }
  actions.flip = function () { R.shown = !R.shown; if (R.shown) say(R.cards[R.i].de); renderReview(); };
  actions.grade = function (k) {
    var knew = k === "1"; gradeWord(R.cards[R.i], knew); if (knew) R.known++;
    R.i++; R.shown = false; markActiveToday(); saveProgress(); renderReview();
  };
  actions.closeReview = function () { R = null; tab = "today"; route(); };

  // ---------- topics ----------
  var topicsLevel = null, openSubject = null;
  function renderTopics() {
    topicsLevel = topicsLevel || prog.level;
    setScreen('<div class="loading">Loading topics…</div>', true);
    loadLevel(topicsLevel).then(function (topics) {
      var seg = '<div class="segment">' + LEVELS.map(function (lv) {
        return '<button class="seg-btn' + (lv === topicsLevel ? " active" : "") + '" data-act="topicsLevel" data-arg="' + lv + '" type="button">' + lv + "</button>";
      }).join("") + "</div>";
      var html = '<div class="stack">';
      if (openSubject) {
        var list = topics.filter(function (t) { return t.subject === openSubject; });
        html += '<div class="row"><button class="icon-btn" data-act="closeSubject" aria-label="Back to all topics" type="button">' + ICON.back + '</button><h1 class="grow">' + esc(openSubject) + "</h1></div>" +
          '<p class="soft" style="margin:0">' + topicsLevel + " · " + LEVEL_NAMES[topicsLevel] + ". Tap a topic to start it.</p>" +
          list.map(function (t) {
            var d = prog.done[t.id];
            return '<button class="topic-row" data-act="startLesson" data-arg="' + esc(t.id) + '" type="button"><span class="check' + (d ? " done" : "") + '">' + (d ? "✓" : t.n) + '</span><span class="grow">' + esc(t.title) + "</span>" +
              (d ? '<span style="font-size:14px;color:var(--accent);font-weight:800">' + d.score + "%</span>" : "") + "</button>";
          }).join("");
      } else {
        html += '<h1>Topics</h1><p class="soft" style="margin:0">Pick any subject you like. Today\'s lesson keeps going in order as well.</p>' + seg;
        if (!topics.length) html += '<div class="card">The ' + topicsLevel + " lessons are on their way. Please check back soon.</div>";
        var subjects = [], counts = {};
        topics.forEach(function (t) {
          if (!counts[t.subject]) { counts[t.subject] = { all: 0, done: 0 }; subjects.push(t.subject); }
          counts[t.subject].all++; if (prog.done[t.id]) counts[t.subject].done++;
        });
        html += '<div class="grid2">' + subjects.map(function (s) {
          var c = counts[s];
          return '<button class="topic-card" data-act="openSubject" data-arg="' + esc(s) + '" type="button">' + esc(s) +
            '<small class="' + (c.done ? "done" : "") + '">' + (c.done ? c.done + " of " + c.all + " done" : c.all + " topics") + "</small></button>";
        }).join("") + "</div>";
      }
      setScreen(html + "</div>", true);
    });
  }
  actions.topicsLevel = function (lv) { topicsLevel = lv; openSubject = null; renderTopics(); };
  actions.openSubject = function (s) { openSubject = s; window.scrollTo(0, 0); renderTopics(); };
  actions.closeSubject = function () { openSubject = null; renderTopics(); };

  // ---------- idioms ----------
  var idiomPick = null;
  function renderIdioms() {
    setScreen('<div class="loading">Loading idioms…</div>', true);
    loadIdioms().then(function (list) {
      if (!list.length) return setScreen('<div class="stack"><h1>Idioms</h1><div class="card">Idioms are on their way.</div></div>', true);
      var day = dayNumber(), idx = day % list.length, it = list[idx], t = todayStr();
      var picked = idiomPick || (prog.idioms[t] && prog.idioms[t].pick) || null;
      var opts = seededShuffle([it.meaning].concat(it.wrong || []), day);
      var html = '<div class="stack"><h1>Idioms</h1><div class="hero">' +
        '<span class="eyebrow">Idiom of the day</span>' +
        '<div class="row"><span class="hero-title grow">' + esc(it.de) + '</span><button class="say-btn on-dark" data-act="say" data-arg="' + esc(it.de) + '" aria-label="Hear it" type="button">' + ICON.speaker + "</button></div>" +
        (it.literal ? '<p style="font-size:15px">Word for word: “' + esc(it.literal) + "”</p>" : "") +
        '<span style="font-size:18px;font-weight:800;margin-top:4px">What does it really mean?</span>' +
        opts.map(function (o) {
          var st = "background:#fff;color:var(--text);border-color:#fff";
          if (picked && o === it.meaning) st = "background:var(--good);color:#fff;border-color:#fff";
          else if (picked === o) st = "background:var(--bad);color:#fff;border-color:#fff";
          return '<button class="option" style="' + st + '" data-act="idiomPick" data-arg="' + esc(o) + '" type="button"' + (picked ? " disabled" : "") + ">" + esc(o) + "</button>";
        }).join("") + "</div>";
      if (picked) {
        html += '<div class="card stack" style="gap:6px"><b style="font-size:19px;color:' + (picked === it.meaning ? "var(--good)" : "var(--bad)") + '">' +
          (picked === it.meaning ? "Richtig! Well done." : "It means: " + esc(it.meaning)) + "</b>" +
          (it.ex ? '<div class="row"><button class="say-btn" data-act="say" data-arg="' + esc(it.ex) + '" aria-label="Hear the example" type="button">' + ICON.speaker + '</button><div><div style="font-weight:800">' + esc(it.ex) + '</div><div class="soft">' + esc(it.exEn) + "</div></div></div>" : "") + "</div>";
      }
      var past = [];
      for (var i = 1; i <= 7; i++) { var p = list[((day - i) % list.length + list.length) % list.length]; if (p && p !== it) past.push(p); }
      html += '<h2 style="margin-top:6px">Earlier idioms</h2>' + past.map(function (p) {
        return '<div class="card row" style="padding:12px 16px"><button class="say-btn" data-act="say" data-arg="' + esc(p.de) + '" aria-label="Hear it" type="button">' + ICON.speaker +
          '</button><div class="grow"><div style="font-weight:800;font-size:18px">' + esc(p.de) + '</div><div class="soft">' + esc(p.meaning) + "</div></div></div>";
      }).join("") + "</div>";
      setScreen(html, true);
    });
  }
  function seededShuffle(a, seed) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; var j = Math.floor(seed / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  actions.idiomPick = function (o) {
    loadIdioms().then(function (list) {
      var it = list[dayNumber() % list.length];
      idiomPick = o; prog.idioms[todayStr()] = { pick: o, ok: o === it.meaning };
      markActiveToday(); saveProgress(); renderIdioms();
    });
  };

  // ---------- daily listening (news audio + questions, refreshed every morning) ----------
  var LS = null; // { data, source, id, picks }
  var LISTEN_ORDER = ["ts100", "dw"];
  function loadListening() {
    return fetch("listening/latest.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { lsSet("gp_c_listening", d); return d; })
      .catch(function () { return lsGet("gp_c_listening", { sources: {} }); });
  }
  actions.listening = function () {
    setScreen('<div class="loading">Getting today\'s news…</div>', false);
    loadListening().then(function (d) {
      var src = LISTEN_ORDER.filter(function (k) { return d.sources && d.sources[k] && d.sources[k].episodes.length; })[0] || "ts100";
      LS = { data: d, source: src, id: null, picks: {}, showText: false };
      renderListening();
    });
  };
  actions.listenSource = function (k) { LS.source = k; LS.id = null; LS.picks = {}; LS.showText = false; renderListening(); };
  actions.listenEpisode = function (id) { LS.id = id; LS.picks = {}; LS.showText = false; renderListening(); };
  actions.listenText = function () { LS.showText = !LS.showText; renderListening(true); };
  actions.closeListening = function () { LS = null; tab = "today"; route(); };
  function niceDate(str) {
    var p = String(str || "").split("-"); if (p.length < 3) return str || "";
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    if (str === todayStr()) return "Today";
    if (str === addDays(todayStr(), -1)) return "Yesterday";
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  }
  function renderListening(keepScroll) {
    if (!keepScroll) window.scrollTo(0, 0);
    var sources = LS.data.sources || {};
    var top = '<div class="stack"><div class="row"><button class="icon-btn" data-act="closeListening" aria-label="Close" type="button">' + ICON.close + '</button><h1 class="grow">Daily listening</h1></div>';
    var seg = '<div class="segment two">' + LISTEN_ORDER.map(function (k) {
      return '<button class="seg-btn' + (LS.source === k ? " active" : "") + '" data-act="listenSource" data-arg="' + k + '" type="button">' + (k === "ts100" ? "Normal speed" : "Slower") + "</button>";
    }).join("") + "</div>";
    var s = sources[LS.source], eps = (s && s.episodes) || [];
    if (!eps.length) {
      return setScreen(top + seg + '<div class="card center" style="font-size:19px;font-weight:700;padding:30px 18px">Today\'s news is not ready yet. Please look again later.</div>' +
        '<button class="btn btn-primary" data-act="closeListening" type="button">Back to Today</button></div>', false);
    }
    var ep = eps.filter(function (e) { return e.id === LS.id; })[0] || eps[0];
    LS.id = ep.id;
    var done = prog.listening && prog.listening[ep.id];
    var html = top + seg +
      '<div class="hero"><span class="eyebrow">' + esc(niceDate(ep.date)) + " · " + esc(s.name) + "</span>" +
      '<span class="hero-title">' + esc(ep.headline || ep.title) + "</span>" +
      (ep.summaryEn ? "<p>" + esc(ep.summaryEn) + "</p>" : "") +
      '<audio class="news-audio" controls preload="none" src="' + esc(ep.audio) + '"></audio></div>' +
      '<p class="soft" style="margin:0">Press play and listen once or twice. Then answer the questions below. You can listen again at any time.</p>';
    if (ep.transcript) {
      html += '<button class="btn btn-outline" style="border-width:1px;border-color:var(--border)" data-act="listenText" type="button">' + (LS.showText ? "Hide the text" : "Show the text") + "</button>" +
        (LS.showText ? '<div class="card explain">' + paras(ep.transcript) + "</div>" : "");
    }
    var qs = ep.questions || [];
    if (!qs.length) {
      html += '<div class="card">The questions for this news are still being made and should appear later today. You can listen now' + (ep.link ? ', or <a href="' + esc(ep.link) + '" target="_blank" rel="noopener">read it on the website</a>' : "") + ".</div>";
    } else {
      var answered = 0, right = 0;
      html += "<h2>Questions</h2>" + qs.map(function (q, qi) {
        var picked = LS.picks[qi];
        if (picked != null) { answered++; if (picked === q.answer) right++; }
        return '<div class="question"><span class="q-kind">Question ' + (qi + 1) + " of " + qs.length + '</span><span class="q-text">' + esc(q.q) + "</span></div>" +
          '<div class="stack" style="gap:10px">' + q.options.map(function (o, oi) {
            var cls = "option";
            if (picked != null && oi === q.answer) cls += " correct"; else if (picked === oi) cls += " wrong";
            return '<button class="' + cls + '" type="button" data-act="listenPick" data-arg="' + qi + ":" + oi + '"' + (picked != null ? " disabled" : "") + ">" + esc(o) + "</button>";
          }).join("") + "</div>" +
          (picked != null ? '<div class="feedback ' + (picked === q.answer ? "good" : "bad") + '"><b class="big">' + (picked === q.answer ? "Richtig!" : "Not quite. The answer is: " + esc(q.options[q.answer])) + "</b>" + (q.explain ? "<span>" + esc(q.explain) + "</span>" : "") + "</div>" : "");
      }).join("");
      if (answered === qs.length) {
        html += '<div class="card center stack" style="gap:6px"><div class="done-big">' + right + " / " + qs.length + "</div><b style=\"font-size:19px\">" +
          (right === qs.length ? "Ausgezeichnet! Every answer right." : right >= qs.length / 2 ? "Gut gemacht! Well done." : "Good effort! Try listening once more.") + "</b></div>";
      } else if (done) {
        html += '<p class="soft center" style="margin:0">You scored ' + done.score + " / " + done.total + " on this one before.</p>";
      }
    }
    var others = eps.filter(function (e) { return e.id !== ep.id; }).slice(0, 7);
    if (others.length) {
      html += '<h2 style="margin-top:6px">Earlier news</h2>' + others.map(function (e) {
        var d = prog.listening && prog.listening[e.id];
        return '<button class="topic-row" data-act="listenEpisode" data-arg="' + esc(e.id) + '" type="button"><span class="check' + (d ? " done" : "") + '">' + (d ? "✓" : ICON.listen) + '</span><span class="grow">' + esc(niceDate(e.date)) + '<small class="soft" style="display:block;font-size:15px;font-weight:600">' + esc(e.headline || e.title) + "</small></span>" +
          (d ? '<span style="font-size:14px;color:var(--accent);font-weight:800">' + d.score + "/" + d.total + "</span>" : "") + "</button>";
      }).join("");
    }
    // Keep the same audio player when the screen redraws (answering a question, showing the text),
    // so the news keeps playing instead of starting again from the beginning.
    var oldAudio = app.querySelector("audio.news-audio");
    setScreen(html + "</div>", false);
    var newAudio = app.querySelector("audio.news-audio");
    if (oldAudio && newAudio && oldAudio.getAttribute("src") === newAudio.getAttribute("src")) newAudio.parentNode.replaceChild(oldAudio, newAudio);
  }
  actions.listenPick = function (arg) {
    var p = arg.split(":"), qi = +p[0], oi = +p[1];
    if (LS.picks[qi] != null) return;
    LS.picks[qi] = oi;
    var eps = LS.data.sources[LS.source].episodes, ep = eps.filter(function (e) { return e.id === LS.id; })[0];
    var qs = ep.questions;
    if (Object.keys(LS.picks).length === qs.length) {
      var right = qs.filter(function (q, i) { return LS.picks[i] === q.answer; }).length;
      prog.listening = prog.listening || {};
      prog.listening[ep.id] = { score: right, total: qs.length, date: todayStr() };
      var keys = Object.keys(prog.listening); if (keys.length > 120) keys.sort().slice(0, keys.length - 120).forEach(function (k) { delete prog.listening[k]; });
      markActiveToday(); saveProgress();
    }
    renderListening(true);
  };

  // ---------- progress ----------
  function renderProgress() {
    setScreen('<div class="loading">Loading…</div>', true);
    Promise.all(LEVELS.map(function (lv) { return lv === prog.level ? loadLevel(lv) : Promise.resolve(levelCache[lv] || null); })).then(function (all) {
      var lessons = Object.keys(prog.done).length;
      var known = Object.keys(prog.srs).filter(function (k) { return prog.srs[k].box >= 2; }).length;
      var html = '<div class="stack"><h1>Your progress</h1><div class="grid3">' +
        '<div class="stat"><b>' + lessons + '</b><span>lessons done</span></div>' +
        '<div class="stat"><b>' + known + '</b><span>words known</span></div>' +
        '<div class="stat"><b style="color:var(--amber)">' + streak() + '</b><span>day streak</span></div></div>';
      html += LEVELS.map(function (lv, i) {
        var topics = all[i];
        var done = Object.keys(prog.done).filter(function (id) { return id.indexOf(lv + "-") === 0; }).length;
        var total = topics ? topics.length : 150;
        if (lv === prog.level) {
          return '<div class="card selected stack" style="gap:6px"><div class="level-row"><span style="font-size:20px;font-weight:800">' + lv + " · " + LEVEL_NAMES[lv] + '</span><span style="font-size:15px;color:var(--accent);font-weight:800">You are here</span></div>' +
            '<div class="bar"><div style="width:' + (total ? Math.round(100 * done / total) : 0) + '%"></div></div><span class="soft" style="font-size:15px;font-weight:600">' + done + " of " + total + " topics done</span></div>";
        }
        return '<button class="card card-link" data-act="askLevel" data-arg="' + lv + '" type="button"><span class="grow" style="font-size:19px;font-weight:800">' + lv + " · " + LEVEL_NAMES[lv] + '</span><span class="soft" style="font-size:15px">' + (done ? done + " done" : "Switch") + "</span></button>";
      }).join("");
      html += '<div class="card row"><div class="grow"><div style="font-weight:800;font-size:18px">Speaking practice</div><div class="soft" style="font-size:15px">Adds a microphone button to new words so you can say them out loud.</div></div>' +
        '<button class="switch' + (prog.speaking ? " on" : "") + '" data-act="toggleSpeaking" aria-label="Speaking practice" aria-pressed="' + (prog.speaking ? "true" : "false") + '" type="button"><span></span></button></div>' +
        '<button class="btn btn-outline" data-act="placement" type="button">Take the placement test</button>' +
        '<button class="btn btn-outline" style="border-width:1px;border-color:var(--border);color:var(--soft)" data-act="signOut" type="button">Sign out (' + esc(user) + ")</button>" +
        '<p class="soft center" style="font-size:13px;margin:0">Version ' + esc(BUILD.slice(0, 7)) + (SCRIPT_URL ? " · progress is saved online" : " · progress is saved on this device") + "</p></div>";
      setScreen(html, true);
    });
  }
  actions.askLevel = function (lv) {
    if (window.confirm("Switch to level " + lv + "? Your progress in other levels is kept.")) { prog.level = lv; topicsLevel = lv; saveProgress(); route(); }
  };
  actions.toggleSpeaking = function () { prog.speaking = !prog.speaking; saveProgress(); renderProgress(); };

  // ---------- placement test ----------
  var P = null;
  function renderPlacementIntro() {
    setScreen('<div class="stack" style="padding-top:30px;gap:18px"><div class="logo">DE</div><h1 class="center">Willkommen, ' + esc(user) + '!</h1>' +
      '<div class="card explain"><p>A short test of 15 questions finds the right level for you to start at. It is fine to guess or skip.</p><p>The levels go from <b>A2</b> (elementary) up to <b>C2</b> (fluent).</p></div>' +
      '<button class="btn btn-primary" data-act="placement" type="button">Start the test</button>' +
      '<button class="btn btn-outline" data-act="skipPlacement" type="button">Skip and start at A2</button></div>', false);
  }
  actions.skipPlacement = function () { prog.placed = true; prog.level = "A2"; saveProgress(); tab = "today"; route(); };
  actions.placement = function () {
    loadPlacement().then(function (qs) {
      if (!qs.length) return actions.skipPlacement();
      P = { qs: qs, i: 0, right: {}, picked: null, opts: null };
      renderPlacement();
    });
  };
  function renderPlacement() {
    window.scrollTo(0, 0);
    var q = P.qs[P.i];
    P.opts = P.opts || shuffle(q.options.concat(["I don't know"]));
    var html = '<div class="stack"><div class="row"><button class="icon-btn" data-act="skipPlacement" aria-label="Stop the test" type="button">' + ICON.close + '</button><div class="grow bar"><div style="width:' + Math.round(100 * P.i / P.qs.length) + '%"></div></div></div>' +
      '<span class="soft" style="font-weight:700">Question ' + (P.i + 1) + " of " + P.qs.length + "</span>" +
      qBox("Choose the best answer", q.q, q.en) +
      '<div class="stack" style="gap:10px">' + P.opts.map(function (o) {
        return '<button class="option" type="button" data-act="placePick" data-arg="' + esc(o) + '">' + esc(o) + "</button>";
      }).join("") + "</div></div>";
    setScreen(html, false);
  }
  actions.placePick = function (o) {
    var q = P.qs[P.i];
    P.right[q.level] = (P.right[q.level] || 0) + (o === q.answer ? 1 : 0);
    P.i++; P.opts = null;
    if (P.i < P.qs.length) return renderPlacement();
    // Start at the highest level where at least 2 of 3 were right, with every level below it passed too.
    var level = "A2";
    for (var i = 0; i < LEVELS.length; i++) { if ((P.right[LEVELS[i]] || 0) >= 2) level = LEVELS[Math.min(i + 1, LEVELS.length - 1)]; else break; }
    prog.placed = true; prog.level = level; saveProgress();
    setScreen('<div class="stack center" style="padding-top:40px;gap:18px"><span class="pill" style="align-self:center">Test finished</span>' +
      '<div class="done-big">' + level + "</div><h1>We suggest you start at " + level + " · " + LEVEL_NAMES[level] + ".</h1>" +
      '<p class="soft" style="margin:0">You can change level any time on the Progress tab.</p>' +
      '<button class="btn btn-primary" data-act="tab" data-arg="today" type="button">Go to today\'s lesson</button></div>', false);
  };

  // ---------- self-updating (service worker) ----------
  var waitingWorker = null;
  function showUpdate(w) { waitingWorker = w; document.getElementById("update-bar").classList.remove("hidden"); }
  document.getElementById("update-btn").addEventListener("click", function () {
    if (waitingWorker) waitingWorker.postMessage({ type: "skipWaiting" }); else location.reload();
  });
  if ("serviceWorker" in navigator) {
    var reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (!reloading) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener("statechange", function () {
          if (w.state === "installed" && navigator.serviceWorker.controller) showUpdate(w);
        });
      });
      var check = function () { reg.update().catch(function () {}); };
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(function () {});
  }

  // ---------- start ----------
  var saved = lsGet("gp_current_user", null);
  if (saved) { user = saved; prog = loadProgress(saved); }
  route();
  if (user && SCRIPT_URL) {
    pullProgress(user).then(function (remote) {
      if (remote && remote.updated > (prog.updated || 0)) { prog = remote; saveProgress(true); route(); }
    });
  }
})();
