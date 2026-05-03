#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { analyzeProject } from "./analyzer.js";
import { discoverFiles } from "./discovery.js";
import { normalizeLanguage } from "./i18n.js";
import { splitPatterns } from "./patterns.js";
import { CliOptions, Mode, OutputLanguage } from "./types.js";
import { estimateTokens, renderMarkdown } from "./renderer.js";

const HELP = `reverse-prompt

Usage:
  reverse-prompt [project] [options]

Options:
  -o, --output <file>     Output Markdown file (default: reverse-prompt.md)
  -m, --mode <mode>       Prompt mode: rebuild | explain | handoff (default: rebuild)
  --language <lang>       Output language: en | zh-CN (default: en)
  --lang <lang>           Alias for --language
  --budget <tokens>       Approximate output token budget
  --include <patterns>    Comma-separated include patterns
  --ignore <patterns>     Comma-separated ignore patterns
  -h, --help              Show this help message
  --version               Show package version
`;

export async function main(argv = process.argv.slice(2)): Promise<void> {
  try {
    const options = await parseArgs(argv);
    const files = await discoverFiles(options.targetPath, {
      includePatterns: options.includePatterns,
      ignorePatterns: options.ignorePatterns
    });
    const analysis = analyzeProject(options.targetPath, files);
    const markdown = renderMarkdown(analysis, {
      mode: options.mode,
      language: options.language,
      budget: options.budget
    });
    const resolvedOutput = path.resolve(options.outputPath);

    await fs.mkdir(path.dirname(resolvedOutput), { recursive: true });
    await fs.writeFile(resolvedOutput, markdown, "utf8");

    console.log(`Wrote ${resolvedOutput}`);
    console.log(`Analyzed ${files.length} files; estimated output size is ${estimateTokens(markdown)} tokens.`);
  } catch (error) {
    if (error instanceof HelpDisplayed) {
      return;
    }

    const message = error instanceof Error ? error.message : String(error);
    console.error(`reverse-prompt: ${message}`);
    process.exitCode = 1;
  }
}

export async function parseArgs(argv: string[]): Promise<CliOptions> {
  let targetPath = ".";
  let outputPath = "reverse-prompt.md";
  let mode: Mode = "rebuild";
  let language: OutputLanguage = "en";
  let budget: number | undefined;
  let includePatterns: string[] = [];
  let ignorePatterns: string[] = [];
  let targetWasSet = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "-h" || arg === "--help") {
      console.log(HELP);
      process.exitCode = 0;
      throw new HelpDisplayed();
    }

    if (arg === "--version") {
      console.log(await readPackageVersion());
      process.exitCode = 0;
      throw new HelpDisplayed();
    }

    if (arg === "-o" || arg === "--output") {
      outputPath = requireValue(argv, (index += 1), arg);
      continue;
    }

    if (arg === "-m" || arg === "--mode") {
      const rawMode = requireValue(argv, (index += 1), arg);

      if (rawMode !== "rebuild" && rawMode !== "explain" && rawMode !== "handoff") {
        throw new Error(`unsupported mode "${rawMode}"; expected rebuild, explain, or handoff.`);
      }

      mode = rawMode;
      continue;
    }

    if (arg === "--language" || arg === "--lang") {
      const rawLanguage = requireValue(argv, (index += 1), arg);
      const parsedLanguage = normalizeLanguage(rawLanguage);
      if (!parsedLanguage) {
        throw new Error(`unsupported language "${rawLanguage}"; expected en or zh-CN.`);
      }

      language = parsedLanguage;
      continue;
    }

    if (arg === "--budget") {
      const rawBudget = requireValue(argv, (index += 1), arg);
      const parsedBudget = Number.parseInt(rawBudget, 10);
      if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
        throw new Error("--budget must be a positive integer.");
      }

      budget = parsedBudget;
      continue;
    }

    if (arg === "--include") {
      includePatterns = splitPatterns(requireValue(argv, (index += 1), arg));
      continue;
    }

    if (arg === "--ignore") {
      ignorePatterns = splitPatterns(requireValue(argv, (index += 1), arg));
      continue;
    }

    if (arg.startsWith("-")) {
      throw new Error(`unknown option "${arg}".`);
    }

    if (targetWasSet) {
      throw new Error(`unexpected positional argument "${arg}".`);
    }

    targetPath = arg;
    targetWasSet = true;
  }

  const resolvedTarget = path.resolve(targetPath);
  const stats = await fs.stat(resolvedTarget).catch(() => undefined);
  if (!stats?.isDirectory()) {
    throw new Error(`project path does not exist or is not a directory: ${targetPath}`);
  }

  return {
    targetPath: resolvedTarget,
    outputPath,
    mode,
    language,
    budget,
    includePatterns,
    ignorePatterns
  };
}

function requireValue(argv: string[], index: number, optionName: string): string {
  const value = argv[index];
  if (!value || value.startsWith("-")) {
    throw new Error(`${optionName} requires a value.`);
  }

  return value;
}

async function readPackageVersion(): Promise<string> {
  const packageJsonUrl = new URL("../package.json", import.meta.url);
  const packageJson = JSON.parse(await fs.readFile(packageJsonUrl, "utf8")) as { version?: string };
  return packageJson.version ?? "0.0.0";
}

class HelpDisplayed extends Error {}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
