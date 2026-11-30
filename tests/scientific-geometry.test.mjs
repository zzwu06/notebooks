import test from 'node:test';
import assert from 'node:assert/strict';
import {projectNeuronResponse,hiddenLineSegments,projectOrthographic,planeFigure,populationFigure,decisionPlane} from '../src/scientific-geometry.js';
import {conditions,features,mixInputs} from '../src/mixed-model.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('decision plane intersects the response volume at h = 0 and handles degenerate weights',()=>{
  for(const w of [[1,0,0,0],[0,0,-2,0],[1,2,-3,.7],[1,0,0,-1.5]]){
    const polygon=decisionPlane(w);assert.ok(polygon.length>=3);
    for(const p of polygon){near(p.reduce((s,v,i)=>s+v*w[i],w[3]),0);p.forEach((v,i)=>assert.ok(Math.abs(v)<=[1.5,1.5,2.1][i]+1e-8));}
  }
  assert.deepEqual(decisionPlane([0,0,0,0]),[]);
  assert.deepEqual(decisionPlane([0,0,0,1]),[]);
  assert.deepEqual(decisionPlane([1,0,0,5]),[]);
  const figure=populationFigure(conditions.map(q=>features(q.s,q.c,1)),conditions,680,-35,{decision:{weights:[0,0,-1,0],targets:[-1,1,1,-1]}});
  assert.equal(figure.plane.length,4);assert.ok(figure.pieces.some(p=>p.hidden));
  assert.ok(!/NaN|Infinity/.test(figure.body));
});
test('hidden-line clipping dashes only the part behind a projected face',()=>{
  const face=[[-1,-1,1],[1,-1,1],[0,1,1]];
  const parts=hiddenLineSegments([-2,0,0],[2,0,0],[face]);
  assert.deepEqual(parts.map(p=>p.hidden),[false,true,false]);
  near(parts[1].start,.375);near(parts[1].end,.625);
  assert.deepEqual(hiddenLineSegments([-2,0,2],[2,0,2],[face]),[{start:0,end:1,hidden:false}]);
  assert.deepEqual(hiddenLineSegments(face[0],face[1],[face]),[{start:0,end:1,hidden:false}]);
});
test('occlusion changes with viewpoint and collapses cleanly to a planar square',()=>{
  const coords=conditions.map(q=>features(q.s,q.c,1));
  const a=populationFigure(coords,conditions,430,25),b=populationFigure(coords,conditions,430,205);
  const hidden=f=>[...new Set(f.pieces.filter(p=>p.hidden).map(p=>p.edge))].sort();
  assert.ok(hidden(a).length>0);assert.notDeepEqual(hidden(a),hidden(b));
  const flat=populationFigure(conditions.map(q=>features(q.s,q.c,0)),conditions,430,25);
  assert.equal(flat.pieces.length,4);assert.ok(flat.pieces.every(p=>!p.hidden));
  for(const angle of [-180,-90,0,90,180])for(const alpha of [.05,1,2]){
    const f=populationFigure(conditions.map(q=>features(q.s,q.c,alpha)),conditions,330,angle);
    assert.ok(!/NaN|Infinity/.test(f.body));
    for(const edge of new Set(f.pieces.map(p=>p.edge))){const parts=f.pieces.filter(p=>p.edge===edge);near(parts[0].a[0],f.points[Number(edge[0])][0]);}
  }
});
test('orthographic depth and screen coordinates preserve the three-dimensional norm',()=>{
  for(const angle of [-180,-25,0,25,90]){
    const p=projectOrthographic([1,-.5,2],angle);near(p.reduce((s,v)=>s+v*v,0),5.25);
  }
});
test('2D labels stay inside the plot and clear of each other throughout mixing',()=>{
  for(const width of [330,381,450])for(let angle=0;angle<=45;angle++){
    const figure=planeFigure(conditions.map(q=>mixInputs(q.s,q.c,angle)),conditions,1,width,{mixed:true});
    for(const box of figure.labels){assert.ok(box.x>=65);assert.ok(box.x+box.w<=width-23);assert.ok(box.y>=0&&box.y+box.h<figure.height-40);}
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
      const a=figure.labels[i],b=figure.labels[j];
      assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    }
  }
});

test('four-neuron schematic places responses by adding their axis contributions',()=>{
  for(const angle of [-180,-90,0,40,90,180])for(const r of [[0,Math.SQRT1_2,Math.SQRT1_2,0],[1,0,0,0],[0,0,1,1]]){
    const sum=[0,0,0];
    r.forEach((v,i)=>{const axis=[0,0,0,0];axis[i]=v;projectNeuronResponse(axis,angle).forEach((p,j)=>sum[j]+=p);});
    projectNeuronResponse(r,angle).forEach((v,i)=>near(v,sum[i]));
  }
});
