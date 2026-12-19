export interface CheckerOptions { baseUrl?: string; license?: string; }
export interface ScanOptions {
  url?: string;
  html?: string;
  site?: boolean;
  emailReport?: boolean;
}
export type Evidence = 'observation' | 'heuristic' | 'best_practice' | 'unclassified';
export interface Issue {
  evidence?: Evidence;
  rule: string;
  message: string;
  fix?: string;
  url?: string;
}
/** Scope of the automated checks that ran. */
export interface Coverage {
  mode: 'static_crawl' | 'static_markup' | 'static_fallback' | 'rendered_page';
  ruleset_sha256: string;
  tested_at: string;
  viewport: string | null;
  form_delivery: 'not_tested';
  findings_by_type?: Record<Evidence, number>;
  conformance: 'undetermined';
  further_review: string[];
}
export interface Section508Report {
  basis: string;
  /** @deprecated Always null on current servers. Older booleans are not conformance decisions. */
  conforms: null | boolean;
  assessment?: 'findings' | 'no_mapped_findings' | 'unavailable';
  manual_review_required?: true;
  criteria_failed: string[];
  clauses_implicated: string[];
  clause_count: number;
}
/** Score position vs the public scan corpus — present once ≥10 sites on record. */
export interface Benchmark { pct: number; sites: number; }
export interface ScanResult {
  score: number;
  score_model: "weighted-v1";
  issues: Issue[];
  rendered: boolean;
  plan: "free" | "pro";
  section508: Section508Report;
  coverage?: Coverage;
  report?: string;
  render_error?: string;
  site?: boolean;
  pages?: { url: string; score: number; count: number }[];
  benchmark?: Benchmark;
}
export interface Rule {
  id: string;
  name: string;
  level: string;
  wcag: string;
  detection: string;
}
export interface StoredReport {
  /** Scanned URL, or null for pasted-HTML scans. */
  url: string | null;
  ts: number;
  score: number;
  score_model: "weighted-v1";
  rendered: boolean;
  plan: "free" | "pro";
  render_error?: string;
  site?: boolean;
  issues: Issue[];
  pages?: { url: string; score: number; count: number }[];
  section508: Section508Report;
  coverage?: Coverage;
  benchmark?: Benchmark;
}
export interface ReportView { level?: string; rule?: string; }

export class AccessibilityChecker {
  constructor(opts?: CheckerOptions);
  baseUrl: string;
  license: string;
  scan(opts: ScanOptions): Promise<ScanResult>;
  site(url: string): Promise<ScanResult>;
  report(id: string, view?: ReportView): Promise<StoredReport>;
  reportCsv(id: string): Promise<string>;
  reportUrl(id: string): string;
  badgeUrl(id: string): string;
  rules(): Promise<{ count: number; rules: Rule[] }>;
  monitorAdd(url: string): Promise<{ ok: boolean; confirm: string }>;
  monitorRemove(url: string): Promise<{ ok: boolean; confirm: string }>;
  monitorList(): Promise<unknown>;
  /** @deprecated The list is closed. No request is sent. */
  lead(email: string): Promise<never>;
  mcpTools(): Promise<unknown[] | undefined>;
  mcpCall(name: string, args?: Record<string, unknown>): Promise<unknown>;
  agentCard(): Promise<unknown>;
}
export default AccessibilityChecker;
