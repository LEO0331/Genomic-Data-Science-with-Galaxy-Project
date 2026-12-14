import { readdirSync } from "node:fs";
import { join, posix } from "node:path";

export function sourceFiles(root = ".") {
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      const path = posix.join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && /\.(?:ts|tsx|mjs|css)$/.test(path)) files.push(path);
    }
  };
  for (const directory of ["app", "components", "data", "lib", "tests", "scripts"]) walk(directory);
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && /\.config\.(?:ts|mjs)$/.test(entry.name)) files.push(entry.name);
  }
  return files.sort();
}
