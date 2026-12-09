'use strict';
const assert=require('node:assert/strict');
const M=require('./core');
const {demo}=M;
const raw=(a={})=>a;
function apply(p,values){
  let g=M.initial(p);
  return values.map(v=>{g=M.stepGraph(p,g,v);return M.observe(p,g.step,g.age);});
}
assert.deepEqual(M.validate(JSON.parse(JSON.stringify(demo))),demo);
for(const change of [
  p=>p.steps[0].ticks=0, p=>p.steps[0].wait='Absent', p=>p.steps[1].id=p.steps[0].id,
  p=>p.tracks.push('belt'),p=>p.sensors.push('PrevStart'),p=>p.tracks.push('Age'),
  p=>p.sensors.push('Trip'),p=>p.physicalAddress='%QX0.0',p=>p.steps[0].label='<'.repeat(33)
]){
  const p=structuredClone(demo);change(p);assert.throws(()=>M.validate(p));
}
assert.equal(M.simulate(demo,'normal').trace.at(-1).step,'Idle');
for(const scenario of ['stale','missing','trip']){
  const x=M.simulate(demo,scenario,'PartPresent').trace.at(-1);
  assert.equal(x.step,'Fault');assert.equal(x.outputs.Belt,false);assert.equal(x.outputs.InspectLamp,false);
}
assert.equal(M.simulate(demo,'reset').trace.at(-1).step,'Idle');

// A valid short cycle may finish before a fixed scan-3 trip. Test both time
// and early linked feedback, including the exact inputs sampled on every scan.
const oneScan={schema:demo.schema,tickMs:100,tracks:['Lamp'],sensors:[],feedback:[],
  steps:[{id:'S01',label:'One scan hold',on:['Lamp'],wait:'time',ticks:1}]};
const earlyAck={...oneScan,sensors:['Ack'],feedback:[{sensor:'Ack',source:'Lamp',scans:1}],
  steps:[{...oneScan.steps[0],wait:'Ack',ticks:3}]};
for(const p of [oneScan,earlyAck,demo]){
  const track=p.tracks[0];
  const summary=({trace})=>trace.map(x=>[x.before,x.step,x.inputs.Start,x.inputs.Trip,x.inputs.Reset,(x.outputs??x)[track]]);
  const enter=['Idle','S01',true,false,false,true];
  const interrupted=['S01','Fault',false,true,false,false];
  const resetRow=['Fault','Idle',false,false,true,false];
  const finish=['S01','Idle',false,false,false,false];
  const trip=M.simulate(p,'trip'), restart=M.simulate(p,'reset');
  assert.equal(trip.outcome,'fault');
  assert.deepEqual(summary(trip),[enter,interrupted]);
  assert.equal(restart.outcome,'complete');
  assert.deepEqual(summary(restart).slice(0,4),[enter,interrupted,resetRow,enter]);
  assert.equal(restart.trace.filter(row=>row.inputs.Trip).length,1);
  if(p!==demo){
    assert.deepEqual(summary(restart),[enter,interrupted,resetRow,enter,finish]);
    assert.deepEqual(summary(M.simulate(p,'normal')),[enter,finish]);
  }
}

const [begun,trip,latched,reset,held,low,restart]=apply(demo,[
  {Start:true},{Trip:true,Reset:true},{Start:true},{Reset:true,Start:true},
  {Start:true},{},{Start:true}
]);
assert.equal(begun.step,'S01');assert.equal(trip.step,'Fault');assert.equal(latched.step,'Fault');
assert.equal(reset.step,'Idle');assert.equal(held.step,'Idle');assert.equal(low.step,'Idle');assert.equal(restart.step,'S01');
const quick=structuredClone(demo);quick.steps[0].ticks=1;
const [first,complete]=apply(quick,[{Start:true},{PartPresent:true}]);
assert.equal(first.step,'S01');assert.equal(complete.step,'S02'); // New feedback wins on deadline.
assert.equal(apply(quick,[{Start:true},{}]).at(-1).step,'Fault');
const silent=structuredClone(demo);
silent.sensors=[];silent.feedback=[];silent.tracks=['Check'];
silent.steps=[{id:'S04',label:'Hold',on:[],wait:'time',ticks:1}];
assert.equal(M.simulate(silent,'normal').trace[0].outputs.Check,false);
assert.equal(M.simulate(silent,'normal').trace[1].step,'Idle');
const custom=structuredClone(demo);custom.tracks.push('ClampLamp');custom.sensors.push('FixtureReady');
custom.steps[0].on=['ClampLamp'];custom.steps[0].wait='FixtureReady';
assert.match(M.simulate(custom,'normal').trace.at(-1).explanation,/no sensor response/);
custom.feedback.push({sensor:'FixtureReady',source:null,scans:2});
assert.equal(M.simulate(custom,'normal').outcome,'complete');
assert.deepEqual(M.compile(custom),M.compile({...custom,feedback:[]})); // Replay setup never changes generated code.
assert.equal(M.simulate(custom,'normal').trace[0].outputs.ClampLamp,true);
assert.equal(M.simulate(custom,'missing','FixtureReady').trace.at(-1).step,'Fault');

const noBelt=structuredClone(demo);noBelt.steps[0].on=[];
const timedOut=M.simulate(noBelt,'normal');
assert.equal(timedOut.outcome,'fault');
assert.equal(timedOut.trace.at(-1).before,'S01');
assert.equal(timedOut.trace.at(-1).tick,8);
assert.match(timedOut.trace.at(-1).explanation,/Belt was never commanded on/);
const noLamp=structuredClone(demo);noLamp.steps[2].on=[];
assert.match(M.simulate(noLamp,'normal').trace.at(-1).explanation,/Inspect.*InspectLamp was never/);
const slow=structuredClone(demo);slow.feedback[0].scans=9;
assert.match(M.simulate(slow,'normal').trace.at(-1).explanation,/8 consecutive scan.*9 required/);
slow.feedback[0].scans=8;
assert.equal(M.simulate(slow,'normal').outcome,'complete'); // Deadline scan is included.
const early=structuredClone(demo);early.steps[2].wait='PartPresent';early.steps[1].on=['Belt'];early.steps[2].on=['Belt'];
assert.match(M.simulate(early,'normal').trace.at(-1).explanation,/already high/);
early.steps[1].on=[];
assert.equal(M.simulate(early,'normal').outcome,'complete');
assert.equal(M.simulate(noBelt,'reset').trace.at(-1).before,'S01'); // A post-reset fault ends replay.
assert.throws(()=>M.validate({...demo,feedback:[{sensor:'PartPresent',source:'Missing',scans:2}]}));
const legacy=structuredClone(demo);delete legacy.feedback;legacy.schema='motion-studio/v1';
assert.deepEqual(M.validate(legacy),demo);
legacy.steps[0].label='Custom Feed';
assert.deepEqual(M.validate(legacy).feedback,[]);

// All six valid symbols used to collide with replay metadata.
const collisionNames=['tick','ms','before','inputs','explanation','outputs'];
const collisions={schema:demo.schema,tickMs:100,tracks:collisionNames,sensors:[],feedback:[],
  steps:[{id:'S01',label:'Pulse',on:collisionNames,wait:'time',ticks:1}]};
const frames=M.simulate(collisions,'normal').trace;
assert.deepEqual(frames.map(x=>[x.tick,x.ms,x.before,x.step,x.explanation]),
  [[0,100,'Idle','S01',null],[1,200,'S01','Idle',null]]);
for(const [i,x] of frames.entries()){
  assert.deepEqual(x.inputs,{Start:!i,Reset:false,Trip:false});
  assert.deepEqual(x.outputs,Object.fromEntries(collisionNames.map(name=>[name,!i])));
}
assert.equal(M.traceCsv(collisions,frames),
  'scan,ms,before,after,age,in_Start,in_Reset,in_Trip,out_tick,out_ms,out_before,out_inputs,out_explanation,out_outputs\n'+
  '1,100,Idle,S01,0,1,0,0,1,1,1,1,1,1\n2,200,S01,Idle,0,0,0,0,0,0,0,0,0,0\n');
const faultCollision=structuredClone(collisions);
faultCollision.sensors=['Ack'];faultCollision.feedback=[{sensor:'Ack',source:'inputs',scans:1}];
Object.assign(faultCollision.steps[0],{on:[],wait:'Ack',ticks:2});
const stopped=M.simulate(faultCollision,'normal').trace.at(-1);
assert.equal(stopped.before,'S01');
assert.equal(stopped.outputs.inputs,false);
assert.match(stopped.explanation,/inputs was never commanded on/);

const vectors=Array.from({length:32},(_,i)=>Object.fromEntries(
  ['Start','Reset','Trip','PartPresent','InspectDone'].map((k,j)=>[k,Boolean(i&(1<<j))])
));
let count=0;
const rung=M.compile(demo), st=M.readST(M.emitST(rung));
function exercise(depth,g,l,s){
  if (!depth)return;
  for(const i of vectors){
    const a=M.stepGraph(demo,g,raw(i)), b=M.stepLadder(demo,rung,l,i), c=M.stepST(demo,st,s,i);
    const want=M.observe(demo,a.step,a.age);
    for(const actual of [b,c]){
      assert.deepEqual(M.observe(demo,actual.Step,actual.Age),want);
      for(const k of demo.tracks)assert.equal(actual[k],want[k]);
    }
    if (i.Trip) assert.equal(want.step,'Fault');
    if (want.step==='Fault'||want.step==='Idle') assert(demo.tracks.every(k=>!want[k]));
    count++;exercise(depth-1,a,b,c);
  }
}
exercise(3,M.initial(demo),M.initialLadder(demo),M.initialLadder(demo));
assert.equal(count,33824);
const wrong=M.readST(M.emitST(rung).replace('IF (Trip) THEN','IF (NOT Trip) THEN'));
const changed=M.stepST(demo,wrong,M.initialLadder(demo),{Start:true});
assert.equal(changed.Step,-1); // Sanity check: the reader checks the text, not the source rung graph.
assert.throws(()=>M.readST('IF TRUE THEN\nStep := 1;'));
// Exhaust every one-scan transition from every state reachable by the fixed demo.
const seen=new Set();
const queue=[[M.initial(demo),M.initialLadder(demo),M.initialLadder(demo)]];
const key=g=>JSON.stringify(g);
seen.add(key(queue[0][0]));
let transitions=0;
for(let n=0;n<queue.length;n++){
  const [g,l,s]=queue[n];
  for(const i of vectors){
    const a=M.stepGraph(demo,g,i), b=M.stepLadder(demo,rung,l,i), c=M.stepST(demo,st,s,i);
    const want=M.observe(demo,a.step,a.age);
    assert.deepEqual(b,c);
    assert.deepEqual(M.observe(demo,b.Step,b.Age),want);
    for(const [signal,on] of Object.entries(a.previous).filter(([name])=>!['Reset','Trip'].includes(name)))assert.equal(b['Prev'+signal],on);
    for(const k of demo.tracks)assert.equal(b[k],want[k]);
    if(!seen.has(key(a))){seen.add(key(a));queue.push([a,b,c]);}
    transitions++;
  }
}
assert.equal(seen.size,196);
assert.equal(transitions,6272);
console.log('PASS: 6,272 transitions across all 196 reachable demo states; missing commands, delay boundary, stale signal, external pulse, and v1 migration.');
console.log('PASS: 33,824 bounded scan comparisons, five scenarios, fault-priority/restart/deadline tests, custom signal checks and malformed imports.');

{
  const graph = scans => ({
    schema:'motion-studio/v2',tickMs:100,tracks:['Clamp'],sensors:['ClampOK'],
    feedback:[{sensor:'ClampOK',source:null,scans}],
    steps:[
      {id:'S01',label:'Command clamp',on:['Clamp'],wait:'time',ticks:1},
      {id:'S02',label:'Wait for clamp',on:['Clamp'],wait:'ClampOK',ticks:3}
    ]
  });
  const onEntry=graph(2), firstCheck=graph(3);
  const missed=M.simulate(onEntry,'normal'), received=M.simulate(firstCheck,'normal');
  assert.equal(missed.outcome,'fault');
  assert.equal(missed.trace.length,5);
  assert.equal(missed.trace.at(-1).step,'Fault');
  assert.match(missed.trace.at(-1).explanation,
    /ClampOK rose on scan 2 while entering S02\. This step first checked the input on scan 3\./);
  assert.equal(M.traceCsv(onEntry,missed.trace),
    'scan,ms,before,after,age,in_Start,in_Reset,in_Trip,in_ClampOK,out_Clamp\n'+
    '1,100,Idle,S01,0,1,0,0,0,1\n2,200,S01,S02,0,0,0,0,1,1\n'+
    '3,300,S02,S02,1,0,0,0,0,1\n4,400,S02,S02,2,0,0,0,0,1\n5,500,S02,Fault,0,0,0,0,0,0\n');
  assert.equal(received.outcome,'complete');
  assert.equal(received.trace.length,3);
  assert.equal(received.trace.at(-1).before,'S02');
  assert.equal(received.trace.at(-1).inputs.ClampOK,true);
  assert.equal(M.emitST(M.compile(onEntry)),M.emitST(M.compile(firstCheck)));
  const restarted=M.simulate(graph(5),'reset');
  assert.equal(restarted.outcome,'fault');
  assert.equal(restarted.trace.length,8);
  assert.match(restarted.trace.at(-1).explanation,/rose on scan 5 while entering S02/);
  assert.match(M.simulate(graph(1),'normal').trace.at(-1).explanation,/did not arrive during the wait/);
  assert.match(M.simulate(onEntry,'missing').trace.at(-1).explanation,/scenario forced it low/);
  console.log('PASS: entry-scan feedback diagnostic, first eligible scan, restart, overrides and unchanged ST/CSV contract.');
}
