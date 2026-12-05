import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {loadPlan} from './plan.mjs';
import {session} from './session.mjs';
const [planPath, jsPath] = process.argv.slice(2);
if (!planPath) throw new Error('Usage: node host/run.mjs PLAN.json [compiled bridge.js] < events.ndjson');
const paths=[jsPath,'_build/js/debug/build/cmd/bridge/bridge.js','target/js/debug/build/cmd/bridge/bridge.js'].filter(Boolean);
const path=paths.find(p=>existsSync(p));
if(!path) throw new Error('Build first with moon build --target js, or pass compiled bridge.js');
const core=createRequire(import.meta.url)(resolve(path));
const run=session(core,loadPlan(JSON.parse(readFileSync(planPath,'utf8'))),row=>console.log(JSON.stringify(row)));
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
let line=0;
try {
  for await(const raw of input) { line++; if(raw.trim()) run.accept(JSON.parse(raw)); }
  run.finish('end-of-stream');
} catch(err) {
  run.finish('input-error');
  console.error('event line '+line+': '+err.message);
  process.exitCode=1;
} finally { input.close(); }
