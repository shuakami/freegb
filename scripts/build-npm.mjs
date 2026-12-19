#!/usr/bin/env node
// Generates the per-platform npm packages from prebuilt binaries.
//
// Usage: node scripts/build-npm.mjs <binaries-dir>
//   <binaries-dir> must contain one subdirectory per npm platform id
//   (win32-x64, linux-x64, darwin-arm64, ...), each with the compiled
//   nogb[.exe] binary inside (as produced by the release workflow).
//
// Output: npm/nogb-<platform>-<arch>/ packages ready for `npm publish`.
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const binDir = process.argv[2];
if (!binDir) {
  console.error("usage: node scripts/build-npm.mjs <binaries-dir>");
  process.exit(1);
}

const mainPkg = JSON.parse(
  fs.readFileSync(path.join(root, "npm/nogb/package.json"), "utf8")
);
const version = mainPkg.version;
const generated = [];

for (const platformId of fs.readdirSync(binDir)) {
  const [os, cpu] = platformId.split("-");
  const exe = os === "win32" ? "nogb.exe" : "nogb";
  const src = path.join(binDir, platformId, exe);
  if (!fs.existsSync(src)) {
    console.error(`skip ${platformId}: ${src} not found`);
    continue;
  }
  const pkgDir = path.join(root, `npm/nogb-${platformId}`);
  fs.mkdirSync(path.join(pkgDir, "bin"), { recursive: true });
  fs.copyFileSync(src, path.join(pkgDir, "bin", exe));
  if (os !== "win32") fs.chmodSync(path.join(pkgDir, "bin", exe), 0o755);
  fs.writeFileSync(
    path.join(pkgDir, "package.json"),
    JSON.stringify(
      {
        name: `@cialloagent/nogb-${platformId}`,
        version,
        description: `nogb prebuilt binary for ${platformId}`,
        license: "MIT",
        repository: mainPkg.repository,
        os: [os],
        cpu: [cpu],
      },
      null,
      2
    ) + "\n"
  );
  console.log(`generated npm/nogb-${platformId}`);
  generated.push(platformId);
}

// Point the main package's optionalDependencies at the packages actually generated.
mainPkg.optionalDependencies = Object.fromEntries(
  generated.sort().map((p) => [`@cialloagent/nogb-${p}`, version])
);
fs.writeFileSync(
  path.join(root, "npm/nogb/package.json"),
  JSON.stringify(mainPkg, null, 2) + "\n"
);
