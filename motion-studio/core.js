/* Synthetic scan model. No machine interface. */
(function (root) {
  'use strict';
  const control = ['Start', 'Reset', 'Trip'];
  const inputsOf = p => [...control, ...p.sensors];
  const symbol = /^[A-Za-z][A-Za-z0-9]{0,23}$/;
  const reserved = new Set(['start','reset','trip','step','age','nextstep','nextage','advanced',
    'time','true','false','if','then','else','elsif','endif','and','or','not','xor','var','endvar',
    'bool','int','dint','real','byte','word','dword','program','function','functionblock','case','for','while','repeat','return','mod','div','array','of']);
  const copy = x => JSON.parse(JSON.stringify(x));
  const demo = {schema:'motion-studio/v1', tickMs:100, tracks:['Belt','InspectLamp'], sensors:['PartPresent','InspectDone'], steps:[
    {id:'S01', label:'Feed part', on:['Belt'], wait:'PartPresent', ticks:8},
    {id:'S02', label:'Settle', on:[], wait:'time', ticks:3},
    {id:'S03', label:'Inspect', on:['InspectLamp'], wait:'InspectDone', ticks:7},
    {id:'S04', label:'Release', on:['Belt'], wait:'time', ticks:3},
  ]};
  function validate(p) {
    if (!p || Object.keys(p).sort().join() !== 'schema,sensors,steps,tickMs,tracks' ||
      p.schema !== demo.schema || !Number.isInteger(p.tickMs) || p.tickMs < 10 ||
      p.tickMs > 1000 || !Array.isArray(p.steps) || p.steps.length < 1 || p.steps.length > 8)
      throw Error('Use one to eight steps and a scan period of 10–1000 ms.');
    if(!Array.isArray(p.sensors)||p.sensors.length>8||!Array.isArray(p.tracks)||p.tracks.length<1||p.tracks.length>8)
      throw Error('Use one to eight outputs and up to eight feedback signals.');
    const signals=new Set();
    for(const k of [...p.tracks,...p.sensors]){
      if(typeof k!=='string'||!symbol.test(k)||reserved.has(k.toLowerCase())||/^prev/i.test(k)||signals.has(k.toLowerCase()))
        throw Error('Use unique signal names: a letter first, then letters or numbers. Reserved names are not allowed.');
      signals.add(k.toLowerCase());
    }
    const ids = new Set();
    for (const s of p.steps) {
      if (!s || Object.keys(s).sort().join() !== 'id,label,on,ticks,wait' ||
        typeof s.id !== 'string' || !/^S[0-9]{2}$/.test(s.id) || ids.has(s.id) ||
        typeof s.label !== 'string' || !s.label.trim() || s.label.length > 32 ||
        !Array.isArray(s.on) || new Set(s.on).size !== s.on.length || s.on.some(x=>!p.tracks.includes(x)) ||
        !['time', ...p.sensors].includes(s.wait) || !Number.isInteger(s.ticks) || s.ticks<1 || s.ticks>100)
        throw Error('Each step needs a unique ID, a label, a completion condition and 1–100 scans.');
      ids.add(s.id);
    }
    return copy(p);
  }
  const initial = p => ({step:0, age:0, previous:Object.fromEntries(inputsOf(p).map(x=>[x,false]))});
  const norm = (p,v) => Object.fromEntries(inputsOf(p).map(k=>[k,v[k]===true]));
  const observe = (p,step,age) => ({
    step: step===0?'Idle':step===-1?'Fault':p.steps[step-1].id, age,
    ...Object.fromEntries(p.tracks.map(k=>[k,step>0 && p.steps[step-1].on.includes(k)]))
  });
  // The graph model does not use compiler expressions or execute the generated rungs.
  function stepGraph(p, state, raw) {
    const i = norm(p,raw);
    let {step,age} = state;
    if (i.Trip) {step=-1; age=0;}
    else if (i.Reset) {step=0; age=0;}
    else if (step===0 && i.Start && !state.previous.Start) {step=1; age=0;}
    else if (step>0) {
      const s=p.steps[step-1];
      age++;
      if (s.wait==='time' && age>=s.ticks || s.wait!=='time' && i[s.wait] && !state.previous[s.wait]) {
        step=step===p.steps.length?0:step+1; age=0;
      } else if (s.wait!=='time' && age>=s.ticks) {step=-1; age=0;}
    }
    return {step,age,previous:i};
  }
  // A bounded, explicit rung representation: OR branches, series contacts, ordered actions.
  const contact=(left, cmp='=', right=true)=>({left,cmp,right});
  const not=x=>contact(x,'=',false);
  const set=(tag,value)=>({tag,value});
  function compile(raw) {
    const p=validate(raw), r=[];
    const add=(src,series,actions)=>r.push({src,branches:[series],actions});
    add('Scan setup',[],[set('NextStep','Step'),set('NextAge','Age'),set('Advanced',false)]);
    const choose=(v)=>[set('NextStep',v),set('NextAge',0),set('Advanced',true)];
    const free=()=>not('Advanced');
    add('Trip wins',[contact('Trip')],choose(-1));
    add('Reset to idle',[free(),contact('Reset')],choose(0));
    add('New start edge',[free(),contact('Step','=',0),contact('Start'),not('PrevStart')],choose(1));
    p.steps.forEach((s,n)=>{
      const gate=()=>[free(),contact('Step','=',n+1)];
      const deadline = contact('Age','>=',s.ticks-1);
      const condition = s.wait==='time'?[deadline]:[contact(s.wait),not('Prev'+s.wait)];
      add(s.id+' Complete',[...gate(),...condition],choose(n===p.steps.length-1?0:n+2));
      if(s.wait!=='time') add(s.id+' Timeout',[...gate(),deadline],choose(-1));
      add(s.id+' Wait',gate(),[set('NextAge',{add:'Age',by:1})]);
    });
    add('Commit step',[],[set('Step','NextStep'),set('Age','NextAge')]);
    for(const track of p.tracks) {
      const branches=p.steps.flatMap((s,n)=>s.on.includes(track)?[[contact('Step','=',n+1)]]:[]);
      r.push({src:'Output '+track,branches,actions:[set(track,true)],coil:true});
    }
    add('Sample edges',[],['Start',...p.sensors].map(k=>set('Prev'+k,k)));
    return r;
  }
  function stepLadder(p, r, state, raw) {
    const v={...state,...norm(p,raw)};
    const value=x=>typeof x==='string'?v[x]:x&&typeof x==='object'?v[x.add]+x.by:x;
    for(const rung of r){
      const power=rung.branches.some(b=>b.every(c=>c.cmp==='='?v[c.left]===value(c.right):v[c.left]>=value(c.right)));
      for(const a of rung.actions) {
        if(rung.coil)v[a.tag]=power;
        else if(power)v[a.tag]=value(a.value);
      }
    }
    return v;
  }
  const initialLadder=p=>({Step:0,Age:0,...Object.fromEntries(['Start',...p.sensors].map(k=>['Prev'+k,false]))});
  const literal=x=>typeof x==='boolean'?String(x).toUpperCase():typeof x==='object'?x.add+' + '+x.by:String(x);
  const condText=c=>c.cmp==='='&&typeof c.right==='boolean'?(c.right?c.left:'NOT '+c.left):c.left+' '+c.cmp+' '+literal(c.right);
  const branchesText=branches=>!branches.length?'FALSE':branches.some(b=>!b.length)?'TRUE':
    branches.map(b=>'('+b.map(condText).join(' AND ')+')').join(' OR ');
  function emitST(r) {
    return ['(* SIMULATION ONLY. Routine body; internal declarations and first-scan initialisation required. *)',
      ...r.flatMap(rung=>{
        const guard=branchesText(rung.branches);
        const actions=rung.actions.map(a=>a.tag+' := '+literal(a.value)+';');
        return ['(* '+rung.src+' *)',...(rung.coil?[rung.actions[0].tag+' := '+guard+';']:
          guard==='TRUE'?actions:['IF '+guard+' THEN',...actions.map(x=>'    '+x),'END_IF;'])];
      })].join('\n')+'\n';
  }
  // Independent strict reader for the exact ST subset emitted above. Not a vendor compiler.
  function readST(source) {
    const statements=[];
    let group=null;
    for(const line of source.replace(/\(\*[\s\S]*?\*\)/g,'').split('\n').map(s=>s.trim()).filter(Boolean)){
      if(line==='END_IF;'){if(group===null)throw Error('Orphan END_IF');group=null;continue;}
      const guard=line.match(/^IF (.+) THEN$/);
      if(guard){if(group!==null)throw Error('Unexpected nested IF');group=[];statements.push({guard:guard[1],body:group});continue;}
      const a=line.match(/^([A-Za-z][A-Za-z0-9]*) := (.+);$/);
      if(!a)throw Error('Unsupported output statement: '+line);
      (group??statements).push({tag:a[1],expr:a[2]});
    }
    if(group!==null) throw Error('Unclosed IF');
    return statements;
  }
  function stExpr(expr,v) {
    const tokens=expr.match(/>=|:=|[=()+]|-?\d+|[A-Za-z][A-Za-z0-9]*/g)??[];
    if(tokens.join('')!==expr.replace(/\s/g,''))throw Error('Unsupported ST expression');
    let i=0;
    function atom(){
      const t=tokens[i++];
      if(t==='('){const k=or();if(tokens[i++]!==')')throw Error('Missing closing parenthesis');return k;}
      if(t==='TRUE'||t==='FALSE')return t==='TRUE';
      if(/^-?\d+$/.test(t??''))return Number(t);
      if(Object.hasOwn(v,t))return v[t];
      throw Error('Unknown atom '+t);
    }
    function sum(){const a=atom();if(tokens[i]==='+'){i++;return a+atom();}return a;}
    function cmp(){if(tokens[i]==='NOT'){i++;return !cmp();}const a=sum(),op=tokens[i];if(op==='='||op==='>='){i++;const b=sum();return op==='='?a===b:a>=b;}return a;}
    function and(){let a=cmp();while(tokens[i]==='AND'){i++;const b=cmp();a=a&&b;}return a;}
    function or(){let a=and();while(tokens[i]==='OR'){i++;const b=and();a=a||b;}return a;}
    const x=or();if(i!==tokens.length)throw Error('Unexpected ST expression suffix');return x;
  }
  function stepST(p,program,state,raw){
    const v={...state,...norm(p,raw)};
    const walk=list=>list.forEach(s=>{if(s.body){if(stExpr(s.guard,v))walk(s.body);}else v[s.tag]=stExpr(s.expr,v);});
    walk(program);return v;
  }
  function simulate(raw,scenario,inject){
    const p=validate(raw), ladder=compile(p), program=readST(emitST(ladder));
    let g=initial(p), l=initialLadder(p), st=initialLadder(p);
    const faultSensor=p.sensors.includes(inject)?inject:p.sensors[0];
    const trace=[];
    for(let tick=0;tick<825;tick++) {
      const before=observe(p,g.step,g.age);
      const step=g.step>0?p.steps[g.step-1]:null;
      const i={Start:tick===0||(scenario==='reset'&&tick===4),
        Trip:(scenario==='trip'||scenario==='reset')&&tick===2,
        Reset:scenario==='reset'&&tick===3};
      for(const sensor of p.sensors){
        const auto = step?.wait===sensor && g.age===Math.min(1,step.ticks-1);
        i[sensor]=sensor===faultSensor && scenario==='stale' ? true :
          sensor===faultSensor && scenario==='missing' ? false : auto;
      }
      g=stepGraph(p,g,i); l=stepLadder(p,ladder,l,i);st=stepST(p,program,st,i);
      const result=observe(p,g.step,g.age);
      if(JSON.stringify(result)!==JSON.stringify(observe(p,l.Step,l.Age))||
         JSON.stringify(result)!==JSON.stringify(observe(p,st.Step,st.Age))||
         p.tracks.some(k=>l[k]!==result[k]||st[k]!==result[k]))throw Error('Backend disagreement at scan '+tick);
      trace.push({tick, ms:(tick+1)*p.tickMs,before:before.step, ...result, inputs:i});
      if((g.step===-1&&scenario!=='reset')||(tick>4&&g.step===0))return {trace,stop:'Completed replay'};
    }
    return {trace,stop:'Stopped at the 825-scan preview limit'};
  }
  const api={validate,compile,emitST,condText,literal,readST,initial,stepGraph,initialLadder,stepLadder,stepST,observe,simulate,demo};
  if(typeof module!=='undefined')module.exports=api;else root.Motion=api;
})(globalThis);
