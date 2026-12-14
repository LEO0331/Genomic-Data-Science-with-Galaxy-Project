import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sourceFiles } from "./source-files.mjs";

export function normalizeFormat(text) {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").replace(/\n*$/, "\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const write = process.argv.includes("--write");
  const violations = [];
  for (const file of sourceFiles()) {
    const content = readFileSync(file, "utf8");
    const normalized = normalizeFormat(content);
    if (content === normalized) continue;
    if (write) writeFileSync(file, normalized);
    else violations.push(file);
  }
  if (violations.length) {
    console.error("Formatting violations (run npm run format):\n" + violations.join("\n"));
    process.exitCode = 1;
  } else console.log(write ? "Source whitespace normalized." : "Source whitespace check passed.");
}
