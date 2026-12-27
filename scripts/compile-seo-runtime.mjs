import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import ts from "typescript";

const root = process.cwd();
const sources = [
  "packages/seo-engine/src/indexing-manager.ts",
  "cloudflare/src/seo/indexing-policy.ts",
  "cloudflare/src/templates/public-html.ts",
  "cloudflare/src/routes/seo-routes.ts"
];

for (const relative of sources) {
  const input = resolve(root, relative);
  const output = input.replace(/\.ts$/, ".js");
  const source = await readFile(input, "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext
    },
    fileName: input
  });
  if (!result.outputText.trim()) throw new Error("SEO runtime compilation produced empty output: " + relative);
  await writeFile(output, result.outputText, "utf8");
  process.stdout.write("Compiled " + relative + " -> " + output + "\n");
}
