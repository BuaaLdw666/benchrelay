import {loadPlan} from '@plan';
import {session} from '@session';
import {createCore} from '@engine';
import {attachSerial} from '@live';
const el=id=>document.getElementById(id);
const demo=JSON.parse(el('demo').textContent);
let groups=[],selected=0,round=0,page=0;
const desc={'ready':'就绪','waiting':'等待其他仪器','settling':'等待稳定','out-of-range':'超差'};
function analyze(plan,events,source){
  const profiles=loadPlan(plan), byId=new Map();
  let current;
  const run=session(createCore(),profiles,row=>{
    const g=byId.get(row.id);
    if(!g)return;
    if(row.type==='summary')g.sum=row;
    if(row.type==='readback-result')g.reads.push({...current,status:row.status});
    if(row.type==='sample-result' && /^(verified|unverified):/.test(row.status))
      g.samples.set(row.repeat,{...current,status:row.status});
  });
  for(const event of events){
    current=event;
    if(event.type==='condition' && !byId.has(event.id))byId.set(event.id,{samples:new Map(),reads:[],p:profiles.get(event.profile)});
    run.accept(event);
  }
  run.finish('end-of-stream');
  const next=[...byId.values()].filter(g=>g.sum);
  if(!next.length)throw Error('没有可回放的有效工况');
  groups=next;el('origin').textContent=source;el('groups').replaceChildren();
  for(const [i,g] of groups.entries())el('groups').add(new Option(g.sum.id+' · '+g.sum.profile,i));
  changeGroup(0);
}
function kind(sample){
  if(!sample)return 'absent';
  if(sample.status.startsWith('unverified:'))return 'warn';
  return Number(sample.status.split(':')[1])?'bad':'ok';
}
const names={absent:'缺失',warn:'时序未确认',bad:'有误码',ok:'通过'};
function changeGroup(i){
  selected=i;const g=groups[i];round=[...g.samples].find(([,s])=>kind(s)==='bad')?.[0]??g.samples.keys().next().value??0;
  page=Math.floor(round/100);draw();
}
function draw(){
  const g=groups[selected],s=g.sum,n=g.p.repeats;
  el('count').textContent=s.observed+' / '+n;el('missing').textContent=s.missing;el('uncertain').textContent=s.uncertain;
  el('ber').textContent=s.ber==null?'—':Number((100*s.ber).toPrecision(6))+'%';
  el('bits').textContent=s.errors+' 错误位 / '+s.bits+' 有效位';
  const start=page*100,end=Math.min(n,start+100);
  el('range').textContent=(start+1)+'–'+end+' / '+n;
  el('prev').disabled=page===0;el('next').disabled=end===n;el('cells').replaceChildren();
  for(let i=start;i<end;i++){
    const b=document.createElement('button'),k=kind(g.samples.get(i));b.className='cell '+k;b.textContent=i+1;b.title='第 '+(i+1)+' 轮 · '+names[k];b.setAttribute('aria-pressed',i===round);b.onclick=()=>{round=i;draw();};el('cells').append(b);
  }
  const a=g.samples.get(round);
  el('round').textContent='第 '+(round+1)+' 轮';el('detail').replaceChildren();
  for(const [label,value] of Object.entries({'判定':names[kind(a)],'错误位':a?.status.split(':')[1]??'—','到达时间':a?a.at+' ms':'—','采样起点':a?.started_ms==null?'未知':a.started_ms+' ms','读回 HEX':a?(a.hex.length>64?a.hex.slice(0,64)+'…':a.hex):'—'})){
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;el('detail').append(dt,dd);
  }
  el('instruments').replaceChildren();
  for(const r of g.reads.slice(-200)){
    const tr=el('instruments').insertRow();for(const v of [r.at,r.device,g.p.devices.find(d=>d.name===r.device)?.target,r.value,desc[r.status]??r.status])tr.insertCell().textContent=v;
  }
  if(!g.reads.length)el('instruments').insertRow().insertCell().textContent='该工况没有仪器回读';
}
el('prev').onclick=()=>{page--;round=page*100;draw();};el('next').onclick=()=>{page++;round=page*100;draw();};
el('groups').onchange=e=>changeGroup(Number(e.target.value));
el('reset').onclick=()=>{el('notice').textContent='';analyze(demo.plan,demo.events,'模拟数据');};
el('files').onchange=async e=>{
  try{
    const files=[...e.target.files],p=files.find(f=>f.name==='plan.json'),log=files.find(f=>f.name==='events.ndjson');
    if(!p||!log)throw Error('请同时选择 plan.json 和 events.ndjson。');
    if(log.size>32*1024*1024)throw Error('界面支持 32 MiB 以内的事件日志，更大文件请用命令行回放。');
    analyze(JSON.parse(await p.text()),(await log.text()).split(/\r?\n/).filter(l=>l.trim()).map(JSON.parse),'本地实验日志');
    el('notice').textContent='';
  }catch(err){el('notice').textContent=err.message;}finally{e.target.value='';}
};
attachSerial(document,navigator.serial);
analyze(demo.plan,demo.events,'模拟数据');
