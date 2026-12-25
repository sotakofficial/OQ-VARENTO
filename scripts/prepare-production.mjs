import { readFile, writeFile } from "node:fs/promises";

const input = new URL("../cloudflare/worker-staging.js", import.meta.url);
const output = new URL("../cloudflare/worker-production.js", import.meta.url);
let source = await readFile(input, "utf8");

const requiredReplacements = [
  ["oqv-stage-primary", "oqv-primary"],
  ["__Host-oqv_stage_session", "__Host-oqv_prod_session"],
];
const optionalReplacements = [
  ["oqv-stage-core", "oqv-core"],
  ['environment:"staging"', 'environment:"production"'],
  ["initialized in staging", "initialized in production"],
  ["active in staging", "active in production"],
  ["Staging فقط", "Production فقط"],
  ["جلسة خاصة · Staging", "جلسة خاصة · Production"],
  ["OWNER FINANCE · STAGING", "OWNER FINANCE · PRODUCTION"],
  ["STAGING PREVIEW", "PRODUCTION"],
  ["STAGING", "PRODUCTION"],
  ["مالك الاختبار", "مالك المنصة"],
];

for (const [from, to] of requiredReplacements) {
  if (!source.includes(from)) throw new Error(`Expected source marker missing: ${from}`);
  source = source.replaceAll(from, to);
}

for (const [from, to] of optionalReplacements) {
  source = source.replaceAll(from, to);
}

for (const forbidden of ["oqv-stage-primary", "__Host-oqv_stage_session"]) {
  if (source.includes(forbidden)) throw new Error(`Staging-only value remains in production source: ${forbidden}`);
}

if (!source.includes('environment:"production"')) throw new Error("Production environment marker missing.");
if (!source.includes('["development","staging","production"]')) throw new Error("Project staging environment option must remain available in production.");
if (source.includes("active in staging") || source.includes("initialized in staging")) throw new Error("Staging-only owner labels remain in production source.");
const managerStart = source.indexOf("const managersHtml=");
const managerEnd = source.indexOf("\nconst bootstrapHelperHtml=", managerStart);
if (managerStart < 0 || managerEnd < 0) throw new Error("Manager workspace HTML is missing from production source.");
const managerHtml = JSON.parse(source.slice(managerStart + "const managersHtml=".length, managerEnd));
if (!managerHtml.includes('<option value="staging" selected>Staging</option>')) throw new Error("Production manager UI must preserve the staging environment option.");

await writeFile(output, source, "utf8");
process.stdout.write(`Prepared production Worker (${Buffer.byteLength(source)} bytes).\n`);
