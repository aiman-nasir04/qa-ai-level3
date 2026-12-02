import 'dotenv/config';

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

function int(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// Set once in the runner process so every worker inherits the same run ID (used for unique test data).
process.env.QA_RUN_ID ||= process.env.GITHUB_RUN_ID || `l${Date.now().toString(36)}`;

/** Non-secret runtime settings. Secrets (AI_API_KEY) are read only by tools/rca and never logged. */
export const env = {
  baseUrl: (process.env.BASE_URL || 'https://automationexercise.com').replace(/\/$/, ''),
  blockAds: bool(process.env.BLOCK_ADS, true),
  channel: process.env.PW_CHANNEL || undefined,
  workers: int(process.env.PW_WORKERS, 2),
  isCI: bool(process.env.CI, false),
  runId: process.env.QA_RUN_ID,
} as const;
