import { fileURLToPath } from "node:url";

const required = (value, message) => {
  if (!value) throw new Error(message);
};

export async function runStagingSmoke(baseUrl, fetchImpl = fetch) {
  required(typeof baseUrl === "string" && baseUrl.trim(), "STAGING_BASE_URL is required");
  const parsed = new URL(baseUrl);
  required(parsed.protocol === "https:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1",
    "STAGING_BASE_URL must use HTTPS (HTTP is allowed only for localhost)");
  const origin = parsed.origin;
  const get = async (path) => {
    const response = await fetchImpl(new URL(path, origin), { method: "GET", redirect: "follow" });
    required(response.ok, "GET " + path + " returned HTTP " + response.status);
    return response;
  };

  const health = await (await get("/api/health")).json();
  required(health.ok === true, "Staging health did not report ok=true");
  required(health.database === "connected", "Staging database is not connected");
  required(health.environment === "staging", "Target does not identify itself as Staging");

  const home = await (await get("/")).text();
  required(home.includes("منظومة واحدة"), "Staging homepage marker is missing");

  const manifest = await (await get("/manifest.webmanifest")).json();
  required(typeof manifest.name === "string" && typeof manifest.start_url === "string",
    "PWA manifest is missing name or start_url");

  const register = await (await get("/register")).text();
  required(register.includes("إنشاء حساب"), "Registration page marker is missing");
  const verify = await (await get("/verify-email")).text();
  required(verify.includes("تأكيد"), "Email verification page marker is missing");

  const config = await (await get("/api/public-config")).json();
  required(config.environment === "staging", "Public config environment is not Staging");
  required(config.registration === "closed", "Staging registration must remain closed");

  return { ok: true, origin, checks: ["health", "database", "homepage", "pwa-manifest", "register", "verify-email", "public-config"] };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const result = await runStagingSmoke(process.env.STAGING_BASE_URL);
    process.stdout.write("Staging smoke passed: " + result.origin + "\n" + result.checks.join(", ") + "\n");
  } catch (error) {
    process.stderr.write("Staging smoke failed: " + (error instanceof Error ? error.message : String(error)) + "\n");
    process.exitCode = 1;
  }
}
