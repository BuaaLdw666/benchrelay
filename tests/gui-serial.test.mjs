import test from 'node:test';
import assert from 'node:assert/strict';
import {attachSerial} from '../gui/live.mjs';

function controls() {
  const elements=new Map();
  return {getElementById(id){
    if(!elements.has(id))elements.set(id,{value:id==='baud'?'115200':'',disabled:false});
    return elements.get(id);
  }};
}
test('serial control displays actual bytes returned by reader and closes on EOF',async()=>{
  const doc=controls(), calls=[];
  const data=[{value:Uint8Array.of(0,127,255),done:false},{done:true}];
  const port={open:async options=>calls.push(options),close:async()=>calls.push('close'),
    readable:{getReader:()=>({read:async()=>data.shift(),releaseLock:()=>calls.push('release')})}};
  attachSerial(doc,{requestPort:async()=>port});
  await doc.getElementById('connect').onclick();
  assert.equal(calls[0].baudRate,115200);
  assert.deepEqual(calls.slice(1),['release','close']);
  assert.equal(doc.getElementById('raw').textContent,'00 7F FF');
  assert.match(doc.getElementById('received').textContent,/3 字节/);
});
test('an unavailable or busy port cannot show a connected state',async()=>{
  const doc=controls();
  attachSerial(doc,{requestPort:async()=>({open:async()=>{throw Error('port busy');}})});
  await doc.getElementById('connect').onclick();
  assert.match(doc.getElementById('portInfo').textContent,/port busy/);
  assert.equal(doc.getElementById('portState').textContent,'未连接');
});
