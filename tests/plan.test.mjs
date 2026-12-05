import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPlan,bytes} from '../host/plan.mjs';
const device = {name:'supply',min:0,max:1000,target:900,tolerance:5,settle_ms:10};
const plan = devices => ({profiles:[{name:'low',repeats:100,expected:'aa',devices}]});
test('bind target to a local profile', () => assert.equal(loadPlan(plan([device])).get('low').devices[0].target,900));
test('reject duplicate instruments and out-of-range targets', () => {
  assert.throws(()=>loadPlan(plan([device,device])));
  assert.throws(()=>loadPlan(plan([{...device,target:1001}])));
});
test('reject invalid hex without silent truncation',()=>{for(const h of ['1','zz','',null])assert.throws(()=>bytes(h));});
