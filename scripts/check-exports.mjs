import ts from "typescript";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Focused dead-export detection for this app's non-framework modules.
// Next.js route/page exports are framework entry points and intentionally excluded.
export function findUnusedExports(program, root) {
  const checker = program.getTypeChecker();
  const projectPath = (file) => relative(root, file).split(sep).join("/");
  const canonical = (symbol) => symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const sources = program.getSourceFiles().filter((source) =>
    !source.isDeclarationFile && /^(app|components|data|lib|tests)\//.test(projectPath(source.fileName))
  );
  const references = new Map();
  for (const source of sources) {
    const file = projectPath(source.fileName);
    function visit(node) {
      // Imports/re-exports alone are not evidence that the exported symbol is used.
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
      if (ts.isIdentifier(node)) {
        const symbol = checker.getSymbolAtLocation(node);
        if (symbol) {
          const resolved = canonical(symbol);
          if (!references.has(resolved)) references.set(resolved, new Set());
          references.get(resolved).add(file);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  const unused = [];
  for (const source of sources) {
    const file = projectPath(source.fileName);
    if (!/^(components|data|lib)\//.test(file)) continue;
    const moduleSymbol = checker.getSymbolAtLocation(source);
    if (!moduleSymbol) {
      unused.push(`${file}: no module exports; review unused source file`);
      continue;
    }
    for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
      const usedBy = references.get(canonical(symbol)) ?? new Set();
      const used = [...usedBy].some((consumer) => consumer !== file &&
        (file !== "lib/vcf/index.ts" || !consumer.startsWith("lib/vcf/")));
      if (!used) unused.push(`${file}: unused export '${symbol.getName()}'`);
    }
  }
  return unused.sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = resolve(".");
  const path = ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");
  if (!path) throw new Error("tsconfig.json not found");
  const config = ts.readConfigFile(path, ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  if (parsed.errors.length) throw new Error(parsed.errors.map((error) => ts.flattenDiagnosticMessageText(error.messageText, "\n")).join("\n"));
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const unused = findUnusedExports(program, root);
  if (unused.length) {
    console.error(unused.join("\n"));
    process.exitCode = 1;
  } else console.log("No unused exports detected in components, data or lib.");
}
