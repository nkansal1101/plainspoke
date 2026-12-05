// npm run release: build ke baad dist ko "plainspoke/" folder mein lapet ke plainspoke.zip banata hai.
// Naam har version mein same, taaki ye link hamesha naye release ki zip de:
// https://github.com/nkansal1101/plainspoke/releases/latest/download/plainspoke.zip
// (GitHub ka "Source code (zip)" extension nahi hai.) Version zip ke andar manifest.json mein hai.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8"));
const zipName = "plainspoke.zip";
const zipPath = join(root, zipName);

// Suraksha: dist mein koi private key ya env file na ho
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const bad = walk(dist).filter((f) => /\.(pem|key)$|\.env/i.test(f));
if (bad.length) throw new Error(`Refusing to zip private files: ${bad.join(", ")}`);

const stage = mkdtempSync(join(tmpdir(), "plainspoke-"));
cpSync(dist, join(stage, "plainspoke"), { recursive: true });
if (existsSync(zipPath)) rmSync(zipPath);
execFileSync("zip", ["-rq", "-X", zipPath, "plainspoke"], { cwd: stage });
rmSync(stage, { recursive: true, force: true });

const list = execFileSync("unzip", ["-l", zipPath], { encoding: "utf8" });
if (!list.includes("plainspoke/manifest.json")) throw new Error("manifest.json missing from the zip");
const mb = (statSync(zipPath).size / 1024 / 1024).toFixed(1);
console.log(`✓ ${zipName} v${manifest.version} (${mb} MB) -> attach it to the GitHub release v${manifest.version}`);
