#!/usr/bin/env node

import { program } from "commander";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { get_encoding } from "tiktoken";

const pkg = JSON.parse(
  fs.readFileSync(new URL("./package.json", import.meta.url), "utf8")
);

// Default tokenizer
export const DEFAULT_TOKENIZER = "openai-tiktoken";
// For now, gpt-2 is a common encoding name used by tiktoken.
// We might change this if we find a more specific one for general OpenAI models or make it model-specific.
export const TIKTOKEN_ENCODING_MODEL = "gpt2";

export function countTokens(textContent, tokenizer = DEFAULT_TOKENIZER) {
  const selectedTokenizer = tokenizer.toLowerCase();

  if (selectedTokenizer === "openai-tiktoken") {
    const encoding = get_encoding(TIKTOKEN_ENCODING_MODEL);
    try {
      return encoding.encode(textContent).length;
    } finally {
      encoding.free();
    }
  }

  if (selectedTokenizer === "gemini-text") {
    console.warn(
      `Warning: On-device Gemini text tokenizer is not yet implemented. Using '${DEFAULT_TOKENIZER}' as fallback.`
    );
    const encoding = get_encoding(TIKTOKEN_ENCODING_MODEL);
    try {
      return encoding.encode(textContent).length;
    } finally {
      encoding.free();
    }
  }

  throw new Error(
    `Unknown tokenizer "${tokenizer}". Supported: "openai-tiktoken", "gemini-text" (placeholder).`
  );
}

program
  .version(pkg.version)
  .description("A CLI tool to count LLM tokens in text files.")
  .option(
    "-t, --tokenizer <name>",
    "Specify the tokenizer to use",
    DEFAULT_TOKENIZER
  )
  .argument(
    "[filePath]",
    "Path to the text file to process. Reads from stdin if not provided."
  )
  .action(async (filePath, options) => {
    try {
      let textContent = "";

      if (filePath) {
        // Read from file
        if (!fs.existsSync(filePath)) {
          console.error(`Error: File not found - ${filePath}`);
          process.exit(1);
        }
        try {
          textContent = fs.readFileSync(filePath, "utf8");
        } catch (err) {
          console.error(
            `Error: Could not read file as text - ${filePath}. This tool only supports text files.`
          );
          console.error(`Details: ${err.message}`);
          process.exit(1);
        }
      } else {
        if (process.stdin.isTTY) {
          program.outputHelp();
          return;
        }
        // Read from stdin
        textContent = await readStdin();
      }

      if (textContent.trim() === "") {
        console.log("Token count: 0 (empty input)");
        return;
      }

      let tokenCount;
      try {
        tokenCount = countTokens(textContent, options.tokenizer);
      } catch (err) {
        console.error(`Error: ${err.message}`);
        process.exit(1);
      }

      console.log(tokenCount);
    } catch (error) {
      console.error("An unexpected error occurred:", error.message);
      if (error.stack) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

async function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("readable", () => {
      let chunk;
      while ((chunk = process.stdin.read()) !== null) {
        data += chunk;
      }
    });
    process.stdin.on("end", () => {
      resolve(data);
    });
    process.stdin.on("error", reject);
  });
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  program.parse(process.argv);
}
