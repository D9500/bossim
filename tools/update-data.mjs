#!/usr/bin/env node
// The update routine. Looks for a newer dump of the game's client files than
// the one data/atlas.json was built from, and when there is one, rebuilds the
// atlas from it. Run by .github/workflows/update-data.yml every hour, and by
// hand:
//
//   node tools/update-data.mjs                  check, and rebuild if the game was updated
//   node tools/update-data.mjs --force          rebuild from the newest dump anyway
//   node tools/update-data.mjs --dump <folder> [--version <name>]   build from a dump already on disk
//   node tools/update-data.mjs --no-art         skip matching monster pictures
//
// Exit code 0 in every "nothing to do" case; the atlas file changes only when
// there is something new, so "did the file change" is the signal to commit.
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAtlas, check, matchArt, readDump, stringify } from "./atlas.mjs";

const REPO = "jaydieudigne-cmyk/maplestory-wz-dumps";
const SERVER = "classic";
const ART_LIST = "https://maplestory.io/api/GMS/83/mob";
const ART_ICON = (id) => `https://maplestory.io/api/GMS/83/mob/${id}/icon`;
const AGENT = "screen-vision-data-update";
const ROOT = fileURLToPath(new URL("..", import.meta.url));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const OUT = value("--out") ?? join(ROOT, "data", "atlas.json");

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function get(url, { json = true, token = null } = {}) {
  const headers = { "user-agent": AGENT, ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return json ? res.json() : new Uint8Array(await res.arrayBuffer());
}

/** The newest dump folder of the server, e.g. "1.1.0.0-20261217" (the date at the end decides). */
async function newestDump() {
  const list = await get(`https://api.github.com/repos/${REPO}/contents/${SERVER}`, { token: process.env.GITHUB_TOKEN });
  const names = list.filter((e) => e.type === "dir" && /^[\w.]+-\d{8}$/.test(e.name)).map((e) => e.name);
  return names.sort((a, b) => a.slice(-8).localeCompare(b.slice(-8))).pop() ?? null;
}

/** Fetches only the folders the atlas is made of (a few tens of MB instead of the whole repository). */
function fetchDump(version, into) {
  const git = (cwd, ...cmd) => execFileSync("git", cmd, { cwd, stdio: ["ignore", "pipe", "inherit"] }).toString().trim();
  git(into, "clone", "--quiet", "--depth", "1", "--filter=blob:none", "--sparse", `https://github.com/${REPO}.git`, "repo");
  const repo = join(into, "repo");
  const base = `${SERVER}/${version}`;
  git(repo, "sparse-checkout", "set", "--cone", `${base}/Map/Map`, `${base}/Mob`, `${base}/String`);
  return { dir: join(repo, SERVER, version), commit: git(repo, "rev-parse", "--short", "HEAD") };
}

/** Width and height of a PNG picture, read from its first bytes. */
const pngSize = (bytes) => (bytes.length >= 24 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  ? { w: new DataView(bytes.buffer, bytes.byteOffset).getUint32(16), h: new DataView(bytes.buffer, bytes.byteOffset).getUint32(20) }
  : null);

async function pictures(dump, mobs, previous) {
  const known = Object.fromEntries(Object.entries(previous?.mobs ?? {}).filter(([, m]) => m.art).map(([id, m]) => [id, { name: m.name, art: m.art }]));
  if (flag("--no-art")) return Object.fromEntries(Object.entries(known).map(([id, k]) => [id, k.art]));
  try {
    const list = await get(ART_LIST);
    let asked = 0;
    const art = await matchArt(dump, mobs, {
      list, known,
      size: async (id) => { asked += 1; await sleep(150); return pngSize(await get(ART_ICON(id), { json: false })); },
    });
    console.log(`pictures: ${Object.keys(art).length} of ${Object.keys(mobs).length} monsters matched (${asked} pictures looked at)`);
    return art;
  } catch (err) {
    // Pictures are a nicety: the data update must not fail with the picture service.
    console.log(`pictures: skipped (${err.message}); keeping the ${Object.keys(known).length} known ones`);
    return Object.fromEntries(Object.entries(known).map(([id, k]) => [id, k.art]));
  }
}

async function main() {
  const previous = await readFile(OUT, "utf8").then(JSON.parse).catch(() => null);
  let dir = value("--dump");
  let version = value("--version") ?? (dir ? basename(dir) : null);
  let source = REPO;
  let temp = null;

  if (!dir) {
    version = await newestDump();
    if (!version) throw new Error("no dump folders found");
    console.log(`newest dump: ${version}; atlas: ${previous?.version ?? "none"}`);
    if (previous?.version === version && !flag("--force")) return report({ changed: false, version });
    temp = await mkdtemp(join(tmpdir(), "screen-vision-dump-"));
    const fetched = fetchDump(version, temp);
    dir = fetched.dir;
    source = `${REPO}@${fetched.commit}`;
  }

  try {
    const dump = await readDump(dir);
    const draft = buildAtlas(dump, { version, previous });
    const art = await pictures(dump, draft.mobs, previous);
    const atlas = check(buildAtlas(dump, { version, source, previous, art }));
    await mkdir(dirname(OUT), { recursive: true });
    await writeFile(OUT, stringify(atlas));
    const c = atlas.changes;
    console.log(`atlas: ${atlas.maps.length} maps, ${Object.keys(atlas.mobs).length} monsters, version ${version}`);
    if (c) console.log(`since ${c.from}: ${c.newMaps.length} new maps, ${c.removedMaps.length} removed, ${c.renamedMaps.length} renamed, ${c.changedSpawns.length} with changed monsters, ${c.newMobs.length} new monsters`);
    await report({ changed: true, version, atlas });
  } finally {
    if (temp) await rm(temp, { recursive: true, force: true });
  }
}

/** Tells the workflow what happened (step outputs and the run's summary page). */
async function report({ changed, version, atlas = null }) {
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nversion=${version}\n`);
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const c = atlas?.changes;
  const lines = changed
    ? [`### Game data updated to \`${version}\``, "", `${atlas.maps.length} maps, ${Object.keys(atlas.mobs).length} monsters.`,
      ...(c ? ["", `Since \`${c.from}\`:`, ...c.newMaps.map((m) => `- new map: ${m.street} · ${m.name} (\`${m.id}\`)`), `- maps with changed monsters: ${c.changedSpawns.length}`, `- new monsters: ${c.newMobs.map((m) => m.name).join(", ") || "none"}`] : [])]
    : [`Game data is up to date (\`${version}\`).`];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
