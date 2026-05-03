import assert from "node:assert/strict";
import test from "node:test";
import { sanitizePromptValue } from "./sanitize.js";

test("sanitizePromptValue redacts common secret shapes", () => {
  const input = [
    "OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz123456",
    "Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456",
    "github_pat_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890",
    "AKIAABCDEFGHIJKLMNOP"
  ].join("\n");
  const output = sanitizePromptValue(input);

  assert.doesNotMatch(output, /sk-abcdefghijklmnopqrstuvwxyz123456/);
  assert.doesNotMatch(output, /Bearer abcdefghijklmnopqrstuvwxyz123456/);
  assert.doesNotMatch(output, /github_pat_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890/);
  assert.doesNotMatch(output, /AKIAABCDEFGHIJKLMNOP/);
  assert.match(output, /OPENAI_API_KEY=\[redacted\]/);
});
