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
  assert.equal(x.step,'Fault');assert.equal(x.Belt,false);assert.equal(x.InspectLamp,false);
}
assert.equal(M.simulate(demo,'reset').trace.at(-1).step,'Idle');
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
silent.sensors=[];silent.tracks=['Check'];
silent.steps=[{id:'S04',label:'Hold',on:[],wait:'time',ticks:1}];
assert.equal(M.simulate(silent,'normal').trace[0].Check,false);
assert.equal(M.simulate(silent,'normal').trace[1].step,'Idle');
const custom=structuredClone(demo);custom.tracks.push('ClampLamp');custom.sensors.push('FixtureReady');
custom.steps[0].on=['ClampLamp'];custom.steps[0].wait='FixtureReady';
assert.equal(M.simulate(custom,'normal').trace[0].ClampLamp,true);
assert.equal(M.simulate(custom,'missing','FixtureReady').trace.at(-1).step,'Fault');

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
console.log('PASS: 33,824 bounded scan comparisons, five scenarios, fault-priority/restart/deadline tests, custom signal checks and malformed imports.');
