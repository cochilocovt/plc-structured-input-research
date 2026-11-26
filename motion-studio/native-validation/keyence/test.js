'use strict';
const assert = require('node:assert/strict');
const Motion = require('../../core');
const {graph, cases} = require('../fixtures.json');
const {plan} = require('./plan');
const {captureList, decode} = require('./capture');
const bundle = {schema:'neutral-rungs/v1', graph, rungs:Motion.compile(graph)};
const clone = x => JSON.parse(JSON.stringify(x));
const p = plan(bundle);
assert.equal(p.status, 'unverified');
assert.deepEqual(p.tags.map(t => [t.symbol,t.device]), [
  ['Start','MR100'],['Reset','MR101'],['Trip','MR102'],['Ack','MR103'],
  ['LampA','MR104'],['LampB','MR105'],['UnusedLamp','MR106'],['Advanced','MR107'],
  ['PrevStart','MR108'],['PrevAck','MR109'],['Step','DM0'],['Age','DM1'],['NextStep','DM2'],['NextAge','DM3']
]);
assert.deepEqual(p, plan(clone(bundle)));
assert(!p.text.includes('\nEND'));
assert(p.text.includes('LD=.S DM0 +1\r\nOR=.S DM0 +3\r\nOUT MR104'));
assert(p.text.includes('LD MR106\r\nANB MR106\r\nOUT MR106'));
function reject(change, pattern) { const b=clone(bundle); change(b); assert.throws(() => plan(b),pattern); }
reject(b => {b.schema='neutral-rungs/v2';}, /Expected a neutral-rungs/);
reject(b => {b.extra=true;}, /Expected a neutral-rungs/);
reject(b => {b.graph.tracks[0]='aCK';}, /unique signal names/);
reject(b => {b.rungs[0].actions.reverse();}, /Neutral rung 1 \(Scan setup\)/);
reject(b => {b.rungs[1].branches[0][0].cmp='<>';}, /Neutral rung 2 \(Trip wins\)/);
reject(b => {b.rungs.pop();}, /Sample edges/);
reject(b => {b.rungs.push(b.rungs[0]);}, /after end/);
// Interpret emitted text itself. This is an offline model, not evidence of native semantics.
const instructions=p.text.trim().split(/\r?\n/).map(s => s.split(' '));
const inputTags={S:'Start',A:'Ack',T:'Trip',R:'Reset'};
const device=Object.fromEntries(p.tags.map(t=>[t.symbol,t.device]));
let count=0;
for (const c of cases) {
  const v=Object.fromEntries(p.tags.map(t=>[t.device,0])); v.MR106=1;
  const read=x=>/^[+-]\d+$/.test(x) ? Number(x) : x==='CR2002' ? 1 : v[x];
  for (const [i,bits] of c.inputs.entries()) {
    for (const [letter,tag] of Object.entries(inputTags)) v[device[tag]]=Number(bits.includes(letter));
    let power=0;
    for(const [op,a,b] of instructions) {
      if(op==='LD') power=read(a);
      else if(op==='LDB') power=1-read(a);
      else if(op==='AND') power=power && read(a);
      else if(op==='ANB') power=power && !read(a);
      else if(op==='LD=.S') power=read(a)===read(b);
      else if(op==='AND=.S') power=power && read(a)===read(b);
      else if(op==='AND>=.S') power=power && read(a)>=read(b);
      else if(op==='OR=.S') power=power || read(a)===read(b);
      else if(op==='OUT') v[a]=Number(!!power);
      else if(op==='SET' && power) v[a]=1;
      else if(op==='RES' && power) v[a]=0;
      else if(op==='MOV.S' && power) v[b]=read(a);
      else if(op==='INC' && power) v[a]++;
      else if(!['SET','RES','MOV.S','INC'].includes(op)) throw Error('Unknown instruction '+op);
    }
    const actual=[v.DM0,v.DM1,graph.tracks.map(t=>v[device[t]]).join('')].join(':');
    assert.equal(actual,c.expected[i],`${c.id} scan ${i+1}`); count++;
  }
}
const max=clone(bundle.graph);
max.sensors=Array.from({length:8},(_,i)=>'Sensor'+i);
max.tracks=Array.from({length:8},(_,i)=>'Track'+i);
max.steps[0].wait='Sensor0'; max.steps.forEach(s=>{s.on=[];});
const maxPlan=plan({schema:'neutral-rungs/v1',graph:max,rungs:Motion.compile(max)});
assert.equal(new Set(maxPlan.tags.map(t=>t.device)).size,maxPlan.tags.length);
assert(maxPlan.tags.some(t=>t.device==='MR200'));
console.log(`PASS: KEYENCE provisional emitted-text model ${count} frozen observations; manifest and rejection checks. No native evidence.`);

const wrapper = captureList();
assert(wrapper.startsWith(`LD>=.S DM200 +${count}\r\nCJ #1\r\n`));
assert(wrapper.endsWith('INC DM200\r\nLABEL #1\r\n'));
assert.equal(wrapper.split(p.text).length, 2, 'capture embeds the exact candidate once');
const after = cases.flatMap(c => c.inputs.map((_, i) => i + 1));
const raw = {
  cursor: count, calls: count,
  step: Array(count).fill(65535), age: Array(count).fill(42), io: Array(count).fill(65),
  before: after.map(value => value - 1), after, initial: Array(cases.length * 3).fill(0)
};
// Deliberately different from every fixture output. Decode observations, including the sign bit.
assert.equal(decode(raw).split('\n')[1], 'early-edge,1,1,1,0,0,0,-1,42,0,0,1');
assert.throws(() => decode({...raw, calls: count + 1}), /End of run/);
assert.throws(() => decode({...raw, io: raw.io.slice(1)}), /observed words for io/);
assert.throws(() => decode({...raw, initial: [0, 0, 256, ...raw.initial.slice(3)]}), /early-edge initialization/);
assert.throws(() => decode({...raw, after: [2, ...raw.after.slice(1)]}), /early-edge scan 1: expected invocation count/);
console.log('PASS: KEYENCE capture wrapper and readback decoding, with 4 rejected synthetic readbacks.');
