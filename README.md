# German Practice

A simple, installable German learning app (PWA) for English speakers: a daily lesson, 150 topics per level (A2 to C2), idioms, spaced-repetition word review, a placement test, streaks and German speech in the browser. The look matches the Willmetts English app.

## How it fits together

- `public/` is the app itself: plain HTML, CSS and JavaScript, no framework.
- Lesson content lives in a **Google Sheet** (tabs: Topics, Words, Exercises, Idioms, Placement, Progress). The small script in `apps-script/Code.gs` serves the sheet to the app and saves each person's progress in the Progress tab.
- `public/content/*.json` is a built-in copy of the lessons, used until the sheet script is connected and as an offline backup.
- `content-src/` holds the lesson sources. `node scripts/compile-content.js` turns them into `public/content/` and `sheet-export/` (rows for the sheet).
- Sign-in is by **user name** (for example "Dad"). Each user name has its own progress.

## Updates

Vercel runs `node scripts/build.js` on every push. It stamps a new version into the app, so installed copies show **"A new version is ready · Update now"**. Nobody needs to reinstall.

## Connect the Google Sheet (once)

1. Open the lesson Sheet, then **Extensions > Apps Script**.
2. Replace everything in `Code.gs` with `apps-script/Code.gs` from this repo and save.
3. **Deploy > New deployment**, type **Web app**, Execute as **Me**, Who has access **Anyone**. Approve the permissions.
4. Copy the URL ending in `/exec` into `public/config.js` (`SCRIPT_URL`) and push.
5. Reload the Sheet and use **German Practice > Import new lessons from the app** to copy the lessons in. Run it again whenever new lessons are added; it only adds topics that aren't in the Sheet yet.

## Run locally

`npm start` (builds into `dist/` and serves it).
