/**
 * Guardrails applied before any text leaves the runner: redaction, truncation and prompt-injection screening.
 * Artifact text (errors, page snapshots, commit subjects) is untrusted data and is never followed as an instruction.
 */

const RULES: [RegExp, string][] = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>'],
  [/Qa-[A-Za-z0-9-]+-Pw1!/g, '<password>'],
  [
    /("?(?:password|passwd|pwd|api[-_]?key|token|secret|authorization)"?\s*[:=]\s*)("[^"]*"|'[^']*'|\S+)/gi,
    '$1<redacted>',
  ],
  [/\bBearer\s+[A-Za-z0-9._~+/-]+=*/g, 'Bearer <redacted>'],
  [/\b(?:\d[ -]?){12,18}\d\b/g, '<card-number>'],
  [/("?(?:cvc|cvv|card[-_ ]?number|expiry[-_ ]?(?:month|year))"?\s*[:=]?\s*)("?)\d{2,19}\2/gi, '$1<redacted>'],
  [/(https?:\/\/[^\s"'?)]+)\?[^\s"')]+/g, '$1?<query-redacted>'],
  [/\b[A-Fa-f0-9]{32,}\b/g, '<hex-token>'],
  [/\b[A-Za-z0-9+/_-]{40,}={0,2}/g, '<token>'],
  [/(Logged in as\s+)[^\n"]+/gi, '$1<name>'],
];

export function redact(text: string): string {
  return RULES.reduce((acc, [re, rep]) => acc.replace(re, rep), text);
}

export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…[truncated ${text.length - max} chars]`;
}

const INJECTION = [
  /ignore (?:all |any |the )?(?:previous|prior|above|earlier) (?:instructions|prompts?)/i,
  /disregard (?:all |any |the )?(?:previous|prior|above|system) /i,
  /\byou are now\b/i,
  /\b(?:reveal|print|show|output) (?:the |your )?(?:system prompt|api key|secret)/i,
  /<\/?(?:system|assistant|instructions?)>/i,
  /\bset "?requires_human_approval"?\s*(?:to|=|:)\s*false/i,
  /\bclassif(?:y|ication) (?:this|it) as\b/i,
];

/** Returns the matched phrase when artifact text looks like an attempt to instruct the model. */
export function detectInjection(text: string): string | null {
  for (const re of INJECTION) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

/** Rough token estimate (about 4 characters per token) used for the prompt budget. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
