// This identifier covers the checker code in the local build. It cannot pin the
// separately deployed browser service or the state of a remote site.
import { RULESET } from './rules-version.js';

export function coverage(report) {
  const mode = report.site ? 'static_crawl' : report.rendered ? 'rendered_page'
             : report.render_error ? 'static_fallback' : 'static_markup';
  return {
    mode,
    ruleset_sha256: RULESET,
    tested_at: new Date().toISOString(),
    viewport: report.rendered ? (report.viewport || null) : null,
    form_delivery: 'not_tested',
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
