import {integer,bytes} from './plan.mjs';
export function session(dispatch, profiles, emit) {
  let active = null;
  let lastTime = -1;
  const call = (op,id,a=0,b=0,c=0,d=0,f=0,g=0,x=new Uint8Array(0),y=new Uint8Array(0)) =>
    dispatch(op,id,a,b,c,d,f,g,x,y);
  function finish(reason) {
    if (!active) return;
    const {id,name} = active;
    const parts = call(3,id).split(':');
    if (parts.length !== 7 || parts[0] !== 'summary') throw new Error('invalid engine summary');
    const [, ,observed,missing,uncertain,errors,bits] = parts.map((v,i)=>i ? Number(v) : v);
    emit({type:'summary',id,profile:name,reason,observed,missing,uncertain,errors,bits,ber:bits ? errors/bits : null});
    active = null;
  }
  function accept(e) {
    const id = integer(e.id,0,2147483647,'id');
    const at = integer(e.at,0,2000000000,'arrival time');
    if (at < lastTime) throw new Error('nonmonotonic event clock');
    lastTime = at;
    if (e.type === 'condition') {
      const p = profiles.get(e.profile);
      if (!p) throw new Error('unknown profile');
      if (active && id <= active.id) { emit({type:'audit',id,status:'reject:stale-condition'}); return; }
      finish('superseded');
      const status = call(0,id,p.repeats,(1 << p.devices.length)-1);
      if (status !== 'configure') {emit({type:'audit',id,status});return;}
      active = {id,p,name:e.profile};
      for (const d of p.devices) emit({type:'configure',id,device:d.name,target:d.target});
      return;
    }
    if (!active || id !== active.id) { emit({type:'audit',id,status:'reject:stale'});return; }
    const p = active.p;
    if (e.type === 'end') {finish('device-end');return;}
    if (e.type === 'readback') {
      const slot = p.devices.findIndex(d=>d.name === e.device);
      if (slot < 0) throw new Error('unknown readback source');
      const d=p.devices[slot], value=integer(e.value,-1000000000,1000000000,'readback');
      emit({type:'readback-result',id,device:d.name,status:call(1,id,slot,at,d.target,value,d.tolerance,d.settle)});
    } else if (e.type === 'sample') {
      const repeat=integer(e.repeat,0,100000,'repeat');
      const start=e.started_ms == null ? -1 : integer(e.started_ms,0,at,'acquisition lower bound');
      const status=call(2,id,repeat,start,at,0,0,0,p.expected,bytes(e.hex));
      emit({type:'sample-result',id,repeat,status});
    } else {throw new Error('unknown event');}
  }
  return {accept,finish};
}
