export interface StagingSmokeResult {
  ok: true;
  origin: string;
  checks: string[];
}
export function runStagingSmoke(baseUrl: string | undefined, fetchImpl?: typeof fetch): Promise<StagingSmokeResult>;
