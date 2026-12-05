export function attachSerial(doc, serial) {
  const el=id=>doc.getElementById(id);
  const connect=el('connect'), stop=el('disconnect'), save=el('saveRaw');
  let reader,port,chunks=[],total=0,last=[],busy=false,ending=false,timer;
  const limit=64*1024*1024;
  function render(){
    el('received').textContent='已接收 '+total.toLocaleString()+' 字节';
    el('raw').textContent=last.length ? last.map(v=>v.toString(16).padStart(2,'0')).join(' ').toUpperCase() : '等待设备数据';
    save.disabled=!total;
  }
  async function readPort(){
    if(busy)return;
    const baud=Number(el('baud').value);
    if(!Number.isInteger(baud)||baud<1||baud>4000000){el('portInfo').textContent='请输入板卡使用的波特率。';return;}
    if(total && !confirm('新采集将清空上次接收缓冲。已保存需要的数据？'))return;
    busy=true;ending=false;connect.disabled=true;el('baud').disabled=true;
    let opened=false;
    try {
      port=await serial.requestPort();await port.open({baudRate:baud,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});opened=true;
      reader=port.readable.getReader();chunks=[];total=0;last=[];render();
      stop.disabled=false;el('portState').textContent='正在接收';
      el('portInfo').textContent='已打开真实串口 · '+baud+' baud · 8N1。等待板卡主动发送；缓冲到 64 MiB 将停止。';
      timer=setInterval(render,200);
      while(!ending){
        const {done,value}=await reader.read();if(done)break;
        if(value?.length){
          chunks.push(value);total+=value.length;
          last=last.concat(Array.from(value.subarray(-128))).slice(-128);
          if(total>=limit){el('portInfo').textContent='已到缓冲上限，请保存原始文件。';break;}
        }
      }
      el('portState').textContent='已停止';
    } catch(err){el('portState').textContent='未连接';el('portInfo').textContent='串口：'+err.message;}
    finally{
      clearInterval(timer);
      if(reader){reader.releaseLock();reader=null;}
      if(opened){try{await port.close();}catch(err){el('portInfo').textContent+=' '+err.message;}}
      port=null;busy=false;connect.disabled=false;stop.disabled=true;el('baud').disabled=false;render();
    }
  }
  connect.onclick=readPort;
  stop.onclick=async()=>{ending=true;stop.disabled=true;try{await reader?.cancel();}catch(err){el('portInfo').textContent=err.message;}};
  save.onclick=()=>{const url=URL.createObjectURL(new Blob(chunks));const a=doc.createElement('a');a.href=url;a.download='BenchRelay-'+Date.now()+'.bin';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
  if(!serial){connect.disabled=true;el('portInfo').textContent='请使用桌面版 Edge 或 Chrome 打开此文件，以选择真实串口。';}
}
