const { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { parseTarget, createManifest } = require("./manifest-utils");

const root = path.resolve(__dirname, "..");
const target = parseTarget(process.argv);
const manifest = JSON.parse(readFileSync(path.join(root, "manifest.json"), "utf8"));

const entries = [
  "chat.html",
  "styles.css",
  "background.js",
  "popup.js",
  "src",
  "assets"
];

const targets = target === "all" ? ["chrome", "firefox"] : [target];

for (const browserTarget of targets) {
  const outDir = path.join(root, "dist", browserTarget === "chrome" ? "lemon-cha" : "lemon-cha-firefox");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  for (const entry of entries) {
    const from = path.join(root, entry);
    const to = path.join(outDir, entry);
    const stats = statSync(from);
    cpSync(from, to, {
      recursive: stats.isDirectory(),
      filter: (source) => path.basename(source) !== ".DS_Store"
        && source !== path.join(root, "assets", "icons-v2")
    });
  }

  writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify(createManifest(manifest, browserTarget), null, 2)}\n`
  );

  console.log(`built ${browserTarget} extension at ${path.relative(root, outDir)}`);
}
