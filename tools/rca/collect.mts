/**
 * Deterministic, model-free evidence collection.
 * Reads reports/results.json plus the failure attachments and writes reports/rca/bundle.json.
 * Never throws on missing inputs: it records a warning and produces an empty or partial bundle instead.
 */
import AdmZip from 'adm-zip';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface NetworkHit {
  method: string;
  url_path: string;
  status: number;
}

export interface NetworkEvidence {
  site_5xx: NetworkHit[];
  site_aborted: NetworkHit[];
  site_failed: NetworkHit[];
  third_party_failed: NetworkHit[];
}

export interface PageSnapshotEvidence {
  headings: string[];
  heavy_load: boolean;
  excerpt: string;
}

export interface FailureEvidence {
  test_id: string;
  title: string;
  file: string;
  line: number;
  project: string;
  tags: string[];
  scenario_id: string;
  priority: string | null;
  outcome: 'failed' | 'flaky';
  attempts: number;
  first_failure: {
    retry: number;
    error_message: string;
    error_location: string | null;
    stack_files: string[];
    attachments: { trace: string | null; screenshot: string | null; error_context: string | null };
  };
  network: NetworkEvidence | null;
  page_snapshot: PageSnapshotEvidence | null;
  annotations: { type: string; description: string }[];
}

export interface CommitInfo {
  sha: string;
  subject: string;
  files: string[];
}

export interface Bundle {
  generated_at: string;
  run_url: string | null;
  commit_sha: string | null;
  base_ref: string | null;
  changed_files: string[] | null;
  commits: CommitInfo[];
  /** Test/framework files whose added lines intercept or abort routes (fault-injection signal). */
  route_interception_files: string[];
  stats: { expected: number; unexpected: number; flaky: number; skipped: number } | null;
  failures: FailureEvidence[];
  warnings: string[];
}

// Minimal view of the Playwright JSON reporter output that this tool relies on.
interface PwError {
  message?: string;
  stack?: string;
  location?: { file: string; line: number; column: number };
}
interface PwResult {
  status: string;
  retry: number;
  errors?: PwError[];
  error?: PwError;
  attachments?: { name: string; path?: string; contentType: string }[];
  annotations?: { type: string; description?: string }[];
}
interface PwTest {
  status: string;
  projectName: string;
  annotations?: { type: string; description?: string }[];
  results: PwResult[];
}
interface PwSpec {
  title: string;
  file: string;
  line: number;
  tags?: string[];
  tests: PwTest[];
}
interface PwSuite {
  title: string;
  specs?: PwSpec[];
  suites?: PwSuite[];
}
interface PwReport {
  suites?: PwSuite[];
  stats?: { expected: number; unexpected: number; flaky: number; skipped: number };
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
const SCENARIO_TAG = /^(AE|API|N)-\d+$/;
const PRIORITY_TAG = /^P[0-2]$/;

export function stripAnsi(text: string): string {
  return text.replace(ANSI, '');
}

export function toRepoPath(p: string | undefined | null, root: string): string | null {
  if (!p) return null;
  const rel = path.isAbsolute(p) ? path.relative(root, p) : p;
  return rel.split(path.sep).join('/');
}

/** Repo files mentioned in an error stack, excluding dependencies. Order is preserved, duplicates removed. */
export function stackFiles(text: string, root: string): string[] {
  const out: string[] = [];
  const re = /(?:\(|\s)((?:[A-Za-z]:)?[^\s():]+\.(?:ts|mts|js)):\d+:\d+/g;
  for (const m of text.matchAll(re)) {
    const rel = toRepoPath(m[1], root);
    if (!rel || rel.startsWith('..') || rel.includes('node_modules')) continue;
    if (!out.includes(rel)) out.push(rel);
  }
  return out;
}

export function parseErrorContext(markdown: string): PageSnapshotEvidence | null {
  const idx = markdown.indexOf('# Page snapshot');
  if (idx < 0) return null;
  const snapshot = markdown.slice(idx);
  const headings = [...snapshot.matchAll(/- heading "([^"]+)"/g)].map((m) => m[1] ?? '').slice(0, 10);
  return {
    headings,
    heavy_load: /heavy load|queue full/i.test(snapshot),
    excerpt: snapshot.split('\n').slice(0, 40).join('\n'),
  };
}

export function parseNetworkLines(lines: string[], siteHost: string): NetworkEvidence {
  const ev: NetworkEvidence = { site_5xx: [], site_aborted: [], site_failed: [], third_party_failed: [] };
  for (const line of lines) {
    if (!line.trim()) continue;
    let entry: {
      snapshot?: {
        request?: { method?: string; url?: string };
        response?: { status?: number; _failureText?: string };
        _wasAborted?: boolean;
        _resourceType?: string;
      };
    };
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const snap = entry.snapshot;
    const url = snap?.request?.url;
    if (!snap || !url) continue;
    // Images, fonts and stylesheets cannot block a step on their own; only page loads and API calls count.
    if (!['document', 'xhr', 'fetch'].includes(snap._resourceType ?? 'document')) continue;
    let host: string;
    let urlPath: string;
    try {
      const u = new URL(url);
      host = u.hostname;
      urlPath = u.pathname; // Query strings are dropped: they can carry personal data.
    } catch {
      continue;
    }
    const status = snap.response?.status ?? -1;
    const failure = snap.response?._failureText;
    const hit: NetworkHit = { method: snap.request?.method ?? 'GET', url_path: urlPath, status };
    const isSite = host === siteHost || host.endsWith(`.${siteHost}`);
    if (isSite) {
      if (status >= 500) ev.site_5xx.push(hit);
      else if (snap._wasAborted) ev.site_aborted.push(hit);
      // net::ERR_ABORTED without a route abort means the browser cancelled the request itself (navigation, test end).
      else if (failure && failure !== 'net::ERR_ABORTED') ev.site_failed.push(hit);
    } else if ((status >= 500 || failure) && !snap._wasAborted && failure !== 'net::ERR_ABORTED') {
      // Aborted ad/analytics hosts are blocked on purpose (src/fixtures/adBlock.ts) and are known noise.
      ev.third_party_failed.push({ ...hit, url_path: `${host}${urlPath}` });
    }
  }
  return ev;
}

export function readTraceNetwork(tracePath: string, siteHost: string): NetworkEvidence | null {
  if (!existsSync(tracePath)) return null;
  try {
    const zip = new AdmZip(tracePath);
    const lines = zip
      .getEntries()
      .filter((e) => e.entryName.endsWith('.network'))
      .flatMap((e) => e.getData().toString('utf8').split('\n'));
    return parseNetworkLines(lines, siteHost);
  } catch {
    return null;
  }
}

function walkSuites(suites: PwSuite[] | undefined, visit: (spec: PwSpec) => void): void {
  for (const s of suites ?? []) {
    for (const spec of s.specs ?? []) visit(spec);
    walkSuites(s.suites, visit);
  }
}

export function extractFailures(report: PwReport, root: string, siteHost: string): FailureEvidence[] {
  const failures: FailureEvidence[] = [];
  walkSuites(report.suites, (spec) => {
    for (const t of spec.tests) {
      if (t.status !== 'unexpected' && t.status !== 'flaky') continue;
      const failed = t.results.find((r) => r.status !== 'passed' && r.status !== 'skipped');
      if (!failed) continue;
      const tags = (spec.tags ?? []).map((tag) => tag.replace(/^@/, ''));
      const err = failed.errors?.[0] ?? failed.error ?? {};
      const message = stripAnsi(err.message ?? '(no error message)');
      const attach = (name: string) => {
        const a = failed.attachments?.find((x) => x.name === name && x.path);
        return a?.path ? path.resolve(root, a.path) : null;
      };
      const tracePath = attach('trace');
      const contextPath = attach('error-context');
      let page_snapshot: PageSnapshotEvidence | null = null;
      if (contextPath && existsSync(contextPath)) page_snapshot = parseErrorContext(readFileSync(contextPath, 'utf8'));
      const file = toRepoPath(spec.file, root) ?? spec.file;
      failures.push({
        test_id: `${t.projectName}:${file}:${spec.line}`,
        title: spec.title,
        file,
        line: spec.line,
        project: t.projectName,
        tags,
        scenario_id: tags.find((tag) => SCENARIO_TAG.test(tag)) ?? 'UNTAGGED',
        priority: tags.find((tag) => PRIORITY_TAG.test(tag)) ?? null,
        outcome: t.status === 'flaky' ? 'flaky' : 'failed',
        attempts: t.results.length,
        first_failure: {
          retry: failed.retry,
          error_message: message.slice(0, 2000),
          error_location: err.location ? `${toRepoPath(err.location.file, root)}:${err.location.line}` : null,
          stack_files: stackFiles(`${message}\n${stripAnsi(err.stack ?? '')}`, root),
          attachments: {
            trace: toRepoPath(tracePath, root),
            screenshot: toRepoPath(attach('screenshot'), root),
            error_context: toRepoPath(contextPath, root),
          },
        },
        network: tracePath ? readTraceNetwork(tracePath, siteHost) : null,
        page_snapshot,
        annotations: [...(t.annotations ?? []), ...(failed.annotations ?? [])].map((a) => ({
          type: a.type,
          description: a.description ?? '',
        })),
      });
    }
  });
  return failures;
}

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

/** Files whose added lines (in a unified diff) set up route interception: page.route / route.abort / route.fulfill. */
export function routeInterceptionFiles(unifiedDiff: string): string[] {
  const files = new Set<string>();
  let current: string | null = null;
  for (const line of unifiedDiff.split('\n')) {
    const header = line.match(/^\+\+\+ b\/(.+)$/);
    if (header) {
      current = header[1] ?? null;
      continue;
    }
    if (current && line.startsWith('+') && /\.route\(|\.abort\(|\.fulfill\(/.test(line)) files.add(current);
  }
  return [...files];
}

/** Changes between the base ref (PR target, or the previous commit) and HEAD. Fails soft when history is unavailable. */
export function collectGitChanges(baseRef: string | null): {
  base: string | null;
  files: string[] | null;
  commits: CommitInfo[];
  routeFiles: string[];
} {
  const candidates = baseRef ? [`origin/${baseRef}`, baseRef] : [];
  candidates.push('HEAD~1');
  for (const base of candidates) {
    const mergeBase = git(['merge-base', base, 'HEAD']);
    if (!mergeBase) continue;
    const files = git(['diff', '--name-only', `${mergeBase}...HEAD`]);
    if (files === null) continue;
    const log = git(['log', '--no-merges', '--format=%H%x09%s', `${mergeBase}..HEAD`]) ?? '';
    const commits = log
      .split('\n')
      .filter(Boolean)
      .slice(0, 20)
      .map((l) => {
        const [sha = '', subject = ''] = l.split('\t');
        const changed = git(['diff-tree', '--no-commit-id', '--name-only', '-r', sha]) ?? '';
        return { sha, subject, files: changed.split('\n').filter(Boolean) };
      });
    const diff = git(['diff', '-U0', `${mergeBase}...HEAD`, '--', 'tests', 'src']) ?? '';
    return { base, files: files.split('\n').filter(Boolean), commits, routeFiles: routeInterceptionFiles(diff) };
  }
  return { base: null, files: null, commits: [], routeFiles: [] };
}

export function buildBundle(opts: {
  root: string;
  resultsPath: string;
  siteHost: string;
  baseRef: string | null;
  runUrl: string | null;
  commitSha: string | null;
}): Bundle {
  const warnings: string[] = [];
  let report: PwReport | null = null;
  if (!existsSync(opts.resultsPath)) {
    warnings.push(`results file not found: ${toRepoPath(opts.resultsPath, opts.root)} (tests may not have run)`);
  } else {
    try {
      report = JSON.parse(readFileSync(opts.resultsPath, 'utf8')) as PwReport;
    } catch (e) {
      warnings.push(`results file is not valid JSON: ${(e as Error).message}`);
    }
  }
  const failures = report ? extractFailures(report, opts.root, opts.siteHost) : [];
  for (const f of failures) {
    if (!f.first_failure.attachments.trace) warnings.push(`${f.test_id}: no trace attachment`);
  }
  const changes = failures.length
    ? collectGitChanges(opts.baseRef)
    : { base: null, files: null, commits: [], routeFiles: [] };
  if (failures.length && changes.files === null) warnings.push('git diff unavailable: commit correlation skipped');
  return {
    generated_at: new Date().toISOString(),
    run_url: opts.runUrl,
    commit_sha: opts.commitSha,
    base_ref: changes.base,
    changed_files: changes.files,
    commits: changes.commits,
    route_interception_files: changes.routeFiles,
    stats: report?.stats
      ? {
          expected: report.stats.expected,
          unexpected: report.stats.unexpected,
          flaky: report.stats.flaky,
          skipped: report.stats.skipped,
        }
      : null,
    failures,
    warnings,
  };
}

function main(): void {
  const root = process.cwd();
  const resultsPath = path.resolve(root, process.env.RCA_RESULTS ?? 'reports/results.json');
  const outDir = path.resolve(root, 'reports/rca');
  const server = process.env.GITHUB_SERVER_URL;
  const runUrl =
    server && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID
      ? `${server}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : null;
  const bundle = buildBundle({
    root,
    resultsPath,
    siteHost: new URL(process.env.BASE_URL ?? 'https://automationexercise.com').hostname,
    baseRef: process.env.RCA_BASE_REF || process.env.GITHUB_BASE_REF || null,
    runUrl,
    commitSha: process.env.GITHUB_SHA ?? git(['rev-parse', 'HEAD']),
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, 'bundle.json'), `${JSON.stringify(bundle, null, 2)}\n`);
  console.log(
    `[rca:collect] ${bundle.failures.length} failing/flaky test(s); ${bundle.warnings.length} warning(s) -> reports/rca/bundle.json`,
  );
  for (const w of bundle.warnings) console.log(`[rca:collect] warning: ${w}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
