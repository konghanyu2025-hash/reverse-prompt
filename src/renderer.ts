import {
  CommandSummary,
  DependencySummary,
  Fact,
  Insight,
  InterfaceSummary,
  Mode,
  OutputLanguage,
  ProjectAnalysis
} from "./types.js";
import { sanitizePromptValue } from "./sanitize.js";
import {
  complexityLabel,
  confidenceLabel,
  directoryResponsibility,
  factLabel,
  fileKindLabel,
  generatedText,
  sectionTitle,
  titleForMode
} from "./i18n.js";

export interface RenderOptions {
  mode: Mode;
  language?: OutputLanguage;
  budget?: number;
}

export function renderMarkdown(analysis: ProjectAnalysis, options: RenderOptions): string {
  const language = options.language ?? "en";
  const sections = [
    renderHeader(analysis, options.mode, language),
    renderScanSummary(analysis, language),
    renderGoal(analysis, language),
    renderTargetUsers(analysis, language),
    renderTechStack(analysis, language),
    renderFeatures(analysis, language),
    renderArchitecture(analysis, language),
    renderInterfaces(analysis, language),
    renderCommands(analysis, language),
    renderConfiguration(analysis, language),
    renderConstraints(analysis, language),
    renderAcceptanceCriteria(analysis, language),
    renderUncertainty(analysis, language),
    renderModePrompt(analysis, options.mode, language)
  ];

  const markdown = sections.filter(Boolean).join("\n\n").trimEnd() + "\n";
  return enforceBudget(markdown, options.budget, language);
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function enforceBudget(markdown: string, budget?: number, language: OutputLanguage = "en"): string {
  if (!budget || budget <= 0 || estimateTokens(markdown) <= budget) {
    return markdown;
  }

  const note =
    language === "zh-CN"
      ? "\n\n> 输出已截断以满足请求的 token 预算。\n"
      : "\n\n> Output truncated to respect the requested token budget.\n";
  const maxChars = Math.max(0, budget * 4 - note.length);
  return `${markdown.slice(0, maxChars).trimEnd()}${note}`;
}

function renderHeader(analysis: ProjectAnalysis, mode: Mode, language: OutputLanguage): string {
  if (language === "zh-CN") {
    return [
      `# ${titleForMode(mode, language)}`,
      "",
      `生成自：\`${safe(analysis.rootPath)}\``,
      `项目：${formatFactInline(analysis.projectName, language)}`,
      `模式：\`${mode}\``
    ].join("\n");
  }

  return [
    `# ${titleForMode(mode, language)}`,
    "",
    `Generated from: \`${safe(analysis.rootPath)}\``,
    `Project: ${formatFactInline(analysis.projectName, language)}`,
    `Mode: \`${mode}\``
  ].join("\n");
}

function renderScanSummary(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const languages = analysis.stats.languages.length
    ? analysis.stats.languages.map((item) => `${item.language} (${item.files})`).join(", ")
    : generatedText("No implementation languages detected", language);
  const reasons = analysis.complexity.reasons.map((reason) => safe(generatedText(reason, language))).join("; ");

  if (language === "zh-CN") {
    return [
      `## ${sectionTitle("scanSummary", language)}`,
      "",
      `- 分析文件数：${analysis.stats.totalFiles}`,
      `- 源码/测试/配置/文档/资源：${analysis.stats.sourceFiles}/${analysis.stats.testFiles}/${analysis.stats.configFiles}/${analysis.stats.documentationFiles}/${analysis.stats.assetFiles}`,
      `- 扫描总大小：${formatBytes(analysis.stats.totalBytes)}`,
      `- 语言：${safe(languages)}`,
      `- 复杂度：${complexityLabel(analysis.complexity.level, language)}（分数 ${analysis.complexity.score}；${reasons}）`
    ].join("\n");
  }

  return [
    `## ${sectionTitle("scanSummary", language)}`,
    "",
    `- Files analyzed: ${analysis.stats.totalFiles}`,
    `- Source/test/config/docs/assets: ${analysis.stats.sourceFiles}/${analysis.stats.testFiles}/${analysis.stats.configFiles}/${analysis.stats.documentationFiles}/${analysis.stats.assetFiles}`,
    `- Total scanned size: ${formatBytes(analysis.stats.totalBytes)}`,
    `- Languages: ${safe(languages)}`,
    `- Complexity: ${complexityLabel(analysis.complexity.level, language)} (score ${analysis.complexity.score}; ${reasons})`
  ].join("\n");
}

function renderGoal(analysis: ProjectAnalysis, language: OutputLanguage): string {
  return [`## ${sectionTitle("goal", language)}`, "", bulletFact(analysis.goal, language)].join("\n");
}

function renderTargetUsers(analysis: ProjectAnalysis, language: OutputLanguage): string {
  return [`## ${sectionTitle("targetUsers", language)}`, "", renderFactList(analysis.targetUsers, language)].join("\n");
}

function renderTechStack(analysis: ProjectAnalysis, language: OutputLanguage): string {
  return [
    `## ${sectionTitle("techStack", language)}`,
    "",
    renderFactList(analysis.techStack, language),
    "",
    `### ${sectionTitle("dependencies", language)}`,
    "",
    renderDependencies(analysis.dependencies, language)
  ].join("\n");
}

function renderFeatures(analysis: ProjectAnalysis, language: OutputLanguage): string {
  return [`## ${sectionTitle("features", language)}`, "", renderInsightList(analysis.features, language)].join("\n");
}

function renderArchitecture(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const directories = analysis.directories.length
    ? analysis.directories
        .map(
          (directory) => {
            const fileCount = language === "zh-CN" ? `（${directory.fileCount} 个文件）` : `(${directory.fileCount} files)`;
            return `- [${confidenceLabel(directory.confidence, language)}] \`${safe(directory.path)}/\` ${fileCount}: ${safe(directoryResponsibility(directory.responsibility, language))}`;
          }
        )
        .join("\n")
    : `- [${confidenceLabel("missing", language)}] ${generatedText("No top-level source directories were found.", language)}`;

  return [
    `## ${sectionTitle("architecture", language)}`,
    "",
    directories,
    "",
    `### ${sectionTitle("fileMix", language)}`,
    "",
    summarizeFileKinds(analysis, language)
  ].join("\n");
}

function renderInterfaces(analysis: ProjectAnalysis, language: OutputLanguage): string {
  if (analysis.interfaces.length === 0) {
    const empty = language === "zh-CN"
      ? "没有检测到 API、CLI、页面或数据模型接口。"
      : "No API, CLI, page, or data model interfaces were detected.";
    return [`## ${sectionTitle("interfaces", language)}`, "", `- [${confidenceLabel("missing", language)}] ${empty}`].join("\n");
  }

  const grouped = groupBy(analysis.interfaces, (item) => item.kind);
  const groups = [...grouped.entries()].map(([kind, items]) => {
    const body = items.map((item) => bulletInterface(item, language)).join("\n");
    return `### ${interfaceTitle(kind, language)}\n\n${body}`;
  });

  return [`## ${sectionTitle("interfaces", language)}`, ...groups].join("\n\n");
}

function renderCommands(analysis: ProjectAnalysis, language: OutputLanguage): string {
  if (analysis.commands.length === 0) {
    return [
      `## ${sectionTitle("commands", language)}`,
      "",
      `- [${confidenceLabel("missing", language)}] ${generatedText("No runnable commands were found in package scripts or Makefile targets.", language)}`
    ].join("\n");
  }

  const commands = analysis.commands.map((command) => bulletCommand(command, language)).join("\n");
  return [`## ${sectionTitle("commands", language)}`, "", commands].join("\n");
}

function renderConfiguration(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const configFiles = analysis.configFiles.length
    ? renderFactList(analysis.configFiles, language)
    : `- [${confidenceLabel("missing", language)}] ${generatedText("No config files were detected.", language)}`;
  const envVars = analysis.envVars.length
    ? renderFactList(analysis.envVars, language)
    : `- [${confidenceLabel("missing", language)}] ${generatedText("No environment variables or safe env example files were detected.", language)}`;

  return [
    `## ${sectionTitle("configuration", language)}`,
    "",
    `### ${sectionTitle("configFiles", language)}`,
    "",
    configFiles,
    "",
    `### ${sectionTitle("environmentVariables", language)}`,
    "",
    envVars
  ].join("\n");
}

function renderConstraints(analysis: ProjectAnalysis, language: OutputLanguage): string {
  return [`## ${sectionTitle("constraints", language)}`, "", renderInsightList(analysis.constraints, language)].join("\n");
}

function renderAcceptanceCriteria(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const criteria = analysis.acceptanceCriteria.map((item) => `- ${safe(generatedText(item, language))}`).join("\n");
  return [`## ${sectionTitle("acceptanceCriteria", language)}`, "", criteria].join("\n");
}

function renderUncertainty(analysis: ProjectAnalysis, language: OutputLanguage): string {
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

  const warnings = analysis.warnings.map((warning) => `- ${safe(generatedText(warning, language))}`);
  const missing = missingFacts.map((fact) => bulletFact(fact, language));
  const content = [...warnings, ...missing];

  return [
    `## ${sectionTitle("uncertaintyReport", language)}`,
    "",
    content.length > 0
      ? content.join("\n")
      : `- ${generatedText("No blocking uncertainty was found. Inferred items are marked inline.", language)}`
  ].join("\n");
}

function renderRebuildPrompt(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const projectName = safe(analysis.projectName.value ?? "the project");
  const stack = safe(analysis.techStack.map((fact) => fact.value).filter(Boolean).join(", ") || "the detected stack");
  const features = analysis.features
    .filter((feature) => feature.confidence !== "missing")
    .map((feature) => `- ${safe(generatedText(feature.text, language))}`)
    .join("\n");
  const interfaces = analysis.interfaces.map((item) => `- ${item.kind}: ${safe(item.name)} (${safe(item.detail)})`).join("\n");
  const commands = analysis.commands.map((command) => `- ${safe(command.name)}: ${safe(command.command)}`).join("\n");

  if (language === "zh-CN") {
    return [
      `## ${sectionTitle("rebuildPrompt", language)}`,
      "",
      generatedText("Use the following prompt with an AI coding agent:", language),
      "",
      "```text",
      `重建一个与 ${projectName} 功能相似的项目。`,
      "",
      `使用以下技术栈和项目形态：${stack}。`,
      "",
      `目标：${safe(generatedText(analysis.goal.value ?? "", language))}`,
      "",
      "必需功能：",
      features || "- 重建源码树和接口暗示的主要工作流。",
      "",
      "必需接口：",
      interfaces || "- 保留项目暗示的主要公开接口。",
      "",
      "必需命令：",
      commands || "- 按技术栈提供清晰的安装、运行、构建和测试命令。",
      "",
      "约束：",
      "- 不包含真实密钥或私有环境变量值。",
      "- 尽量保留检测到的架构和模块职责。",
      "- 文档中需要区分已确认事实和推断行为。",
      "",
      "验收标准：",
      ...analysis.acceptanceCriteria.map((criterion) => `- ${safe(generatedText(criterion, language))}`),
      "```"
    ].join("\n");
  }

  return [
    `## ${sectionTitle("rebuildPrompt", language)}`,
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
    ...analysis.acceptanceCriteria.map((criterion) => `- ${safe(generatedText(criterion, language))}`),
    "```"
  ].join("\n");
}

function renderExplainPrompt(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const projectName = safe(analysis.projectName.value ?? "the project");

  if (language === "zh-CN") {
    return [
      `## ${sectionTitle("explainPrompt", language)}`,
      "",
      generatedText("Use the following prompt with an AI coding agent:", language),
      "",
      "```text",
      `向新维护者解释 ${projectName}。`,
      "",
      "覆盖项目目标、目标用户、检测到的技术栈、模块职责、公开接口、配置、命令、测试策略和不确定的推断行为。",
      "",
      "以已确认事实为准。将推断项作为假设处理，并明确指出缺失上下文。",
      "```"
    ].join("\n");
  }

  return [
    `## ${sectionTitle("explainPrompt", language)}`,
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

function renderHandoffPrompt(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const projectName = safe(analysis.projectName.value ?? "the project");
  const uncertainty = analysis.warnings.length
    ? analysis.warnings.map((warning) => `- ${safe(generatedText(warning, language))}`).join("\n")
    : `- ${generatedText("No blocking uncertainty was detected.", language)}`;

  if (language === "zh-CN") {
    const commands = analysis.commands
      .map((command) => `- 运行 \`${safe(command.name)}\`：\`${safe(command.command)}\``)
      .join("\n");

    return [
      `## ${sectionTitle("handoffPrompt", language)}`,
      "",
      generatedText("Use the following prompt with an AI coding agent:", language),
      "",
      "```text",
      `你正在接手维护 ${projectName}。`,
      "",
      "以本文档中的已确认事实作为事实来源。保留检测到的架构、命令、接口、环境变量名称和测试策略。",
      "",
      "维护者交接清单：",
      commands || "- 编辑前先从项目清单中确认安装、运行、构建和测试命令。",
      "",
      `${sectionTitle("knownUncertainty", language)}：`,
      uncertainty,
      "",
      "修改前，先总结预期改动、受影响模块、风险和验证命令。",
      "```"
    ].join("\n");
  }

  const commands = analysis.commands.map((command) => `- Run \`${safe(command.name)}\`: \`${safe(command.command)}\``).join("\n");

  return [
    `## ${sectionTitle("handoffPrompt", language)}`,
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

function renderModePrompt(analysis: ProjectAnalysis, mode: Mode, language: OutputLanguage): string {
  if (mode === "explain") {
    return renderExplainPrompt(analysis, language);
  }

  if (mode === "handoff") {
    return renderHandoffPrompt(analysis, language);
  }

  return renderRebuildPrompt(analysis, language);
}

function renderDependencies(dependencies: DependencySummary[], language: OutputLanguage): string {
  if (dependencies.length === 0) {
    return `- [${confidenceLabel("missing", language)}] ${generatedText("No dependencies were found in supported manifests.", language)}`;
  }

  return dependencies
    .slice(0, 40)
    .map((dependency) => {
      const version = dependency.version ? `@${dependency.version}` : "";
      return `- \`${safe(dependency.name)}${safe(version)}\` (${safe(dependency.group)})`;
    })
    .join("\n");
}

function summarizeFileKinds(analysis: ProjectAnalysis, language: OutputLanguage): string {
  const grouped = groupBy(analysis.files, (file) => file.kind);
  return [...grouped.entries()]
    .sort((left, right) => right[1].length - left[1].length)
    .map(([kind, files]) => `- ${fileKindLabel(kind, language)}: ${files.length}`)
    .join("\n");
}

function renderFactList(facts: Fact[], language: OutputLanguage): string {
  if (facts.length === 0) {
    return `- [${confidenceLabel("missing", language)}] ${language === "zh-CN" ? "没有发现事实。" : "No facts found."}`;
  }

  return facts.map((fact) => bulletFact(fact, language)).join("\n");
}

function renderInsightList(insights: Insight[], language: OutputLanguage): string {
  if (insights.length === 0) {
    return `- [${confidenceLabel("missing", language)}] ${language === "zh-CN" ? "没有发现洞察。" : "No insights found."}`;
  }

  return insights
    .map((insight) => {
      const evidence = insight.evidence ? ` _(source: ${safe(insight.evidence)})_` : "";
      return `- [${confidenceLabel(insight.confidence, language)}] ${safe(generatedText(insight.text, language))}${evidence}`;
    })
    .join("\n");
}

function bulletFact(fact: Fact, language: OutputLanguage): string {
  const value = fact.value ? `: ${safe(generatedText(fact.value, language))}` : "";
  const evidence = fact.evidence ? ` _(source: ${safe(fact.evidence)})_` : "";
  return `- [${confidenceLabel(fact.confidence, language)}] ${safe(factLabel(fact.label, language))}${value}${evidence}`;
}

function bulletInterface(item: InterfaceSummary, language: OutputLanguage): string {
  const evidence = item.evidence ? ` _(source: ${safe(item.evidence)})_` : "";
  return `- [${confidenceLabel(item.confidence, language)}] \`${safe(item.name)}\`: ${safe(item.detail)}${evidence}`;
}

function bulletCommand(command: CommandSummary, language: OutputLanguage): string {
  return `- [${confidenceLabel("confirmed", language)}] \`${safe(command.name)}\`: \`${safe(command.command)}\` _(source: ${safe(command.source)})_`;
}

function formatFactInline(fact: Fact, language: OutputLanguage): string {
  const value = safe(fact.value ?? fact.label);
  const evidence = fact.evidence ? `, source: ${safe(fact.evidence)}` : "";
  return `\`${value}\` [${confidenceLabel(fact.confidence, language)}${evidence}]`;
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

function interfaceTitle(value: InterfaceSummary["kind"], language: OutputLanguage): string {
  if (language === "zh-CN") {
    const labels: Record<InterfaceSummary["kind"], string> = {
      api: "API",
      cli: "CLI",
      "data-model": "数据模型",
      module: "模块",
      page: "页面"
    };

    return labels[value];
  }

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
