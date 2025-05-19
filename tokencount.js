#!/usr/bin/env node

import { program } from "commander";
import fs from "node:fs";
import { get_encoding } from "tiktoken";

// Default tokenizer
const DEFAULT_TOKENIZER = "openai-tiktoken";
// For now, gpt-2 is a common encoding name used by tiktoken.
// We might change this if we find a more specific one for general OpenAI models or make it model-specific.
const TIKTOKEN_ENCODING_MODEL = "gpt2";

program
  .version("0.0.1")
  .description("A CLI tool to count LLM tokens in text files.")
  .option(
    "-t, --tokenizer <name>",
    `Specify the tokenizer to use (default: "${DEFAULT_TOKENIZER}")`,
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
        // Read from stdin
        textContent = await readStdin();
      }

      if (textContent.trim() === "") {
        console.log("Token count: 0 (empty input)");
        return;
      }

      let tokenCount = 0;
      const selectedTokenizer = options.tokenizer.toLowerCase();

      if (selectedTokenizer === "openai-tiktoken") {
        const encoding = get_encoding(TIKTOKEN_ENCODING_MODEL);
        const tokens = encoding.encode(textContent);
        tokenCount = tokens.length;
        encoding.free(); // Important to free the encoder
      } else if (selectedTokenizer === "gemini-text") {
        // Placeholder for Gemini on-device tokenizer
        console.warn(
          `Warning: On-device Gemini text tokenizer is not yet implemented. Using '${DEFAULT_TOKENIZER}' as fallback.`
        );
        // Fallback to tiktoken for now
        const encoding = get_encoding(TIKTOKEN_ENCODING_MODEL);
        const tokens = encoding.encode(textContent);
        tokenCount = tokens.length;
        encoding.free();
      } else {
        console.error(
          `Error: Unknown tokenizer "${options.tokenizer}". Supported: "openai-tiktoken", "gemini-text" (placeholder).`
        );
        process.exit(1);
      }

      console.log(`Token count (${options.tokenizer}): ${tokenCount}`);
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

program.parse(process.argv);

if (!process.argv.slice(2).length && process.stdin.isTTY) {
  program.outputHelp();
}
