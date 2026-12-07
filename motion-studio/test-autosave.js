'use strict';
// Exercise complete UI handlers with a minimal DOM and deterministic shared
// storage/lock shims. A real browser release check is still required.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=Object.fromEntries(['core','keyence','ui'].map(n=>[n,fs.readFileSync(path.join(__dirname,n+'.js'),'utf8')]));
const key='motion-studio/graph/v1';
function shared(initial=null){
  let raw=initial, queue=Promise.resolve(), rejectWrite=false, writes=0;
  return {
    get raw(){return raw;}, get writes(){return writes;},
    denyWrite(){rejectWrite=true;},
    hold(){let release;const gate=new Promise(r=>{release=r;});queue=queue.then(()=>gate);return release;},
    async idle(){await queue;await Promise.resolve();await Promise.resolve();},
    open({protectedSave=true, rejectRead=false}={}){
      const nodes={}, events={}, downloads={};let focused;
      const el=()=>({textContent:'',value:'',hidden:false,dataset:{},selectedOptions:[],classList:{toggle(){}},children:[],prepend(...items){this.children.unshift(...items);},append(...items){this.children.push(...items);},
        replaceChildren(...items){this.children=items;},focus(){focused=this;},querySelector(){return {};},querySelectorAll(){return [];},setAttribute(){},click(){
        if(this.download)downloads[this.download]=this.href;
      },get valueAsNumber(){return Number(this.value);}});
      const find=(node,id)=>node.id===id?node:node.children.map(n=>find(n,id)).find(Boolean);
      const document={getElementById(id){return id.startsWith('bit-')?find(nodes.chart,id):nodes[id]??=el();},createElement:el};
      document.getElementById('scenario').value='normal';
      const localStorage={
        getItem(k){assert.equal(k,key);if(rejectRead)throw Error('Unavailable');return raw;},
        setItem(k,v){assert.equal(k,key);if(rejectWrite)throw Error('Quota');raw=v;writes++;}
      };
      // Don't automatically emit storage events. Tests can deliver them after
      // a later write to prove the comparison, not event timing, protects data.
      const navigator=protectedSave?{locks:{request(k,fn){assert.equal(k,key);const p=queue.then(fn);queue=p.catch(()=>{});return p;}}}:{};
      const window={navigator,addEventListener(type,f){events[type]=f;},removeEventListener(type,f){if(events[type]===f)delete events[type];}};
      const context=vm.createContext({browserShim:window,document,localStorage,Option:class{constructor(text,value){this.text=text;this.value=value;}},Blob:class{constructor(parts){this.text=parts.join('');}},URL:{createObjectURL:b=>b.text,revokeObjectURL(){}},setTimeout(){},clearInterval(){}});
      vm.runInContext("window=globalThis; Object.assign(window, browserShim);",context);
      ['core','keyence','ui'].forEach(n=>vm.runInContext(src[n],context,{filename:n+'.js'}));
      const fire=(id,action='onclick')=>nodes[id][action]({preventDefault(){}});
      const tab={nodes,window,fire,focused:()=>focused,cell:id=>document.getElementById(id),exitGuarded:()=>typeof events.beforeunload==='function',storageEvent:()=>events.storage({key,storageArea:localStorage}),
        edit({label,ticks}){if(label!==undefined)nodes.name.value=label;if(ticks!==undefined)nodes.ticks.value=ticks;fire('edit','onsubmit');},
        csv(){fire('tracefile');return downloads['motion-replay.csv'];},
        graph(id='save'){fire(id);return JSON.parse(downloads['motion-graph.json']);},
        import(raw){return this.pick({size:raw.length,text:async()=>raw});},
        pick(file){nodes.file.files=[file];nodes.file.value='selected';return fire('file','onchange');}
      };
      return tab;
    }
  };
}
const first=g=>[g.steps[0].label,g.steps[0].ticks];
(async()=>{
  const waiting=shared(), p=waiting.open(), release=waiting.hold();
  assert.equal(p.exitGuarded(),false);
  p.edit({label:'Feed from queue'});
  assert.match(p.nodes['storage-status'].textContent,/Saving/);
  assert(p.exitGuarded());
  assert.deepEqual(first(p.graph('storage-export')),['Feed from queue',8]);
  assert.equal(waiting.raw,null);
  p.edit({ticks:14});
  assert(p.exitGuarded());
  release();await waiting.idle();
  assert.equal(waiting.writes,1);
  assert.deepEqual(first(waiting.open().graph()),['Feed from queue',14]);
  assert(!p.exitGuarded());
  assert.equal(p.nodes['storage-status'].textContent,'');
  const s=shared(), a=s.open(), b=s.open();
  assert.equal(s.writes,0);
  a.edit({label:'Feed from queue'});b.edit({ticks:12});
  await s.idle();
  assert.equal(s.writes,1);
  assert.deepEqual(first(JSON.parse(s.raw)),['Feed from queue',8]);
  assert.deepEqual(first(b.graph('storage-export')),['Feed part',12]);
  assert.match(b.nodes['storage-status'].textContent,/will not overwrite/);
  assert(b.exitGuarded());
  b.storageEvent();
  const reopened=s.open();assert.deepEqual(first(reopened.graph()),['Feed from queue',8]);
  assert.equal(s.writes,1);
  reopened.edit({ticks:15});await s.idle();a.storageEvent();
  assert.match(a.nodes['storage-status'].textContent,/another tab/);
  reopened.fire('undo');await s.idle();assert.equal(JSON.parse(s.raw).steps[0].ticks,8);
  reopened.fire('redo');await s.idle();assert.equal(JSON.parse(s.raw).steps[0].ticks,15);
  const before=s.writes;
  await reopened.import('{"fake":1}');await s.idle();assert.equal(s.writes,before);
  assert.match(reopened.nodes.message.textContent,/Import rejected/);
  await reopened.import(JSON.stringify(b.graph()));await s.idle();
  assert.deepEqual(first(JSON.parse(s.raw)),['Feed part',12]);
  reopened.fire('example');await s.idle();assert.deepEqual(first(JSON.parse(s.raw)),['Feed part',8]);
  const fixture=s.open(), baseline=s.raw;
  s.denyWrite();fixture.edit({ticks:18});await s.idle();
  assert.equal(s.raw,baseline);assert.match(fixture.nodes['storage-status'].textContent,/Autosave failed/);
  assert.deepEqual(first(fixture.graph('storage-export')),['Feed part',18]);
  assert(fixture.exitGuarded());
  const unsupported=shared(), un=unsupported.open({protectedSave:false});
  un.edit({ticks:19});await unsupported.idle();assert.equal(unsupported.writes,0);
  assert.match(un.nodes['storage-status'].textContent,/unavailable/);
  assert.deepEqual(first(un.graph('storage-export')),['Feed part',19]);
  for(const fail of [{raw:'{invalid'},{raw:baseline,settings:{rejectRead:true}}]){
    const damaged=shared(fail.raw), tab=damaged.open(fail.settings);
    tab.edit({ticks:20});await damaged.idle();assert.equal(damaged.raw,fail.raw);assert.equal(damaged.writes,0);
    assert.match(tab.nodes['storage-status'].textContent,/could not be read/);
  }
  const integration=shared(), winning=integration.open(), stale=integration.open();
  const names=['tick','ms','before','inputs','explanation','outputs'];
  const graph={schema:'motion-studio/v2',tickMs:100,tracks:names,sensors:[],feedback:[],
    steps:[{id:'S01',label:'Pulse',on:names,wait:'time',ticks:1}]};
  await winning.import(JSON.stringify(graph));await integration.idle();
  stale.edit({ticks:12});await integration.idle();
  assert.equal(integration.writes,1);
  assert.match(stale.nodes['storage-status'].textContent,/will not overwrite/);
  assert.deepEqual(first(stale.graph('storage-export')),['Feed part',12]);
  assert.deepEqual(integration.open().graph(),graph);
  assert.equal(winning.csv(),
    'scan,ms,before,after,age,in_Start,in_Reset,in_Trip,out_tick,out_ms,out_before,out_inputs,out_explanation,out_outputs\n'+
    '1,100,Idle,S01,0,1,0,0,1,1,1,1,1,1\n2,200,S01,Idle,0,0,0,0,0,0,0,0,0,0\n');
  console.log('PASS: combined autosave and replay fixture preserves the winning graph, losing tab export, and CSV metadata/output bits.');
  const pending=shared(), draft=pending.open();
  const set=(id,value,kind='oninput')=>{draft.nodes[id].value=value;draft.fire(id,kind);};
  set('name','Feed from queue');set('wait','time','onchange');set('ticks','12');
  assert(draft.exitGuarded());
  assert.match(draft.nodes['draft-status'].textContent,/1 step has unapplied edits/);
  assert.deepEqual(first(draft.graph()),['Feed part',8]);
  const originalCell=draft.cell('bit-S01-Belt');originalCell.onclick();
  assert.notEqual(draft.cell('bit-S01-Belt'),originalCell);
  assert.equal(draft.focused(),draft.cell('bit-S01-Belt'));
  assert.equal(draft.nodes.name.value,'Feed from queue');assert.equal(draft.nodes.ticks.value,'12');
  await pending.idle();assert.deepEqual(first(JSON.parse(pending.raw)),['Feed part',8]);
  draft.fire('right');
  draft.cell('bit-S02-Belt').onclick();
  set('ticks','101');draft.fire('edit','onsubmit');
  assert.match(draft.nodes.message.textContent,/from 1 to 100/);assert.equal(draft.nodes.ticks.value,'101');
  await draft.import(JSON.stringify(graph));
  assert.match(draft.nodes.message.textContent,/Apply or discard/);assert.equal(draft.nodes.ticks.value,'101');
  draft.fire('discard-step');
  draft.cell('bit-S01-InspectLamp').onclick();
  assert.equal(draft.nodes.name.value,'Feed from queue');assert.equal(draft.nodes.ticks.value,'12');
  draft.fire('edit','onsubmit');await pending.idle();
  const saved=JSON.parse(pending.raw);
  assert.equal(saved.steps[1].id,'S01');
  assert.deepEqual([saved.steps[1].label,saved.steps[1].wait,saved.steps[1].ticks],['Feed from queue','time',12]);
  assert(!saved.steps[1].on.includes('Belt'));assert(!draft.exitGuarded());
  console.log('PASS: pending step fields survive output toggles and reordering; applied exports, focus, invalid input, and explicit discard.');
  const racing=shared(), tab=racing.open();
  const withTimeout=ticks=>{const g=tab.graph();g.steps[0].ticks=ticks;return JSON.stringify(g);};
  const paused=(value, fail=false)=>{
    let finish;const read=new Promise((resolve,reject)=>{finish=()=>fail?reject(Error('stale read failure')):resolve(value);});
    return {finish,file:{size:value.length,text:()=>read}};
  };
  const firstRead=paused(withTimeout(20)), canceled=tab.pick(firstRead.file);
  assert.equal(tab.nodes.file.value,'');
  tab.edit({ticks:12});await racing.idle();firstRead.finish();await canceled;
  assert.equal(JSON.parse(racing.raw).steps[0].ticks,12);
  assert.match(tab.nodes.message.textContent,/Import skipped/);

  const older=paused(withTimeout(20)), newer=paused(withTimeout(40));
  const oldRun=tab.pick(older.file), newRun=tab.pick(newer.file);
  newer.finish();await newRun;older.finish();await oldRun;await racing.idle();
  assert.equal(tab.graph().steps[0].ticks,40);
  assert.equal(JSON.parse(racing.raw).steps[0].ticks,40);

  const failure=paused(withTimeout(20),true), failedRun=tab.pick(failure.file);
  await tab.import(withTimeout(30));failure.finish();await failedRun;await racing.idle();
  assert.equal(tab.nodes.message.textContent,'');assert.equal(tab.graph().steps[0].ticks,30);

  const same=paused(withTimeout(20)), sameRun=tab.pick(same.file);
  tab.edit({ticks:30});same.finish();await sameRun;await racing.idle();
  assert.equal(JSON.parse(racing.raw).steps[0].ticks,20); // A no-op Apply does not cancel the read.
  const draftRead=paused(withTimeout(40)), draftRun=tab.pick(draftRead.file);
  tab.nodes.ticks.value='25';tab.fire('ticks','oninput');
  draftRead.finish();await draftRun;
  assert.equal(tab.nodes.ticks.value,'25');assert.equal(tab.graph().steps[0].ticks,20);
  assert.match(tab.nodes.message.textContent,/Apply or discard/);
  tab.fire('discard-step');await tab.pick(draftRead.file);await racing.idle();
  assert.equal(JSON.parse(racing.raw).steps[0].ticks,40); // The same file can be chosen again.
  console.log('PASS: delayed import preserves newer applied edits, ignores older reads/errors, protects drafts, and supports retry.');
  console.log('PASS: UI autosave, queued save and exit guard, concurrent edits before notification, reopen, undo/redo, import, example, and storage failures (simulated DOM/storage).');
})().catch(e=>{console.error(e);process.exitCode=1;});
