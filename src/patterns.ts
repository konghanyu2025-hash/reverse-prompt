import path from "node:path";

export function toPosixPath(input: string): string {
  return input.replaceAll(path.sep, "/").replaceAll("\\", "/").replace(/^\.\/+/, "");
}

export function splitPatterns(value?: string): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function matchesAnyPattern(filePath: string, patterns: string[]): boolean {
  return patterns.some((pattern) => matchesPattern(filePath, pattern));
}

export function matchesPattern(filePath: string, pattern: string): boolean {
  const normalizedPath = toPosixPath(filePath).replace(/^\/+/, "");
  const normalizedPattern = toPosixPath(pattern).replace(/^\/+/, "").replace(/\/+$/, "");

  if (!normalizedPattern) {
    return false;
  }

  const basename = normalizedPath.split("/").at(-1) ?? normalizedPath;

  if (!containsGlob(normalizedPattern)) {
    return (
      normalizedPath === normalizedPattern ||
      normalizedPath.startsWith(`${normalizedPattern}/`) ||
      normalizedPath.split("/").includes(normalizedPattern) ||
      basename === normalizedPattern
    );
  }

  const regex = globToRegExp(normalizedPattern);
  if (regex.test(normalizedPath)) {
    return true;
  }

  if (!normalizedPattern.includes("/")) {
    return regex.test(basename);
  }

  return false;
}

function containsGlob(pattern: string): boolean {
  return pattern.includes("*") || pattern.includes("?") || pattern.includes("[");
}

function globToRegExp(pattern: string): RegExp {
  let source = "^";

  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    const next = pattern[index + 1];

    if (char === "*" && next === "*") {
      source += ".*";
      index += 1;
      continue;
    }

    if (char === "*") {
      source += "[^/]*";
      continue;
    }

    if (char === "?") {
      source += "[^/]";
      continue;
    }

    source += escapeRegExp(char);
  }

  source += "$";
  return new RegExp(source);
}

function escapeRegExp(char: string): string {
  return /[\\^$+?.()|{}[\]]/.test(char) ? `\\${char}` : char;
}
