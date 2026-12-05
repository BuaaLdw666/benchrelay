import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDecoder} from '../host/wire.mjs';
test('split and coalesced frames produce identical events',()=>{
  const rows=[],d=makeDecoder(r=>rows.push(r));
  for(const s of ['C 1 mram-','demo\r\nD 1 0 aa','55\nE 1\n']) d.push(Buffer.from(s));
  d.finish();
  assert.deepEqual(rows,[{type:'condition',id:1,profile:'mram-demo'},{type:'sample',id:1,repeat:0,hex:'aa55'},{type:'end',id:1}]);
});
test('truncation, invalid encodings and host commands are rejected',()=>{
  for(const s of ['D 1 0 a','W 1 900\n','C -1 low\n','\x00']) {
    const d=makeDecoder(()=>{});
    assert.throws(()=>{d.push(Buffer.from(s));d.finish();});
  }
});
