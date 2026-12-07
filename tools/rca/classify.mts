/**
 * Rule-based (model-free) classification. Implements the categories and the confidence rubric in skills/rca.md.
 * Pure functions only, so the same bundle always produces the same records.
 */
import type { Bundle, FailureEvidence } from './collect.mts';
import { RcaRecord, type Category } from './schema.mts';

type Evidence = RcaRecord['evidence'][number];
type Alternative = RcaRecord['alternatives'][number];

export interface ClassifyContext {
  run_url: string | null;
  commit_sha: string | null;
  changed_files: string[] | null;
  commits: Bundle['commits'];
  route_interception_files: string[];
}

const NET_ERROR = /net::ERR_[A-Z_]+|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up/;
const API_5XX = /Received:\s*5\d\d\b/;
const STRICT = /strict mode violation/i;
const ELEMENT_WAIT = /waiting for (locator|getBy)|resolved to 0 elements|element\(s\) not found|to be visible/i;
const TIMEOUT = /Timeout \d+ms exceeded|timed out|Timeout: \d+ms/i;
const VALUE_MISMATCH = /Expected[\s\S]{0,400}Received|toHave(URL|Text|Count|Value)|toBe\(|toEqual\(/;

function firstLine(text: string): string {
  return (
    text
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean) ?? text
  ).slice(0, 300);
}

function owner(c: Category): RcaRecord['owner'] {
  if (c === 'PRODUCT_DEFECT') return 'product';
  if (c === 'ENVIRONMENT_OR_NETWORK' || c === 'THIRD_PARTY_DEPENDENCY') return 'infra';
  if (c === 'UNKNOWN') return 'unknown';
  return 'test';
}

function severity(priority: string | null): RcaRecord['severity'] {
  return priority === 'P0' ? 'critical' : priority === 'P1' ? 'high' : priority === 'P2' ? 'medium' : 'low';
}

const ACTIONS: Record<Category, string> = {
  PRODUCT_DEFECT:
    'Reproduce manually, confirm with an independent oracle (API or calculation), then raise a product defect.',
  TEST_SCRIPT_DEFECT:
    'Review the cited commit and restore the correct expected value, step or locator. Route the fix through the Repair proposal agent and a human-reviewed PR.',
  LOCATOR_OR_UI_CHANGE:
    'Compare the locator with the DOM snapshot at the failure; update the page object if the UI changed. Do not add force or larger timeouts.',
  TEST_DATA_OR_STATE:
    'Check fixture setup and cleanup annotations; remove leftover data and re-run the test in isolation.',
  ENVIRONMENT_OR_NETWORK:
    'No code change. Re-run when the site is healthy; if it recurs, record it against assumption A22 and track the site availability rate.',
  TIMING_OR_FLAKINESS:
    'Inspect the trace timeline for a race; replace the implicit wait with a web-first assertion or an explicit readiness check (see A25).',
  THIRD_PARTY_DEPENDENCY:
    'Confirm the failing third-party host and extend the deterministic block list if it is non-essential.',
  UNKNOWN: 'Evidence is insufficient. A reviewer must inspect the trace and screenshot before any action.',
};

/** Files whose change would plausibly explain this failure: the spec itself and repo code in the stack. */
function relevantChanges(f: FailureEvidence, ctx: ClassifyContext): string[] {
  if (!ctx.changed_files) return [];
  const loc = f.first_failure.error_location?.replace(/:\d+$/, '');
  const candidates = new Set([f.file, `tests/${f.file}`, ...f.first_failure.stack_files, ...(loc ? [loc] : [])]);
  return ctx.changed_files.filter((c) => candidates.has(c));
}

function citeCommits(files: string[], ctx: ClassifyContext): string {
  const hits = ctx.commits.filter((c) => c.files.some((x) => files.includes(x)));
  return hits.length ? hits.map((c) => `${c.sha.slice(0, 7)} "${c.subject}"`).join(', ') : 'commit not identified';
}

interface Verdict {
  category: Category;
  base: number;
  validated: boolean;
  symptom: string;
  evidence: Evidence[];
  alternatives: Alternative[];
  validation: string;
  /** Overrides the category's default recommended action when the evidence calls for a specific one. */
  action?: string;
  /** Overrides the category's default owner, e.g. a test-controlled network fault is fixed in test code. */
  owner?: RcaRecord['owner'];
}

function decide(f: FailureEvidence, ctx: ClassifyContext): Verdict {
  const msg = f.first_failure.error_message;
  const net = f.network;
  const snap = f.page_snapshot;
  const trace = f.first_failure.attachments.trace;
  const assertion: Evidence = {
    type: 'assertion',
    path: f.first_failure.error_location,
    note: firstLine(msg),
  };
  const flaky = f.outcome === 'flaky';
  const retryEvidence: Evidence[] = flaky
    ? [
        {
          type: 'retry',
          path: null,
          note: `Failed on attempt ${f.first_failure.retry + 1}, passed on retry with no code or data change.`,
        },
      ]
    : [];
  const changed = relevantChanges(f, ctx);

  // 1. Site unavailable or the request never completed.
  const site5xx = net?.site_5xx ?? [];
  const siteFailed = net?.site_failed ?? [];
  const siteAborted = net?.site_aborted ?? [];
  const injected = siteAborted.length > 0 && ctx.route_interception_files.length > 0;
  if (
    snap?.heavy_load ||
    site5xx.length ||
    siteFailed.length ||
    siteAborted.length ||
    NET_ERROR.test(msg) ||
    API_5XX.test(msg)
  ) {
    const ev: Evidence[] = [assertion];
    if (site5xx.length)
      ev.push({
        type: 'network',
        path: trace,
        note: `Site returned ${site5xx
          .slice(0, 3)
          .map((h) => `${h.status} for ${h.method} ${h.url_path}`)
          .join('; ')}.`,
      });
    if (siteAborted.length)
      ev.push({
        type: 'network',
        path: trace,
        note: `Site request(s) aborted: ${siteAborted
          .slice(0, 3)
          .map((h) => `${h.method} ${h.url_path}`)
          .join('; ')}.`,
      });
    if (siteFailed.length)
      ev.push({
        type: 'network',
        path: trace,
        note: `Site request(s) failed without a response: ${siteFailed
          .slice(0, 3)
          .map((h) => h.url_path)
          .join('; ')}.`,
      });
    if (snap?.heavy_load)
      ev.push({
        type: 'page_snapshot',
        path: f.first_failure.attachments.error_context,
        note: `Page showed "${snap.headings[0] ?? 'heavy load'}" instead of the expected page.`,
      });
    if (NET_ERROR.test(msg) || API_5XX.test(msg))
      ev.push({
        type: 'assertion',
        path: null,
        note: `Error text names a network/server fault: ${(msg.match(NET_ERROR) ?? msg.match(API_5XX))?.[0]}.`,
      });
    if (injected)
      ev.push({
        type: 'diff',
        path: ctx.route_interception_files.join(', '),
        note: `Route interception added in this change (${citeCommits(ctx.route_interception_files, ctx)}): a test-controlled fault, not a product defect.`,
      });
    ev.push(...retryEvidence);
    const independentSources =
      (site5xx.length || siteAborted.length || siteFailed.length ? 1 : 0) +
      (snap?.heavy_load ? 1 : 0) +
      (injected ? 1 : 0);
    return {
      category: 'ENVIRONMENT_OR_NETWORK',
      base: independentSources >= 1 ? 0.8 : 0.4,
      validated: flaky || injected,
      symptom: injected
        ? 'A site request was deliberately aborted by a route interception added in this change, so the page or data never loaded.'
        : 'The site did not serve the expected response (server error, overload page or network failure), so the step could not complete.',
      evidence: ev,
      alternatives: [
        {
          category: 'PRODUCT_DEFECT',
          why_rejected_or_open:
            'No functional output was produced to judge; the failure happened at the transport/availability level.',
        },
        {
          category: 'TEST_SCRIPT_DEFECT',
          why_rejected_or_open: injected
            ? 'The test change is the fault injection itself; the assertion logic is unchanged.'
            : changed.length
              ? `Open: related files changed (${changed.join(', ')}), but the network evidence explains the failure on its own.`
              : 'No related test or page-object change in this diff.',
        },
        {
          category: 'TIMING_OR_FLAKINESS',
          why_rejected_or_open: flaky
            ? 'Retry passed, but the cause is the server response, not a race in the test.'
            : 'Failure is explained by the response, not by timing.',
        },
      ],
      validation: injected
        ? 'Diff inspection confirms the aborting route; removing it (or running main) is expected to pass.'
        : flaky
          ? 'The retry passed on the same commit, consistent with a transient site fault.'
          : 'Re-run in isolation when the site is healthy; expect a pass with no code change.',
      ...(injected
        ? {
            action: `Remove the route interception added by ${citeCommits(ctx.route_interception_files, ctx)} (or keep it only on the fault-injection branch). No product change is needed.`,
            owner: 'test' as const,
          }
        : {}),
    };
  }

  // 2. Fixture setup or cleanup problems.
  const fixtureFrame = f.first_failure.stack_files.find((s) => s.startsWith('src/fixtures/'));
  const leaked = f.annotations.find((a) => a.type === 'cleanup' && a.description.includes('LEAKED'));
  if (fixtureFrame || leaked) {
    return {
      category: 'TEST_DATA_OR_STATE',
      base: trace ? 0.6 : 0.4,
      validated: false,
      symptom: 'Test data setup or cleanup did not complete as expected.',
      evidence: [
        assertion,
        ...(fixtureFrame
          ? [{ type: 'assertion' as const, path: fixtureFrame, note: 'The failing frame is inside a fixture.' }]
          : []),
        ...(leaked
          ? [
              {
                type: 'console' as const,
                path: null,
                note: `Cleanup annotation: ${leaked.description.replace(/\S+@\S+/g, '<email>')}`,
              },
            ]
          : []),
        ...retryEvidence,
      ],
      alternatives: [
        {
          category: 'ENVIRONMENT_OR_NETWORK',
          why_rejected_or_open: 'Open: no site 5xx was recorded, but fixture API calls are not traced.',
        },
      ],
      validation: 'Re-run the test in isolation with fresh data.',
    };
  }

  // 3. Locator problems.
  const strict = STRICT.test(msg);
  const elementWait = ELEMENT_WAIT.test(msg) && TIMEOUT.test(msg);
  if (strict || elementWait) {
    const what = strict
      ? 'The locator matched more than one element (strict mode violation).'
      : 'The expected element never appeared before the timeout.';
    const ev: Evidence[] = [assertion];
    if (snap)
      ev.push({
        type: 'page_snapshot',
        path: f.first_failure.attachments.error_context,
        note: `Page loaded normally (headings: ${snap.headings.slice(0, 3).join(' | ') || 'none'}).`,
      });
    if (net) ev.push({ type: 'network', path: trace, note: 'No site 5xx or failed requests in the trace.' });
    ev.push(...retryEvidence);
    if (changed.length) {
      return {
        category: 'TEST_SCRIPT_DEFECT',
        base: 0.8,
        validated: true,
        symptom: `${what} The locator code changed in this diff.`,
        evidence: [...ev, { type: 'diff', path: changed.join(', '), note: `Changed by ${citeCommits(changed, ctx)}.` }],
        alternatives: [
          {
            category: 'LOCATOR_OR_UI_CHANGE',
            why_rejected_or_open:
              'The test code changed while the site page loaded normally, so the test change is the likelier cause.',
          },
        ],
        validation: 'Diff inspection: compare the changed locator with the DOM snapshot at the failure.',
      };
    }
    return {
      category: flaky ? 'TIMING_OR_FLAKINESS' : 'LOCATOR_OR_UI_CHANGE',
      base: snap && net ? 0.6 : 0.4,
      validated: flaky,
      symptom: what,
      evidence: ev,
      alternatives: [
        { category: 'TEST_SCRIPT_DEFECT', why_rejected_or_open: 'No related test or page-object change in this diff.' },
        {
          category: flaky ? 'LOCATOR_OR_UI_CHANGE' : 'TIMING_OR_FLAKINESS',
          why_rejected_or_open: flaky
            ? 'The locator worked on retry, so the UI did not change.'
            : 'Open until an isolated re-run shows whether it is consistent.',
        },
      ],
      validation: flaky
        ? 'The retry passed with the same locator.'
        : 'Check the locator against the DOM snapshot and re-run in isolation.',
    };
  }

  // 4. Wrong value.
  if (VALUE_MISMATCH.test(msg)) {
    if (changed.length) {
      return {
        category: 'TEST_SCRIPT_DEFECT',
        base: 0.8,
        validated: true,
        symptom:
          'An assertion received a different value from the one expected, and the test code changed in this diff.',
        evidence: [
          assertion,
          { type: 'diff', path: changed.join(', '), note: `Changed by ${citeCommits(changed, ctx)}.` },
          ...(net
            ? [{ type: 'network' as const, path: trace, note: 'No site 5xx or failed requests in the trace.' }]
            : []),
          ...retryEvidence,
        ],
        alternatives: [
          {
            category: 'PRODUCT_DEFECT',
            why_rejected_or_open: 'The same scenario passes on the base branch; only the test changed.',
          },
          {
            category: 'ENVIRONMENT_OR_NETWORK',
            why_rejected_or_open: 'No server errors or failed requests were recorded.',
          },
        ],
        validation: 'Diff inspection: the expected value or step in the cited commit differs from the base branch.',
      };
    }
    return {
      category: flaky ? 'TIMING_OR_FLAKINESS' : 'PRODUCT_DEFECT',
      base: trace ? 0.6 : 0.4,
      validated: flaky,
      symptom: 'An assertion received a different value from the one expected, with no related test change.',
      evidence: [assertion, ...retryEvidence],
      alternatives: [
        {
          category: 'TEST_SCRIPT_DEFECT',
          why_rejected_or_open:
            'No related test change in this diff, but the expected value has not been re-checked against an oracle.',
        },
        { category: 'TEST_DATA_OR_STATE', why_rejected_or_open: 'Open: leftover state could change the value.' },
      ],
      validation: flaky
        ? 'The retry passed on the same commit.'
        : 'Cross-check the value with the API or a manual reproduction before calling it a product defect.',
    };
  }

  // 5. Third-party hosts only.
  if (net?.third_party_failed.length) {
    return {
      category: 'THIRD_PARTY_DEPENDENCY',
      base: 0.6,
      validated: false,
      symptom: 'A non-product host failed during the test.',
      evidence: [
        assertion,
        {
          type: 'network',
          path: trace,
          note: `Third-party failures: ${net.third_party_failed
            .slice(0, 3)
            .map((h) => h.url_path)
            .join('; ')}.`,
        },
        ...retryEvidence,
      ],
      alternatives: [{ category: 'ENVIRONMENT_OR_NETWORK', why_rejected_or_open: 'Site-owned requests succeeded.' }],
      validation: 'Re-run with the host blocked to confirm.',
    };
  }

  if (flaky) {
    return {
      category: 'TIMING_OR_FLAKINESS',
      base: 0.6,
      validated: true,
      symptom: 'The test failed once and passed on retry, with no matching rule.',
      evidence: [assertion, ...retryEvidence],
      alternatives: [{ category: 'ENVIRONMENT_OR_NETWORK', why_rejected_or_open: 'No server errors in the trace.' }],
      validation: 'The retry passed on the same commit.',
    };
  }

  return {
    category: 'UNKNOWN',
    base: 0.2,
    validated: false,
    symptom: 'No rule matched the available evidence.',
    evidence: [assertion],
    alternatives: [],
    validation: 'A reviewer must inspect the trace and screenshot.',
  };
}

/** Confidence rubric from skills/rca.md section 6. */
export function score(v: Verdict, f: FailureEvidence): number {
  let c = v.base;
  if (v.validated) c += 0.1;
  if (!f.first_failure.attachments.trace) c -= 0.2;
  if (!f.first_failure.attachments.screenshot && f.project !== 'api') c -= 0.1;
  if (f.outcome === 'flaky' && v.category !== 'TIMING_OR_FLAKINESS') c -= 0.15;
  if (v.category === 'PRODUCT_DEFECT') c -= 0.3;
  return Math.round(Math.min(0.95, Math.max(0.05, c)) * 100) / 100;
}

export function classify(f: FailureEvidence, ctx: ClassifyContext): RcaRecord {
  const v = decide(f, ctx);
  const confidence = score(v, f);
  const classification: Category = confidence < 0.5 ? 'UNKNOWN' : v.category;
  return RcaRecord.parse({
    scenario_id: f.scenario_id,
    test_title: f.title,
    outcome: f.outcome,
    run_url: ctx.run_url,
    commit_sha: ctx.commit_sha,
    classification,
    leading_hypothesis: v.category,
    confidence,
    status: 'HYPOTHESIS_PENDING_REVIEW',
    severity: severity(f.priority),
    symptom: v.symptom,
    first_failure: `${f.first_failure.error_location ?? f.file}: ${firstLine(f.first_failure.error_message)}`,
    evidence: v.evidence,
    alternatives: v.alternatives,
    validation: v.validation,
    recommended_action: classification === v.category && v.action ? v.action : ACTIONS[classification],
    owner: classification === v.category && v.owner ? v.owner : owner(classification),
    generated_by: 'deterministic',
    deterministic_classification: classification,
    ai_classification: null,
    ai_confidence: null,
    ai_notes: [],
    requires_human_approval: true,
  });
}
