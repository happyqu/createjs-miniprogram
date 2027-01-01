const { gzipSync } = require("node:zlib");
const { readFileSync, readdirSync } = require("node:fs");

const enforce = process.argv.includes("--check");
const limits = {
  // Measured mini-program bundles with a small regression allowance.
  "index.js": 119000,
  "index.mjs": 119000,
  "lite.js": 96000,
  "lite.mjs": 96000,
  "lite-animation.js": 31000,
  "lite-animation.mjs": 31000,
  "lite-filters.js": 12500,
  "lite-filters.mjs": 12500,
  "tweenjs.js": 24500,
  "tweenjs.mjs": 24500,
};

const rows = readdirSync("dist")
  .filter((name) => /\.(?:m?js)$/.test(name))
  .sort()
  .map((name) => {
    const source = readFileSync(`dist/${name}`);
    return { name, bytes: source.length, gzip: gzipSync(source).length };
  });

console.log("\nBundle size report");
console.table(rows);

if (enforce) {
  const failures = rows.filter(({ name, bytes }) => limits[name] && bytes > limits[name]);
  if (failures.length) {
    for (const { name, bytes } of failures) {
      console.error(`${name}: ${bytes} bytes exceeds ${limits[name]} byte limit`);
    }
    process.exitCode = 1;
  }
}
