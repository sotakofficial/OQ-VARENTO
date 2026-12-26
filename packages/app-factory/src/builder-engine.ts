export type FeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type BuildTarget = "HTML" | "NEXT_PWA" | "API";
export type ReleaseStage = "DEVELOPMENT" | "SANDBOX" | "STAGING" | "OWNER_SIGNED_APPROVAL" | "PRODUCTION";
export const APP_FACTORY_POLICY = Object.freeze({ billingKillLock: true, paidFallbackAllowed: false, automaticProductionDeployment: false, defaultStatus: "SANDBOX_MOCK" as FeatureStatus });

export interface ProjectSpec { id: string; tenantId: string; projectId: string; description: string; name: string; target: BuildTarget; baseUrl: string; createdBy: string; }
export interface GeneratedFile { path: string; content: string; sha256: string; }
export interface BuildVersion { id: string; projectId: string; version: number; parentVersionId: string | null; files: GeneratedFile[]; stage: ReleaseStage; status: FeatureStatus; createdAt: string; createdBy: string; rollbackOf: string | null; }
export interface VersionStore { list(projectId: string): Promise<BuildVersion[]>; append(version: BuildVersion): Promise<void>; get(projectId: string, versionId: string): Promise<BuildVersion | null>; replace?(version: BuildVersion): Promise<void>; }
export interface PreviewAdapter { publish(input: { projectId: string; versionId: string; files: GeneratedFile[]; isolated: true }): Promise<{ previewUrl: string; status: FeatureStatus }>; }
export interface DeploymentAdapter { deploy(input: { projectId: string; versionId: string; stage: "SANDBOX" | "STAGING" | "PRODUCTION"; files: GeneratedFile[] }): Promise<{ deploymentId: string; status: FeatureStatus }>; }
export interface OwnerApproval { projectId: string; versionId: string; environment: "PRODUCTION"; ownerId: string; issuer: "oq-owner-auth"; audience: "oq-owner-admin"; mfaVerified: true; signedAt: string; expiresAt: string; signature: string; }
export interface ApprovalVerifier { verify(approval: OwnerApproval): Promise<boolean>; }
export interface PreviewScan { safe: boolean; findings: Array<{ code: string; path: string; detail: string }>; }
export class BuildPolicyError extends Error { constructor(public readonly code: string, message: string) { super(message); this.name = "BuildPolicyError"; } }

const makeId = (): string => globalThis.crypto?.randomUUID?.() ?? "build-" + Math.random().toString(36).slice(2);
const safeName = (value: string): string => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "new-project";
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
const hashText = async (value: string): Promise<string> => {
  const bytes = new TextEncoder().encode(value);
  if (globalThis.crypto?.subtle) {
    const result = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(result), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let hash = 2166136261;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619);
  return (hash >>> 0).toString(16);
};
const pathSafe = (path: string): boolean => !!path && !path.startsWith("/") && !path.split("/").some((part) => part === ".." || part === ".");

export function scanGeneratedFiles(files: GeneratedFile[]): PreviewScan {
  const findings: PreviewScan["findings"] = [];
  const secrets = [/(?:api[_-]?key|secret|password|access[_-]?token)\s*[:=]\s*["'][^"']{8,}["']/i, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i, /\bsk-[A-Za-z0-9_-]{16,}\b/];
  const threats = [
    { code: "DYNAMIC_CODE_EXECUTION", pattern: /\beval\s*\(|\bnew\s+Function\s*\(/i },
    { code: "UNSAFE_HTML_SINK", pattern: /\.innerHTML\s*=/i },
    { code: "OBFUSCATED_SCRIPT", pattern: /atob\s*\([^)]{20,}\)/i },
    { code: "REMOTE_SCRIPT_INJECTION", pattern: /<script\b[^>]*src\s*=\s*["']http:/i }
  ];
  for (const file of files) {
    if (!pathSafe(file.path)) findings.push({ code: "UNSAFE_FILE_PATH", path: file.path, detail: "File path escapes the generated project root." });
    if (secrets.some((pattern) => pattern.test(file.content))) findings.push({ code: "SECRET_EXPOSURE", path: file.path, detail: "Credential or private-key material detected." });
    for (const threat of threats) if (threat.pattern.test(file.content)) findings.push({ code: threat.code, path: file.path, detail: "Unsafe generated executable content detected." });
  }
  return { safe: findings.length === 0, findings };
}
function generatedSources(spec: ProjectSpec): Array<{ path: string; content: string }> {
  const title = escapeHtml(spec.name);
  const description = escapeHtml(spec.description.slice(0, 1200));
  const css = ":root{color-scheme:dark;--bg:#070A12;--gold:#D4AF37}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:#f5f2e9;font-family:system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:32px}.brand,.eyebrow{color:var(--gold)}.hero{padding:12vh 0;line-height:1.8}.hero h1{font-size:clamp(2rem,7vw,5rem)}";
  const manifest = JSON.stringify({ name: spec.name, short_name: spec.name.slice(0, 18), start_url: "/", scope: "/", display: "standalone", background_color: "#070A12", theme_color: "#D4AF37", lang: "ar", dir: "rtl", icons: [] }, null, 2);
  if (spec.target === "HTML") return [
    { path: "index.html", content: "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"description\" content=\"" + description + "\"><meta name=\"theme-color\" content=\"#070A12\"><title>" + title + "</title><link rel=\"manifest\" href=\"/manifest.webmanifest\"><link rel=\"stylesheet\" href=\"/styles.css\"></head><body><main><header class=\"brand\">OQ VARENTO</header><section class=\"hero\"><p class=\"eyebrow\">مشروع جديد</p><h1>" + title + "</h1><p>" + description + "</p></section></main></body></html>" },
    { path: "styles.css", content: css }, { path: "manifest.webmanifest", content: manifest }, { path: "robots.txt", content: "User-agent: *\nDisallow: /\n" }
  ];
  if (spec.target === "API") return [
    { path: "src/project.ts", content: "export const project = Object.freeze({ name: " + JSON.stringify(spec.name) + ", slug: " + JSON.stringify(safeName(spec.name)) + ", description: " + JSON.stringify(spec.description) + ", status: \"SANDBOX_MOCK\" as const });" },
    { path: "src/index.ts", content: "export { project } from \"./project\";\n" },
    { path: "README.md", content: "# " + spec.name + "\n\n" + spec.description + "\n\nGenerated in SANDBOX_MOCK mode.\n" }
  ];
  return [
    { path: "app/layout.tsx", content: "export const metadata = { title: " + JSON.stringify(spec.name) + ", description: " + JSON.stringify(spec.description.slice(0, 320)) + " };\nexport default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang=\"ar\" dir=\"rtl\"><body>{children}</body></html>; }\n" },
    { path: "app/page.tsx", content: "export default function HomePage() { return <main><p>OQ VARENTO</p><h1>" + title + "</h1><p>" + description + "</p></main>; }\n" },
    { path: "app/globals.css", content: css }, { path: "public/manifest.webmanifest", content: manifest },
    { path: "README.md", content: "# " + spec.name + "\n\n" + spec.description + "\n\nGenerated PWA. Production deployment requires owner approval.\n" }
  ];
}

export class InMemoryVersionStore implements VersionStore {
  private readonly data = new Map<string, BuildVersion[]>();
  async list(projectId: string): Promise<BuildVersion[]> { return [...(this.data.get(projectId) ?? [])]; }
  async append(version: BuildVersion): Promise<void> {
    const versions = this.data.get(version.projectId) ?? [];
    if (versions.some((item) => item.id === version.id || item.version === version.version)) throw new BuildPolicyError("VERSION_CONFLICT", "Build version already exists.");
    this.data.set(version.projectId, [...versions, structuredClone(version)]);
  }
  async get(projectId: string, versionId: string): Promise<BuildVersion | null> { return (this.data.get(projectId) ?? []).find((item) => item.id === versionId) ?? null; }
  async replace(version: BuildVersion): Promise<void> {
    const versions = this.data.get(version.projectId) ?? [];
    if (!versions.some((item) => item.id === version.id)) throw new BuildPolicyError("VERSION_NOT_FOUND", "Version does not exist.");
    this.data.set(version.projectId, versions.map((item) => item.id === version.id ? structuredClone(version) : item));
  }
}

export class AppFactoryEngine {
  constructor(
    private readonly store: VersionStore = new InMemoryVersionStore(),
    private readonly preview: PreviewAdapter = { async publish(input) { return { previewUrl: "sandbox://preview/" + encodeURIComponent(input.projectId) + "/" + encodeURIComponent(input.versionId), status: "SANDBOX_MOCK" }; } },
    private readonly deployment: DeploymentAdapter = { async deploy(input) { return { deploymentId: "mock-" + input.stage.toLowerCase() + "-" + input.versionId, status: "SANDBOX_MOCK" }; } },
    private readonly verifier?: ApprovalVerifier
  ) {}
  async generate(spec: ProjectSpec): Promise<BuildVersion> {
    this.validateSpec(spec);
    const previous = await this.store.list(spec.projectId);
    const files: GeneratedFile[] = [];
    for (const file of generatedSources(spec)) files.push({ ...file, sha256: await hashText(file.content) });
    const scan = scanGeneratedFiles(files);
    if (!scan.safe) throw new BuildPolicyError("GENERATED_PROJECT_REJECTED", JSON.stringify(scan.findings));
    const version: BuildVersion = { id: makeId(), projectId: spec.projectId, version: previous.length + 1, parentVersionId: previous.at(-1)?.id ?? null, files, stage: "DEVELOPMENT", status: "SANDBOX_MOCK", createdAt: new Date().toISOString(), createdBy: spec.createdBy, rollbackOf: null };
    await this.store.append(version);
    return version;
  }
  async preview(projectId: string, versionId: string): Promise<{ previewUrl: string; status: FeatureStatus; scan: PreviewScan }> {
    const version = await this.requireVersion(projectId, versionId);
    const scan = scanGeneratedFiles(version.files);
    if (!scan.safe) throw new BuildPolicyError("PREVIEW_SECURITY_SCAN_FAILED", JSON.stringify(scan.findings));
    return { ...(await this.preview.publish({ projectId, versionId, files: version.files, isolated: true })), scan };
  }
  async advance(projectId: string, versionId: string, target: "SANDBOX" | "STAGING"): Promise<BuildVersion> {
    const version = await this.requireVersion(projectId, versionId);
    if (!((version.stage === "DEVELOPMENT" && target === "SANDBOX") || (version.stage === "SANDBOX" && target === "STAGING"))) throw new BuildPolicyError("INVALID_RELEASE_TRANSITION", "Allowed order is Development -> Sandbox -> Staging.");
    const scan = scanGeneratedFiles(version.files);
    if (!scan.safe) throw new BuildPolicyError("RELEASE_SECURITY_SCAN_FAILED", JSON.stringify(scan.findings));
    const result = await this.deployment.deploy({ projectId, versionId, stage: target, files: version.files });
    const updated = { ...version, stage: target, status: result.status };
    await this.replaceVersion(updated);
    return updated;
  }
  async approveProduction(projectId: string, versionId: string, approval: OwnerApproval): Promise<BuildVersion> {
    const version = await this.requireVersion(projectId, versionId);
    if (version.stage !== "STAGING") throw new BuildPolicyError("STAGING_REQUIRED", "Staging must pass before owner approval.");
    if (approval.projectId !== projectId || approval.versionId !== versionId || approval.environment !== "PRODUCTION") throw new BuildPolicyError("APPROVAL_SCOPE_MISMATCH", "Approval scope does not match the release.");
    if (approval.issuer !== "oq-owner-auth" || approval.audience !== "oq-owner-admin" || approval.mfaVerified !== true || !approval.signature || !this.verifier) throw new BuildPolicyError("OWNER_SIGNED_APPROVAL_REQUIRED", "A trusted signature verifier and owner MFA are required.");
    if (Date.parse(approval.expiresAt) <= Date.now() || Date.parse(approval.signedAt) > Date.now() + 60000 || !(await this.verifier.verify(approval))) throw new BuildPolicyError("APPROVAL_INVALID", "Owner approval is expired, invalid, or unsigned.");
    if (!scanGeneratedFiles(version.files).safe) throw new BuildPolicyError("PRODUCTION_SECURITY_SCAN_FAILED", "Production security scan failed.");
    const updated = { ...version, stage: "OWNER_SIGNED_APPROVAL" as const, status: "BETA_STAGING" as const };
    await this.replaceVersion(updated);
    return updated;
  }
  async deployProduction(projectId: string, versionId: string, approval: OwnerApproval): Promise<{ deploymentId: string; status: FeatureStatus }> {
    const version = await this.requireVersion(projectId, versionId);
    if (version.stage !== "OWNER_SIGNED_APPROVAL" || !this.verifier || approval.projectId !== projectId || approval.versionId !== versionId || approval.environment !== "PRODUCTION" || approval.issuer !== "oq-owner-auth" || approval.audience !== "oq-owner-admin" || approval.mfaVerified !== true || Date.parse(approval.expiresAt) <= Date.now() || !(await this.verifier.verify(approval))) throw new BuildPolicyError("OWNER_APPROVAL_REVALIDATION_FAILED", "A valid, unexpired owner approval is required.");
    const result = await this.deployment.deploy({ projectId, versionId, stage: "PRODUCTION", files: version.files });
    if (result.status !== "LIVE") throw new BuildPolicyError("PRODUCTION_NOT_LIVE", "Deployment adapter did not confirm LIVE.");
    await this.replaceVersion({ ...version, stage: "PRODUCTION", status: "LIVE" });
    return result;
  }
  async rollback(projectId: string, targetVersionId: string, createdBy: string): Promise<BuildVersion> {
    const target = await this.requireVersion(projectId, targetVersionId);
    const versions = await this.store.list(projectId);
    const rollback: BuildVersion = { ...target, id: makeId(), version: versions.length + 1, parentVersionId: versions.at(-1)?.id ?? null, stage: "DEVELOPMENT", status: "SANDBOX_MOCK", createdAt: new Date().toISOString(), createdBy, rollbackOf: target.id };
    await this.store.append(rollback);
    return rollback;
  }
  async history(projectId: string): Promise<BuildVersion[]> { return this.store.list(projectId); }
  private validateSpec(spec: ProjectSpec): void {
    if (!spec.id.trim() || !spec.tenantId.trim() || !spec.projectId.trim() || !spec.createdBy.trim()) throw new BuildPolicyError("PROJECT_SCOPE_REQUIRED", "Tenant, project and creator scope are required.");
    if (spec.description.trim().length < 12 || spec.description.length > 12000 || !spec.name.trim() || spec.name.length > 100) throw new BuildPolicyError("PROJECT_DESCRIPTION_OR_NAME_INVALID", "Project name or description is invalid.");
    if (!["HTML", "NEXT_PWA", "API"].includes(spec.target)) throw new BuildPolicyError("BUILD_TARGET_INVALID", "Unsupported build target.");
    let url: URL; try { url = new URL(spec.baseUrl); } catch { throw new BuildPolicyError("BASE_URL_INVALID", "Valid HTTP(S) base URL required."); }
    if (!["http:", "https:"].includes(url.protocol)) throw new BuildPolicyError("BASE_URL_INVALID", "Only HTTP(S) base URLs are supported.");
  }
  private async requireVersion(projectId: string, versionId: string): Promise<BuildVersion> {
    const version = await this.store.get(projectId, versionId);
    if (!version) throw new BuildPolicyError("VERSION_NOT_FOUND", "Project version does not exist.");
    return version;
  }
  private async replaceVersion(version: BuildVersion): Promise<void> {
    if (!this.store.replace) throw new BuildPolicyError("VERSION_STORE_READ_ONLY", "Version store does not support audited state transitions.");
    await this.store.replace(version);
  }
}
export const appFactoryFeature = Object.freeze({ name: "Web & PWA App Factory", status: "SANDBOX_MOCK" as FeatureStatus, billingKillLock: true });
