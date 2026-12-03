import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,rm,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {asOf,policy,scenario} from '../scripts/price-fixtures.mjs';

const script=fileURLToPath(new URL('../scripts/price-pilot-report.mjs',import.meta.url));
test('el informe local procesa dos archivos separados y no imprime filas originales',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'piezaclave-prices-'));
  const batch=join(dir,'batch.json'), sources=join(dir,'sources.json');
  t.after(async()=>{for(const path of [batch,sources])await rm(path,{force:true});await rmdir(dir);});
  await Promise.all([writeFile(batch,JSON.stringify(scenario())),writeFile(sources,JSON.stringify(Object.fromEntries(policy())))]);
  const exec=()=>execFileSync(process.execPath,[script,batch,sources,asOf],{encoding:'utf8'});
  const report=JSON.parse(exec());
  assert.equal(report.kind,'local-validation');
  assert.equal(report.coverage.find(x=>x.id==='asus-5070-dual-oc').status,'one-merchant');
  assert.ok(!JSON.stringify(report).includes('.example'));
  assert.ok(!JSON.stringify(report).includes('priceCents'));
  await writeFile(sources,'{}');
  assert.equal(JSON.parse(exec()).coverage.find(x=>x.id==='asus-5070-dual-oc').status,'no-verified-offers');
});
