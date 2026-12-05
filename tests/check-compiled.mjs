import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {trace} from '../examples/generate.mjs';
const input=Array.from(trace(),e=>JSON.stringify(e)).join('\n');
const args=['host/run.mjs','examples/plan.json',...process.argv.slice(2)];
const r=spawnSync(process.execPath,args,{input,encoding:'utf8'});
assert.equal(r.status,0,r.stderr);
const rows=r.stdout.trim().split('\n').map(s=>JSON.parse(s));
const summary=rows.filter(r=>r.type==='summary');
assert.deepEqual(summary.map(s=>[s.id,s.observed,s.missing,s.uncertain,s.errors,s.bits,s.ber]),[
  [1,100,0,0,1,1600,1/1600], [2,2,0,1,1,16,1/16], [3,1,99,1,0,0,null]
]);
assert.equal(rows.filter(r=>r.type==='configure').length,4);
assert.equal(rows.filter(r=>r.status==='reject:duplicate').length,1);
console.log('PASS: 3 compiled-engine scenarios; one injected error in 1600 bits.');
