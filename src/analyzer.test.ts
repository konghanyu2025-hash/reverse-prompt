import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { analyzeProject } from "./analyzer.js";
import { discoverFiles } from "./discovery.js";
import { renderMarkdown } from "./renderer.js";

test("analyzes a Node CLI project and renders a reconstruction prompt", async () => {
  const root = await makeTempProject();
  await write(
    root,
    "package.json",
    JSON.stringify(
      {
        name: "demo-cli",
        description: "A CLI that greets users.",
        type: "module",
        packageManager: "npm@11.9.0",
        bin: {
          "demo-cli": "./dist/cli.js"
        },
        scripts: {
          build: "tsc -p tsconfig.json",
          test: "node --test dist"
        },
        dependencies: {
          zod: "^3.25.0"
        },
        devDependencies: {
          typescript: "^5.9.0"
        }
      },
      null,
      2
    )
  );
  await write(root, "README.md", "# Demo CLI\n\n## Features\n\n- Greets users from the terminal.\n- Documents API_TOKEN=secret-value for examples.\n");
  await write(root, "src/cli.ts", "console.log(process.env.API_TOKEN);\n");
  await write(root, ".env", "API_TOKEN=secret\n");
  await write(root, ".env.example", "API_TOKEN=\n");

  const files = await discoverFiles(root);
  const analysis = analyzeProject(root, files);
  const markdown = renderMarkdown(analysis, { mode: "rebuild" });
  const chineseMarkdown = renderMarkdown(analysis, { mode: "handoff", language: "zh-CN" });

  assert.equal(analysis.projectName.value, "demo-cli");
  assert.equal(analysis.goal.value, "A CLI that greets users.");
  assert.ok(analysis.techStack.some((fact) => fact.value === "Node.js"));
  assert.ok(analysis.techStack.some((fact) => fact.value === "TypeScript"));
  assert.ok(analysis.techStack.some((fact) => fact.label === "Package manager" && fact.value === "npm"));
  assert.ok(analysis.interfaces.some((item) => item.kind === "cli" && item.name === "demo-cli"));
  assert.ok(analysis.envVars.some((fact) => fact.value === "API_TOKEN"));
  assert.equal(analysis.stats.sourceFiles, 1);
  assert.equal(analysis.complexity.level, "low");
  assert.equal(files.some((file) => file.relativePath === ".env"), false);
  assert.match(markdown, /# AI Project Reconstruction Prompt/);
  assert.match(markdown, /## Scan Summary/);
  assert.match(markdown, /Greets users from the terminal/);
  assert.doesNotMatch(markdown, /API_TOKEN=secret/);
  assert.match(markdown, /API_TOKEN=\[redacted\]/);
  assert.match(chineseMarkdown, /# AI 项目交接提示词/);
  assert.match(chineseMarkdown, /## 扫描摘要/);
  assert.match(chineseMarkdown, /\[已确认\] 项目目标/);
  assert.match(chineseMarkdown, /维护者交接清单/);
});

test("detects Next.js pages and API route methods", async () => {
  const root = await makeTempProject();
  await write(
    root,
    "package.json",
    JSON.stringify({
      name: "next-demo",
      dependencies: {
        next: "15.0.0",
        react: "19.0.0",
        "react-dom": "19.0.0"
      },
      scripts: {
        dev: "next dev",
        build: "next build"
      }
    })
  );
  await write(root, "app/page.tsx", "export default function Home() { return <main />; }\n");
  await write(
    root,
    "app/api/users/route.ts",
    "export async function GET() { return Response.json([]); }\n"
  );

  const analysis = analyzeProject(root, await discoverFiles(root));

  assert.ok(analysis.techStack.some((fact) => fact.value === "Next.js"));
  assert.ok(analysis.techStack.some((fact) => fact.value === "React"));
  assert.ok(analysis.interfaces.some((item) => item.kind === "page" && item.name === "/"));
  assert.ok(analysis.interfaces.some((item) => item.kind === "api" && item.name === "GET /api/users"));
});

test("detects Python FastAPI routes from manifests and decorators", async () => {
  const root = await makeTempProject();
  await write(root, "requirements.txt", "fastapi==0.115.0\npytest>=8\n");
  await write(
    root,
    "main.py",
    "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/health')\ndef health():\n    return {'ok': True}\n"
  );

  const analysis = analyzeProject(root, await discoverFiles(root));

  assert.ok(analysis.techStack.some((fact) => fact.value === "Python"));
  assert.ok(analysis.techStack.some((fact) => fact.value === "FastAPI"));
  assert.ok(analysis.interfaces.some((item) => item.kind === "api" && item.name === "GET /health"));
});

async function makeTempProject(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "reverse-prompt-"));
}

async function write(root: string, relativePath: string, content: string): Promise<void> {
  const absolutePath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, content, "utf8");
}
