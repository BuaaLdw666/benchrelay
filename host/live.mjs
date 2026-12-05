// Usage: node host/live.mjs PLAN RIG NEW_RUN_DIR COMPILED_JS
import {SerialPort, ReadlineParser} from 'serialport';
import {createRequire} from 'node:module';
import {readFileSync,appendFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadPlan,integer} from './plan.mjs';
import {session} from './session.mjs';
import {makeDecoder} from './wire.mjs';
const [planFile,rigFile,dir,compiled]=process.argv.slice(2);
if(!compiled) throw new Error('Expected PLAN RIG NEW_RUN_DIR COMPILED_JS');
const json=f=>JSON.parse(readFileSync(f,'utf8'));
const rig=json(rigFile), profiles=loadPlan(json(planFile));
const core=createRequire(import.meta.url)(resolve(compiled));
const decoderFactory=rig.decoder ? (await import(pathToFileURL(resolve(rig.decoder)))).makeDecoder : makeDecoder;
const profilesDevices=[...profiles.values()].flatMap(p=>p.devices);
for(const d of profilesDevices) {
  const s=rig.supplies[d.name];
  if(!s || !Number.isInteger(s.min_mV) || !Number.isInteger(s.max_mV) ||
     d.target<s.min_mV || d.target>s.max_mV) throw new Error('Target outside physical rig limits: '+d.name);
}
const specifications=[rig.dut,...Object.values(rig.supplies)];
if(new Set(specifications.map(s=>s.port.toUpperCase())).size!==specifications.length) throw new Error('Each instrument requires a distinct port');
for(const spec of specifications) integer(spec.baud,1,4000000,'baud');
mkdirSync(dir); // Refuse to overwrite an earlier test run.
const log=(name,data)=>appendFileSync(join(dir,name),JSON.stringify(data)+'\n');
log('plan.json',json(planFile));
const epoch=performance.now(), now=()=>Math.floor(performance.now()-epoch);
const ports=[], workers=new Map();
let group=null, stopped=false, dutDecoder;
function stop(reason,error) {
  if(stopped)return;
  stopped=true;
  try { runner.finish(reason); } finally {
    for(const w of workers.values()) clearTimeout(w.timer);
    for(const port of ports) if(port.isOpen) port.close(()=>{});
    if(error) {console.error(error.message);process.exitCode=1;}
  }
}
function event(e) {
  if(stopped)return;
  const row={...e,at:now()};log('events.ndjson',row);runner.accept(row);
}
function poll(w,id) {
  if(stopped || group!==id)return;
  if(w.pending) return stop('readback-timeout',new Error('Unanswered instrument query'));
  w.pending=true;
  w.port.write('MEAS:VOLT?\n',err=>{if(err)stop('instrument-error',err);});
  w.timer=setTimeout(()=>poll(w,id),1500);
}
const runner=session(core,profiles,row=>{
  log('results.ndjson',row);
  if(row.type==='summary') {group=null;for(const w of workers.values())clearTimeout(w.timer);}
  if(row.type!=='configure' || stopped)return;
  const w=workers.get(row.device);
  if(w.pending) throw new Error('Previous group still has an outstanding instrument reply');
  group=row.id;w.id=row.id;
  w.port.write('VOLT '+(row.target/1000).toFixed(3)+'\n',err=>{
    if(err)return stop('instrument-error',err);
    if(group===row.id && !stopped)poll(w,row.id);
  });
});
async function open(spec) {
  const p=new SerialPort({path:spec.port,baudRate:spec.baud,autoOpen:false});
  ports.push(p); await new Promise((ok,fail)=>p.open(e=>e?fail(e):ok()));
  p.on('error',e=>stop('port-error',e));
  p.on('close',()=>{if(!stopped){try{dutDecoder?.finish();}catch(e){stop('truncated-frame',e);return;}stop('port-closed',new Error('Device disconnected'));}});
  return p;
}
try {
  for(const [name,spec] of Object.entries(rig.supplies)) {
    const port=await open(spec), w={port,id:null,pending:false,timer:null};
    workers.set(name,w);
    port.pipe(new ReadlineParser({delimiter:'\n'})).on('data',line=>{
      try {
        const raw=line.trim();
        if(!w.pending || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) throw new Error('Unexpected instrument reply');
        w.pending=false;clearTimeout(w.timer);
        if(w.id!==group || group==null)return;
        event({type:'readback',id:w.id,device:name,value:Math.round(Number(raw)*1000)});
        w.timer=setTimeout(()=>poll(w,w.id),100);
      } catch(e){stop('invalid-readback',e);}
    });
  }
  dutDecoder=decoderFactory(e=>{
    if(!['condition','sample','end'].includes(e.type))throw new Error('Invalid DUT event');
    event(e);
  });
  const dut=await open(rig.dut);
  dut.on('data',chunk=>{try{log('dut.ndjson',{at:now(),hex:chunk.toString('hex')});dutDecoder.push(chunk);}catch(e){stop('decoder-error',e);}});
  process.on('SIGINT',()=>stop('operator-stop'));
} catch(e){stop('setup-error',e);}
