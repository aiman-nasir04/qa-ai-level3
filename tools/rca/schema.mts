import { z } from 'zod';

export const CATEGORIES = [
  'PRODUCT_DEFECT',
  'TEST_SCRIPT_DEFECT',
  'LOCATOR_OR_UI_CHANGE',
  'TEST_DATA_OR_STATE',
  'ENVIRONMENT_OR_NETWORK',
  'TIMING_OR_FLAKINESS',
  'THIRD_PARTY_DEPENDENCY',
  'UNKNOWN',
] as const;
export type Category = (typeof CATEGORIES)[number];

const EvidenceItem = z.object({
  type: z.enum(['assertion', 'trace', 'screenshot', 'network', 'console', 'diff', 'retry', 'page_snapshot']),
  path: z.string().nullable(),
  note: z.string().min(1),
});

const Alternative = z.object({
  category: z.enum(CATEGORIES),
  why_rejected_or_open: z.string().min(1),
});

/** One RCA record per failing (or flaky) test. Mirrors skills/rca.md section 5; docs/rca-schema.json is generated from it. */
export const RcaRecord = z.object({
  scenario_id: z.string().min(1),
  test_title: z.string().min(1),
  outcome: z.enum(['failed', 'flaky']),
  run_url: z.string().nullable(),
  commit_sha: z.string().nullable(),
  classification: z.enum(CATEGORIES),
  leading_hypothesis: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
  status: z.enum(['HYPOTHESIS_PENDING_REVIEW', 'CONFIRMED_BY_REVIEWER', 'REJECTED_BY_REVIEWER']),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  symptom: z.string().min(1),
  first_failure: z.string().min(1),
  evidence: z.array(EvidenceItem).min(1),
  alternatives: z.array(Alternative),
  validation: z.string().min(1),
  recommended_action: z.string().min(1),
  owner: z.enum(['test', 'product', 'infra', 'unknown']),
  generated_by: z.string().regex(/^(deterministic|ai:.+)$/),
  deterministic_classification: z.enum(CATEGORIES),
  ai_classification: z.enum(CATEGORIES).nullable(),
  ai_confidence: z.number().min(0).max(1).nullable(),
  ai_notes: z.array(z.string()),
  requires_human_approval: z.literal(true),
});
export type RcaRecord = z.infer<typeof RcaRecord>;

/** The subset of fields the model is allowed to author. Everything else is filled in by code. */
export const AiVerdict = z.object({
  classification: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
  symptom: z.string().min(1).max(500),
  evidence_notes: z.array(z.string().min(1).max(300)).min(1).max(8),
  alternatives: z.array(Alternative).max(5),
  validation: z.string().min(1).max(500),
  recommended_action: z.string().min(1).max(500),
  requires_human_approval: z.literal(true),
});
export type AiVerdict = z.infer<typeof AiVerdict>;

export const RcaReport = z.object({
  generated_at: z.string(),
  run_url: z.string().nullable(),
  commit_sha: z.string().nullable(),
  ai_mode: z.enum(['disabled', 'enabled', 'fallback']),
  totals: z.object({
    failed: z.number().int(),
    flaky: z.number().int(),
    by_classification: z.record(z.string(), z.number().int()),
  }),
  records: z.array(RcaRecord),
});
export type RcaReport = z.infer<typeof RcaReport>;
