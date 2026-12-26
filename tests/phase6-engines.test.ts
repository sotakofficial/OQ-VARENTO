import { describe, expect, it } from "vitest";
import { AppFactoryEngine, BuildPolicyError, scanGeneratedFiles, type OwnerApproval } from "../packages/app-factory/src/builder-engine";
import { IndexingManager, generateJsonLd, generateMetaTags, generateRobotsTxt, generateSitemap } from "../packages/seo-engine/src/indexing-manager";
import { ChannelHealthAuditor } from "../packages/channel-growth/src/auditor-recovery";
import { VideoPipelineAdapter, VideoPolicyError } from "../packages/video-studio/src/pipeline-adapter";

describe("Phase 6 application factory", () => {
  it("generates versioned projects and isolated previews", async () => {
    const engine = new AppFactoryEngine();
    const version = await engine.generate({ id: "spec-1", tenantId: "tenant-a", projectId: "project-a", description: "An Arabic responsive site for publishing educational content.", name: "Test Project", target: "NEXT_PWA", baseUrl: "https://example.test", createdBy: "user-a" });
    expect(version.version).toBe(1);
    expect(version.status).toBe("SANDBOX_MOCK");
    expect(version.files.some((file) => file.path === "public/manifest.webmanifest")).toBe(true);
    const preview = await engine.preview("project-a", version.id);
    expect(preview.status).toBe("SANDBOX_MOCK");
    expect(preview.scan.safe).toBe(true);
  });

  it("rejects secrets and dangerous scripts before preview", () => {
    const result = scanGeneratedFiles([{ path: "index.html", content: "const api_key = 'abcdefghijklmnop'; eval(userInput);", sha256: "x" }]);
    expect(result.safe).toBe(false);
    expect(result.findings.some((item) => item.code === "SECRET_EXPOSURE")).toBe(true);
    expect(result.findings.some((item) => item.code === "DYNAMIC_CODE_EXECUTION")).toBe(true);
  });

  it("requires staging and owner-signed MFA approval before production", async () => {
    const engine = new AppFactoryEngine();
    const version = await engine.generate({ id: "spec-2", tenantId: "tenant-a", projectId: "project-b", description: "A separate responsive website with service information.", name: "Release Test", target: "HTML", baseUrl: "https://example.test", createdBy: "user-a" });
    await expect(engine.approveProduction("project-b", version.id, {} as OwnerApproval)).rejects.toBeInstanceOf(BuildPolicyError);
    const sandbox = await engine.advance("project-b", version.id, "SANDBOX");
    const staging = await engine.advance("project-b", sandbox.id, "STAGING");
    expect(staging.stage).toBe("STAGING");
    await expect(engine.approveProduction("project-b", staging.id, {
      projectId: "project-b", versionId: staging.id, environment: "PRODUCTION", ownerId: "owner-a",
      issuer: "oq-owner-auth", audience: "oq-owner-admin", mfaVerified: true,
      signedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 60000).toISOString(), signature: "signature"
    })).rejects.toMatchObject({ code: "OWNER_SIGNED_APPROVAL_REQUIRED" });
  });
});

describe("Phase 6 SEO engine", () => {
  const config = { origin: "https://example.test", siteName: "Example", defaultLanguage: "ar", allowIndexing: false };
  const page = { url: "/", title: "Example home page title", description: "A detailed description of the example home page for users and search engines.", language: "ar" };
  it("generates sitemap, robots, metadata and JSON-LD safely", () => {
    expect(generateSitemap(config, [page])).not.toContain("<loc>https://example.test/</loc>");
    expect(generateSitemap({ ...config, allowIndexing: true }, [page])).toContain("<loc>https://example.test/</loc>");
    expect(generateRobotsTxt(config)).toContain("Disallow: /");
    expect(generateMetaTags(page, config)).toContain("noindex,nofollow");
    expect(JSON.parse(generateJsonLd(page, config))["@type"]).toBe("WebSite");
  });
  it("uses mock indexing by default and reports technical repairs", async () => {
    const manager = new IndexingManager();
    const result = await manager.submitUrl({ url: "https://example.test/page", type: "URL_UPDATED" });
    expect(result.status).toBe("SANDBOX_MOCK");
    expect(result.state).toBe("MOCK_SUBMITTED");
    const report = await manager.audit({ config, pages: [page], links: [{ url: "https://example.test/missing", statusCode: 404, reachable: false }], vitals: [{ lcpMs: 4000, inpMs: 350, cls: 0.3, ttfbMs: 1000, measuredAt: new Date().toISOString() }] });
    expect(report.findings.map((item) => item.code)).toContain("BROKEN_LINK");
    expect(report.findings.map((item) => item.code)).toContain("LCP_POOR");
    expect(report.repairs[0]?.priority).toBe(1);
  });
});

describe("Phase 6 channel recovery", () => {
  const auditor = new ChannelHealthAuditor();
  it("diagnoses view decline, CTR, retention and copyright risk", () => {
    const result = auditor.diagnose({ platform: "YouTube", channelId: "channel-a", periodDays: 28, impressions: 10000, views: 1000, ctr: 0.01, averageViewDurationSeconds: 10, averageVideoDurationSeconds: 100, retentionRate: 0.1, postsPublished: 2, expectedPosts: 8, followersGained: 4, copyrightFlags: 1, baselineViews: 10000, currentViews: 4000 });
    expect(result.severity).toBe("CRITICAL");
    expect(result.causes.map((item) => item.code)).toContain("LOW_CTR");
    expect(result.copyrightRisk).toBe("MEDIUM");
    expect(auditor.recoveryPlan(result).sevenDay).toHaveLength(7);
    expect(auditor.recoveryPlan(result).thirtyDay).toHaveLength(4);
  });
  it("creates localized content and never claims supplied hashtags are verified trends", () => {
    const pack = auditor.createContentPack({ platform: "TikTok", topic: "التسويق", audience: "أصحاب المشاريع", dialect: "EGYPTIAN_ARABIC", suppliedTrendingHashtags: ["#marketing"] });
    expect(pack.hook).toContain("عمرك");
    expect(pack.trendHashtagStatus).toBe("USER_SUPPLIED_UNVERIFIED");
    expect(pack.abTests).toHaveLength(2);
  });
});

describe("Phase 6 video pipeline", () => {
  it("runs all seven production stages in free mock mode", async () => {
    const pipeline = new VideoPipelineAdapter();
    const result = await pipeline.run({ id: "job-a", tenantId: "tenant-a", projectId: "project-a", topic: "Short educational videos", audience: "new creators", language: "ar-EG", durationSeconds: 30, voiceStyle: "HUMAN_NATURAL", avatarDescription: "Original illustrated character" });
    expect(result.status).toBe("SANDBOX_MOCK");
    expect(result.completedStages).toHaveLength(7);
    expect(result.outputs.find((item) => item.stage === "THUMBNAILS")?.artifacts).toHaveLength(3);
  });
  it("blocks paid providers and real-person imitation without a license", async () => {
    const pipeline = new VideoPipelineAdapter();
    await expect(pipeline.run({ id: "job-b", tenantId: "tenant-a", projectId: "project-a", topic: "topic", audience: "audience", language: "en", durationSeconds: 30, voiceStyle: "NARRATION", avatarDescription: "Original avatar", requestedVoiceProvider: "paid-voice" })).rejects.toBeInstanceOf(VideoPolicyError);
    await expect(pipeline.run({ id: "job-c", tenantId: "tenant-a", projectId: "project-a", topic: "topic", audience: "audience", language: "en", durationSeconds: 30, voiceStyle: "NARRATION", avatarDescription: "Celebrity imitation", realPersonReference: true })).rejects.toMatchObject({ code: "REAL_PERSON_IMPERSONATION_BLOCKED" });
  });
});
