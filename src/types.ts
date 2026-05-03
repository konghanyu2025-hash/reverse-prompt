export type Confidence = "confirmed" | "inferred" | "missing";

export type Mode = "rebuild" | "explain" | "handoff";

export type OutputLanguage = "en" | "zh-CN";

export interface CliOptions {
  targetPath: string;
  outputPath: string;
  mode: Mode;
  language: OutputLanguage;
  budget?: number;
  includePatterns: string[];
  ignorePatterns: string[];
}

export interface DiscoveredFile {
  absolutePath: string;
  relativePath: string;
  sizeBytes: number;
  extension: string;
  kind: FileKind;
  content?: string;
}

export type FileKind =
  | "source"
  | "test"
  | "config"
  | "documentation"
  | "environment"
  | "asset"
  | "lock"
  | "other";

export interface Fact {
  label: string;
  value?: string;
  confidence: Confidence;
  evidence?: string;
}

export interface DirectorySummary {
  path: string;
  fileCount: number;
  responsibility: string;
  confidence: Confidence;
}

export interface DependencySummary {
  name: string;
  version: string;
  group: string;
}

export interface CommandSummary {
  name: string;
  command: string;
  source: string;
}

export interface InterfaceSummary {
  kind: "api" | "cli" | "page" | "data-model" | "module";
  name: string;
  detail: string;
  confidence: Confidence;
  evidence?: string;
}

export interface Insight {
  text: string;
  confidence: Confidence;
  evidence?: string;
}

export interface LanguageSummary {
  language: string;
  files: number;
}

export interface ProjectStats {
  totalFiles: number;
  totalBytes: number;
  sourceFiles: number;
  testFiles: number;
  configFiles: number;
  documentationFiles: number;
  assetFiles: number;
  languages: LanguageSummary[];
}

export interface ComplexitySummary {
  level: "low" | "medium" | "high";
  score: number;
  reasons: string[];
}

export interface ProjectAnalysis {
  rootPath: string;
  projectName: Fact;
  goal: Fact;
  stats: ProjectStats;
  complexity: ComplexitySummary;
  targetUsers: Fact[];
  techStack: Fact[];
  dependencies: DependencySummary[];
  commands: CommandSummary[];
  directories: DirectorySummary[];
  features: Insight[];
  interfaces: InterfaceSummary[];
  envVars: Fact[];
  configFiles: Fact[];
  constraints: Insight[];
  acceptanceCriteria: string[];
  files: DiscoveredFile[];
  warnings: string[];
}
