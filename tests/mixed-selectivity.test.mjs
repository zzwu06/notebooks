import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {conditions,rate,features,mixInputs,dot,norm,ridge,target,generalization,reliabilityCodes,responseDistance,rng,gaussian} from '../src/mixed-model.js';
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} versus ${b}`);

test('standalone local export embeds its styles, fonts and identical executable modules',()=>{
  const html=readFileSync('dist/mixed-selectivity-local.html','utf8');
  assert.ok(!/<script[^>]+src=|<link[^>]+rel="stylesheet"/.test(html));
  assert.ok(!/url\((?!data:|#)/.test(html));
  const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.ok(!script.includes("'./"));
  for(const name of ['mixed-model.js','navigation.js','scientific-geometry.js']){
    const embedded=readFileSync('src/'+name).toString('base64');
    assert.ok(script.includes('data:text/javascript;base64,'+embedded));
  }
  assert.ok(html.includes('<math'));
});

test('factorial decomposition recovers all four coefficients and stays in the firing-rate range',()=>{
  for(const a of [-6,0,6])for(const d of [-6,0,6])for(const g of [-8,0,8]){
    const r=conditions.map(q=>rate(q.s,q.c,a,d,g));
    const coefficients=[()=>1,q=>q.s,q=>q.c,q=>q.s*q.c].map(f=>r.reduce((sum,v,i)=>sum+v*f(conditions[i]),0)/4);
    coefficients.forEach((v,i)=>near(v,[20,a,d,g][i]));
    assert.ok(r.every(v=>v>=0&&v<=40));
    near((r[3]-r[2])-(r[1]-r[0]),4*g);
  }
});
test('two-neuron weight changes match the worked example and preserve every condition distance',()=>{
  for(const q of conditions){
    assert.deepEqual(mixInputs(q.s,q.c,0),[q.s,q.c]);
    const equal=mixInputs(q.s,q.c,45);
    near(equal[0],(q.s+q.c)/Math.sqrt(2));near(equal[1],(-q.s+q.c)/Math.sqrt(2));
  }
  for(let angle=0;angle<=45;angle++)for(const a of conditions)for(const b of conditions){
    const x=mixInputs(a.s,a.c,angle),y=mixInputs(b.s,b.c,angle);
    near(norm(x.map((v,i)=>v-y[i])),Math.hypot(a.s-b.s,a.c-b.c));
  }
  const redA=mixInputs(1,-1,45);near(redA[0],0);near(redA[1],-Math.sqrt(2));
});
test('a linear main-effect readout cannot fit XOR; an interaction permits all four correct signs',()=>{
  for(const alpha of [0,.05,.1,1,2]){
    const X=conditions.map(q=>[...features(q.s,q.c,alpha),1]),ys=conditions.map(q=>target(q,'xor'));
    const w=ridge(X,ys,.05),scores=X.map(x=>dot(x,w));
    if(alpha===0)scores.forEach(v=>near(v,0));else scores.forEach((v,i)=>assert.ok(v*ys[i]>0));
    const wc=ridge(X,conditions.map(q=>q.s),.05);X.forEach((x,i)=>assert.ok(dot(x,wc)*conditions[i].s>0));
  }
});
test('four-condition model supports classification and held-out generalization together',()=>{
  for(const alpha of [0,.05,.5,.95,1,1.5]){
    const r=generalization(alpha);
    for(const i of [0,1])near(r.colorScores[i],conditions[i].s);
    for(const i of [2,3])near(r.colorScores[i],conditions[i].s*(1-alpha*alpha)/(1+alpha*alpha));
    for(let i=0;i<4;i++){
      if(alpha===0)near(r.combinationScores[i],0);
      else assert.ok(r.combinationScores[i]*target(conditions[i],'xor')>0);
    }
    const fitted=ridge(r.coords.slice(0,2).map(p=>[...p,1]),[-1,1],.05);
    near(fitted[2]/fitted[0],-alpha);near(fitted[1],0);near(fitted[3],0);
  }
});

test('categorical codes match budgets and improve nearest distances without adding neurons',()=>{
  const raw=reliabilityCodes(false),matched=reliabilityCodes();
  for(let i=0;i<4;i++){
    near(dot(raw.separate[i],raw.separate[i]),2);
    near(dot(raw.conjunction[i],raw.conjunction[i]),1);
    for(const code of Object.values(matched)){
      assert.equal(code[i].length,4);near(dot(code[i],code[i]),1);
      const distances=code.map(mean=>responseDistance(code[i],mean));
      assert.equal(distances.indexOf(Math.min(...distances)),i);
    }
    for(let j=i+1;j<4;j++){
      const changed=Number(conditions[i].s!==conditions[j].s)+Number(conditions[i].c!==conditions[j].c);
      near(responseDistance(matched.separate[i],matched.separate[j]),Math.sqrt(changed));
      near(responseDistance(matched.conjunction[i],matched.conjunction[j]),Math.sqrt(2));
    }
  }
});
test('seeded pair noise is reproducible and agrees with Gaussian crossing probabilities',()=>{
  // Independent integration of the standard-normal tail gives the expected error.
  const tail=z=>{const h=(10-z)/10000;let sum=0;for(let i=0;i<=10000;i++){const x=z+i*h;sum+=(i===0||i===10000?1:i%2?4:2)*Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);}return sum*h/3;};
  const simulate=seed=>{
    const random=rng(seed),noise=Array.from({length:60000},()=>gaussian(random));
    const mean=noise.reduce((a,b)=>a+b,0)/noise.length;
    const variance=noise.reduce((a,b)=>a+b*b,0)/noise.length-mean*mean;
    near(mean,0,.015);near(variance,1,.025);
    return [1,Math.SQRT2].map(distance=>{
      const error=noise.filter(n=>-distance/2+.35*n>0).length/noise.length;
      near(error,tail(distance/(2*.35)),.004);
      return error;
    });
  };
  const rates=simulate(51);assert.ok(rates[1]<rates[0]);assert.deepEqual(rates,simulate(51));
});

test('new notebook has rendered math, valid anchors, unique IDs and local assets',()=>{
  const html=readFileSync('dist/mixed-selectivity.html','utf8'),source=readFileSync('src/mixed-selectivity.html','utf8');
  const ids=[...source.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
  for(const m of source.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),m[1]);
  assert.ok(html.includes('<math'));assert.ok(!html.includes('katex-error'));assert.ok(!html.includes('\\('));
  for(const m of source.matchAll(/(?:src|href)="([^"#:]+\.(?:css|js|html))"/g))assert.ok(existsSync('dist/'+m[1]),m[1]);
});

 test('perpendicular displacement does not change the two-mean nearest-condition decision',()=>{
  for(const d of [1,Math.SQRT2])for(const x of [-2,-.01,.01,2])for(const y of [-3,0,3])for(const z of [-2,2]){
    const means=[[-d/2,0,0,0],[d/2,0,0,0]];
    const distances=means.map(mean=>responseDistance([x,y,z,-z],mean));
    assert.equal(distances.indexOf(Math.min(...distances)),x<0?0:1);
  }
 });
