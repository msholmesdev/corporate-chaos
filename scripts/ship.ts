// The game for people: zips in out/ship, named as the Clanker games page and launcher read them.
//
//   node scripts/ship.ts web                 corporate-chaos-web.zip, the built client, index.html at its top
//   node scripts/ship.ts desktop             corporate-chaos-OS-ARCH.zip, the Tauri program alone
//   node scripts/ship.ts                     both
//   node scripts/ship.ts release --tag v0.1  release.json: the tag and each zip's SHA-256 (--dir, default out/ship)
//
// --local builds against the module on a local server instead of client/.env.production's.
//
// The names are a contract with the launcher (clanker-engine, crates/launcher): it installs
// NAME-OS-ARCH.zip and starts the program NAME or NAME.exe inside it, and the page unpacks NAME-web.zip.
// OS and ARCH are Rust's own names for them, `std::env::consts`.

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/** The zips' prefix, and the desktop program's name (client/src-tauri/Cargo.toml and tauri.conf.json). */
const NAME = "corporate-chaos";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "out", "ship");

const OS = ({ win32: "windows", linux: "linux", darwin: "macos" } as Record<string, string>)[process.platform];
const ARCH = ({ x64: "x86_64", arm64: "aarch64" } as Record<string, string>)[process.arch];

function fail(why: string): never {
  console.error(why);
  process.exit(2);
}

function run(command: string, env: Record<string, string>): void {
  console.log(`> ${command}`);
  execSync(command, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });
}

/** Every file under `dir`, as paths relative to it with `/`. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((path) => statSync(join(dir, path)).isFile())
    .map((path) => relative(dir, join(dir, path)).replaceAll("\\", "/"))
    .sort();
}

/** Writes `out/ship/NAME` holding `entries`, each a path in the zip and its file; `program` is marked executable. */
async function zip(name: string, entries: [string, string][], program?: string): Promise<void> {
  const { zipSync } = await import("fflate");
  const files: Record<string, [Uint8Array, { os: number; attrs: number }]> = {};
  for (const [path, file] of entries) {
    // Unix modes, so the launcher can mark the program executable on Linux.
    const mode = path === program ? 0o100755 : 0o100644;
    files[path] = [readFileSync(file), { os: 3, attrs: (mode << 16) >>> 0 }];
  }
  mkdirSync(OUT, { recursive: true });
  const bytes = zipSync(files, { level: 9 });
  writeFileSync(join(OUT, name), bytes);
  console.log(`${name}  ${(bytes.length / 1024 / 1024).toFixed(2)} MB  ${entries.length} files`);
}

async function web(env: Record<string, string>): Promise<void> {
  run("npm run build -w client", env);
  const dist = join(ROOT, "client", "dist");
  const paths = filesUnder(dist);
  if (!paths.includes("index.html")) fail("client/dist has no index.html");
  await zip(
    `${NAME}-web.zip`,
    paths.map((path) => [path, join(dist, path)]),
  );
}

async function desktop(env: Record<string, string>): Promise<void> {
  if (!OS || !ARCH) fail(`No name for ${process.platform} ${process.arch}`);
  run("npm run desktop -w client", env);
  const program = OS === "windows" ? `${NAME}.exe` : NAME;
  const built = join(ROOT, "client", "src-tauri", "target", "release", program);
  await zip(`${NAME}-${OS}-${ARCH}.zip`, [[program, built]], program);
}

/** release.json, which the launcher and the page read at releases/latest/download/release.json. */
function release(tag: string, dir: string): void {
  const zips = readdirSync(dir)
    .filter((file) => file.endsWith(".zip"))
    .sort();
  if (zips.length === 0) fail(`${dir} has no zip`);
  const files = zips.map((name) => ({
    name,
    sha256: createHash("sha256")
      .update(readFileSync(join(dir, name)))
      .digest("hex"),
  }));
  const text = `${JSON.stringify({ tag, files }, null, 2)}\n`;
  writeFileSync(join(dir, "release.json"), text);
  process.stdout.write(text);
}

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const at = args.indexOf(name);
  return at < 0 ? undefined : (args[at + 1] ?? fail(`${name} needs a value`));
};
const what = args[0]?.startsWith("--") ? undefined : args[0];
const env: Record<string, string> = args.includes("--local")
  ? { VITE_SPACETIMEDB_URI: "ws://localhost:3000", VITE_SPACETIMEDB_DB: NAME }
  : {};

if (what === "release") {
  release(flag("--tag") ?? fail("release needs --tag TAG"), resolve(flag("--dir") ?? OUT));
} else if (what === "web") {
  await web(env);
} else if (what === "desktop") {
  await desktop(env);
} else if (what === undefined) {
  await web(env);
  await desktop(env);
} else {
  fail(`Unknown: ${what}. One of web, desktop, release, or nothing for web and desktop.`);
}
