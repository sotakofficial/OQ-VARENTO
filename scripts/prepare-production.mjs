import { readFile, writeFile } from "node:fs/promises";

const input = new URL("../cloudflare/worker-staging.js", import.meta.url);
const output = new URL("../cloudflare/worker-production.js", import.meta.url);
let source = await readFile(input, "utf8");

const replacements = [
  ["oqv-stage-primary", "oqv-primary"],
  ["oqv-stage-core", "oqv-core"],
  ["__Host-oqv_stage_session", "__Host-oqv_prod_session"],
  ["staging", "production"],
  ["Staging", "Production"],
  ["مالك الاختبار", "مالك المنصة"],
];

for (const [from, to] of replacements) {
  if (!source.includes(from)) throw new Error(`Expected source marker missing: ${from}`);
  source = source.replaceAll(from, to);
}

for (const forbidden of ["oqv-stage-primary", "oqv-stage-core", "__Host-oqv_stage_session"]) {
  if (source.includes(forbidden)) throw new Error(`Staging-only value remains in production source: ${forbidden}`);
}

await writeFile(output, source, "utf8");
process.stdout.write(`Prepared production Worker (${Buffer.byteLength(source)} bytes).\n`);
