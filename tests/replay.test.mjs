import test from 'node:test';
import assert from 'node:assert/strict';
import {trace} from '../examples/generate.mjs';
test('fixture ground truth independently from scheduler',()=>{
  const events=[...trace()];
  const group=events.filter(e=>e.id===1 && e.type==='sample');
  assert.equal(new Set(group.map(e=>e.repeat)).size,100);
  let errors=0;
  for(const s of group) for(let delta=parseInt(s.hex,16)^0xaa55;delta;delta &= delta-1) errors++;
  assert.equal(errors,1);
  assert.equal(group.length*16,1600);
  assert(events.every((e,i)=>i===0 || e.at>=events[i-1].at));
});
