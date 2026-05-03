import fs from "node:fs/promises";
import path from "node:path";
import { DiscoveredFile, FileKind } from "./types.js";
import { matchesAnyPattern, toPosixPath } from "./patterns.js";

export interface DiscoveryOptions {
  includePatterns?: string[];
  ignorePatterns?: string[];
  maxFileBytes?: number;
}

const DEFAULT_MAX_FILE_BYTES = 512 * 1024;

const DEFAULT_IGNORED_NAMES = new Set([
  ".cache",
  ".git",
  ".next",
  ".parcel-cache",
  ".pytest_cache",
  ".turbo",
  ".venv",
  ".vite",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "out",
  "target",
  "vendor",
  "venv"
]);

const LOCK_FILES = new Set([
  "bun.lockb",
  "Cargo.lock",
  "go.sum",
  "package-lock.json",
  "Pipfile.lock",
  "pnpm-lock.yaml",
  "poetry.lock",
  "yarn.lock"
]);

const BINARY_EXTENSIONS = new Set([
  ".7z",
  ".avif",
  ".bmp",
  ".class",
  ".dll",
  ".dmg",
  ".doc",
  ".docx",
  ".eot",
  ".exe",
  ".gif",
  ".gz",
  ".ico",
  ".jar",
  ".jpeg",
  ".jpg",
  ".mov",
  ".mp3",
  ".mp4",
  ".otf",
  ".pdf",
  ".png",
  ".rar",
  ".so",
  ".tar",
  ".ttf",
  ".webm",
  ".webp",
  ".woff",
  ".woff2",
  ".zip"
]);

const SENSITIVE_FILE_PATTERNS = [
  ".env",
  ".env.*",
  "*.key",
  "*.pem",
  "*.p12",
  "*.pfx",
  "id_dsa",
  "id_ecdsa",
  "id_ed25519",
  "id_rsa",
  ".npmrc",
  ".pypirc"
];

const SAFE_ENV_EXAMPLES = new Set([
  ".env.example",
  ".env.sample",
  ".env.template",
  ".env.local.example",
  ".env.development.example",
  ".env.production.example"
]);

export async function discoverFiles(
  rootPath: string,
  options: DiscoveryOptions = {}
): Promise<DiscoveredFile[]> {
  const resolvedRoot = path.resolve(rootPath);
  const files: DiscoveredFile[] = [];
  const gitignorePatterns = await readGitignorePatterns(resolvedRoot);
  const includePatterns = options.includePatterns ?? [];
  const ignorePatterns = [
    ...gitignorePatterns,
    ...(options.ignorePatterns ?? [])
  ];
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;

  async function walk(currentPath: string): Promise<void> {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });

    for (const entry of entries) {
      const absolutePath = path.join(currentPath, entry.name);
      const relativePath = toPosixPath(path.relative(resolvedRoot, absolutePath));

      if (entry.isDirectory()) {
        if (shouldIgnoreDirectory(entry.name, relativePath, ignorePatterns)) {
          continue;
        }

        await walk(absolutePath);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      if (shouldIgnoreFile(entry.name, relativePath, ignorePatterns)) {
        continue;
      }

      if (includePatterns.length > 0 && !matchesAnyPattern(relativePath, includePatterns)) {
        continue;
      }

      const stats = await fs.stat(absolutePath);
      const extension = path.extname(entry.name).toLowerCase();
      const kind = classifyFile(relativePath, extension, entry.name);
      const file: DiscoveredFile = {
        absolutePath,
        relativePath,
        sizeBytes: stats.size,
        extension,
        kind
      };

      if (stats.size <= maxFileBytes && !BINARY_EXTENSIONS.has(extension)) {
        try {
          const content = await fs.readFile(absolutePath, "utf8");
          if (!content.includes("\u0000")) {
            file.content = content;
          }
        } catch {
          // Keep metadata for unreadable text-like files without failing the scan.
        }
      }

      files.push(file);
    }
  }

  await walk(resolvedRoot);
  return files.sort((left, right) => left.relativePath.localeCompare(right.relativePath));
}

function shouldIgnoreDirectory(
  name: string,
  relativePath: string,
  ignorePatterns: string[]
): boolean {
  return DEFAULT_IGNORED_NAMES.has(name) || matchesAnyPattern(relativePath, ignorePatterns);
}

function shouldIgnoreFile(
  name: string,
  relativePath: string,
  ignorePatterns: string[]
): boolean {
  return (
    LOCK_FILES.has(name) ||
    isSensitiveFile(name, relativePath) ||
    matchesAnyPattern(relativePath, ignorePatterns)
  );
}

function isSensitiveFile(name: string, relativePath: string): boolean {
  if (SAFE_ENV_EXAMPLES.has(name)) {
    return false;
  }

  return matchesAnyPattern(relativePath, SENSITIVE_FILE_PATTERNS);
}

function classifyFile(relativePath: string, extension: string, fileName: string): FileKind {
  const lowerPath = relativePath.toLowerCase();

  if (LOCK_FILES.has(fileName)) {
    return "lock";
  }

  if (lowerPath.includes("test") || lowerPath.includes("spec")) {
    return "test";
  }

  if ([".md", ".mdx", ".rst", ".txt"].includes(extension)) {
    return "documentation";
  }

  if (SAFE_ENV_EXAMPLES.has(fileName)) {
    return "environment";
  }

  if (
    [
      ".json",
      ".toml",
      ".yaml",
      ".yml",
      ".ini",
      ".config.js",
      ".config.ts"
    ].includes(extension) ||
    lowerPath.endsWith("makefile") ||
    lowerPath.includes("config")
  ) {
    return "config";
  }

  if (
    [
      ".cjs",
      ".css",
      ".go",
      ".html",
      ".js",
      ".jsx",
      ".mjs",
      ".py",
      ".rs",
      ".ts",
      ".tsx",
      ".vue"
    ].includes(extension)
  ) {
    return "source";
  }

  if (BINARY_EXTENSIONS.has(extension)) {
    return "asset";
  }

  return "other";
}

async function readGitignorePatterns(rootPath: string): Promise<string[]> {
  try {
    const gitignore = await fs.readFile(path.join(rootPath, ".gitignore"), "utf8");
    return gitignore
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && !line.startsWith("!"));
  } catch {
    return [];
  }
}
