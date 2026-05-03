# reverse-prompt

`reverse-prompt` is a local-first CLI that turns a complete project into a structured AI prompt. It focuses on project intent, architecture, interfaces, constraints, and acceptance criteria instead of dumping the whole repository into one context blob.

## Install

```bash
npm install -g reverse-prompt
```

For local development:

```bash
npm install
npm run build
node dist/cli.js ./fixtures/example
```

## Usage

```bash
reverse-prompt ./my-project
reverse-prompt ./my-project --output prompt.md
reverse-prompt ./my-project --mode rebuild
reverse-prompt ./my-project --mode explain
reverse-prompt ./my-project --mode handoff
reverse-prompt ./my-project --language zh-CN
reverse-prompt ./my-project --budget 20000
reverse-prompt ./my-project --include "src/**,README.md"
reverse-prompt ./my-project --ignore "node_modules,dist,.next"
```

The default output file is `reverse-prompt.md`.

## Modes

- `rebuild`: generate a prompt for rebuilding a functionally similar project.
- `explain`: generate a project handoff and understanding document.
- `handoff`: generate a maintainer-oriented AI handoff prompt.

## Languages

English is the default output language. Use Simplified Chinese with:

```bash
reverse-prompt ./my-project --language zh-CN
```

The Chinese renderer translates the generated prompt structure, labels, confidence states, scan summary, and built-in guidance. Source-derived project text stays in its original language.

## What It Extracts

- Project goal and likely audience.
- Tech stack, dependencies, build tools, and test frameworks.
- Directory structure and module responsibilities.
- API routes, pages, CLI entrypoints, and data model hints.
- Environment variables and configuration files.
- Commands for running, building, and testing.
- Scan summary, language mix, and complexity level.
- Confidence labels for confirmed facts, inferred conclusions, and missing information.
- Output redaction for common token, key, and secret shapes.

## Development

```bash
npm install
npm test
```
