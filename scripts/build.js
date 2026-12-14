// Copies public/ to dist/ and stamps the build version so installed apps notice updates.
// Vercel runs this automatically (see vercel.json). Locally: node scripts/build.js
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "public");
const out = path.join(__dirname, "..", "dist");
const build = (process.env.VERCEL_GIT_COMMIT_SHA || "dev").slice(0, 12) + "-" + Date.now().toString(36);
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
