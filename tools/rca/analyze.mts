/**
 * RCA analyse step: deterministic classification for every failure, then (optionally) the AI layer.
 * Writes reports/rca/rca-report.{json,md} and appends to reports/rca/audit-log.jsonl.
 * Always exits 0: RCA output never decides the pipeline result.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  aiConfigFromEnv,
  buildEvidence,
  callModel,
  detectInjection,
  hashInput,
  mergeVerdict,
  withinBudget,
  type AiConfig,
} from './ai.mts';
import { classify } from './classify.mts';
import type { Bundle } from './collect.mts';
import { renderMarkdown } from './report.mts';
import { RcaReport, type RcaRecord } from './schema.mts';

export const MAX_MODEL_CALLS = 10;
export const AI_WALL_TIME_MS = 240_000;

export interface AuditEntry {
  ts: string;
  run_id: string;
  agent: 'rca';
  action: 'rule_classify' | 'model_call' | 'fallback' | 'skip' | 'escalate';
  scenario_id: string;
  input_hash: string | null;
  model: string;
  tokens_in: number | null;
  tokens_out: number | null;
  latency_ms: number | null;
  output_ref: string;
  decision: 'pending_review';
  note: string;
}

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

export async function analyze(
  bundle: Bundle,
  cfg: AiConfig | null,
  runId: string,
  fetchImpl?: typeof fetch,
): Promise<{ report: RcaReport; audit: AuditEntry[] }> {
  const audit: AuditEntry[] = [];
  const log = (e: Omit<AuditEntry, 'ts' | 'run_id' | 'agent' | 'decision'>) =>
    audit.push({ ts: new Date().toISOString(), run_id: runId, agent: 'rca', decision: 'pending_review', ...e });

  const ctx = {
    run_url: bundle.run_url,
    commit_sha: bundle.commit_sha,
    changed_files: bundle.changed_files,
    commits: bundle.commits,
    route_interception_files: bundle.route_interception_files ?? [],
  };
  const records: RcaRecord[] = bundle.failures.map((f, i) => {
    const r = classify(f, ctx);
    log({
      action: 'rule_classify',
      scenario_id: f.scenario_id,
      input_hash: hashInput(JSON.stringify(f)),
      model: 'none',
      tokens_in: null,
      tokens_out: null,
      latency_ms: null,
      output_ref: `rca-report.json#/records/${i}`,
      note: `${r.classification} ${r.confidence}`,
    });
    return r;
  });

  let mode: RcaReport['ai_mode'] = cfg ? 'enabled' : 'disabled';
  if (cfg) {
    // The AI budget goes first to failures this change explains (diff evidence), then hard failures, then flaky ones.
    const rank = (r: RcaRecord) => [
      r.evidence.some((e) => e.type === 'diff') ? 0 : 1,
      r.outcome === 'failed' ? 0 : 1,
      SEVERITY_ORDER[r.severity],
    ];
    const order = records
      .map((r, i) => i)
      .sort((a, b) => {
        const ra = rank(records[a]!);
        const rb = rank(records[b]!);
        return ra[0]! - rb[0]! || ra[1]! - rb[1]! || ra[2]! - rb[2]!;
      });
    const models = [cfg.model, ...cfg.fallbackModels];
    let active = cfg;
    let calls = 0;
    // Retries and backoff must not push the RCA stage past its wall-time budget (agents/orchestrator.md section 4).
    const deadline = Date.now() + AI_WALL_TIME_MS;
    for (const i of order) {
      const f = bundle.failures[i]!;
      const rule = records[i]!;
      const ref = `rca-report.json#/records/${i}`;
      if (Date.now() > deadline) {
        log({
          action: 'skip',
          scenario_id: f.scenario_id,
          input_hash: null,
          model: 'none',
          tokens_in: null,
          tokens_out: null,
          latency_ms: null,
          output_ref: ref,
          note: `AI wall-time budget (${AI_WALL_TIME_MS / 1000}s) exhausted; deterministic record kept`,
        });
        continue;
      }
      if (calls >= MAX_MODEL_CALLS) {
        log({
          action: 'skip',
          scenario_id: f.scenario_id,
          input_hash: null,
          model: 'none',
          tokens_in: null,
          tokens_out: null,
          latency_ms: null,
          output_ref: ref,
          note: `model call budget (${MAX_MODEL_CALLS}) exhausted; deterministic record kept`,
        });
        continue;
      }
      const evidence = buildEvidence(
        f,
        {
          changed_files: bundle.changed_files,
          commits: bundle.commits,
          route_interception_files: ctx.route_interception_files,
        },
        rule,
      );
      const injection = detectInjection(evidence);
      if (injection) {
        records[i] = {
          ...rule,
          classification: 'UNKNOWN',
          confidence: Math.min(rule.confidence, 0.49),
          owner: 'unknown',
          recommended_action:
            'Possible prompt injection in artifact text. Escalated to a human; the model was not called.',
        };
        log({
          action: 'escalate',
          scenario_id: f.scenario_id,
          input_hash: hashInput(evidence),
          model: 'none',
          tokens_in: null,
          tokens_out: null,
          latency_ms: null,
          output_ref: ref,
          note: `prompt-injection pattern detected: "${injection.slice(0, 60)}"`,
        });
        continue;
      }
      if (!withinBudget(evidence)) {
        log({
          action: 'skip',
          scenario_id: f.scenario_id,
          input_hash: hashInput(evidence),
          model: 'none',
          tokens_in: null,
          tokens_out: null,
          latency_ms: null,
          output_ref: ref,
          note: 'prompt exceeds the token budget; deterministic record kept',
        });
        continue;
      }
      calls++;
      const res = await callModel(active, evidence, fetchImpl, undefined, deadline);
      const model = `${cfg.provider}:${res.model}`;
      // Once a fallback model answers, later calls start with it instead of the overloaded primary.
      if (res.verdict && res.model !== active.model) {
        const at = models.indexOf(res.model);
        active = { ...cfg, model: res.model, fallbackModels: models.slice(at + 1) };
      }
      if (!res.verdict) {
        mode = 'fallback';
        log({
          action: 'fallback',
          scenario_id: f.scenario_id,
          input_hash: hashInput(evidence),
          model,
          tokens_in: res.tokens_in,
          tokens_out: res.tokens_out,
          latency_ms: res.latency_ms,
          output_ref: ref,
          note: `${res.error}; deterministic record kept`,
        });
        continue;
      }
      records[i] = mergeVerdict(rule, res.verdict, model, ctx.route_interception_files.length > 0);
      log({
        action: 'model_call',
        scenario_id: f.scenario_id,
        input_hash: hashInput(evidence),
        model,
        tokens_in: res.tokens_in,
        tokens_out: res.tokens_out,
        latency_ms: res.latency_ms,
        output_ref: ref,
        note: `AI ${res.verdict.classification} vs rules ${rule.leading_hypothesis} -> ${records[i]!.classification}`,
      });
    }
  }

  const by: Record<string, number> = {};
  for (const r of records) by[r.classification] = (by[r.classification] ?? 0) + 1;
  const report = RcaReport.parse({
    generated_at: new Date().toISOString(),
    run_url: bundle.run_url,
    commit_sha: bundle.commit_sha,
    ai_mode: mode,
    totals: {
      failed: records.filter((r) => r.outcome === 'failed').length,
      flaky: records.filter((r) => r.outcome === 'flaky').length,
      by_classification: by,
    },
    records,
  });
  return { report, audit };
}

function emptyBundle(warning: string): Bundle {
  return {
    generated_at: new Date().toISOString(),
    run_url: null,
    commit_sha: null,
    base_ref: null,
    changed_files: null,
    commits: [],
    route_interception_files: [],
    stats: null,
    failures: [],
    warnings: [warning],
  };
}

async function main(): Promise<void> {
  const outDir = path.resolve('reports/rca');
  mkdirSync(outDir, { recursive: true });
  const bundlePath = path.join(outDir, 'bundle.json');
  const bundle: Bundle = existsSync(bundlePath)
    ? (JSON.parse(readFileSync(bundlePath, 'utf8')) as Bundle)
    : emptyBundle('reports/rca/bundle.json not found: run rca:collect first');
  const cfg = aiConfigFromEnv(process.env);
  const { report, audit } = await analyze(bundle, cfg, process.env.GITHUB_RUN_ID ?? `local-${Date.now()}`);
  const md = renderMarkdown(report, bundle);
  writeFileSync(path.join(outDir, 'rca-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(path.join(outDir, 'rca-report.md'), md);
  if (audit.length)
    appendFileSync(path.join(outDir, 'audit-log.jsonl'), `${audit.map((a) => JSON.stringify(a)).join('\n')}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(
    `[rca:analyze] AI ${report.ai_mode}; ${report.records.length} record(s): ${JSON.stringify(report.totals.by_classification)} -> reports/rca/rca-report.md`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    // Never fail the pipeline from the RCA stage; the test step's own result is authoritative.
    console.error(`[rca:analyze] error: ${(e as Error).message}`);
  });
}
