import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { parseArgs } from "./cli.js";

test("parseArgs accepts handoff mode", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "reverse-prompt-"));
  const options = await parseArgs([root, "--mode", "handoff", "--language", "zh-CN", "--output", "handoff.md"]);

  assert.equal(options.targetPath, root);
  assert.equal(options.mode, "handoff");
  assert.equal(options.language, "zh-CN");
  assert.equal(options.outputPath, "handoff.md");
});

test("parseArgs accepts zh language alias", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "reverse-prompt-"));
  const options = await parseArgs([root, "--lang", "zh"]);

  assert.equal(options.language, "zh-CN");
});

test("parseArgs rejects unsupported modes", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "reverse-prompt-"));

  await assert.rejects(
    () => parseArgs([root, "--mode", "unknown"]),
    /expected rebuild, explain, or handoff/
  );
});
