// Public demo DUT format only. A private module may implement makeDecoder(emit).
export function makeDecoder(emit) {
  let pending='';
  function line(s) {
    const f=s.trim().split(/\s+/);
    const number = v => {
      if (!/^\d+$/.test(v) || +v>2147483647) throw new Error('bad wire integer');
      return +v;
    };
    const id=number(f[1]);
    if(f[0]==='C' && f.length===3) emit({type:'condition',id,profile:f[2]});
    else if(f[0]==='D' && f.length===4) emit({type:'sample',id,repeat:number(f[2]),hex:f[3]});
    else if(f[0]==='E' && f.length===2) emit({type:'end',id});
    else throw new Error('unknown DUT frame');
  }
  return {
    push(chunk) {
      for(const byte of chunk) {
        if(byte===10) {line(pending);pending='';continue;}
        if(byte!==13 && (byte<32 || byte>126)) throw new Error('invalid DUT character');
        if(pending.length>=2097200) throw new Error('oversized DUT frame');
        pending+=String.fromCharCode(byte);
      }
    },
    finish() {if(pending.length) throw new Error('truncated DUT frame');}
  };
}
