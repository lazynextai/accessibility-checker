import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';

const source = new URL('../src/',import.meta.url);
export function rulesVersion() {
  const hash = createHash('sha256');
  const rules = readdirSync(new URL('rules/',source)).filter(f=>f.endsWith('.js')).sort();
  const files = ['scanner.js','scan_pipeline.js','crawl.js','recommendations.js','evidence.js',
                 ...rules.map(n=>'rules/'+n)];
  for (const file of files) hash.update(file+'\0').update(readFileSync(new URL(file,source))).update('\0');
  return hash.digest('hex');
}
