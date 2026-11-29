import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { countTokens, DEFAULT_TOKENIZER } from "../tokencount.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "..", "tokencount.js");
const PKG = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "package.json"), "utf8")
);

function runCli(args = [], { input } = {}) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    input,
    encoding: "utf8",
  });
}

test("--version matches package.json version", () => {
  const result = runCli(["--version"]);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), PKG.version);
});

test("--help prints usage and tokenizer option without duplicate default text", () => {
  const result = runCli(["--help"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /-t, --tokenizer <name>/);
  assert.doesNotMatch(result.stdout, /\(default:.*\)\s*\(default:/);
});

test("counts tokens from stdin", () => {
  const result = runCli([], { input: "hello world\n" });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), "3");
});

test("reports empty stdin cleanly", () => {
  const result = runCli([], { input: "   \n" });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), "Token count: 0 (empty input)");
});

test("counts tokens from a file path", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tcnt-test-"));
  const file = path.join(dir, "sample.txt");
  try {
    fs.writeFileSync(file, "hello world", "utf8");
    const result = runCli([file]);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), "2");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("supports -t gemini-text fallback with warning", () => {
  const result = runCli(["-t", "gemini-text"], { input: "hello world" });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), "2");
  assert.match(result.stderr, /Warning: On-device Gemini text tokenizer/);
});

test("exits 1 for missing file", () => {
  const result = runCli(["/nonexistent/path/to/does-not-exist.txt"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Error: File not found/);
});

test("exits 1 when given a directory instead of a file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tcnt-dir-"));
  try {
    const result = runCli([dir]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Error: Could not read file as text/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("exits 1 for unknown tokenizer", () => {
  const result = runCli(["--tokenizer", "bogus"], { input: "hello world" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Error: Unknown tokenizer "bogus"/);
});

test("countTokens helper counts tokens and rejects unknown tokenizers", () => {
  assert.equal(countTokens("hello world", DEFAULT_TOKENIZER), 2);
  assert.throws(() => countTokens("hello world", "unknown"), /Unknown tokenizer/);
});
