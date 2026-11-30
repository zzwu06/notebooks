import {conditions,rate,features,mixInputs,norm,dot,ridge,target,generalization,reliabilityCodes,rng,gaussian,responseDistance} from './mixed-model.js';
import './navigation.js';
import {planeFigure,populationFigure,codeGeometryFigure,placeLabels} from './scientific-geometry.js';

const $=id=>document.getElementById(id), number=id=>Number($(id).value);
const fmt=(x,d=1)=>Math.abs(x)<1e-9?(0).toFixed(d):x.toFixed(d);
const pct=x=>`${Math.round(100*x)}%`;
const text=(x,y,t,extra='')=>`<text x="${x}" y="${y}" ${extra}>${t}</text>`;
const line=(x1,y1,x2,y2,extra='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#222" stroke-width="1" ${extra}/>`;
const axisLine=(x1,y1,x2,y2)=>line(x1,y1,x2,y2,'class="axis-spine"');
function marker(x,y,q,size=5,extra='') {
  return q.c<0?`<circle cx="${x}" cy="${y}" r="${size}" fill="${q.color}" ${extra}/>`:`<rect x="${x-size}" y="${y-size}" width="${2*size}" height="${2*size}" fill="${q.color}" ${extra}/>`;
}
function svg(id,body,label){const node=$(id);node.innerHTML=`<title>${label}</title>`+body;node.setAttribute('aria-label',label);}
function metric(label,value){return `<div class="metric">${label}<strong>${value}</strong></div>`;}
function value(id,label=fmt(number(id))) {$(id+'-value').textContent=label;}
function bind(ids,fn){for(const id of ids)$(id).addEventListener('input',fn);}
function reset(id,vals,fn){$(id).addEventListener('click',()=>{for(const [key,val]of Object.entries(vals))$(key).value=val;fn();});}
function fullWidth(id,height) {const w=Math.max(330,Math.round($(id).getBoundingClientRect().width));$(id).setAttribute('viewBox',`0 0 ${w} ${height}`);return w;}
function tuning(id,values,{max=40,min=0,unit='Mean firing rate (spikes/s)'}={}) {
  const x=[125,315], top=48,bottom=245,y=r=>bottom-(r-min)/(max-min)*(bottom-top);
  let b=text(54,20,unit)+axisLine(54,top,54,bottom)+axisLine(54,bottom,365,bottom);
  const points=values.map((v,i)=>[x[i%2],y(v)]),segments=[[points[0],points[1]],[points[2],points[3]]];
  for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,yy=y(v);b+=axisLine(49,yy,54,yy)+text(43,yy+4,fmt(v,0),'text-anchor="end"');}
  for(let j=0;j<2;j++){
    const ids=[2*j,2*j+1],dash=j?'stroke-dasharray="5 4"':'';
    b+=line(x[0],y(values[ids[0]]),x[1],y(values[ids[1]]),`stroke-width="1.8" ${dash}`);
    for(const i of ids)b+=marker(x[i%2],y(values[i]),conditions[i],6);
  }
  const ids=values.map((_,i)=>i).filter(i=>!values.some((v,j)=>j<i&&j%2===i%2&&Math.abs(v-values[i])<1e-9));
  const names=ids.map(i=>fmt(values[i])),boxes=placeLabels(ids.map(i=>points[i]),names,{x:64,y:34,w:337,h:209},segments);
  boxes.forEach((box,i)=>{b+=text(box.x+4,box.y+14,names[i]);});
  b+=text(x[0],270,'Blue','text-anchor="middle"')+text(x[1],270,'Red','text-anchor="middle"');
  b+=line(125,294,145,294)+text(151,298,'A')+line(220,294,240,294,'stroke-dasharray="5 4"')+text(247,298,'B');
  svg(id,b,unit+' for blue and red in contexts A and B. '+conditions.map((q,i)=>q.name+' '+fmt(values[i])).join('; '));
}
function definition(){
  const a=number('def-a'),d=number('def-d'),g=number('def-g');['def-a','def-d','def-g'].forEach(id=>value(id));
  const rates=conditions.map(q=>rate(q.s,q.c,a,d,g));tuning('definition-plot',rates);
  $('definition-results').innerHTML=`<p><span class="result-label">Red − blue in context A</span><span class="result-number">${fmt(rates[1]-rates[0])} spikes/s</span></p><p><span class="result-label">Red − blue in context B</span><span class="result-number">${fmt(rates[3]-rates[2])} spikes/s</span></p><p><strong>${g!==0?'Nonlinear mixed selectivity':a!==0&&d!==0?'Additive mixed selectivity':a!==0?'Color selectivity':d!==0?'Context selectivity':'Constant response'}</strong></p>`;
  const presets={pure:[4,0,0],additive:[4,3,0],interaction:[0,0,6]};
  document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(presets[b.dataset.preset].every((v,i)=>v===[a,d,g][i]))));
}
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{const p={pure:[4,0,0],additive:[4,3,0],interaction:[0,0,6]}[b.dataset.preset];['def-a','def-d','def-g'].forEach((id,i)=>$(id).value=p[i]);definition();}));
bind(['def-a','def-d','def-g'],definition);reset('definition-reset',{'def-a':4,'def-d':3,'def-g':0},definition);

function planePlot(id,coords,selected,{mixed=false}={}){
  const width=fullWidth(id,360),figure=planeFigure(coords,conditions,selected,width,{mixed});
  $(id).setAttribute('viewBox',`0 0 ${width} ${figure.height}`);
  svg(id,figure.body,conditions.map((q,i)=>`${q.name}: neuron 1 ${fmt(coords[i][0],2)}, neuron 2 ${fmt(coords[i][1],2)}`).join('; '));
}
function responseRows(coords,selected){return conditions.map((q,i)=>`<tr${i===selected?' class="selected-condition"':''}><th scope="row">${q.name}</th><td>${fmt(coords[i][0],2)}</td><td>${fmt(coords[i][1],2)}</td></tr>`).join('');}
function cellPoints(){
  const selected=number('cell-condition'),coords=conditions.map(q=>[q.s,q.c]);
  planePlot('cell-points-plot',coords,selected);$('cell-points-table').innerHTML=responseRows(coords,selected);
}
bind(['cell-condition'],cellPoints);reset('cell-points-reset',{'cell-condition':1},cellPoints);
function mixing(){
  const angle=number('mix-angle'),theta=angle*Math.PI/180,co=Math.cos(theta),si=Math.sin(theta),coords=conditions.map(q=>mixInputs(q.s,q.c,angle));
  value('mix-angle',pct(angle/45));
  $('mix-weights').innerHTML=`<tr><th scope="row">Neuron 1 · z′₁</th><td>${fmt(co,2)}</td><td>${fmt(si,2)}</td></tr><tr><th scope="row">Neuron 2 · z′₂</th><td>${fmt(-si,2)}</td><td>${fmt(co,2)}</td></tr>`;
  planePlot('mixing-plot',coords,1,{mixed:true});$('mix-responses').innerHTML=responseRows(coords,1);
  $('mix-reading').textContent=`Red · A moves from (1, −1) to (${fmt(coords[1][0],2)}, ${fmt(coords[1][1],2)}). The dashed square marks the original responses.`;
  const distance=(i,j)=>norm(coords[i].map((v,k)=>v-coords[j][k]));
  $('mix-distances').innerHTML=metric('Blue A to red A',`2.00 → ${fmt(distance(0,1),2)}`)+metric('Blue A to red B',`${fmt(Math.sqrt(8),2)} → ${fmt(distance(0,3),2)}`);
}
bind(['mix-angle'],mixing);reset('mixing-reset',{'mix-angle':0},mixing);
$('mix-equal').addEventListener('click',()=>{$('mix-angle').value=45;mixing();});
function geometry(){
  const alpha=number('geo-alpha');
  value('geo-alpha',fmt(alpha,2));value('geo-view',number('geo-view')+'°');
  const coords=conditions.map(q=>features(q.s,q.c,alpha));
  const width=fullWidth('geometry-plot',420),figure=populationFigure(coords,conditions,width,number('geo-view'));
  $('geometry-plot').setAttribute('viewBox',`0 0 ${width} ${figure.height}`);
  svg('geometry-plot',figure.body,`Four population responses. Solid segments are visible; dashed segments are occluded by the tetrahedron. Dimensions occupied ${alpha===0?2:3}.`);
  $('geometry-results').innerHTML=metric('Dimensions occupied',alpha===0?'2':'3');
}
bind(['geo-alpha','geo-view'],geometry);reset('population-ms-reset',{'geo-alpha':0,'geo-view':-35},geometry);

let fitted=false;
function readout(){
  const alpha=number('read-alpha'),task=$('readout-task').value;
  const X=conditions.map(q=>[...features(q.s,q.c,alpha),1]),ys=conditions.map(q=>target(q,task));
  if(fitted){const w=ridge(X,ys,.05);['read-ws','read-wc','read-wi','read-b'].forEach((id,i)=>{$(id).value=Math.max(-5,Math.min(5,w[i]));});}
  const w=['read-ws','read-wc','read-wi','read-b'].map(number),scores=X.map(x=>dot(x,w));
  value('read-alpha',fmt(alpha,2));['read-ws','read-wc','read-wi','read-b'].forEach(id=>value(id,fmt(number(id),2)));
  value('read-view',number('read-view')+'°');
  const width=fullWidth('readout-plot',500),figure=populationFigure(X.map(p=>p.slice(0,3)),conditions,width,number('read-view'),{decision:{weights:w,targets:ys}});
  $('readout-plot').setAttribute('viewBox',`0 0 ${width} ${figure.height}`);
  svg('readout-plot',figure.body,'Neural response space and the decision plane. Point labels give required actions. '+scores.map((s,i)=>conditions[i].name+': '+(Math.abs(s)<1e-8?'undecided':s>0?'Go':'No-go')+', required '+(ys[i]>0?'Go':'No-go')).join('; '));
  const zeroWeights=norm(w.slice(0,3))<1e-9;
  $('readout-state').textContent=zeroWeights?(Math.abs(w[3])<1e-8?'All weights are zero. No decision plane; all four conditions are undecided.':`All response weights are zero. Every condition produces ${w[3]>0?'Go':'No-go'}.`):figure.plane.length?'':'The decision plane lies outside the plotted response range.';
  const correct=scores.filter((v,i)=>v*ys[i]>1e-8).length,undecided=scores.filter(v=>Math.abs(v)<1e-8).length;
  $('readout-results').innerHTML=metric('Correct decisions',`${correct} / 4`)+metric('Undecided',undecided)+metric('Readout',fitted?'Fitted':'Manual');
}
bind(['read-alpha','readout-task','read-view'],readout);bind(['read-ws','read-wc','read-wi','read-b'],()=>{fitted=false;readout();});
$('fit-readout').addEventListener('click',()=>{fitted=true;readout();});
$('readout-reset').addEventListener('click',()=>{fitted=false;$('readout-task').value='xor';$('read-alpha').value=0;$('read-view').value=-35;['read-ws','read-wc','read-wi','read-b'].forEach(id=>$(id).value=id==='read-ws'?1:0);readout();});

let transferRevealed=false;
const correctCount=(scores,labels,ids)=>ids.filter(i=>scores[i]*labels[i]>1e-8).length;
const undecidedCount=(scores,ids)=>ids.filter(i=>Math.abs(scores[i])<=1e-8).length;
function generalizationPlot(id,coords,weights,targets,view,visibleIds=null){
  const width=fullWidth(id,500),figure=populationFigure(coords,conditions,width,view,{decision:{weights,targets},visibleIds});
  $(id).setAttribute('viewBox',`0 0 ${width} ${figure.height}`);
  svg(id,figure.body,'Neural response space and decision plane. Required actions: '+conditions.filter((_,i)=>!visibleIds||visibleIds.includes(i)).map(q=>q.name+' '+(targets[conditions.indexOf(q)]>0?'Go':'No-go')).join('; '));
}
function transfer(){
  const r=generalization(0),labels=conditions.map(q=>q.s);
  value('transfer-view',number('transfer-view')+'°');
  generalizationPlot('transfer-plot',r.coords,r.colorWeights,labels,number('transfer-view'),transferRevealed?null:[0,1]);
  $('transfer-reveal').textContent=transferRevealed?'Hide context B':'Reveal context B';
  $('transfer-reveal').setAttribute('aria-pressed',String(transferRevealed));
  $('transfer-results').innerHTML=metric('A · training','2 / 2')+metric('B · held-out test',transferRevealed?'2 / 2':'Not revealed');
}
$('transfer-reveal').addEventListener('click',()=>{transferRevealed=!transferRevealed;transfer();});
bind(['transfer-view'],transfer);
$('transfer-reset').addEventListener('click',()=>{transferRevealed=false;$('transfer-view').value=-35;transfer();});
function balance(){
  const alpha=number('balance-alpha'),view=number('balance-view'),r=generalization(alpha),colorLabels=conditions.map(q=>q.s),combinationLabels=conditions.map(q=>target(q,'xor'));
  value('balance-alpha',fmt(alpha,2));value('balance-view',view+'°');
  generalizationPlot('balance-color-plot',r.coords,r.colorWeights,colorLabels,view);
  generalizationPlot('balance-combination-plot',r.coords,r.combinationWeights,combinationLabels,view);
  $('balance-color-results').innerHTML=metric('A · training',correctCount(r.colorScores,colorLabels,[0,1])+' / 2')+metric('B · held-out test',correctCount(r.colorScores,colorLabels,[2,3])+' / 2');
  $('balance-combination-results').innerHTML=metric('All four conditions',correctCount(r.combinationScores,combinationLabels,[0,1,2,3])+' / 4')+metric('On the boundary',undecidedCount(r.combinationScores,[0,1,2,3]));
  $('balance-observation').textContent=alpha===0?'Color transfers to B. All four points lie on the combination boundary.':alpha<1?'Both tasks succeed. The color plane trained in A correctly classifies B, and the horizontal plane separates the combination rule.':alpha===1?'Both B points lie on the learned color plane, leaving their color decisions undecided. The combination rule is still separated.':'The learned color plane gives both B conditions the wrong action. The combination rule is still separated.';
}
bind(['balance-alpha','balance-view'],balance);reset('balance-reset',{'balance-alpha':0,'balance-view':-35},balance);
$('balance-example').addEventListener('click',()=>{$('balance-alpha').value=.5;balance();});
function generalize(){transfer();balance();}

const codeKeys=['separate','conjunction'];
const shortCondition=i=>conditions[i].name.replace(' · ',' ');
function codeTable(code,headers,selected){
  return `<table class="population-table reliability-table"><thead><tr><th scope="col">Condition</th>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${conditions.map((q,i)=>`<tr class="${i===selected?'selected-condition':''}"><th scope="row">${q.name}</th>${code[i].map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function codeBuild(){
  const selected=number('code-condition'),codes=reliabilityCodes(false);
  $('code-separate-table').innerHTML=codeTable(codes.separate,['Blue','Red','A','B'],selected);
  $('code-conjunction-table').innerHTML=codeTable(codes.conjunction,['Blue A','Red A','Blue B','Red B'],selected);
}
function codeBudget(){
  const codes=reliabilityCodes();
  const pair=$('code-geometry-pair').value.split(',').map(Number),angle=number('code-geometry-view');
  value('code-geometry-view',angle+'°');
  const axes={separate:['Blue','Red','A','B'],conjunction:['Blue A','Red A','Blue B','Red B']};
  for(const key of codeKeys){
    const id='code-'+key+'-geometry',width=fullWidth(id,360);
    const figure=codeGeometryFigure(codes[key],conditions,pair,width,angle,{axisNames:axes[key]});
    $(id).setAttribute('viewBox',`0 0 ${width} ${figure.height}`);
    svg(id,figure.body,`${key} code shown on four neuron axes. Selected pair ${shortCondition(pair[0])} and ${shortCondition(pair[1])}.`);
    $('code-'+key+'-distance').innerHTML=metric('Four-neuron distance',fmt(responseDistance(codes[key][pair[0]],codes[key][pair[1]]),2));
  }
}
let cloudSeed=51;
function codeCloud(id,distance,sigma,pair,samples){
  const extentX=Math.max(3.5,...samples.flat().map(p=>Math.abs(p[0])*.8+Math.SQRT1_2+.15));
  const extentY=Math.max(2.8,...samples.flat().map(p=>Math.abs(p[1])*.8+.15));
  const width=fullWidth(id,400),left=43,right=width-15,scale=(right-left)/(2*extentX);
  const top=56,bottom=top+2*extentY*scale,height=bottom+60;
  $(id).setAttribute('viewBox',`0 0 ${width} ${height}`);
  const x=v=>(left+right)/2+v*scale,y=v=>(top+bottom)/2-v*scale;
  let body=axisLine(left,top,left,bottom)+axisLine(left,bottom,right,bottom)+axisLine(x(0),top,x(0),bottom);
  body+=text(x(0),top-12,'Decision boundary','text-anchor="middle" style="font-size:11px"');
  let errors=0;
  samples.forEach((group,k)=>{
    const sign=k===0?-1:1,q=conditions[pair[k]];
    for(const [nx,ny] of group){
      const px=sign*distance/2+sigma*nx,py=sigma*ny,wrong=sign*px<0;
      body+=marker(x(px),y(py),q,2.6,'opacity=".65"');
      if(wrong){errors++;body+=`<circle cx="${x(px)}" cy="${y(py)}" r="4.8" fill="none" stroke="#000000" stroke-width=".85"/>`;}
    }
    body+=marker(x(sign*distance/2),y(0),q,7,'stroke="white" stroke-width="2"');
    body+=text(k===0?left:right,18,shortCondition(pair[k]),`text-anchor="${k===0?'start':'end'}"`);
  });
  for(const tick of [-3,-2,-1,0,1,2,3])body+=axisLine(x(tick),bottom,x(tick),bottom+4)+text(x(tick),bottom+18,tick,'text-anchor="middle" style="font-size:10px"');
  for(const tick of [-2,-1,0,1,2])body+=axisLine(left-4,y(tick),left,y(tick))+text(left-8,y(tick)+4,tick,'text-anchor="end" style="font-size:10px"');
  body+=text((left+right)/2,bottom+39,'Along the line joining the means','text-anchor="middle" style="font-size:11px"');
  body+=text(12,(top+bottom)/2,'Perpendicular noise direction',`text-anchor="middle" style="font-size:11px" transform="rotate(-90 12 ${(top+bottom)/2})"`);
  svg(id,body,`220 simulated trials for ${shortCondition(pair[0])} and ${shortCondition(pair[1])}. ${errors} cross the decision boundary.`);
  return errors;
}
function codePair(){
  const pair=$('code-pair').value.split(',').map(Number),sigma=number('code-pair-sigma'),codes=reliabilityCodes();value('code-pair-sigma',fmt(sigma,2));
  const random=rng(cloudSeed),samples=Array.from({length:2},()=>Array.from({length:110},()=>[gaussian(random),gaussian(random)]));
  for(const key of codeKeys){
    const distance=responseDistance(codes[key][pair[0]],codes[key][pair[1]]);
    const errors=codeCloud('code-'+key+'-cloud',distance,sigma,pair,samples);
    $('code-'+key+'-pair-result').innerHTML=metric('Misidentified trials',fmt(100*errors/220,1)+'%');
  }
}
bind(['code-condition'],codeBuild);reset('code-build-reset',{'code-condition':1},codeBuild);
bind(['code-geometry-pair','code-geometry-view'],codeBudget);
$('code-budget-reset').addEventListener('click',()=>{$('code-geometry-pair').value='0,1';$('code-geometry-view').value=0;codeBudget();});
bind(['code-pair','code-pair-sigma'],codePair);
$('code-cloud-resample').addEventListener('click',()=>{cloudSeed++;codePair();});
reset('code-pair-reset',{'code-pair':'0,1','code-pair-sigma':.35},()=>{cloudSeed=51;codePair();});
function noise(){codeBuild();codeBudget();codePair();}

const renderAll=()=>{definition();cellPoints();mixing();geometry();readout();generalize();noise();};
renderAll();
let queued=false;window.addEventListener('resize',()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;renderAll();});}});
