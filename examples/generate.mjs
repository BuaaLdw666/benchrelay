// Synthetic shared-clock data; started_ms is known because this is a simulator.
export function* trace() {
  yield {type:'condition',id:1,profile:'mram-demo',at:0};
  for(const at of [0,12]) yield {type:'readback',id:1,device:'vdd',value:900,at};
  for(let n=0;n<100;n++) yield {type:'sample',id:1,repeat:n,hex:n===37?'aa54':'aa55',started_ms:20+n,at:21+n};
  yield {type:'end',id:1,at:130};
  yield {type:'condition',id:2,profile:'two-rail-demo',at:140};
  for(const device of ['vdd','vio']) {
    yield {type:'readback',id:2,device,value:device==='vdd'?900:1800,at:140};
  }
  yield {type:'sample',id:2,repeat:0,hex:'aa55',at:142};
  for(const device of ['vdd','vio']) {
    yield {type:'readback',id:2,device,value:device==='vdd'?900:1800,at:152};
  }
  yield {type:'sample',id:2,repeat:1,hex:'aa54',at:161,started_ms:160};
  yield {type:'sample',id:2,repeat:1,hex:'aa54',at:162,started_ms:160};
  yield {type:'end',id:2,at:170};
  yield {type:'condition',id:3,profile:'mram-demo',at:200};
  yield {type:'sample',id:3,repeat:9,hex:'aa55',at:215};
  // Disconnect before end: 99 missing, BER denominator zero.
}
import {pathToFileURL} from 'node:url';
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  for(const event of trace()) console.log(JSON.stringify(event));
