import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rulesVersion } from '../scripts/rules-version.mjs';
import { RULESET } from '../src/rules-version.js';
import { scanAdditionalHtml } from '../src/rules/additional.js';
import { PAGE_HTML } from '../src/page.js';
import { OPENAPI } from '../src/openapi.js';
import { classifyFinding, evidenceCounts, evidenceLabel } from '../src/evidence.js';
import { RULES } from '../src/rules/manifest.js';
import worker from '../worker.js';

const fixture = (handlers = {}, config = {}) => ({
  ...config, PLATFORM_TOKEN: 'fixture',
  PLATFORM: {fetch: async req => handlers[new URL(req.url).pathname]?.(req) ?? Response.json({ok:true})},
});
const call = (env, path, init = {}) => worker.fetch(new Request('https://checker.test'+path, init), env);
const post = (env, path, body) => call(env,path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});

test('one scoped result carries the engine revision and limitations', async () => {
  assert.equal(RULESET, rulesVersion(), 'regenerate the engine version with node scripts/sync-page.mjs');
  const result = await (await post(fixture(),'/scan',{html:'<html lang="en"><title>Test</title><body><main>Example</main></body></html>'})).json();
  assert.equal(result.coverage.ruleset_sha256, RULESET);
  assert.equal(result.coverage.mode, 'static_markup');
  assert.equal(result.coverage.viewport, null);
  assert.ok(Number.isFinite(Date.parse(result.coverage.tested_at)));
  assert.equal(result.coverage.conformance,'undetermined');
  assert.equal(result.section508.conforms, null);
  assert.equal(result.section508.manual_review_required, true);
  assert.equal(result.coverage.form_delivery,'not_tested');
  assert.equal(OPENAPI.components.schemas.Section508.properties.conforms.type, 'null');
});

test('empty render and unsuccessful fallback never silently acquire a score', async t => {
  const saved = globalThis.fetch;
  t.after(()=>{globalThis.fetch = saved;});
  const env = fixture({'/render':()=>Response.json({html:'   ',viewport:'mobile'})});
  for (const fallback of [new Response('',{status:200}),new Response('Missing',{status:404})]) {
    globalThis.fetch = async()=>fallback;
    const r = await post(env,'/scan',{url:'https://example.com/'});
    assert.equal(r.status,502);
    assert.equal((await r.json()).score,undefined);
  }
});

test('old checkout links and HEAD return information without creating sessions',async()=>{
  let calls=0;
  const handlers = {'/api/v1/billing/checkout': () => {calls++; return Response.json({});}};
  for (const mode of [undefined,'sandbox']) {
    for (const path of ['/checkout','/checkout?trial=extended','/checkout?plan=agency']) {
      const env=fixture(handlers,{CHECKOUT_DEMO:mode});
      const result=await call(env,path);
      assert.equal(result.status,200);
      assert.equal((await result.json()).available,false);
      const human=await call(env,path,{headers:{accept:'text/html'}});
      assert.match(await human.text(), /Test mode only/);
      const head=await call(env,path+(path.includes('?')?'&':'?')+'demo=1',{method:'HEAD'});
      assert.equal(head.status,200);
    }
  }
  const quiet=await call(fixture(handlers),'/checkout?demo=1');
  assert.equal(quiet.status,200);
  assert.equal(calls,0);
});

test('a sandbox can only redirect to the explicit test host', async () => {
  for(const value of ['https://checkout.dodopayments.com/demo','https://example.com/',null]) {
    const env = fixture({'/api/v1/billing/checkout':()=>Response.json({checkout_url:value})},{CHECKOUT_DEMO:'sandbox'});
    const result=await call(env,'/checkout?demo=1');
    assert.equal(result.status,502);
    assert.equal(result.headers.has('location'),false);
  }
});

test('a stored legacy flag cannot be mistaken for verification by automation',async()=>{
  const raw = JSON.stringify({score:100,issues:[],section508:{conforms:true,criteria_failed:[],clauses_implicated:[]}});
  const env=fixture({'/kv/get':()=>Response.json({value:raw})});
  const mcp=await (await post(env,'/mcp',{jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'get_report',arguments:{id:'abc'}}})).json();
  assert.equal(mcp.result.structuredContent.section508.conforms,null);
  const agent=await (await call(env,'/a2a/tasks/abc')).json();
  assert.match(JSON.stringify(agent), /"conforms":null/);
});

test('the current and legacy return flags show the same sandbox notice', () => {
  assert.match(PAGE_HTML, /returnParams\.has\("billing_demo"\) \|\| returnParams\.has\("upgraded"\)/);
  assert.match(PAGE_HTML, /A return link cannot establish payment or activate a license/);
});

test('sales, unbounded usage and activation claims stay out of public pages', () => {
  for (const page of [PAGE_HTML,readFileSync(new URL('../llms.txt',import.meta.url),'utf8')]) {
    assert.doesNotMatch(page,/pro activated|14-day|unlimited|card up front|free trial|discount/i);
    assert.match(page,/https:\/\/lazynext\.com\/sample/);
    assert.match(page,/100 (?:URL scans )?per IP and 500 per license/);
  }
  assert.ok(!PAGE_HTML.includes('/checkout'));
});

test('the checker explains the limits of a score in plain language with one home link target', () => {
  const warnings = scanAdditionalHtml(PAGE_HTML).filter(v => ['wcag-2.4.9', 'wcag-3.1.5'].includes(v.rule));
  assert.deepEqual(warnings, []);
  const brand = [...PAGE_HTML.matchAll(/<a[^>]+href="([^"]+)"[^>]*>(?:<img[^>]+>)?Lazynext<\/a>/g)];
  assert.deepEqual(brand.map(m => m[1]), ['https://lazynext.com/', 'https://lazynext.com/']);
  assert.match(PAGE_HTML, /permission to test/);
  assert.match(PAGE_HTML, /Anyone with the report link can read it for up to 30 days/);
  assert.match(PAGE_HTML, /keyboard and a screen reader/);
  assert.match(PAGE_HTML, /right address reached the right list/);
  assert.match(PAGE_HTML, /details:not\(\[open\]\) > :not\(summary\) \{ display: none; \}/);
});

test('classify evidence separately from severity, score and applicability', async () => {
  const mapped = RULES.map(r=>classifyFinding({rule:r.rule,message:'example'}));
  assert.equal(mapped.length,75);
  for (const r of RULES) {
    const i=mapped.find(i=>i.rule===r.rule);
    if (r.level==='BP') assert.equal(i.evidence,'best_practice');
    else if (/heuristic|warn-class/i.test(r.detects)) assert.equal(i.evidence,'heuristic');
  }
  const counts=evidenceCounts(mapped);
  assert.ok(counts.observation && counts.heuristic);
  assert.equal(counts.best_practice,1);
  assert.equal(counts.unclassified,0);
  assert.equal(evidenceLabel(classifyFinding({rule:'future'})),'Unclassified');
  assert.equal(evidenceLabel({evidence:'constructor'}),'Unclassified');
  const html='<html><head><title>Example</title></head><body><main><img src="file.jpg"><a href="/one">click here</a></main></body></html>';
  const result=await (await post(fixture(),'/scan',{html})).json();
  const summary=result.coverage.findings_by_type;
  assert.equal(result.issues.length,Object.values(summary).reduce((a,b)=>a+b,0));
  assert.equal(result.issues.find(x=>x.rule==='wcag-1.1.1')?.evidence,'observation');
  assert.equal(result.issues.find(x=>x.rule==='wcag-2.4.4')?.evidence,'heuristic');
  const stored=JSON.stringify({...result,url:null,ts:1700000000000});
  const env=fixture({'/kv/get':()=>Response.json({value:stored})});
  const view=await (await call(env,'/report/abc?rule=wcag-2.4.4')).text();
  assert.match(view,/In this view<\/strong> · Heuristic warning · 1/);
  assert.match(view,/CSV with evidence type/);
  assert.doesNotMatch(view,/Automated observation · [1-9]/);
  const csv=await (await call(env,'/report/abc.csv?rule=wcag-2.4.4&evidence=1')).text();
  assert.match(csv,/fix,evidence\r\n/);
  assert.match(csv,/"Heuristic warning"/);
  assert.doesNotMatch(csv,/wcag-1\.1\.1/);
  const legacyCsv=await (await call(env,'/report/abc.csv')).text();
  assert.match(legacyCsv,/finding,fix\r\n/);
  const json=await (await call(env,'/report/abc.json?rule=wcag-2.4.4')).json();
  assert.deepEqual(json.coverage.findings_by_type,summary);
  assert.equal(json.issues.length,1);
  assert.equal(json.issues[0].evidence,'heuristic');
});
