import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync,
  symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./scripts/install-skill.mjs", import.meta.url));
const skill = new URL("./skills/wikiru-reader/SKILL.md", import.meta.url);

function sandbox(t) {
  const home = mkdtempSync(join(tmpdir(), "wikiru home "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.CLAUDE_CONFIG_DIR;
  delete env.CODEX_HOME;
  function run(...args) {
    const result = spawnSync(process.execPath, [script, ...args], {
      env, cwd: home, encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.notEqual(result.status, null);
    return result;
  }
  return { home, env, run };
}

for (const [flag, root] of [["--codex", ".agents"], ["--claude", ".claude"]]) {
  test(`${flag} installs from any cwd, is idempotent and preserves the source`, (t) => {
    const { home, run } = sandbox(t);
    const dest = join(home, root, "skills", "wikiru-reader");
    const expected = readFileSync(skill, "utf8");
    assert.match(expected, /^---\r?\nname: wikiru-reader\r?\ndescription: .*wikiru\.jp/);
    for (let i = 0; i < 2; i++) {
      const result = run(flag);
      assert.equal(result.status, 0, result.stderr);
      if (!lstatSync(dest).isSymbolicLink()) {
        assert.match(result.stdout, /[Cc]opied/);
        if (!i) assert.match(result.stderr, /Cannot link/);
      }
      assert.equal(readFileSync(join(dest, "SKILL.md"), "utf8"), expected);
    }
    assert.equal(run(flag, "--remove").status, 0);
    assert.equal(lstatSync(dest, { throwIfNoEntry: false }), undefined);
    assert.equal(run(flag, "--remove").status, 0);
    assert.equal(readFileSync(skill, "utf8"), expected);
  });
}

for (const [flag, config, defaultRoot] of [
  ["--codex", "CODEX_HOME", ".agents"],
  ["--claude", "CLAUDE_CONFIG_DIR", ".claude"],
]) {
  test(`install and remove a copy under ${config}`, (t) => {
    const { home, env, run } = sandbox(t);
    env[config] = join(home, "custom");
    const dest = join(env[config], "skills", "wikiru-reader");
    const file = join(dest, "SKILL.md");
    const result = run(flag, "--copy");
    assert.equal(result.status, 0, result.stderr);
    assert.ok(lstatSync(dest).isDirectory());
    assert.deepEqual(readFileSync(file), readFileSync(skill));
    assert.equal(run(flag, "--copy").status, 0);
    assert.equal(run(flag, "--remove").status, 0);
    assert.equal(existsSync(dest), false);
    assert.equal(existsSync(join(home, defaultRoot)), false);
  });
}

test("preserve local changes and unrelated skills on install or removal", (t) => {
  const { home, run } = sandbox(t);
  const dest = join(home, ".agents", "skills", "wikiru-reader");
  const file = join(dest, "SKILL.md");
  assert.equal(run("--codex", "--copy").status, 0);
  writeFileSync(file, "user content");
  for (const args of [[], ["--copy"], ["--remove"]]) {
    assert.equal(run("--codex", ...args).status, 1);
    assert.equal(readFileSync(file, "utf8"), "user content");
  }
  unlinkSync(join(dest, ".wikiru-reader.sha256"));
  writeFileSync(file, readFileSync(skill));
  assert.equal(run("--codex", "--remove").status, 1);
  assert.deepEqual(readFileSync(file), readFileSync(skill));
});

test("refuse to replace or remove links to another checkout", (t) => {
  const { home, run } = sandbox(t);
  const dest = join(home, ".agents", "skills", "wikiru-reader");
  const other = join(home, "other");
  mkdirSync(other);
  mkdirSync(join(home, ".agents", "skills"), { recursive: true });
  try {
    symlinkSync(other, dest, process.platform === "win32" ? "junction" : "dir");
  } catch (error) {
    if (["EACCES", "EPERM"].includes(error.code))
      return t.skip("OS does not permit links");
    throw error;
  }
  for (const args of [[], ["--copy"], ["--remove"]]) {
    assert.equal(run("--codex", ...args).status, 1);
    assert.ok(lstatSync(dest).isSymbolicLink());
  }
});

test("reject invalid options before writing anything", (t) => {
  const { home, run } = sandbox(t);
  assert.equal(run().status, 1);
  assert.equal(run("--codex", "--force").status, 1);
  assert.equal(existsSync(join(home, ".agents")), false);
});
