// Orthographic geometry and SVG rendering shared by the population figures.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const f=n=>Math.abs(n)<1e-9?'0':Number(n.toFixed(3));
const txt=(x,y,s,attrs='')=>`<text x="${f(x)}" y="${f(y)}" ${attrs}>${s}</text>`;
const line=(a,b,attrs='')=>`<path d="M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}" ${attrs}/>`;
const poly=points=>points.map(p=>`${f(p[0])},${f(p[1])}`).join(' ');
const symbol=(p,q,r=4.5,attrs='')=>q.c<0?`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${q.color}" ${attrs}/>`:`<rect x="${f(p[0]-r)}" y="${f(p[1]-r)}" width="${r*2}" height="${r*2}" fill="${q.color}" ${attrs}/>`;

export function projectOrthographic(v,azimuth=25,elevation=24){
  const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;
  return [Math.cos(a)*v[0]-Math.sin(a)*v[1],
    Math.sin(e)*(Math.sin(a)*v[0]+Math.cos(a)*v[1])-Math.cos(e)*v[2],
    Math.cos(e)*(Math.sin(a)*v[0]+Math.cos(a)*v[1])+Math.sin(e)*v[2]];
}

// Four original neuron axes shown through a fixed schematic 4D-to-3D map.
// Distances are calculated from the original response vectors, never this projection.
export function projectNeuronResponse(response,azimuth=0){
  const directions=[[-1,-1,1],[1,-1,-1],[-1,1,-1],[1,1,1]];
  const v=[0,1,2].map(k=>response.reduce((sum,r,i)=>sum+r*directions[i][k]/Math.sqrt(3),0));
  return projectOrthographic(v,azimuth,35);
}
export function codeGeometryFigure(responses,conditions,pair,width,azimuth=0,{axisNames}={}){
  const scale=Math.min((width-105)/3,100),height=Math.ceil(3.3*scale+64),origin=[width/2,height/2];
  const project=r=>{const p=projectNeuronResponse(r,azimuth);return [origin[0]+p[0]*scale,origin[1]+p[1]*scale,p[2]];};
  const points=responses.map(project),axes=Array.from({length:4},(_,i)=>project(Array.from({length:4},(_,j)=>i===j?1.65:0)));
  const flat=responses[0].filter(v=>v>0).length===2;
  const faces=(flat?[]:[[0,1,2],[0,1,3],[0,2,3],[1,2,3]]).map(ids=>ids.map(i=>points[i]));
  const edges=flat?[[0,1],[1,3],[3,2],[2,0]]:[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  if(!edges.some(([i,j])=>pair.includes(i)&&pair.includes(j)))edges.push(pair);
  const segments=edges.map(([i,j])=>[points[i],points[j]]);
  let body='<g class="scientific-plot code-geometry">';
  for(const end of axes){
    body+=line(origin,end,'class="axis-spine"');segments.push([origin,end]);
    const dx=end[0]-origin[0],dy=end[1]-origin[1],l=Math.hypot(dx,dy);
    body+=line([end[0]-6*dx/l+2.5*dy/l,end[1]-6*dy/l-2.5*dx/l],end,'class="axis-spine"')+line([end[0]-6*dx/l-2.5*dy/l,end[1]-6*dy/l+2.5*dx/l],end,'class="axis-spine"');
  }
  for(const selectedEdge of [false,true])for(const [i,j]of edges){
    if((pair.includes(i)&&pair.includes(j))!==selectedEdge)continue;
    for(const part of hiddenLineSegments(points[i],points[j],faces))body+=line(lerp(points[i],points[j],part.start),lerp(points[i],points[j],part.end),`fill="none" stroke="${selectedEdge?'#000000':'#b8b8b8'}" stroke-width="${selectedEdge?2:1}" ${part.hidden?'stroke-dasharray="5 4"':''} data-visibility="${part.hidden?'hidden':'visible'}"`);
  }
  body+=`<circle cx="${origin[0]}" cy="${origin[1]}" r="2" fill="#000000"/>`;
  points.forEach((p,i)=>{if(pair.includes(i))body+=`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="9" fill="white" stroke="#000000"/>`;body+=symbol(p,conditions[i],5,'stroke="white" stroke-width="1"');});
  const names=[...axisNames.map(n=>n+' neuron'),...conditions.map(q=>q.name)],anchors=[...axes,...points];
  const labels=placeLabels(anchors,names,{x:5,y:12,w:width-10,h:height-30},segments);
  body+=drawLabels(anchors,names,labels);
  return {body:body+'</g>',height};
}
function barycentric(p,t){
  const [a,b,c]=t,d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(d)<1e-10)return null;
  const u=((b[1]-c[1])*(p[0]-c[0])+(c[0]-b[0])*(p[1]-c[1]))/d;
  const v=((c[1]-a[1])*(p[0]-c[0])+(a[0]-c[0])*(p[1]-c[1]))/d;
  return [u,v,1-u-v];
}
// Clip the projected segment against each face, then compare interpolated depths.
// Larger depth is nearer the viewer. Coplanar/incident faces do not hide an edge.
export function hiddenLineSegments(a,b,faces){
  const intervals=[];
  for(const face of faces){
    const wa=barycentric(a,face),wb=barycentric(b,face);if(!wa||!wb)continue;
    let lo=0,hi=1;
    const clip=(v0,v1,threshold)=>{
      const slope=v1-v0;
      if(Math.abs(slope)<1e-12)return v0>=threshold;
      const t=(threshold-v0)/slope;
      if(slope>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
      return hi>lo;
    };
    if(!wa.every((v,i)=>clip(v,wb[i],-1e-9)))continue;
    const da=dot(wa,face.map(p=>p[2]))-a[2],db=dot(wb,face.map(p=>p[2]))-b[2];
    if(clip(da,db,1e-7)&&hi-lo>1e-8)intervals.push([Math.max(0,lo),Math.min(1,hi)]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const [lo,hi] of intervals){const last=merged.at(-1);if(last&&lo<=last[1]+1e-8)last[1]=Math.max(last[1],hi);else merged.push([lo,hi]);}
  const result=[];let t=0;
  for(const [lo,hi] of merged){if(lo>t+1e-8)result.push({start:t,end:lo,hidden:false});result.push({start:lo,end:hi,hidden:true});t=hi;}
  if(t<1-1e-8)result.push({start:t,end:1,hidden:false});return result;
}
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
function segmentHitsRect(a,b,r){
  let lo=0,hi=1;
  for(let k=0;k<2;k++){
    const min=k?r.y:r.x,max=min+(k?r.h:r.w),d=b[k]-a[k];
    if(Math.abs(d)<1e-9){if(a[k]<min||a[k]>max)return false;}
    else{const t0=(min-a[k])/d,t1=(max-a[k])/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)return false;}
  }return true;
}
export function placeLabels(points,names,bounds,segments=[],reserved=[]){
  const placed=[],boxes=[...reserved];
  for(let i=0;i<points.length;i++){
    const lines=names[i].split('\n'),p=points[i],w=Math.max(...lines.map(s=>s.length))*6.3+8,h=lines.length*15+4,candidates=[];
    for(const radius of [16,25,38,54,72])for(const [dx,dy] of [[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]]){
      let x=p[0]+dx*radius+(dx<0?-w:dx===0?-w/2:0),y=p[1]+dy*radius+(dy<0?-h:dy===0?-h/2:0);
      x=Math.max(bounds.x,Math.min(bounds.x+bounds.w-w,x));y=Math.max(bounds.y,Math.min(bounds.y+bounds.h-h,y));
      const r={x,y,w,h};let score=radius*.25;
      for(const box of boxes)score+=overlap(r,box)*50;
      for(const q of points)score+=overlap(r,{x:q[0]-10,y:q[1]-10,w:20,h:20})*50;
      for(const [a,b]of segments)if(segmentHitsRect(a,b,r))score+=180;
      candidates.push({...r,score});
    }
    candidates.sort((a,b)=>a.score-b.score);const best=candidates[0];boxes.push(best);placed.push(best);
  }return placed;
}
function drawLabels(points,names,boxes){
  return boxes.map((b,i)=>{
    const p=points[i],end=[Math.max(b.x,Math.min(b.x+b.w,p[0])),Math.max(b.y,Math.min(b.y+b.h,p[1]))];
    const leader=Math.hypot(end[0]-p[0],end[1]-p[1])>28?line(p,end,'class="label-leader"'):'';
    return leader+names[i].split('\n').map((s,j)=>txt(b.x+4,b.y+14+j*15,s,'class="condition-label"')).join('');
  }).join('');
}

export function planeFigure(coords,conditions,selected,width,{mixed=false}={}){
  const margin={left:65,right:23,top:26,bottom:62},side=width-margin.left-margin.right,height=side+margin.top+margin.bottom;
  const x=v=>margin.left+(v+1.8)/3.6*side,y=v=>margin.top+(1.8-v)/3.6*side;
  const points=coords.map(p=>[x(p[0]),y(p[1])]),order=[0,1,3,2,0],segments=order.slice(1).map((i,j)=>[points[order[j]],points[i]]);
  const axes=[[[x(-1.8),y(0)],[x(1.8),y(0)]],[[x(0),y(-1.8)],[x(0),y(1.8)]]],reserved=[];
  const reference=order.map(i=>[x(conditions[i].s),y(conditions[i].c)]);
  const obstacles=[...segments,...axes,...(mixed?reference.slice(1).map((p,i)=>[reference[i],p]):[])];
  let body=`<g class="scientific-plot">`;
  for(const [start,end] of axes){
    body+=line(start,end,'class="axis-spine"');
    const dx=end[0]-start[0],dy=end[1]-start[1],length=Math.hypot(dx,dy),ux=dx/length,uy=dy/length;
    body+=`<path d="M${f(end[0]-7*ux+3*uy)},${f(end[1]-7*uy-3*ux)}L${f(end[0])},${f(end[1])}L${f(end[0]-7*ux-3*uy)},${f(end[1]-7*uy+3*ux)}" class="axis-spine"/>`;
  }
  let ticks='';
  const tickBox=(px,py,vertical)=>{
    const candidates=[];
    for(const dx of vertical?[-16,16,-28,28,-40,40]:[16,-16,28,-28,40,-40])for(const dy of vertical?[-16,16,-28,28,-40,40]:[16,-16,28,-28,40,-40]){
      const b={x:px+dx-9,y:py+dy-8,w:18,h:16},padded={x:b.x-3,y:b.y-3,w:b.w+6,h:b.h+6};
      const blocked=obstacles.some(([a,c])=>segmentHitsRect(a,c,padded))||points.some(p=>overlap(padded,{x:p[0]-10,y:p[1]-10,w:20,h:20})>0)||reserved.some(r=>overlap(padded,r)>0);
      candidates.push({...b,score:(blocked?10000:0)+Math.hypot(dx,dy)});
    }
    candidates.sort((a,b)=>a.score-b.score);return candidates[0];
  };
  for(const v of [-1,1]){
    body+=line([x(v),y(0)-3],[x(v),y(0)+3],'class="axis-spine"')+line([x(0)-3,y(v)],[x(0)+3,y(v)],'class="axis-spine"');
    const xb=tickBox(x(v),y(0),false);reserved.push(xb);
    const yb=tickBox(x(0),y(v),true);reserved.push(yb);
    ticks+=txt(xb.x+9,xb.y+12,v,'class="tick-label coordinate-tick" text-anchor="middle"')+txt(yb.x+9,yb.y+12,v,'class="tick-label coordinate-tick" text-anchor="middle"');
  }
  reserved.push({x:x(0)-21,y:y(0)+7,w:16,h:16});
  ticks+=txt(x(0)-13,y(0)+19,'0','class="tick-label coordinate-tick" text-anchor="middle"');
  const prime=mixed?'′':'';
  body+=txt(margin.left+side/2,height-13,`Neuron 1 response z${prime}₁ (a.u.)`,'class="axis-title" text-anchor="middle"');
  body+=txt(16,margin.top+side/2,`Neuron 2 response z${prime}₂ (a.u.)`,`class="axis-title" text-anchor="middle" transform="rotate(-90 16 ${margin.top+side/2})"`);
  if(mixed)body+=`<polyline points="${poly(order.map(i=>[x(conditions[i].s),y(conditions[i].c)]))}" class="reference-shape"/>`;
  body+=`<polyline points="${poly(order.map(i=>points[i]))}" class="data-edge"/>`;
  points.forEach((p,i)=>{if(i===selected)body+=`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="8.5" class="selection-ring"/>`;body+=symbol(p,conditions[i],4.5,'stroke="white" stroke-width="1"');});
  const labels=placeLabels(points,conditions.map(q=>q.name),{x:margin.left+3,y:8,w:side-6,h:side+12},obstacles,reserved);
  body+=ticks+drawLabels(points,conditions.map(q=>q.name),labels)+'</g>';
  return {body,height,labels};
}

export function decisionPlane(weights,limits=[1.5,1.5,2.1]){
  const normal=weights.slice(0,3),length=Math.hypot(...normal);
  if(length<1e-9)return [];
  const vertices=Array.from({length:8},(_,i)=>limits.map((v,j)=>(i&(1<<j))?v:-v)),points=[];
  const add=p=>{if(!points.some(q=>Math.hypot(...p.map((v,i)=>v-q[i]))<1e-8))points.push(p);};
  vertices.forEach((p,i)=>{for(let axis=0;axis<3;axis++){const j=i^(1<<axis);if(j<i)continue;const q=vertices[j],hp=dot(normal,p)+weights[3],hq=dot(normal,q)+weights[3];if(Math.abs(hp)<1e-9)add(p);if(Math.abs(hq)<1e-9)add(q);if(hp*hq<0)add(lerp(p,q,hp/(hp-hq)));}});
  if(points.length<3)return [];
  const center=[0,1,2].map(i=>points.reduce((s,p)=>s+p[i],0)/points.length),n=normal.map(v=>v/length);
  const ref=Math.abs(n[0])<.8?[1,0,0]:[0,1,0],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const raw=cross(n,ref),u=raw.map(v=>v/Math.hypot(...raw)),v=cross(n,u);
  return points.sort((a,b)=>{const da=a.map((x,i)=>x-center[i]),db=b.map((x,i)=>x-center[i]);return Math.atan2(dot(da,v),dot(da,u))-Math.atan2(dot(db,v),dot(db,u));});
}

export function populationFigure(coords,conditions,width,azimuth=25,{decision=null,visibleIds=null}={}){
  const height=decision?Math.min(width+34,540):width+34,scale=Math.min((width-108)/4.8,(height-120)/5.7),cx=width/2,cy=height*.45;
  const project=v=>{const p=projectOrthographic(v,azimuth);return [cx+p[0]*scale,cy+p[1]*scale,p[2]];};
  const points=coords.map(project),flat=coords.every(p=>Math.abs(p[2])<1e-10);
  const faceIds=flat?[]:[[0,1,2],[0,1,3],[0,2,3],[1,2,3]],faces=faceIds.map(ids=>ids.map(i=>points[i]));
  const visible=visibleIds??conditions.map((_,i)=>i);
  const edges=(flat?[[0,1],[1,3],[3,2],[2,0]]:[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]).filter(([i,j])=>visible.includes(i)&&visible.includes(j));
  let body='<g class="scientific-plot">';const reserved=[],segments=[];
  body+=txt(12,18,'Centered response (a.u.)','class="figure-unit"');
  // Put horizontal axes on the front base edges and the vertical axis at the left.
  const a=azimuth*Math.PI/180,base=[Math.cos(a)>=0?-1.65:1.65,Math.sin(a)>=0?1.65:-1.65,-2.2];
  for(let axis=0;axis<3;axis++){
    const axisBase=[...base];
    if(axis===0)axisBase[1]=Math.cos(a)>=0?1.65:-1.65;
    if(axis===1)axisBase[0]=Math.sin(a)>=0?1.65:-1.65;
    const start=[...axisBase],end=[...axisBase];start[axis]=axis===2?-2.2:-1.65;end[axis]=axis===2?2.2:1.65;
    const p=project(start),q=project(end);body+=line(p,q,'class="axis-spine spatial-axis"');segments.push([p,q]);
    const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);let nx=-dy/len,ny=dx/len;
    if(axis===2){nx=-1;ny=0;}else if(ny<0){nx=-nx;ny=-ny;}
    for(const tick of axis===2?[-2,0,2]:[-1,0,1]){const v=[...axisBase];v[axis]=tick;const t=project(v),tip=[t[0]+nx*4,t[1]+ny*4];body+=line(t,tip,'class="axis-spine"')+txt(t[0]+nx*12,t[1]+ny*12+4,tick,'class="tick-label spatial-tick" text-anchor="middle"');reserved.push({x:t[0]+nx*12-6,y:t[1]+ny*12-8,w:12,h:16});}
    const mid=[(p[0]+q[0])/2+nx*32,(p[1]+q[1])/2+ny*32];let angle=Math.atan2(dy,dx)*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
    body+=txt(mid[0],mid[1],`Neuron ${axis+1} (z${'₁₂₃'[axis]})`,`class="axis-title spatial-title" text-anchor="middle" transform="rotate(${angle} ${mid[0]} ${mid[1]})"`);
    reserved.push({x:mid[0]-38,y:mid[1]-12,w:76,h:18});
  }
  faces.sort((a,b)=>a.reduce((s,p)=>s+p[2],0)-b.reduce((s,p)=>s+p[2],0));
  const plane=decision?decisionPlane(decision.weights):[],projectedPlane=plane.map(project);
  let occluders=faces;
  if(decision){
    occluders=projectedPlane.slice(2).map((p,i)=>[projectedPlane[0],projectedPlane[i+1],p]);
    if(plane.length){
      body+=`<polygon points="${poly(projectedPlane)}" class="decision-plane"/>`;
      projectedPlane.forEach((p,i)=>segments.push([p,projectedPlane[(i+1)%plane.length]]));
      const center=[0,1,2].map(i=>plane.reduce((s,p)=>s+p[i],0)/plane.length),n=decision.weights.slice(0,3),length=Math.hypot(...n),start=project(center);
      const sidePoints=[1,-1].map(sign=>project(center.map((v,i)=>v+sign*.8*n[i]/length)));
      for(const end of sidePoints){
        body+=line(start,end,'class="decision-normal"');segments.push([start,end]);
        const dx=end[0]-start[0],dy=end[1]-start[1],len=Math.hypot(dx,dy);
        if(len>1)body+=line([end[0]-6*dx/len+3*dy/len,end[1]-6*dy/len-3*dx/len],end,'class="decision-normal"')+line([end[0]-6*dx/len-3*dy/len,end[1]-6*dy/len+3*dx/len],end,'class="decision-normal"');
      }
      const sideNames=['Go side','No-go side'],sideBoxes=placeLabels(sidePoints,sideNames,{x:10,y:32,w:width-20,h:height-100},[...segments,...edges.map(([i,j])=>[points[i],points[j]])],[...reserved,...points.map(p=>({x:p[0]-36,y:p[1]-25,w:72,h:50}))]);
      body+=drawLabels(sidePoints,sideNames,sideBoxes);reserved.push(...sideBoxes);
    }
  }else for(const face of faces)body+=`<polygon points="${poly(face)}" class="hull-face"/>`;
  const pieces=[];
  for(const [i,j]of edges){const p=points[i],q=points[j];segments.push([p,q]);for(const segment of hiddenLineSegments(p,q,occluders))pieces.push({a:lerp(p,q,segment.start),b:lerp(p,q,segment.end),hidden:segment.hidden,edge:`${i}-${j}`});}
  for(const hidden of [true,false])for(const part of pieces.filter(p=>p.hidden===hidden))body+=line(part.a,part.b,`class="${hidden?'hidden-edge':'data-edge'}" data-edge="${part.edge}" data-visibility="${hidden?'hidden':'visible'}"`);
  visible.map(i=>({p:points[i],i})).sort((a,b)=>a.p[2]-b.p[2]).forEach(({p,i})=>{body+=`<g data-condition="${i}">`+symbol(p,conditions[i],5,'stroke="white" stroke-width="1.2"')+'</g>';});
  const names=visible.map(i=>conditions[i].name+(decision?`\n${decision.targets[i]>0?'Go':'No-go'}`:'')),visiblePoints=visible.map(i=>points[i]);
  const labels=placeLabels(visiblePoints,names,{x:10,y:32,w:width-20,h:height-99},segments,reserved);
  body+=drawLabels(visiblePoints,names,labels);
  if(decision){
    if(plane.length)body+=`<rect x="${width/2-87}" y="${height-29}" width="22" height="13" class="decision-plane"/>`+txt(width/2-56,height-18,'Decision plane · h = 0','class="legend-label"');
  }else{
    body+=line([width/2-110,height-20],[width/2-86,height-20],'class="data-edge"')+txt(width/2-79,height-16,'Visible','class="legend-label"');
    body+=line([width/2+7,height-20],[width/2+31,height-20],'class="hidden-edge"')+txt(width/2+38,height-16,'Occluded','class="legend-label"');
  }
  body+='</g>';return {body,height,labels,pieces,points,plane};
}
