import { copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const source = path.join(repoRoot, "packages/agents/src/registry-23.ts");
const destination = path.join(repoRoot, "apps/mobile-admin/employee-registry.generated.ts");

await copyFile(source, destination);
process.stdout.write("Synchronized owner employee registry from packages/agents/src/registry-23.ts\n");
