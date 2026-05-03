import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { discoverFiles } from "./discovery.js";

test("discoverFiles respects include, ignore, lock, generated, and secret filters", async () => {
  const root = await makeTempProject();
  await write(root, "README.md", "# Demo\n");
  await write(root, "src/index.ts", "console.log('ok');\n");
  await write(root, "src/keep.test.ts", "assert(true);\n");
  await write(root, "ignored/skip.ts", "console.log('skip');\n");
  await write(root, "node_modules/pkg/index.js", "module.exports = {};\n");
  await write(root, "package-lock.json", "{}\n");
  await write(root, ".env", "SECRET=leak\n");
  await write(root, ".env.example", "API_TOKEN=\n");

  const files = await discoverFiles(root, {
    includePatterns: ["src/**", "README.md", ".env.example"],
    ignorePatterns: ["ignored"]
  });
  const paths = files.map((file) => file.relativePath);

  assert.deepEqual(paths, [".env.example", "README.md", "src/index.ts", "src/keep.test.ts"]);
  assert.equal(files.find((file) => file.relativePath === ".env.example")?.kind, "environment");
  assert.equal(paths.includes(".env"), false);
  assert.equal(paths.includes("package-lock.json"), false);
});

async function makeTempProject(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "reverse-prompt-"));
}

async function write(root: string, relativePath: string, content: string): Promise<void> {
  const absolutePath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, content, "utf8");
}
