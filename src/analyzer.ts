import path from "node:path";
import {
  CommandSummary,
  DependencySummary,
  DirectorySummary,
  DiscoveredFile,
  Fact,
  Insight,
  InterfaceSummary,
  LanguageSummary,
  ProjectAnalysis,
  ProjectStats,
  ComplexitySummary
} from "./types.js";

type JsonObject = Record<string, unknown>;

const FRAMEWORK_DEPENDENCIES: Array<[string, string]> = [
  ["next", "Next.js"],
  ["react", "React"],
  ["vue", "Vue"],
  ["svelte", "Svelte"],
  ["express", "Express"],
  ["fastify", "Fastify"],
  ["koa", "Koa"],
  ["@nestjs/core", "NestJS"],
  ["vite", "Vite"],
  ["typescript", "TypeScript"],
  ["tailwindcss", "Tailwind CSS"],
  ["prisma", "Prisma"],
  ["mongoose", "Mongoose"],
  ["drizzle-orm", "Drizzle ORM"],
  ["zod", "Zod"],
  ["jest", "Jest"],
  ["vitest", "Vitest"],
  ["mocha", "Mocha"],
  ["eslint", "ESLint"]
];

const PYTHON_FRAMEWORKS: Array<[string, string]> = [
  ["fastapi", "FastAPI"],
  ["django", "Django"],
  ["flask", "Flask"],
  ["pytest", "pytest"],
  ["pydantic", "Pydantic"],
  ["sqlalchemy", "SQLAlchemy"]
];

export function analyzeProject(rootPath: string, files: DiscoveredFile[]): ProjectAnalysis {
  const fileMap = new Map(files.map((file) => [file.relativePath, file]));
  const packageJson = readJson(fileMap.get("package.json")?.content);
  const pyproject = fileMap.get("pyproject.toml")?.content;
  const requirements = fileMap.get("requirements.txt")?.content;
  const readme = findReadme(files);
  const dependencies = collectDependencies(packageJson, pyproject, requirements);
  const commands = collectCommands(packageJson, files);
  const techStack = collectTechStack(files, packageJson, dependencies, commands);
  const projectName = collectProjectName(rootPath, packageJson, pyproject, readme);
  const goal = collectGoal(packageJson, pyproject, readme);
  const directories = summarizeDirectories(files);
  const interfaces = collectInterfaces(packageJson, files);
  const features = collectFeatures(readme, files, interfaces, commands);
  const envVars = collectEnvVars(files);
  const configFiles = collectConfigFiles(files);
  const constraints = collectConstraints(files, techStack);
  const acceptanceCriteria = collectAcceptanceCriteria(commands, interfaces);
  const targetUsers = collectTargetUsers(techStack, interfaces, commands, readme);
  const warnings = collectWarnings(files, goal, features);
  const stats = collectStats(files);
  const complexity = collectComplexity(stats, dependencies, interfaces);

  return {
    rootPath: path.resolve(rootPath),
    projectName,
    goal,
    stats,
    complexity,
    targetUsers,
    techStack,
    dependencies,
    commands,
    directories,
    features,
    interfaces,
    envVars,
    configFiles,
    constraints,
    acceptanceCriteria,
    files,
    warnings
  };
}

function readJson(content?: string): JsonObject | undefined {
  if (!content) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(content);
    return isObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function findReadme(files: DiscoveredFile[]): DiscoveredFile | undefined {
  return files.find((file) => /^readme(\.md|\.mdx|\.rst|\.txt)?$/i.test(path.basename(file.relativePath)));
}

function collectProjectName(
  rootPath: string,
  packageJson?: JsonObject,
  pyproject?: string,
  readme?: DiscoveredFile
): Fact {
  const packageName = getString(packageJson?.name);
  if (packageName) {
    return {
      label: "Project name",
      value: packageName,
      confidence: "confirmed",
      evidence: "package.json:name"
    };
  }

  const pythonName = matchTomlString(pyproject, "name");
  if (pythonName) {
    return {
      label: "Project name",
      value: pythonName,
      confidence: "confirmed",
      evidence: "pyproject.toml:name"
    };
  }

  const readmeTitle = readme?.content?.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (readme && readmeTitle) {
    return {
      label: "Project name",
      value: readmeTitle,
      confidence: "confirmed",
      evidence: readme.relativePath
    };
  }

  return {
    label: "Project name",
    value: path.basename(path.resolve(rootPath)),
    confidence: "inferred",
    evidence: "directory name"
  };
}

function collectGoal(packageJson?: JsonObject, pyproject?: string, readme?: DiscoveredFile): Fact {
  const packageDescription = getString(packageJson?.description);
  if (packageDescription) {
    return {
      label: "Project goal",
      value: packageDescription,
      confidence: "confirmed",
      evidence: "package.json:description"
    };
  }

  const pythonDescription = matchTomlString(pyproject, "description");
  if (pythonDescription) {
    return {
      label: "Project goal",
      value: pythonDescription,
      confidence: "confirmed",
      evidence: "pyproject.toml:description"
    };
  }

  const readmeSummary = readme ? firstReadmeParagraph(readme.content) : undefined;
  if (readme && readmeSummary) {
    return {
      label: "Project goal",
      value: readmeSummary,
      confidence: "confirmed",
      evidence: readme.relativePath
    };
  }

  return {
    label: "Project goal",
    value: "No explicit project goal was found in package metadata or README content.",
    confidence: "missing"
  };
}

function collectDependencies(
  packageJson?: JsonObject,
  pyproject?: string,
  requirements?: string
): DependencySummary[] {
  const dependencies: DependencySummary[] = [];

  if (packageJson) {
    for (const group of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      const entries = packageJson[group];
      if (!isObject(entries)) {
        continue;
      }

      for (const [name, version] of Object.entries(entries)) {
        dependencies.push({
          name,
          version: String(version),
          group
        });
      }
    }
  }

  for (const dependency of parseRequirements(requirements)) {
    dependencies.push({
      name: dependency,
      version: "",
      group: "requirements.txt"
    });
  }

  for (const dependency of parsePyprojectDependencies(pyproject)) {
    dependencies.push({
      name: dependency,
      version: "",
      group: "pyproject.toml"
    });
  }

  return dependencies.sort((left, right) => left.name.localeCompare(right.name));
}

function collectCommands(packageJson?: JsonObject, files: DiscoveredFile[] = []): CommandSummary[] {
  const commands: CommandSummary[] = [];
  const scripts = packageJson?.scripts;

  if (isObject(scripts)) {
    for (const [name, command] of Object.entries(scripts)) {
      commands.push({
        name,
        command: String(command),
        source: "package.json:scripts"
      });
    }
  }

  const makefile = files.find((file) => /^makefile$/i.test(path.basename(file.relativePath)));
  if (makefile?.content) {
    const targets = [...makefile.content.matchAll(/^([A-Za-z0-9_.-]+):(?:\s|$)/gm)]
      .map((match) => match[1])
      .filter((target) => !target.startsWith("."));

    for (const target of targets) {
      commands.push({
        name: target,
        command: `make ${target}`,
        source: makefile.relativePath
      });
    }
  }

  return commands;
}

function collectTechStack(
  files: DiscoveredFile[],
  packageJson: JsonObject | undefined,
  dependencies: DependencySummary[],
  commands: CommandSummary[]
): Fact[] {
  const facts: Fact[] = [];
  const dependencyNames = new Set(dependencies.map((dependency) => dependency.name.toLowerCase()));
  const hasPackageJson = Boolean(packageJson);
  const nonTestFiles = files.filter((file) => file.kind !== "test");
  const hasPythonManifest = files.some((file) =>
    ["pyproject.toml", "requirements.txt", "setup.py", "Pipfile"].includes(file.relativePath)
  );

  if (hasPackageJson) {
    facts.push({
      label: "Runtime",
      value: "Node.js",
      confidence: "confirmed",
      evidence: "package.json"
    });
  }

  if (getString(packageJson?.type) === "module") {
    facts.push({
      label: "Module format",
      value: "ES modules",
      confidence: "confirmed",
      evidence: "package.json:type"
    });
  }

  const packageManager = inferPackageManager(packageJson);
  if (packageManager) {
    facts.push({
      label: "Package manager",
      value: packageManager,
      confidence: "confirmed",
      evidence: "package.json:packageManager"
    });
  }

  for (const [dependencyName, label] of FRAMEWORK_DEPENDENCIES) {
    if (dependencyNames.has(dependencyName.toLowerCase())) {
      facts.push({
        label: "Dependency",
        value: label,
        confidence: "confirmed",
        evidence: dependencyName
      });
    }
  }

  if (hasPythonManifest || files.some((file) => file.extension === ".py")) {
    facts.push({
      label: "Language",
      value: "Python",
      confidence: hasPythonManifest ? "confirmed" : "inferred",
      evidence: hasPythonManifest ? "Python manifest" : "*.py files"
    });
  }

  for (const [dependencyName, label] of PYTHON_FRAMEWORKS) {
    if (
      dependencyNames.has(dependencyName.toLowerCase()) ||
      nonTestFiles.some((file) => hasPythonImport(file, dependencyName))
    ) {
      facts.push({
        label: "Python dependency",
        value: label,
        confidence: dependencyNames.has(dependencyName.toLowerCase()) ? "confirmed" : "inferred",
        evidence: dependencyNames.has(dependencyName.toLowerCase()) ? dependencyName : "source import"
      });
    }
  }

  if (files.some((file) => file.relativePath === "Cargo.toml")) {
    facts.push({
      label: "Language",
      value: "Rust",
      confidence: "confirmed",
      evidence: "Cargo.toml"
    });
  }

  if (files.some((file) => file.relativePath === "go.mod")) {
    facts.push({
      label: "Language",
      value: "Go",
      confidence: "confirmed",
      evidence: "go.mod"
    });
  }

  if (commands.some((command) => /\bnode --test\b/.test(command.command))) {
    facts.push({
      label: "Test framework",
      value: "node:test",
      confidence: "confirmed",
      evidence: "package.json:scripts"
    });
  }

  return dedupeFacts(facts);
}

function collectStats(files: DiscoveredFile[]): ProjectStats {
  const languages = collectLanguages(files);

  return {
    totalFiles: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.sizeBytes, 0),
    sourceFiles: files.filter((file) => file.kind === "source").length,
    testFiles: files.filter((file) => file.kind === "test").length,
    configFiles: files.filter((file) => file.kind === "config").length,
    documentationFiles: files.filter((file) => file.kind === "documentation").length,
    assetFiles: files.filter((file) => file.kind === "asset").length,
    languages
  };
}

function collectLanguages(files: DiscoveredFile[]): LanguageSummary[] {
  const counts = new Map<string, number>();

  for (const file of files) {
    const language = languageForExtension(file.extension);
    if (!language) {
      continue;
    }

    counts.set(language, (counts.get(language) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([language, fileCount]) => ({ language, files: fileCount }))
    .sort((left, right) => right.files - left.files || left.language.localeCompare(right.language));
}

function collectComplexity(
  stats: ProjectStats,
  dependencies: DependencySummary[],
  interfaces: InterfaceSummary[]
): ComplexitySummary {
  let score = 0;
  const reasons: string[] = [];

  if (stats.totalFiles >= 80) {
    score += 3;
    reasons.push("80 or more analyzed files");
  } else if (stats.totalFiles >= 25) {
    score += 2;
    reasons.push("25 or more analyzed files");
  } else if (stats.totalFiles >= 8) {
    score += 1;
    reasons.push("8 or more analyzed files");
  }

  if (dependencies.length >= 40) {
    score += 3;
    reasons.push("40 or more dependencies");
  } else if (dependencies.length >= 15) {
    score += 2;
    reasons.push("15 or more dependencies");
  } else if (dependencies.length >= 5) {
    score += 1;
    reasons.push("5 or more dependencies");
  }

  if (interfaces.length >= 20) {
    score += 3;
    reasons.push("20 or more detected interfaces");
  } else if (interfaces.length >= 8) {
    score += 2;
    reasons.push("8 or more detected interfaces");
  } else if (interfaces.length >= 2) {
    score += 1;
    reasons.push("multiple detected interfaces");
  }

  if (stats.languages.length >= 4) {
    score += 2;
    reasons.push("4 or more implementation languages");
  } else if (stats.languages.length >= 2) {
    score += 1;
    reasons.push("multiple implementation languages");
  }

  const level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";

  return {
    level,
    score,
    reasons: reasons.length > 0 ? reasons : ["small project footprint"]
  };
}

function summarizeDirectories(files: DiscoveredFile[]): DirectorySummary[] {
  const topLevelDirectories = new Map<string, number>();

  for (const file of files) {
    const [firstSegment] = file.relativePath.split("/");
    if (!firstSegment || firstSegment === file.relativePath) {
      continue;
    }

    topLevelDirectories.set(firstSegment, (topLevelDirectories.get(firstSegment) ?? 0) + 1);
  }

  return [...topLevelDirectories.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 12)
    .map(([directoryPath, fileCount]) => ({
      path: directoryPath,
      fileCount,
      responsibility: inferDirectoryResponsibility(directoryPath),
      confidence: "inferred"
    }));
}

function inferDirectoryResponsibility(directoryPath: string): string {
  const lower = directoryPath.toLowerCase();
  const known: Record<string, string> = {
    app: "application routes, layouts, and UI surfaces",
    api: "API handlers or service endpoints",
    components: "reusable UI components",
    config: "project configuration",
    docs: "documentation and project notes",
    lib: "shared application libraries",
    migrations: "database migrations",
    pages: "page routes or routed views",
    prisma: "database schema and Prisma configuration",
    public: "static public assets",
    scripts: "developer or automation scripts",
    server: "server-side application code",
    src: "primary application source code",
    test: "test fixtures and automated tests",
    tests: "test fixtures and automated tests",
    utils: "shared utility functions"
  };

  return known[lower] ?? "project source or support files";
}

function collectInterfaces(packageJson: JsonObject | undefined, files: DiscoveredFile[]): InterfaceSummary[] {
  const interfaces: InterfaceSummary[] = [];
  const bin = packageJson?.bin;

  if (typeof bin === "string") {
    interfaces.push({
      kind: "cli",
      name: "CLI entrypoint",
      detail: bin,
      confidence: "confirmed",
      evidence: "package.json:bin"
    });
  } else if (isObject(bin)) {
    for (const [name, entrypoint] of Object.entries(bin)) {
      interfaces.push({
        kind: "cli",
        name,
        detail: String(entrypoint),
        confidence: "confirmed",
        evidence: "package.json:bin"
      });
    }
  }

  for (const file of files) {
    if (file.kind === "test") {
      continue;
    }

    collectNextInterfaces(file, interfaces);
    collectExpressInterfaces(file, interfaces);
    collectFastApiInterfaces(file, interfaces);
    collectDataModelInterfaces(file, interfaces);
  }

  return dedupeInterfaces(interfaces).slice(0, 40);
}

function collectNextInterfaces(file: DiscoveredFile, interfaces: InterfaceSummary[]): void {
  const normalizedPath = file.relativePath;

  if (/^app\/(?:.+\/)?page\.(tsx|ts|jsx|js)$/.test(normalizedPath)) {
    interfaces.push({
      kind: "page",
      name: nextPageRoute(normalizedPath),
      detail: normalizedPath,
      confidence: "confirmed",
      evidence: normalizedPath
    });
  }

  if (/^pages\/.+\.(tsx|ts|jsx|js)$/.test(normalizedPath) && !normalizedPath.startsWith("pages/api/")) {
    interfaces.push({
      kind: "page",
      name: pagesRoute(normalizedPath),
      detail: normalizedPath,
      confidence: "confirmed",
      evidence: normalizedPath
    });
  }

  if (/^app\/api\/.+\/route\.(ts|js)$/.test(normalizedPath)) {
    const methods = file.content ? extractExportedHttpMethods(file.content) : [];
    const route = normalizedPath
      .replace(/^app\/api/, "/api")
      .replace(/\/route\.(ts|js)$/, "");

    interfaces.push({
      kind: "api",
      name: methods.length > 0 ? `${methods.join(", ")} ${route}` : route,
      detail: normalizedPath,
      confidence: "confirmed",
      evidence: normalizedPath
    });
  }

  if (/^pages\/api\/.+\.(tsx|ts|jsx|js)$/.test(normalizedPath)) {
    interfaces.push({
      kind: "api",
      name: pagesApiRoute(normalizedPath),
      detail: normalizedPath,
      confidence: "confirmed",
      evidence: normalizedPath
    });
  }
}

function collectExpressInterfaces(file: DiscoveredFile, interfaces: InterfaceSummary[]): void {
  if (!file.content || ![".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"].includes(file.extension)) {
    return;
  }

  const routePattern = /\b(?:app|router)\.(get|post|put|patch|delete|options|head|all)\(\s*["'`]([^"'`]+)["'`]/gi;
  for (const match of file.content.matchAll(routePattern)) {
    interfaces.push({
      kind: "api",
      name: `${match[1].toUpperCase()} ${match[2]}`,
      detail: file.relativePath,
      confidence: "confirmed",
      evidence: file.relativePath
    });
  }
}

function collectFastApiInterfaces(file: DiscoveredFile, interfaces: InterfaceSummary[]): void {
  if (!file.content || file.extension !== ".py") {
    return;
  }

  const routePattern = /@(?:app|router)\.(get|post|put|patch|delete|options|head)\(\s*["']([^"']+)["']/gi;
  for (const match of file.content.matchAll(routePattern)) {
    interfaces.push({
      kind: "api",
      name: `${match[1].toUpperCase()} ${match[2]}`,
      detail: file.relativePath,
      confidence: "confirmed",
      evidence: file.relativePath
    });
  }
}

function collectDataModelInterfaces(file: DiscoveredFile, interfaces: InterfaceSummary[]): void {
  if (file.relativePath === "prisma/schema.prisma" && file.content) {
    for (const match of file.content.matchAll(/^model\s+([A-Za-z0-9_]+)/gm)) {
      interfaces.push({
        kind: "data-model",
        name: match[1],
        detail: "Prisma model",
        confidence: "confirmed",
        evidence: file.relativePath
      });
    }
  }

  if (file.content && [".ts", ".tsx", ".js", ".jsx"].includes(file.extension)) {
    for (const match of file.content.matchAll(/\b([A-Za-z0-9_]+)Schema\s*=\s*z\./g)) {
      interfaces.push({
        kind: "data-model",
        name: `${match[1]}Schema`,
        detail: "Zod schema",
        confidence: "confirmed",
        evidence: file.relativePath
      });
    }
  }
}

function collectFeatures(
  readme: DiscoveredFile | undefined,
  files: DiscoveredFile[],
  interfaces: InterfaceSummary[],
  commands: CommandSummary[]
): Insight[] {
  const features: Insight[] = [];
  const readmeFeatures = readme?.content ? extractReadmeFeatures(readme.content) : [];

  for (const feature of readmeFeatures) {
    features.push({
      text: feature,
      confidence: "confirmed",
      evidence: readme?.relativePath
    });
  }

  const cliCommands = interfaces.filter((item) => item.kind === "cli");
  if (cliCommands.length > 0) {
    features.push({
      text: `Provides a command-line interface via ${cliCommands.map((item) => item.name).join(", ")}.`,
      confidence: "confirmed",
      evidence: "package.json:bin"
    });
  }

  const apiCount = interfaces.filter((item) => item.kind === "api").length;
  if (apiCount > 0) {
    features.push({
      text: `Exposes ${apiCount} API endpoint${apiCount === 1 ? "" : "s"} detected from route handlers.`,
      confidence: "confirmed",
      evidence: "route files"
    });
  }

  const pageCount = interfaces.filter((item) => item.kind === "page").length;
  if (pageCount > 0) {
    features.push({
      text: `Defines ${pageCount} routed page${pageCount === 1 ? "" : "s"} for a web user interface.`,
      confidence: "confirmed",
      evidence: "page files"
    });
  }

  const componentCount = files.filter((file) => /(^|\/)components\//.test(file.relativePath)).length;
  if (componentCount > 0) {
    features.push({
      text: `Uses ${componentCount} reusable component file${componentCount === 1 ? "" : "s"}.`,
      confidence: "inferred",
      evidence: "components directory"
    });
  }

  const hasTestCommand = commands.some((command) => command.name.includes("test"));
  if (hasTestCommand || files.some((file) => file.kind === "test")) {
    features.push({
      text: "Includes automated tests or test commands.",
      confidence: hasTestCommand ? "confirmed" : "inferred",
      evidence: hasTestCommand ? "package.json:scripts" : "test files"
    });
  }

  if (features.length === 0) {
    features.push({
      text: "No explicit features were found; derive feature requirements from source files and interfaces.",
      confidence: "missing"
    });
  }

  return dedupeInsights(features).slice(0, 30);
}

function collectEnvVars(files: DiscoveredFile[]): Fact[] {
  const envVars: Fact[] = [];

  for (const file of files) {
    if (file.kind === "test") {
      continue;
    }

    if (file.kind === "environment" && file.content) {
      for (const line of file.content.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        if (match) {
          envVars.push({
            label: "Environment variable",
            value: match[1],
            confidence: "confirmed",
            evidence: file.relativePath
          });
        }
      }
    }

    if (!file.content) {
      continue;
    }

    const processEnvPattern = /\bprocess\.env\.([A-Za-z_][A-Za-z0-9_]*)/g;
    for (const match of file.content.matchAll(processEnvPattern)) {
      envVars.push({
        label: "Environment variable",
        value: match[1],
        confidence: "confirmed",
        evidence: file.relativePath
      });
    }

    const pythonEnvPattern = /\bos\.getenv\(\s*["']([A-Za-z_][A-Za-z0-9_]*)["']/g;
    for (const match of file.content.matchAll(pythonEnvPattern)) {
      envVars.push({
        label: "Environment variable",
        value: match[1],
        confidence: "confirmed",
        evidence: file.relativePath
      });
    }
  }

  return dedupeFacts(envVars);
}

function collectConfigFiles(files: DiscoveredFile[]): Fact[] {
  return files
    .filter((file) => file.kind === "config" || isKnownConfigFile(file.relativePath))
    .slice(0, 30)
    .map((file) => ({
      label: "Configuration file",
      value: file.relativePath,
      confidence: "confirmed" as const,
      evidence: file.relativePath
    }));
}

function collectConstraints(files: DiscoveredFile[], techStack: Fact[]): Insight[] {
  const constraints: Insight[] = [
    {
      text: "Keep generated or vendored directories out of the AI reconstruction context.",
      confidence: "confirmed",
      evidence: "default ignore policy"
    },
    {
      text: "Do not copy real secret files; only document environment variable names and example files.",
      confidence: "confirmed",
      evidence: "sensitive file filter"
    }
  ];

  if (techStack.some((fact) => fact.value === "TypeScript")) {
    constraints.push({
      text: "Preserve TypeScript types and compile-time checks in the rebuilt project.",
      confidence: "inferred",
      evidence: "TypeScript dependency or source files"
    });
  }

  if (files.some((file) => file.kind === "test")) {
    constraints.push({
      text: "Keep the existing test strategy represented by test files and scripts.",
      confidence: "inferred",
      evidence: "test files"
    });
  }

  return constraints;
}

function collectAcceptanceCriteria(commands: CommandSummary[], interfaces: InterfaceSummary[]): string[] {
  const criteria = new Set<string>();
  const installCommand = commands.some((command) => command.source === "package.json:scripts")
    ? "Install dependencies with the package manager used by the project."
    : "Install the dependencies documented by the detected project manifests.";

  criteria.add(installCommand);

  for (const commandName of ["dev", "start", "build", "test", "lint"]) {
    const command = commands.find((item) => item.name === commandName);
    if (command) {
      criteria.add(`The \`${command.name}\` command runs successfully: \`${command.command}\`.`);
    }
  }

  const apiCount = interfaces.filter((item) => item.kind === "api").length;
  if (apiCount > 0) {
    criteria.add(`Detected API endpoints are recreated with compatible paths and HTTP methods.`);
  }

  const pageCount = interfaces.filter((item) => item.kind === "page").length;
  if (pageCount > 0) {
    criteria.add(`Detected routed pages are recreated with equivalent user-visible behavior.`);
  }

  if (criteria.size === 1) {
    criteria.add("The rebuilt project exposes the same primary interfaces and documented workflows.");
  }

  return [...criteria];
}

function collectTargetUsers(
  techStack: Fact[],
  interfaces: InterfaceSummary[],
  commands: CommandSummary[],
  readme?: DiscoveredFile
): Fact[] {
  const users: Fact[] = [];
  const readmeText = readme?.content?.toLowerCase() ?? "";

  if (interfaces.some((item) => item.kind === "cli") || /\bcli\b|command-line|terminal/.test(readmeText)) {
    users.push({
      label: "Target users",
      value: "Developers or technical users running the tool from a terminal.",
      confidence: "inferred",
      evidence: "CLI entrypoint or README wording"
    });
  }

  if (
    interfaces.some((item) => item.kind === "page") ||
    techStack.some((fact) => ["React", "Next.js", "Vue", "Svelte"].includes(fact.value ?? ""))
  ) {
    users.push({
      label: "Target users",
      value: "Web application users interacting through routed pages or UI components.",
      confidence: "inferred",
      evidence: "frontend framework or page files"
    });
  }

  if (interfaces.some((item) => item.kind === "api")) {
    users.push({
      label: "Target users",
      value: "API clients or developers integrating with HTTP endpoints.",
      confidence: "inferred",
      evidence: "API route files"
    });
  }

  if (commands.some((command) => command.name === "test")) {
    users.push({
      label: "Target users",
      value: "Maintainers who need repeatable build and test workflows.",
      confidence: "inferred",
      evidence: "test command"
    });
  }

  if (users.length === 0) {
    users.push({
      label: "Target users",
      value: "No clear target audience was found in project metadata.",
      confidence: "missing"
    });
  }

  return dedupeFacts(users);
}

function collectWarnings(files: DiscoveredFile[], goal: Fact, features: Insight[]): string[] {
  const warnings: string[] = [];

  if (goal.confidence === "missing") {
    warnings.push("No explicit project description was found.");
  }

  if (features.every((feature) => feature.confidence === "missing")) {
    warnings.push("No explicit feature list was found.");
  }

  if (files.length === 0) {
    warnings.push("No analyzable files were discovered.");
  }

  return warnings;
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function matchTomlString(content: string | undefined, key: string): string | undefined {
  const match = content?.match(new RegExp(`^${key}\\s*=\\s*["'](.+)["']`, "m"));
  return match?.[1]?.trim();
}

function parseRequirements(content?: string): string[] {
  if (!content) {
    return [];
  }

  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split(/[<>=~!;\[]/)[0]?.trim())
    .filter(Boolean);
}

function parsePyprojectDependencies(content?: string): string[] {
  if (!content) {
    return [];
  }

  const dependencies: string[] = [];
  const dependencyBlock = content.match(/dependencies\s*=\s*\[([\s\S]*?)\]/m)?.[1];
  if (dependencyBlock) {
    for (const match of dependencyBlock.matchAll(/["']([^"']+)["']/g)) {
      dependencies.push(match[1].split(/[<>=~!;\[]/)[0]?.trim());
    }
  }

  return dependencies.filter(Boolean);
}

function inferPackageManager(packageJson?: JsonObject): string | undefined {
  const packageManager = getString(packageJson?.packageManager);
  if (!packageManager) {
    return undefined;
  }

  return packageManager.split("@")[0] || packageManager;
}

function languageForExtension(extension: string): string | undefined {
  const languages: Record<string, string> = {
    ".cjs": "JavaScript",
    ".css": "CSS",
    ".go": "Go",
    ".html": "HTML",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".py": "Python",
    ".rs": "Rust",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".vue": "Vue",
    ".yaml": "YAML",
    ".yml": "YAML"
  };

  return languages[extension];
}

function hasPythonImport(file: DiscoveredFile, dependencyName: string): boolean {
  if (file.extension !== ".py" || !file.content) {
    return false;
  }

  const escapedName = dependencyName.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  const importPattern = new RegExp(`\\b(?:from\\s+${escapedName}(?:\\.|\\s+import)|import\\s+${escapedName}\\b)`, "i");
  return importPattern.test(file.content);
}

function firstReadmeParagraph(content?: string): string | undefined {
  if (!content) {
    return undefined;
  }

  const cleaned = content
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith("#") && !trimmed.startsWith("!") && !trimmed.startsWith("[!");
    })
    .join("\n");

  const paragraph = cleaned.split(/\n\s*\n/)[0]?.replace(/\s+/g, " ").trim();
  return paragraph || undefined;
}

function extractReadmeFeatures(content: string): string[] {
  const lines = content.split(/\r?\n/);
  const features: string[] = [];
  let insideFeatureSection = false;

  for (const line of lines) {
    if (/^#{2,3}\s+/.test(line)) {
      insideFeatureSection = /\b(features?|capabilities|what it does)\b/i.test(line);
      continue;
    }

    if (!insideFeatureSection) {
      continue;
    }

    const bullet = line.match(/^\s*[-*]\s+(.+)$/)?.[1]?.trim();
    if (bullet) {
      features.push(bullet);
    }
  }

  return features.slice(0, 12);
}

function extractExportedHttpMethods(content: string): string[] {
  const methods = [...content.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g)]
    .map((match) => match[1])
    .sort();

  return [...new Set(methods)];
}

function nextPageRoute(filePath: string): string {
  const route = filePath
    .replace(/^app/, "")
    .replace(/\/page\.(tsx|ts|jsx|js)$/, "")
    .replace(/\/\([^)]+\)/g, "")
    .replace(/\/$/, "");

  return route || "/";
}

function pagesRoute(filePath: string): string {
  const route = filePath
    .replace(/^pages/, "")
    .replace(/\.(tsx|ts|jsx|js)$/, "")
    .replace(/\/index$/, "");

  return route || "/";
}

function pagesApiRoute(filePath: string): string {
  return filePath
    .replace(/^pages\/api/, "/api")
    .replace(/\.(tsx|ts|jsx|js)$/, "")
    .replace(/\/index$/, "");
}

function isKnownConfigFile(filePath: string): boolean {
  return [
    "next.config.js",
    "next.config.mjs",
    "next.config.ts",
    "vite.config.js",
    "vite.config.ts",
    "tsconfig.json",
    "pyproject.toml",
    "Cargo.toml",
    "go.mod"
  ].includes(filePath);
}

function dedupeFacts(facts: Fact[]): Fact[] {
  const seen = new Set<string>();
  const result: Fact[] = [];

  for (const fact of facts) {
    const key = `${fact.label}:${fact.value ?? ""}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(fact);
  }

  return result;
}

function dedupeInsights(insights: Insight[]): Insight[] {
  const seen = new Set<string>();
  return insights.filter((insight) => {
    if (seen.has(insight.text)) {
      return false;
    }

    seen.add(insight.text);
    return true;
  });
}

function dedupeInterfaces(interfaces: InterfaceSummary[]): InterfaceSummary[] {
  const seen = new Set<string>();
  return interfaces.filter((item) => {
    const key = `${item.kind}:${item.name}:${item.detail}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}
