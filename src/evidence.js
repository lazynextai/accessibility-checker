// This identifier covers the checker code in the local build. It cannot pin the
// separately deployed browser service or the state of a remote site.
import { RULESET } from './rules-version.js';
import { RULES } from './rules/manifest.js';

// This describes evidence, never severity or conformance. Only the following
// primarily observable markup or measurement signals get the observation label.
// A mixed, context-sensitive or newly added rule defaults to a review prompt.
const observation = new Set([
  'wcag-1.1.1', 'wcag-1.2.2', 'wcag-1.4.3', 'wcag-1.4.4', 'wcag-1.4.6',
  'wcag-1.4.11', 'wcag-1.4.12', 'wcag-2.2.1', 'wcag-2.4.2', 'wcag-2.4.6',
  'wcag-2.4.11', 'wcag-2.4.12', 'wcag-2.5.3', 'wcag-2.5.5', 'wcag-2.5.8',
  'wcag-3.1.1', 'wcag-3.3.2',
]);
export const EVIDENCE_LABELS = Object.freeze({
  observation: 'Automated observation', heuristic: 'Heuristic warning',
  best_practice: 'Best practice', unclassified: 'Unclassified',
});
const classes = new Map(RULES.map(r => [r.rule, r.level === 'BP' ? 'best_practice'
  : observation.has(r.rule) && !/warn-class|heuristic/i.test(r.detects) ? 'observation' : 'heuristic']));

export function classifyFinding(row) {
  return { ...row, evidence: classes.get(row.rule) ?? 'unclassified' };
}

export function evidenceLabel(row) {
  return Object.hasOwn(EVIDENCE_LABELS, row.evidence) ? EVIDENCE_LABELS[row.evidence] : 'Unclassified';
}

export function evidenceCounts(issues = []) {
  const counts = { observation: 0, heuristic: 0, best_practice: 0, unclassified: 0 };
  for (const i of issues) counts[Object.hasOwn(counts, i.evidence) ? i.evidence : 'unclassified']++;
  return counts;
}

export function coverage(report) {
  const mode = report.site ? 'static_crawl' : report.rendered ? 'rendered_page'
             : report.render_error ? 'static_fallback' : 'static_markup';
  return {
    mode,
    ruleset_sha256: RULESET,
    tested_at: new Date().toISOString(),
    viewport: report.rendered ? (report.viewport || null) : null,
    form_delivery: 'not_tested',
    findings_by_type: evidenceCounts(report.issues),
    conformance: 'undetermined',
    further_review: ['keyboard task completion', 'assistive technology', 'dynamic states', 'destination receipt'],
  };
}

// Stored reports predate the coverage metadata. Do not fabricate a current
// build identifier or let a past automated pass turn into a certificate.
export function storedReport(raw) {
  const report = JSON.parse(raw);
  const old = report.section508;
  if (old) report.section508 = {
    ...old,
    conforms: null,
    assessment: Array.isArray(old.criteria_failed)
      ? (old.criteria_failed.length ? 'findings' : 'no_mapped_findings') : 'unavailable',
    manual_review_required: true,
  };
  return report;
}
