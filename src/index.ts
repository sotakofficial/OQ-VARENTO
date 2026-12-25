export interface Env {
  APP_ENV?: "development" | "staging" | "production";
}

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store",
};

function json(body: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  const headers = new Headers(SECURITY_HEADERS);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [key, value] of new Headers(extraHeaders)) headers.set(key, value);
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        service: "oq-varento-core",
        environment: env.APP_ENV ?? "development",
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === "/") {
      return json({
        name: "OQ VARENTO",
        status: "initializing",
        message: "API foundation is running. Product modules are not yet enabled.",
      });
    }

    return json({ error: "NOT_FOUND", message: "Route not found." }, 404);
  },
} satisfies ExportedHandler<Env>;
