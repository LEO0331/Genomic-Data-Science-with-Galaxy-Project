import ts from "typescript";
import { posix } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sourceFiles } from "./source-files.mjs";

const domain = "lib/vcf";
const insideDomain = (path) => path.startsWith(domain + "/");
const resolveLocal = (importer, specifier) => {
  if (specifier.startsWith("@/")) return posix.normalize(specifier.slice(2));
  if (specifier.startsWith(".")) return posix.normalize(posix.join(posix.dirname(importer), specifier));
  return undefined;
};

export function checkImports(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const errors = [];
  function report(node, message) {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    errors.push(`${file}:${line + 1}: ${message}`);
  }
  function check(node, specifier, dynamic = false) {
    if (!specifier || !ts.isStringLiteralLike(specifier)) {
      if (insideDomain(file)) report(node, "VCF domain must use static relative imports.");
      return;
    }
    const raw = specifier.text;
    const target = resolveLocal(file, raw);
    if (insideDomain(file)) {
      if (dynamic || !raw.startsWith("./") || !target || !insideDomain(target) || /(?:^|\/)index(?:\.[cm]?tsx?)?$/.test(target)) {
        report(node, `VCF domain cannot import '${raw}'; use internal relative modules, not the public barrel.`);
      }
    } else if (target && insideDomain(target)) {
      report(node, `Import '${raw}' crosses the VCF boundary; use @/lib/vcf.`);
    }
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) check(node, node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      check(node, node.argument.literal);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      check(node, node.moduleReference.expression, true);
    } else if (ts.isCallExpression(node) && (
      node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === "require")
    )) {
      check(node, node.arguments[0], true);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return errors;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const errors = sourceFiles()
    .filter((file) => /^(app|components|data|lib|tests)\//.test(file) && /\.tsx?$/.test(file))
    .flatMap((file) => checkImports(file, readFileSync(file, "utf8")));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else console.log("VCF module boundaries passed.");
}
