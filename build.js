// Bundles index.html + css + js into ONE self-contained file, dist/webSynth.html, and minifies it.
// Don't edit the output by hand; edit the sources and run this again.
//
//   node build.js            minified (JavaScript through terser if it is installed: npm install)
//   node build.js --no-min   readable, nothing minified
//
// Works with no dependencies at all: without terser the JavaScript is simply left as it is.
const fs = require("fs"), path = require("path");
const read = p => fs.readFileSync(path.join(__dirname, p), "utf8");

let terser = null;
try { terser = require("terser"); } catch (e) { /* optional */ }
const minify = !process.argv.includes("--no-min");

// Conservative: drop comments and indentation, never touch anything inside a line.
const minCss  = s => s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map(l => l.trim()).filter(Boolean).join(" ");
const minHtml = s => s.replace(/<!--[\s\S]*?-->/g, "").split("\n").map(l => l.trim()).filter(Boolean).join("\n");

(async () => {
  let html = read("index.html");
  if (minify) html = minHtml(html);

  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g,
    (m, href) => "<style>\n" + (minify ? minCss(read(href)) : read(href)) + "\n</style>");

  // scripts, in the order index.html lists them (the order matters)
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  const code = {};
  let before = 0, after = 0;
  for (const src of srcs) {
    let js = read(src);
    before += js.length;
    if (minify && terser) {
      const r = await terser.minify(js, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
      js = r.code;
    }
    after += js.length;
    code[src] = js.replace(/<\/script/gi, "<\\/script");
  }
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => "<script>\n" + code[src] + "\n</script>");

  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "dist", "webSynth.html"), html);
  const kb = n => Math.round(n / 1024) + " KB";
  console.log("wrote dist/webSynth.html (" + kb(html.length) + ")" +
    (minify ? (terser ? ", JavaScript " + kb(before) + " -> " + kb(after) : ", JavaScript not minified (run `npm install` to add terser)") : ", not minified"));
})();
