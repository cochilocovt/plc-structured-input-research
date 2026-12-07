'use strict';
const M=window.Motion, $=id=>document.getElementById(id);
const clone=x=>JSON.parse(JSON.stringify(x));
const key='motion-studio/graph/v1';
let savedRaw, storageMessage='';
function loadGraph(){
  try{
    savedRaw=localStorage.getItem(key);
    return savedRaw===null?clone(M.demo):M.validate(JSON.parse(savedRaw));
  }catch{
    savedRaw=undefined;
    storageMessage='The saved graph could not be read. Autosave is off in this tab.';
    return clone(M.demo);
  }
}
let graph=loadGraph(), selected=0, scan=0, running=null, replay, rungs, keyencePlan;
function showStorage(message=''){
  $('storage-status').textContent=message;
  $('storage-warning').hidden=!message;
}
let savedGraph=JSON.stringify(graph), savePending=false;
const stepDrafts=new Map();
const warnOnExit=e=>{e.preventDefault();e.returnValue=true;};
function syncExitWarning(){
  if(!stepDrafts.size&&JSON.stringify(graph)===savedGraph)window.removeEventListener('beforeunload',warnOnExit);
  else window.addEventListener('beforeunload',warnOnExit);
}
const conflict='The browser’s saved graph changed in another tab. This tab will not overwrite it.';
const failed='Autosave failed. This tab’s changes are not saved in the browser.';
async function persist(){
  syncExitWarning();
  if(savedRaw===undefined){showStorage(storageMessage);return;}
  const locks=window.navigator.locks;
  if(!locks){showStorage('Protected autosave is unavailable in this browser context.');return;}
  if(savePending)return;
  savePending=true;
  showStorage('Saving to this browser…');
  // Use the latest applied graph when the lock is granted, not intermediate
  // snapshots from several rapid Apply actions on the same tab.
  try{
    await locks.request(key,()=>{
      savePending=false;
      if(localStorage.getItem(key)!==savedRaw){showStorage(conflict);return;}
      const snapshot=JSON.stringify(graph);
      if(snapshot!==savedGraph){localStorage.setItem(key,snapshot);savedRaw=snapshot;}
      savedGraph=snapshot;
      syncExitWarning();
      showStorage();
    });
  }catch{savePending=false;showStorage(failed);}
}
window.addEventListener('storage',e=>{
  if((e.key!==key&&e.key!==null)||savedRaw===undefined)return;
  try{
    if(e.storageArea===localStorage&&localStorage.getItem(key)!==savedRaw)showStorage(conflict);
  }catch{showStorage(failed);}
});
const history=[], future=[];
const names=(t)=>t.replace(/([a-z0-9])([A-Z])/g,'$1 $2');
const remember=()=>{history.push(clone(graph));if(history.length>48)history.shift();future.length=0;};
function el(tag,content,cls){
  const n=document.createElement(tag);
  if(content!==undefined)n.textContent=content;
  if(cls)n.className=cls;
  return n;
}
function action(label,pressed,cls,handler){
  const b=el('button',label,cls);b.type='button';b.setAttribute('aria-pressed',String(pressed));b.onclick=handler;return b;
}
function stop(){if(running!==null)clearInterval(running);running=null;$('play').textContent='Play';}
function commit(change,onApplied=()=>{}){
  const draft=clone(graph);
  try{change(draft);const valid=M.validate(draft);const changed=JSON.stringify(valid)!==JSON.stringify(graph);if(changed){remember();graph=valid;}selected=Math.min(selected,graph.steps.length-1);onApplied();refresh();if(changed)persist();}
  catch(e){$('message').textContent=e.message;}
}
function chart(){
  const tbl=$('chart');tbl.replaceChildren();
  const hdr=el('tr');hdr.append(el('th','Outputs'));
  graph.steps.forEach((s,i)=>{
    const th=el('th');th.scope='col';th.dataset.step=s.id;
    const b=action(s.label,i===selected,'step',()=>{selected=i;chart();edit();$('name').focus();});
    b.prepend(el('small',s.id));th.append(b);hdr.append(th);
  });
  const head=el('thead');head.append(hdr);tbl.append(head);
  const body=el('tbody');
  graph.tracks.forEach(t=>{
    const row=el('tr'),th=el('th',names(t));th.scope='row';row.append(th);
    graph.steps.forEach((s,i)=>{
      const on=s.on.includes(t),td=el('td');td.dataset.step=s.id;
      const id='bit-'+s.id+'-'+t;
      const b=action(on?'ON':'OFF',on,'bit',()=>{
        commit(g=>{const cell=g.steps[i];cell.on=on?cell.on.filter(k=>k!==t):[...cell.on,t];selected=i;});
        $(id)?.focus();
      });
      b.id=id;
      b.setAttribute('aria-label',s.label+' · '+names(t)+(on?' on':' off'));
      td.append(b);row.append(td);
    });
    body.append(row);
  });
  const row=el('tr'),h=el('th','Advances on');h.scope='row';row.append(h);
  graph.steps.forEach(s=>{
    const td=el('td'),time=s.ticks*graph.tickMs+' ms';
    td.append(el('small',s.wait==='time'?time:s.wait+' ↑ · '+time+' timeout'));row.append(td);
  });
  body.append(row);tbl.append(body);
}
function syncDraftStatus(){
  const count=stepDrafts.size, active=stepDrafts.has(graph.steps[selected].id);
  const status=count?(count===1?'1 step has':count+' steps have')+' unapplied edits. Replay and exports use the applied graph.':'';
  if($('draft-status').textContent!==status)$('draft-status').textContent=status;
  $('discard-step').hidden=!active;
  $('remove').disabled=graph.steps.length===1||active;
  $('undo').disabled=!history.length||count>0;
  $('redo').disabled=!future.length||count>0;
  $('save').textContent=count?'Export applied graph':'Export graph';
  syncExitWarning();
}
function captureDraft(){
  const s=graph.steps[selected];
  const draft={label:$('name').value,wait:$('wait').value,ticks:String($('ticks').value)};
  if(draft.label===s.label&&draft.wait===s.wait&&draft.ticks===String(s.ticks))stepDrafts.delete(s.id);
  else stepDrafts.set(s.id,draft);
  $('ticks-label').textContent=draft.wait==='time'?'Delay (scans)':'Timeout (scans)';
  syncDraftStatus();
}
function clearForProjectChange(){
  if(!stepDrafts.size)return true;
  $('message').textContent='Apply or discard the pending step edits before replacing this graph.';
  return false;
}
function edit(){
  const s=graph.steps[selected], shown=stepDrafts.get(s.id)??s;
  $('period').value=graph.tickMs;$('name').value=shown.label;
  $('wait').replaceChildren(new Option('After a delay','time'),...graph.sensors.map(k=>new Option(names(k)+' rises',k)));
  $('wait').value=shown.wait;$('ticks').value=String(shown.ticks);
  $('ticks-label').textContent=shown.wait==='time'?'Delay (scans)':'Timeout (scans)';
  $('add').disabled=graph.steps.length===8;
  $('left').disabled=selected===0;$('right').disabled=selected===graph.steps.length-1;
  syncDraftStatus();
  for(const [list,kind] of [['output-signals','tracks'],['feedback-signals','sensors']]){
    const target=$(list);target.replaceChildren();
    for(const k of graph[kind]){
      const b=el('button',k+' ×');b.type='button';b.setAttribute('aria-label','Remove '+k);
      b.disabled=(kind==='tracks'&&graph.tracks.length===1)||graph.steps.some(s=>kind==='tracks'?s.on.includes(k):s.wait===k);
      b.onclick=()=>{
        if(kind==='sensors'&&Array.from(stepDrafts.values()).some(d=>d.wait===k)){
          $('message').textContent='Apply or discard the step edit that uses '+k+' before removing this signal.';
          return;
        }
        commit(g=>{g[kind]=g[kind].filter(x=>x!==k);g.feedback=g.feedback.filter(f=>f.sensor!==k&&f.source!==k);});
      };
      target.append(b);
    }
  }
  const model=$('sensor-model');model.replaceChildren();
  if(!graph.sensors.length)model.append(el('p','Add a feedback signal in the motion graph to configure its response.','meta'));
  for(const sensor of graph.sensors){
    const row=el('div',undefined,'sensor-row'), name=names(sensor);
    const f=graph.feedback.find(f=>f.sensor===sensor);
    const source=el('select'), count=el('input');
    source.setAttribute('aria-label',name+' response');
    source.replaceChildren(new Option('No response',''),new Option('External pulse','@pulse'),
      ...graph.tracks.map(k=>new Option('Driven by '+names(k),k)));
    source.value=f?(f.source??'@pulse'):'';
    count.type='number';count.min='1';count.max=f?.source===null?'825':'100';count.step='1';
    count.value=f?.scans??2;count.disabled=!f;
    count.setAttribute('aria-label',name+(f?.source===null?' pulse scan':' response delay'));
    count.setAttribute('aria-describedby','sensor-help');
    const update=(value,ticks)=>commit(g=>{
      g.feedback=g.feedback.filter(x=>x.sensor!==sensor);
      if(value)g.feedback.push({sensor,source:value==='@pulse'?null:value,scans:ticks});
    });
    source.onchange=()=>{const value=source.value;update(value,f&&((f.source===null)===(value==='@pulse'))?f.scans:2);};
    count.onchange=()=>{
      if(!count.value||!count.checkValidity()){$('message').textContent='Choose a whole replay scan between 1 and '+count.max+'.';count.value=f.scans;return;}
      update(source.value,count.valueAsNumber);
    };
    const sourceLabel=el('label','Response'),countLabel=el('label',f?.source===null?'Pulse at scan':'Delay (scans)');
    sourceLabel.append(source);countLabel.append(count);row.append(el('strong',name),sourceLabel,countLabel);model.append(row);
  }
  const fault=$('fault-target'), was=fault.value;
  fault.replaceChildren(...graph.sensors.map(k=>new Option(names(k),k)));
  if(graph.sensors.includes(was))fault.value=was;
  for(const code of ['missing','stale']) $('scenario').querySelector('[value='+code+']').disabled=!graph.sensors.length;
  if(!$('scenario').value||$('scenario').selectedOptions[0]?.disabled)$('scenario').value='normal';
}
function show(){
  const t=replay.trace[scan];
  $('scrub').value=scan;$('next').disabled=scan===replay.trace.length-1;
  const status=$('telemetry');status.replaceChildren();
  const values={'Scan':String(t.tick+1),'Elapsed':t.ms+' ms','State':graph.steps.find(x=>x.id===t.step)?.label??t.step,
    'Outputs on':graph.tracks.filter(k=>t.outputs[k]).map(names).join(', ')||'None',
    'High inputs':Object.keys(t.inputs).filter(x=>t.inputs[x]).join(', ')||'None'};
  for(const [k,v] of Object.entries(values)){
    const p=el('span',k+': ','pill');p.append(el('strong',v));status.append(p);
  }
  const highlight=t.step==='Fault'?t.before:t.step;
  $('chart').querySelectorAll('[data-step]').forEach(x=>x.classList.toggle('scan-active',x.dataset.step===highlight));
  $('replay-note').textContent=t.step==='Fault'?(t.explanation??'Fault remains latched.')+' Outputs are off in this model.':
    'Graph, emitted ST subset and neutral ladder agree for this scan.';
  $('replay-note').classList.toggle('fault',t.step==='Fault');
}
function resetReplay(){
  stop();scan=0;$('fault-target-label').hidden=!['missing','stale'].includes($('scenario').value);
  replay=M.simulate(graph,$('scenario').value,$('fault-target').value);
  const final=replay.trace.at(-1), result=$('replay-result'), end=$('replay-end');
  result.textContent=replay.outcome==='fault'?'Fault at scan '+(final.tick+1)+': '+final.explanation:
    replay.stop+' · '+replay.trace.length+' scans';
  result.className=replay.outcome==='complete'?'result-good':'result-bad';
  end.textContent=replay.outcome==='fault'?'Inspect fault':'Inspect result';
  $('scrub').max=replay.trace.length-1;show();
}
function refreshKeyence(){
  const status=$('kv-status');
  try{
    if(!window.MotionKeyence)throw Error('The KEYENCE adapter could not load.');
    keyencePlan=window.MotionKeyence.plan({schema:'neutral-rungs/v1',graph,rungs});
    $('kvmap').textContent=keyencePlan.tags.map(({symbol,device,type,role})=>
      device.padEnd(6)+' '+symbol.padEnd(28)+' '+type.padEnd(8)+' '+role
    ).join('\n');
    status.textContent='';
  }catch(e){
    keyencePlan=null;
    $('kvmap').textContent='';
    status.textContent='KV list unavailable. '+e.message;
  }
  status.hidden=!!keyencePlan;
  $('kvfile').disabled=$('kvmapfile').disabled=!keyencePlan;
}
function refresh(){
  $('message').textContent='';chart();edit();rungs=M.compile(graph);$('st').textContent=M.emitST(rungs);
  const target=$('rungs');target.replaceChildren();
  rungs.forEach((r,i)=>{
    const row=el('div',undefined,'rung');row.append(el('b',String(i+1).padStart(2,'0')+'  '+r.src));
    const graphic=el('div',undefined,'ladder'), paths=el('div',undefined,'branches');
    for(const path of r.branches.length?r.branches:[null]){
      const segment=el('div',undefined,'branch');
      if(!path?.length)segment.append(el('code',path?'Always':'Never','contact'));
      else path.forEach(c=>segment.append(el('code',M.condText(c),'contact')));
      paths.append(segment);
    }
    const actions=el('div');
    r.actions.forEach(a=>actions.append(el('code',r.coil?a.tag:a.tag+' ← '+M.literal(a.value),r.coil?'coil':'move')));
    graphic.append(paths,actions);row.append(graphic);target.append(row);
  });
  refreshKeyence();resetReplay();
}
$('edit').onsubmit=e=>{
  e.preventDefault();
  captureDraft();
  const id=graph.steps[selected].id, ticks=String($('ticks').value);
  if(!/^[0-9]+$/.test(ticks)||Number(ticks)<1||Number(ticks)>100){
    $('message').textContent='Choose a whole scan count from 1 to 100.';
    $('ticks').focus();
    return;
  }
  commit(g=>{const s=g.steps[selected];s.label=$('name').value.trim();s.wait=$('wait').value;s.ticks=Number(ticks);},()=>stepDrafts.delete(id));
};
$('name').oninput=$('ticks').oninput=$('wait').onchange=captureDraft;
$('discard-step').onclick=()=>{
  stepDrafts.delete(graph.steps[selected].id);
  edit();$('message').textContent='Unapplied step edits discarded.';$('name').focus();
};
$('period').onchange=()=>commit(g=>g.tickMs=$('period').valueAsNumber);
$('example').onclick=()=>{if(!clearForProjectChange())return;remember();graph=clone(M.demo);selected=0;$('scenario').value='normal';refresh();persist();};
$('add').onclick=()=>commit(g=>{
  let n=1;const id=()=>('S'+String(n).padStart(2,'0'));
  while(g.steps.some(s=>s.id===id()))n++;
  g.steps.push({id:id(),label:'New step',on:[],wait:'time',ticks:3});selected=g.steps.length-1;
});
$('remove').onclick=()=>{
  if(stepDrafts.has(graph.steps[selected].id))return;
  commit(g=>{g.steps.splice(selected,1);});
};
function move(by){commit(g=>{const to=selected+by;[g.steps[selected],g.steps[to]]=[g.steps[to],g.steps[selected]];selected=to;});}
$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);
$('replay-end').onclick=()=>{stop();scan=replay.trace.length-1;show();};
$('scenario').onchange=resetReplay;$('fault-target').onchange=resetReplay;
for(const [form,field,kind] of [['output-form','out-name','tracks'],['feedback-form','feedback-name','sensors']]){
  $(form).onsubmit=e=>{e.preventDefault();const k=$(field).value.trim();commit(g=>g[kind].push(k));if(graph[kind].includes(k))$(field).value='';};
}
$('undo').onclick=()=>{if(stepDrafts.size)return;if(history.length){future.push(clone(graph));graph=history.pop();selected=Math.min(selected,graph.steps.length-1);refresh();persist();}};
$('redo').onclick=()=>{if(stepDrafts.size)return;if(future.length){history.push(clone(graph));graph=future.pop();selected=Math.min(selected,graph.steps.length-1);refresh();persist();}};
$('scrub').oninput=()=>{stop();scan=Number($('scrub').value);show();};
$('next').onclick=()=>{stop();scan=Math.min(scan+1,replay.trace.length-1);show();};
$('play').onclick=()=>{
  if(running!==null){stop();return;}
  if(scan===replay.trace.length-1){scan=0;show();}
  $('play').textContent='Pause';
  running=setInterval(()=>{scan++;show();if(scan>=replay.trace.length-1)stop();},Math.max(180,graph.tickMs));
};
function download(name,text){
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$('tracefile').onclick=()=>download('motion-replay.csv',M.traceCsv(graph,replay.trace));
$('save').onclick=$('storage-export').onclick=()=>download('motion-graph.json',JSON.stringify(graph,null,2)+'\n');
$('stfile').onclick=()=>download('motion-simulation.st',M.emitST(rungs));
$('ldfile').onclick=()=>download('motion-neutral-rungs.json',JSON.stringify({schema:'neutral-rungs/v1',graph,rungs},null,2)+'\n');
$('kvfile').onclick=()=>download('motion-kv-list.txt',keyencePlan.text);
$('kvmapfile').onclick=()=>{
  const rows=keyencePlan.tags.map(({symbol,device,type,role})=>[symbol,device,type,role].join(','));
  download('motion-kv-device-map.csv',['symbol,device,type,role',...rows].join('\r\n')+'\r\n');
};
$('open').onclick=()=>{if(clearForProjectChange())$('file').click();};
let importRequest=0;
$('file').onchange=async()=>{
  const input=$('file'), f=input.files[0];if(!f)return;
  // Capture this file before clearing the chooser, so it can be selected again.
  input.value='';
  const request=++importRequest, originalGraph=graph;
  const stillCurrent=()=>{
    if(request!==importRequest)return false;
    if(graph===originalGraph)return true;
    $('message').textContent='Import skipped because the applied graph changed while loading. Choose the file again to replace it.';
    return false;
  };
  try{
    if(!clearForProjectChange())return;
    if(f.size>50000)throw Error('Graph file exceeds the 50 KB import limit.');
    const raw=await f.text();
    if(!stillCurrent()||!clearForProjectChange())return;
    const loaded=M.validate(JSON.parse(raw));remember();graph=loaded;selected=0;refresh();persist();
  }catch(e){
    if(stillCurrent()&&clearForProjectChange())$('message').textContent='Import rejected: '+e.message;
  }
};
refresh();
showStorage(storageMessage || (!window.navigator.locks ? 'Protected autosave is unavailable in this browser context.' : ''));
