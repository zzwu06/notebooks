// Small, deterministic teaching models. Response coordinates are mean-centered
// unless a firing-rate baseline is explicitly included.
export const conditions = [
  {s:-1,c:-1,name:'Blue · A',color:'#39688c'},
  {s:1,c:-1,name:'Red · A',color:'#a33d39'},
  {s:-1,c:1,name:'Blue · B',color:'#39688c'},
  {s:1,c:1,name:'Red · B',color:'#a33d39'}
];
export const dot = (a,b) => a.reduce((v,x,i)=>v+x*b[i],0);
export const norm = a => Math.sqrt(dot(a,a));
export const rate = (s,c,a,d,g,b=20) => b+a*s+d*c+g*s*c;
export function features(s,c,alpha=1,normalized=false) {
  const scale = normalized ? Math.sqrt(2+alpha*alpha) : 1;
  return [s/scale,c/scale,alpha*s*c/scale];
}
export function mixInputs(s,c,angle) {
  const theta=angle*Math.PI/180,co=Math.cos(theta),si=Math.sin(theta);
  return [co*s+si*c,-si*s+co*c];
}
function solve(A,b) {
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let k=0;k<n;k++) {
    let p=k; for(let j=k+1;j<n;j++) if(Math.abs(M[j][k])>Math.abs(M[p][k])) p=j;
    [M[p],M[k]]=[M[k],M[p]];
    if(Math.abs(M[k][k])<1e-13) throw new Error('Singular system');
    const div=M[k][k]; for(let j=k;j<=n;j++) M[k][j]/=div;
    for(let i=0;i<n;i++) if(i!==k) {const m=M[i][k];for(let j=k;j<=n;j++) M[i][j]-=m*M[k][j];}
  }
  return M.map(r=>r[n]);
}
export function ridge(X,y,lambda=.05) {
  const n=X[0].length;
  const A=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>X.reduce((v,r)=>v+r[i]*r[j],0)+(i===j?lambda:0)));
  const b=Array.from({length:n},(_,i)=>X.reduce((v,r,k)=>v+r[i]*y[k],0));
  return solve(A,b);
}
export const target = (q,task) => task==='color'?q.s:task==='context'?q.c:-q.s*q.c;
// Fit color labels on A only with the minimum-norm exact linear readout.
// Test B with the same weights. A second readout handles the combination rule.
export function generalization(alpha=0){
  const coords=conditions.map(q=>features(q.s,q.c,alpha)),denominator=1+alpha*alpha;
  const colorWeights=[1/denominator,0,-alpha/denominator,0],combinationWeights=[0,0,-1,0];
  const colorScores=coords.map(p=>dot([...p,1],colorWeights));
  const combinationScores=coords.map(p=>dot([...p,1],combinationWeights));
  return {coords,colorWeights,combinationWeights,colorScores,combinationScores};
}
// Four-unit categorical codes, with a squared-response budget of one when matched.
// These are positive model responses, not the centered coordinates used earlier.
export function reliabilityCodes(matched=true) {
  const amplitude=matched?1/Math.sqrt(2):1;
  return {
    separate:conditions.map(q=>[q.s<0,q.s>0,q.c<0,q.c>0].map(v=>Number(v)*amplitude)),
    conjunction:conditions.map((_,i)=>conditions.map((__,j)=>Number(i===j)))
  };
}
export const responseDistance=(a,b)=>norm(a.map((v,i)=>v-b[i]));
export function rng(seed=19) {return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296;};}
export function gaussian(random) {return Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());}
