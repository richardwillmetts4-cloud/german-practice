// Copies public/ to dist/ and stamps the build version so installed apps notice updates.
// Vercel runs this automatically (see vercel.json). Locally: node scripts/build.js
// The version is a fingerprint of the app's files, leaving out public/listening/, so the daily
// listening update does not make the app ask "A new version is ready" every morning.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const src = path.join(__dirname, "..", "public");
const out = path.join(__dirname, "..", "dist");
const hash = crypto.createHash("sha256");
(function walk(dir) {
  for (const name of fs.readdirSync(dir).sort()) {
    const a = path.join(dir, name), rel = path.relative(src, a);
    if (rel === "listening") continue;
    if (fs.statSync(a).isDirectory()) walk(a);
    else hash.update(rel + "\0").update(fs.readFileSync(a));
  }
})(src);
const build = hash.digest("hex").slice(0, 12);
fs.rmSync(out, { recursive: true, force: true });
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const a = path.join(from, name), b = path.join(to, name);
    if (fs.statSync(a).isDirectory()) copy(a, b);
    else if (/\.(html|js|css)$/.test(name)) fs.writeFileSync(b, fs.readFileSync(a, "utf8").split("__BUILD__").join(build));
    else fs.copyFileSync(a, b);
  }
})(src, out);
console.log("Built version " + build);
