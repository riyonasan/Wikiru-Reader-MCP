import { createHash } from "node:crypto";
import {
  lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmdirSync,
  symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../skills/wikiru-reader", import.meta.url));
const marker = ".wikiru-reader.sha256";
const digest = (content) => createHash("sha256").update(content).digest("hex");

function install(dest, copy) {
  const content = readFileSync(join(source, "SKILL.md"));
  mkdirSync(dirname(dest), { recursive: true });
  if (!copy) {
    try {
      symlinkSync(source, dest, process.platform === "win32" ? "junction" : "dir");
      console.log(`Linked: ${dest} -> ${source}`);
      return;
    } catch (error) {
      if (!["EPERM", "EACCES", "ENOSYS", "ENOTSUP", "EOPNOTSUPP"].includes(error.code))
        throw error;
      console.warn(`Cannot link (${error.code}). Installing a copy instead.`);
    }
  }
  // Both directory and files must be new. Never merge into an existing skill.
  mkdirSync(dest);
  try {
    writeFileSync(join(dest, "SKILL.md"), content, { flag: "wx" });
    writeFileSync(join(dest, marker), digest(content), { flag: "wx" });
  } catch (error) {
    throw new Error(`Copy incomplete. Inspect ${dest} before retrying. ${error.message}`);
  }
  console.log(`Copied: ${dest}. To update, use --remove and install again.`);
}

function main([client, action, ...extra]) {
  if (
    !["--codex", "--claude"].includes(client) ||
    ![undefined, "--remove", "--copy"].includes(action) ||
    extra.length
  ) {
    throw new Error("Usage: npm run install-skill -- (--codex | --claude) [--copy | --remove]");
  }
  const root = client === "--codex"
    ? process.env.CODEX_HOME || join(homedir(), ".agents")
    : process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  const dest = resolve(root, "skills", "wikiru-reader");
  const existing = lstatSync(dest, { throwIfNoEntry: false });
  const remove = action === "--remove";
  if (!existing) {
    if (remove) console.log(`Not installed: ${dest}`);
    else install(dest, action === "--copy");
    return;
  }

  if (existing.isSymbolicLink() && resolve(dirname(dest), readlinkSync(dest)) === source) {
    if (remove) unlinkSync(dest);
    console.log(`${remove ? "Unlinked" : "Already linked"}: ${dest}`);
    return;
  }

  // Remove only an unmodified copy managed by this installer, never a user directory.
  const file = join(dest, "SKILL.md");
  const stamp = join(dest, marker);
  if (
    existing.isDirectory() &&
    readdirSync(dest).length === 2 &&
    lstatSync(file, { throwIfNoEntry: false })?.isFile() &&
    lstatSync(stamp, { throwIfNoEntry: false })?.isFile() &&
    readFileSync(stamp, "utf8") === digest(readFileSync(file))
  ) {
    if (remove) {
      unlinkSync(file);
      unlinkSync(stamp);
      rmdirSync(dest);
      console.log(`Removed copy: ${dest}`);
    } else if (readFileSync(file).equals(readFileSync(join(source, "SKILL.md")))) {
      console.log(`Already copied: ${dest}`);
    } else {
      throw new Error(`Outdated copy: ${dest}. Use --remove and install again.`);
    }
    return;
  }
  throw new Error(`Unrecognized or modified skill at ${dest}. Left unchanged.`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
