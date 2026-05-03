import assert from "node:assert/strict";
import test from "node:test";
import { enforceBudget, estimateTokens } from "./renderer.js";

test("enforceBudget truncates oversized markdown to the requested approximate token budget", () => {
  const markdown = `${"a".repeat(1000)}\n`;
  const budget = 80;
  const truncated = enforceBudget(markdown, budget);

  assert.ok(estimateTokens(truncated) <= budget);
  assert.match(truncated, /Output truncated/);
});
