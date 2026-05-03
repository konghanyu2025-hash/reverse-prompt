import { Confidence, FileKind, Mode, OutputLanguage } from "./types.js";

export function normalizeLanguage(value: string): OutputLanguage | undefined {
  const normalized = value.trim().toLowerCase();

  if (normalized === "en" || normalized === "en-us" || normalized === "english") {
    return "en";
  }

  if (normalized === "zh" || normalized === "zh-cn" || normalized === "zh-hans" || normalized === "cn") {
    return "zh-CN";
  }

  return undefined;
}

export function titleForMode(mode: Mode, language: OutputLanguage): string {
  if (language === "zh-CN") {
    if (mode === "explain") {
      return "AI 项目解释提示词";
    }

    if (mode === "handoff") {
      return "AI 项目交接提示词";
    }

    return "AI 项目重建提示词";
  }

  if (mode === "explain") {
    return "AI Project Explanation Prompt";
  }

  if (mode === "handoff") {
    return "AI Project Handoff Prompt";
  }

  return "AI Project Reconstruction Prompt";
}

export function confidenceLabel(confidence: Confidence, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return confidence;
  }

  const labels: Record<Confidence, string> = {
    confirmed: "已确认",
    inferred: "推断",
    missing: "缺失"
  };

  return labels[confidence];
}

export function sectionTitle(key: SectionKey, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return EN_SECTIONS[key];
  }

  return ZH_SECTIONS[key];
}

export function factLabel(label: string, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return label;
  }

  return ZH_FACT_LABELS[label] ?? label;
}

export function generatedText(text: string, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return text;
  }

  const exact = ZH_EXACT_TEXT[text];
  if (exact) {
    return exact;
  }

  const command = text.match(/^The `(.+)` command runs successfully: `(.+)`\.$/);
  if (command) {
    return `\`${command[1]}\` 命令可以成功运行：\`${command[2]}\`。`;
  }

  const cli = text.match(/^Provides a command-line interface via (.+)\.$/);
  if (cli) {
    return `通过 ${cli[1]} 提供命令行接口。`;
  }

  const apis = text.match(/^Exposes (\d+) API endpoint(s?) detected from route handlers\.$/);
  if (apis) {
    return `从路由处理器检测到 ${apis[1]} 个 API 端点。`;
  }

  const pages = text.match(/^Defines (\d+) routed page(s?) for a web user interface\.$/);
  if (pages) {
    return `为 Web 用户界面定义了 ${pages[1]} 个路由页面。`;
  }

  const components = text.match(/^Uses (\d+) reusable component file(s?)\.$/);
  if (components) {
    return `使用 ${components[1]} 个可复用组件文件。`;
  }

  return text;
}

export function directoryResponsibility(text: string, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return text;
  }

  return ZH_EXACT_TEXT[text] ?? text;
}

export function fileKindLabel(kind: FileKind, language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return titleCase(kind);
  }

  const labels: Record<FileKind, string> = {
    asset: "资源",
    config: "配置",
    documentation: "文档",
    environment: "环境",
    lock: "锁文件",
    other: "其他",
    source: "源码",
    test: "测试"
  };

  return labels[kind];
}

export function complexityLabel(level: "low" | "medium" | "high", language: OutputLanguage): string {
  if (language !== "zh-CN") {
    return level;
  }

  return {
    low: "低",
    medium: "中",
    high: "高"
  }[level];
}

export type SectionKey =
  | "acceptanceCriteria"
  | "architecture"
  | "commands"
  | "configuration"
  | "configFiles"
  | "constraints"
  | "dependencies"
  | "environmentVariables"
  | "features"
  | "fileMix"
  | "goal"
  | "interfaces"
  | "knownUncertainty"
  | "rebuildPrompt"
  | "explainPrompt"
  | "handoffPrompt"
  | "scanSummary"
  | "targetUsers"
  | "techStack"
  | "uncertaintyReport";

const EN_SECTIONS: Record<SectionKey, string> = {
  acceptanceCriteria: "Acceptance Criteria",
  architecture: "Architecture",
  commands: "Commands",
  configuration: "Configuration",
  configFiles: "Config Files",
  constraints: "Constraints",
  dependencies: "Dependencies",
  environmentVariables: "Environment Variables",
  explainPrompt: "Explanation Prompt",
  features: "Features",
  fileMix: "File Mix",
  goal: "Goal",
  handoffPrompt: "Handoff Prompt",
  interfaces: "Interfaces",
  knownUncertainty: "Known uncertainty",
  rebuildPrompt: "Rebuild Prompt",
  scanSummary: "Scan Summary",
  targetUsers: "Target Users",
  techStack: "Tech Stack",
  uncertaintyReport: "Uncertainty Report"
};

const ZH_SECTIONS: Record<SectionKey, string> = {
  acceptanceCriteria: "验收标准",
  architecture: "架构",
  commands: "命令",
  configuration: "配置",
  configFiles: "配置文件",
  constraints: "约束",
  dependencies: "依赖",
  environmentVariables: "环境变量",
  explainPrompt: "解释提示词",
  features: "功能",
  fileMix: "文件构成",
  goal: "目标",
  handoffPrompt: "交接提示词",
  interfaces: "接口",
  knownUncertainty: "已知不确定性",
  rebuildPrompt: "重建提示词",
  scanSummary: "扫描摘要",
  targetUsers: "目标用户",
  techStack: "技术栈",
  uncertaintyReport: "不确定性报告"
};

const ZH_FACT_LABELS: Record<string, string> = {
  "Configuration file": "配置文件",
  Dependency: "依赖",
  "Environment variable": "环境变量",
  Feature: "功能",
  Language: "语言",
  "Module format": "模块格式",
  "Package manager": "包管理器",
  "Project goal": "项目目标",
  "Project name": "项目名称",
  "Python dependency": "Python 依赖",
  Runtime: "运行时",
  "Target users": "目标用户",
  "Test framework": "测试框架"
};

const ZH_EXACT_TEXT: Record<string, string> = {
  "25 or more analyzed files": "分析文件数不少于 25 个",
  "5 or more dependencies": "依赖数不少于 5 个",
  "8 or more analyzed files": "分析文件数不少于 8 个",
  "80 or more analyzed files": "分析文件数不少于 80 个",
  "15 or more dependencies": "依赖数不少于 15 个",
  "20 or more detected interfaces": "检测到不少于 20 个接口",
  "40 or more dependencies": "依赖数不少于 40 个",
  "4 or more implementation languages": "实现语言不少于 4 种",
  "API clients or developers integrating with HTTP endpoints.": "集成 HTTP 端点的 API 客户端或开发者。",
  "application routes, layouts, and UI surfaces": "应用路由、布局和界面",
  "API handlers or service endpoints": "API 处理器或服务端点",
  "automated tests or test commands.": "自动化测试或测试命令。",
  "Configuration file": "配置文件",
  "database migrations": "数据库迁移",
  "database schema and Prisma configuration": "数据库 schema 和 Prisma 配置",
  "Detected API endpoints are recreated with compatible paths and HTTP methods.": "检测到的 API 端点需要以兼容的路径和 HTTP 方法重建。",
  "Detected routed pages are recreated with equivalent user-visible behavior.": "检测到的路由页面需要重建为等价的用户可见行为。",
  "developer or automation scripts": "开发者脚本或自动化脚本",
  "Developers or technical users running the tool from a terminal.": "在终端中运行工具的开发者或技术用户。",
  "documentation and project notes": "文档和项目说明",
  "Do not copy real secret files; only document environment variable names and example files.": "不要复制真实密钥文件；只记录环境变量名称和示例文件。",
  "frontend framework or page files": "前端框架或页面文件",
  "Includes automated tests or test commands.": "包含自动化测试或测试命令。",
  "Install dependencies with the package manager used by the project.": "使用项目采用的包管理器安装依赖。",
  "Install the dependencies documented by the detected project manifests.": "安装检测到的项目清单中记录的依赖。",
  "Keep generated or vendored directories out of the AI reconstruction context.": "不要把生成目录或第三方 vendored 目录放入 AI 重建上下文。",
  "Keep the existing test strategy represented by test files and scripts.": "保留测试文件和脚本体现出的现有测试策略。",
  "Maintainers who need repeatable build and test workflows.": "需要可重复构建和测试流程的维护者。",
  "multiple detected interfaces": "检测到多个接口",
  "multiple implementation languages": "存在多种实现语言",
  "No analyzable files were discovered.": "没有发现可分析文件。",
  "No blocking uncertainty was detected.": "没有检测到阻塞性不确定信息。",
  "No blocking uncertainty was found. Inferred items are marked inline.": "未发现阻塞性不确定信息。推断项已在正文中标注。",
  "No clear target audience was found in project metadata.": "项目元数据中没有发现明确目标用户。",
  "No config files were detected.": "没有检测到配置文件。",
  "No dependencies were found in supported manifests.": "支持的清单文件中没有发现依赖。",
  "No environment variables or safe env example files were detected.": "没有检测到环境变量或安全的环境变量示例文件。",
  "No explicit feature list was found.": "没有发现明确的功能列表。",
  "No explicit features were found; derive feature requirements from source files and interfaces.": "没有发现明确功能；请从源码文件和接口推导功能需求。",
  "No explicit project description was found.": "没有发现明确的项目描述。",
  "No explicit project goal was found in package metadata or README content.": "package 元数据或 README 中没有发现明确项目目标。",
  "No implementation languages detected": "未检测到实现语言",
  "No runnable commands were found in package scripts or Makefile targets.": "package scripts 或 Makefile target 中没有发现可运行命令。",
  "No top-level source directories were found.": "没有发现顶层源码目录。",
  "Package manager": "包管理器",
  "page routes or routed views": "页面路由或路由视图",
  "Preserve TypeScript types and compile-time checks in the rebuilt project.": "在重建项目中保留 TypeScript 类型和编译期检查。",
  "primary application source code": "主要应用源码",
  "project configuration": "项目配置",
  "project source or support files": "项目源码或支持文件",
  "reusable UI components": "可复用 UI 组件",
  "server-side application code": "服务端应用代码",
  "shared application libraries": "共享应用库",
  "shared utility functions": "共享工具函数",
  "small project footprint": "项目规模较小",
  "static public assets": "静态公开资源",
  "Target users": "目标用户",
  "test command": "测试命令",
  "test files": "测试文件",
  "test fixtures and automated tests": "测试 fixture 和自动化测试",
  "The rebuilt project exposes the same primary interfaces and documented workflows.": "重建项目需要暴露相同的主要接口和已记录工作流。",
  "TypeScript dependency or source files": "TypeScript 依赖或源码文件",
  "Use the following prompt with an AI coding agent:": "将下面的提示词交给 AI 编程代理使用：",
  "Web application users interacting through routed pages or UI components.": "通过路由页面或 UI 组件交互的 Web 应用用户。"
};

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
