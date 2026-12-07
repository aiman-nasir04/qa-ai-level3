/**
 * Replays the exact AI prompt for each RCA record from reports/rca/bundle.json and checks it against the
 * input_hash in audit-log.jsonl, so a reviewer can see what the model was sent (the log stores only hashes).
 * Usage: npm run rca:prompt -- [reports/rca] [scenario id]
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildEvidence, hashInput, SYSTEM_RULES } from './ai.mts';
import { rcaContext, type AuditEntry } from './analyze.mts';
import { classify } from './classify.mts';
import type { Bundle } from './collect.mts';

export interface PromptReplay {
  index: number;
  scenario_id: string;
  prompt: string;
  hash: string;
  /** The audit entry of the latest run that sent (or tried to send) this prompt; null if it never left the runner. */
  sent: AuditEntry | null;
}

export function replayPrompts(bundle: Bundle, audit: AuditEntry[]): PromptReplay[] {
  // audit-log.jsonl is appended across local runs; only the latest run matches this bundle.
  const runId = audit.at(-1)?.run_id;
  const latest = audit.filter((a) => a.run_id === runId && a.action !== 'rule_classify' && a.input_hash);
  const ctx = rcaContext(bundle);
  return bundle.failures.map((f, index) => {
    const prompt = buildEvidence(f, ctx, classify(f, ctx));
    const sent = latest.find((a) => a.output_ref === `rca-report.json#/records/${index}`) ?? null;
    return { index, scenario_id: f.scenario_id, prompt, hash: hashInput(prompt), sent };
  });
}

function main(): number {
  const dir = path.resolve(process.argv[2] ?? 'reports/rca');
  const only = process.argv[3];
  const bundlePath = path.join(dir, 'bundle.json');
  if (!existsSync(bundlePath)) {
    console.error(`[rca:prompt] ${bundlePath} not found: run rca:collect first`);
    return 1;
  }
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as Bundle;
  const auditPath = path.join(dir, 'audit-log.jsonl');
  const audit = existsSync(auditPath)
    ? readFileSync(auditPath, 'utf8')
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as AuditEntry)
    : [];
  let mismatches = 0;
  console.log(`=== system prompt (tools/rca/ai.mts) ===\n${SYSTEM_RULES}\n`);
  for (const r of replayPrompts(bundle, audit)) {
    if (only && r.scenario_id !== only) continue;
    let status = 'not sent (AI disabled, skipped or budget exhausted)';
    if (r.sent) {
      const match = r.sent.input_hash === r.hash;
      if (!match) mismatches++;
      status = `${r.sent.action} ${r.sent.model}, input_hash ${match ? 'MATCH' : 'MISMATCH'}`;
    }
    console.log(`=== records/${r.index} ${r.scenario_id}: ${status}\nsha256 ${r.hash}\n${r.prompt}\n`);
  }
  return mismatches ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
