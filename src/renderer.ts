import {
  CommandSummary,
  DependencySummary,
  Fact,
  Insight,
  InterfaceSummary,
  Mode,
  ProjectAnalysis
} from "./types.js";
import { sanitizePromptValue } from "./sanitize.js";

export interface RenderOptions {
  mode: Mode;
  budget?: number;
}

export function renderMarkdown(analysis: ProjectAnalysis, options: RenderOptions): string {
  const sections = [
    renderHeader(analysis, options.mode),
    renderScanSummary(analysis),
    renderGoal(analysis),
    renderTargetUsers(analysis),
    renderTechStack(analysis),
    renderFeatures(analysis),
    renderArchitecture(analysis),
    renderInterfaces(analysis),
    renderCommands(analysis),
    renderConfiguration(analysis),
    renderConstraints(analysis),
    renderAcceptanceCriteria(analysis),
    renderUncertainty(analysis),
    renderModePrompt(analysis, options.mode)
  ];

  const markdown = sections.filter(Boolean).join("\n\n").trimEnd() + "\n";
  return enforceBudget(markdown, options.budget);
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function enforceBudget(markdown: string, budget?: number): string {
  if (!budget || budget <= 0 || estimateTokens(markdown) <= budget) {
    return markdown;
  }

  const note = "\n\n> Output truncated to respect the requested token budget.\n";
  const maxChars = Math.max(0, budget * 4 - note.length);
  return `${markdown.slice(0, maxChars).trimEnd()}${note}`;
}

function renderHeader(analysis: ProjectAnalysis, mode: Mode): string {
  const title =
    mode === "explain"
      ? "AI Project Explanation Prompt"
      : mode === "handoff"
        ? "AI Project Handoff Prompt"
        : "AI Project Reconstruction Prompt";
  return [
    `# ${title}`,
    "",
    `Generated from: \`${safe(analysis.rootPath)}\``,
    `Project: ${formatFactInline(analysis.projectName)}`,
    `Mode: \`${mode}\``
  ].join("\n");
}

function renderScanSummary(analysis: ProjectAnalysis): string {
  const languages = analysis.stats.languages.length
    ? analysis.stats.languages.map((language) => `${language.language} (${language.files})`).join(", ")
    : "No implementation languages detected";
  const reasons = analysis.complexity.reasons.map((reason) => safe(reason)).join("; ");

  return [
    "## Scan Summary",
    "",
    `- Files analyzed: ${analysis.stats.totalFiles}`,
    `- Source/test/config/docs/assets: ${analysis.stats.sourceFiles}/${analysis.stats.testFiles}/${analysis.stats.configFiles}/${analysis.stats.documentationFiles}/${analysis.stats.assetFiles}`,
    `- Total scanned size: ${formatBytes(analysis.stats.totalBytes)}`,
    `- Languages: ${safe(languages)}`,
    `- Complexity: ${analysis.complexity.level} (score ${analysis.complexity.score}; ${reasons})`
  ].join("\n");
}

function renderGoal(analysis: ProjectAnalysis): string {
  return ["## Goal", "", bulletFact(analysis.goal)].join("\n");
}

function renderTargetUsers(analysis: ProjectAnalysis): string {
  return ["## Target Users", "", renderFactList(analysis.targetUsers)].join("\n");
}

function renderTechStack(analysis: ProjectAnalysis): string {
  const dependencies = renderDependencies(analysis.dependencies);
  return ["## Tech Stack", "", renderFactList(analysis.techStack), "", "### Dependencies", "", dependencies].join("\n");
}

function renderFeatures(analysis: ProjectAnalysis): string {
  return ["## Features", "", renderInsightList(analysis.features)].join("\n");
}

function renderArchitecture(analysis: ProjectAnalysis): string {
  const directories = analysis.directories.length
    ? analysis.directories
        .map(
          (directory) =>
            `- [${directory.confidence}] \`${safe(directory.path)}/\` (${directory.fileCount} files): ${safe(directory.responsibility)}`
        )
        .join("\n")
    : "- [missing] No top-level source directories were found.";

  const fileSummary = summarizeFileKinds(analysis);

  return ["## Architecture", "", directories, "", "### File Mix", "", fileSummary].join("\n");
}

function renderInterfaces(analysis: ProjectAnalysis): string {
  if (analysis.interfaces.length === 0) {
    return ["## Interfaces", "", "- [missing] No API, CLI, page, or data model interfaces were detected."].join("\n");
  }

  const grouped = groupBy(analysis.interfaces, (item) => item.kind);
  const groups = [...grouped.entries()].map(([kind, items]) => {
    const body = items.map((item) => bulletInterface(item)).join("\n");
    return `### ${titleCase(kind)}\n\n${body}`;
  });

  return ["## Interfaces", ...groups].join("\n\n");
}

function renderCommands(analysis: ProjectAnalysis): string {
  if (analysis.commands.length === 0) {
    return ["## Commands", "", "- [missing] No runnable commands were found in package scripts or Makefile targets."].join("\n");
  }

  const commands = analysis.commands.map((command) => bulletCommand(command)).join("\n");
  return ["## Commands", "", commands].join("\n");
}

function renderConfiguration(analysis: ProjectAnalysis): string {
  const configFiles = analysis.configFiles.length
    ? renderFactList(analysis.configFiles)
    : "- [missing] No config files were detected.";
  const envVars = analysis.envVars.length
    ? renderFactList(analysis.envVars)
    : "- [missing] No environment variables or safe env example files were detected.";

  return ["## Configuration", "", "### Config Files", "", configFiles, "", "### Environment Variables", "", envVars].join("\n");
}

function renderConstraints(analysis: ProjectAnalysis): string {
  return ["## Constraints", "", renderInsightList(analysis.constraints)].join("\n");
}

function renderAcceptanceCriteria(analysis: ProjectAnalysis): string {
  const criteria = analysis.acceptanceCriteria.map((item) => `- ${item}`).join("\n");
  return ["## Acceptance Criteria", "", criteria].join("\n");
}

function renderUncertainty(analysis: ProjectAnalysis): string {
  const missingFacts = [
    analysis.goal,
    ...analysis.targetUsers,
    ...analysis.features.map((feature) => ({
      label: "Feature",
      value: feature.text,
      confidence: feature.confidence,
      evidence: feature.evidence
    }))
  ].filter((item) => item.confidence === "missing");

  const warnings = analysis.warnings.map((warning) => `- ${warning}`);
  const missing = missingFacts.map((fact) => bulletFact(fact));
  const content = [...warnings, ...missing];

  return [
    "## Uncertainty Report",
    "",
    content.length > 0
      ? content.join("\n")
      : "- No blocking uncertainty was found. Inferred items are marked inline."
  ].join("\n");
}

function renderRebuildPrompt(analysis: ProjectAnalysis): string {
  const projectName = safe(analysis.projectName.value ?? "the project");
  const stack = safe(analysis.techStack.map((fact) => fact.value).filter(Boolean).join(", ") || "the detected stack");
  const features = analysis.features
    .filter((feature) => feature.confidence !== "missing")
    .map((feature) => `- ${safe(feature.text)}`)
    .join("\n");
  const interfaces = analysis.interfaces.map((item) => `- ${item.kind}: ${safe(item.name)} (${safe(item.detail)})`).join("\n");
  const commands = analysis.commands.map((command) => `- ${safe(command.name)}: ${safe(command.command)}`).join("\n");

  return [
    "## Rebuild Prompt",
    "",
    "Use the following prompt with an AI coding agent:",
    "",
    "```text",
    `Rebuild a functionally similar version of ${projectName}.`,
    "",
    `Use this stack and project shape: ${stack}.`,
    "",
    `Goal: ${safe(analysis.goal.value ?? "")}`,
    "",
    "Required features:",
    features || "- Recreate the primary workflows implied by the source tree and interfaces.",
    "",
    "Required interfaces:",
    interfaces || "- Preserve the primary public interface implied by the project.",
    "",
    "Required commands:",
    commands || "- Provide clear install, run, build, and test commands appropriate for the stack.",
    "",
    "Constraints:",
    "- Do not include real secrets or private environment values.",
    "- Preserve the detected architecture and module responsibilities where practical.",
    "- Keep inferred behavior separate from confirmed facts when documenting assumptions.",
    "",
    "Acceptance criteria:",
    ...analysis.acceptanceCriteria.map((criterion) => `- ${criterion}`),
    "```"
  ].join("\n");
}

function renderExplainPrompt(analysis: ProjectAnalysis): string {
  const projectName = safe(analysis.projectName.value ?? "the project");

  return [
    "## Explanation Prompt",
    "",
    "Use the following prompt with an AI coding agent:",
    "",
    "```text",
    `Explain ${projectName} to a new maintainer.`,
    "",
    "Cover the project goal, target users, detected stack, module responsibilities, public interfaces, configuration, commands, test strategy, and uncertain inferred behavior.",
    "",
    "Use the confirmed facts as source-of-truth. Treat inferred items as assumptions and call out missing context explicitly.",
    "```"
  ].join("\n");
}

function renderHandoffPrompt(analysis: ProjectAnalysis): string {
  const projectName = safe(analysis.projectName.value ?? "the project");
  const commands = analysis.commands.map((command) => `- Run \`${safe(command.name)}\`: \`${safe(command.command)}\``).join("\n");
  const uncertainty = analysis.warnings.length
    ? analysis.warnings.map((warning) => `- ${safe(warning)}`).join("\n")
    : "- No blocking uncertainty was detected.";

  return [
    "## Handoff Prompt",
    "",
    "Use the following prompt with an AI coding agent:",
    "",
    "```text",
    `You are taking over maintenance of ${projectName}.`,
    "",
    "Use the confirmed facts in this document as the source of truth. Preserve the detected architecture, commands, interfaces, environment variable names, and test strategy.",
    "",
    "Immediate maintainer checklist:",
    commands || "- Identify install, run, build, and test commands from the project manifests before editing.",
    "",
    "Known uncertainty:",
    uncertainty,
    "",
    "Before making changes, summarize the intended edit, affected modules, risks, and validation commands.",
    "```"
  ].join("\n");
}

function renderModePrompt(analysis: ProjectAnalysis, mode: Mode): string {
  if (mode === "explain") {
    return renderExplainPrompt(analysis);
  }

  if (mode === "handoff") {
    return renderHandoffPrompt(analysis);
  }

  return renderRebuildPrompt(analysis);
}

function renderDependencies(dependencies: DependencySummary[]): string {
  if (dependencies.length === 0) {
    return "- [missing] No dependencies were found in supported manifests.";
  }

  return dependencies
    .slice(0, 40)
    .map((dependency) => {
      const version = dependency.version ? `@${dependency.version}` : "";
      return `- \`${safe(dependency.name)}${safe(version)}\` (${safe(dependency.group)})`;
    })
    .join("\n");
}

function summarizeFileKinds(analysis: ProjectAnalysis): string {
  const grouped = groupBy(analysis.files, (file) => file.kind);
  return [...grouped.entries()]
    .sort((left, right) => right[1].length - left[1].length)
    .map(([kind, files]) => `- ${titleCase(kind)}: ${files.length}`)
    .join("\n");
}

function renderFactList(facts: Fact[]): string {
  if (facts.length === 0) {
    return "- [missing] No facts found.";
  }

  return facts.map((fact) => bulletFact(fact)).join("\n");
}

function renderInsightList(insights: Insight[]): string {
  if (insights.length === 0) {
    return "- [missing] No insights found.";
  }

  return insights
    .map((insight) => {
      const evidence = insight.evidence ? ` _(source: ${safe(insight.evidence)})_` : "";
      return `- [${insight.confidence}] ${safe(insight.text)}${evidence}`;
    })
    .join("\n");
}

function bulletFact(fact: Fact): string {
  const value = fact.value ? `: ${safe(fact.value)}` : "";
  const evidence = fact.evidence ? ` _(source: ${safe(fact.evidence)})_` : "";
  return `- [${fact.confidence}] ${safe(fact.label)}${value}${evidence}`;
}

function bulletInterface(item: InterfaceSummary): string {
  const evidence = item.evidence ? ` _(source: ${safe(item.evidence)})_` : "";
  return `- [${item.confidence}] \`${safe(item.name)}\`: ${safe(item.detail)}${evidence}`;
}

function bulletCommand(command: CommandSummary): string {
  return `- [confirmed] \`${safe(command.name)}\`: \`${safe(command.command)}\` _(source: ${safe(command.source)})_`;
}

function formatFactInline(fact: Fact): string {
  const value = safe(fact.value ?? fact.label);
  const evidence = fact.evidence ? `, source: ${safe(fact.evidence)}` : "";
  return `\`${value}\` [${fact.confidence}${evidence}]`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function safe(value: string): string {
  return sanitizePromptValue(value);
}

function groupBy<T, TKey>(items: T[], getKey: (item: T) => TKey): Map<TKey, T[]> {
  const grouped = new Map<TKey, T[]>();

  for (const item of items) {
    const key = getKey(item);
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }

  return grouped;
}

function titleCase(value: string): string {
  if (value === "api") {
    return "API";
  }

  if (value === "cli") {
    return "CLI";
  }

  if (value === "data-model") {
    return "Data Models";
  }

  return value
    .split("-")
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}
