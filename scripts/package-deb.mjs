import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { fileHashes } from "./pilot-files.mjs";

async function stagePilot(input, destination) {
  const manifestContent = await readFile(join(input, "manifest.json"), "utf8");
  const manifest = JSON.parse(manifestContent);
  if (
    manifest?.schemaVersion !== 1 ||
    manifest.platform !== "linux" ||
    manifest.architecture !== "x64" ||
    manifest.verification?.packagedHttpWorkflow !== "passed"
  ) {
    throw new Error("The Debian package requires a verified Linux amd64 pilot build.");
  }

  const payload = ["rustsurvey-server", "web", "examples"];
  const expectedHashes = Object.fromEntries(
    Object.entries(manifest.files).filter(([name]) => payload.includes(name.split("/")[0])),
  );
  await mkdir(destination);
  for (const name of payload) {
    await cp(join(input, name), join(destination, name), { recursive: true });
  }
  if (!isDeepStrictEqual(await fileHashes(destination), expectedHashes)) {
    throw new Error("The pilot files do not match their manifest.");
  }
  await writeFile(join(destination, "manifest.json"), manifestContent);
}

async function buildDeb(sourceDirectory) {
  const build = spawn("dpkg-buildpackage", ["--build=binary", "--no-sign", "--host-arch=amd64"], {
    cwd: sourceDirectory,
    stdio: "inherit",
  });
  const [code, signal] = await once(build, "close");
  if (code !== 0) throw new Error(`dpkg-buildpackage failed (${signal ?? code}).`);
}

if (process.argv.length !== 3 || process.platform !== "linux" || process.arch !== "x64") {
  throw new Error("On Linux amd64, run npm run package:deb -- /path/to/verified-pilot/.");
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packages = join(root, "dist");
await mkdir(packages, { recursive: true });
const staging = await mkdtemp(join(packages, ".rustsurvey-deb-"));
try {
  const source = join(staging, "rustsurvey");
  await mkdir(source);
  await stagePilot(resolve(process.argv[2]), join(source, "pilot"));
  await cp(join(root, "packaging/debian"), join(source, "debian"), { recursive: true });
  await mkdir(join(source, "docs"));
  await copyFile(join(root, "docs/pilot.md"), join(source, "docs/pilot.md"));

  await buildDeb(source);
  const [deb, ...otherPackages] = (await readdir(staging)).filter((name) => name.endsWith(".deb"));
  if (deb === undefined || otherPackages.length !== 0)
    throw new Error("Expected one Debian package.");

  const delivery = join(packages, deb);
  await rename(join(staging, deb), delivery);
  console.log(`Debian package ready: ${delivery}`);
} finally {
  await rm(staging, { recursive: true, force: true });
}
