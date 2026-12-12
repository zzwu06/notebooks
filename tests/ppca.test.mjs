import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  covariance2, excessNll2, fitPPCA2, latentPosterior, predictObservation, simulateRepeats,
  predictSecondNeuron, shuffleSecondNeuron,
} from '../src/ppca-model.js';

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' differs from ' + expected);
}

test('each notebook equation is pre-rendered in display mode with accessible MathML', () => {
  const source = readFileSync(new URL('../src/probabilistic-pca.html', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../dist/probabilistic-pca.html', import.meta.url), 'utf8');
  assert.match(html, /<h1>Probabilistic PCA<\/h1>/);
  const blocks = [...html.matchAll(/<div class="ppca-equation">([\s\S]*?)<\/div>/g)];
  assert.equal(blocks.length, [...source.matchAll(/<div class="ppca-equation">/g)].length);
  for (const [, block] of blocks) {
    assert.match(block, /<span class="katex-display">/);
    assert.match(block, /<math\b[^>]*display="block"/);
  }
  assert.equal(
    [...html.matchAll(/encoding="application\/x-tex"/g)].length,
    [...source.matchAll(/\\\(|\\\[/g)].length + [...source.matchAll(/\\\[([\s\S]*?)\\\]/g)].filter(
      ([, tex]) => tex.includes('\\allowbreak'),
    ).length,
  );
  assert.doesNotMatch(html, /katex-error|\\\(|\\\[/);
});

test('two symbolic derivations precede the only application', () => {
  const html = readFileSync(new URL('../dist/probabilistic-pca.html', import.meta.url), 'utf8');
  const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)].map(m=>m.slice(1)), [
    ['parameter-estimation','Parameter estimation'], ['latent-variable-inference','Inference'],
    ['recordings','Applying PPCA to neural recordings'], ['references','References']
  ]);
  const [math, end] = html.split('<section id="recordings">');
  assert.doesNotMatch(math, /<details|<table|<figure|<button|<input|grating|six trials|two neurons|simulated/i);
  assert.ok(math.indexOf('<section id="parameter-estimation">') < math.indexOf('<section id="latent-variable-inference">'));
  assert.equal((math.match(/<h3\b/g)||[]).length,12);
  assert.match(end,/100 neurons/);
  assert.match(end,/99 neurons/);
  assert.doesNotMatch(end,/baseline|shuffle|validat|test set|prediction error/i);
  for(const [,target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+target+'"'),target);
});

test('the trace and posterior identities hold on a known covariance', () => {
  const workedTrials=[[2,1],[-2,-1],[1,2],[-1,-2],[1,-1],[-1,1]];
  const S=covariance2(workedTrials);
  assert.deepEqual(S,{mean:[0,0],xx:2,xy:1,yy:2});
  const fit=fitPPCA2(S);
  for(let deg=0;deg<=90;deg++){
    const theta=deg*Math.PI/180;
    near(2+2*excessNll2(S,fit,fit.angle+theta),2+4/3*Math.sin(theta)**2);
  }
  const w=[Math.cos(fit.angle),Math.sin(fit.angle)].map(v=>v*Math.sqrt(fit.signal));
  for(const trial of [[3,1],[2,2],[2,-2]]){
    const p=latentPosterior(trial,w,fit.variance);
    near(p.mean,(trial[0]+trial[1])/3);
    near(p.variance,1/3);
  }
});

test('test trials are independent of fitting and shuffling changes only the pairing', () => {
  const training = simulateRepeats(96, 1);
  const testSet = simulateRepeats(96, 1, 38218);
  const shuffled = shuffleSecondNeuron(testSet);
  assert.notDeepEqual(testSet, training);
  assert.deepEqual(testSet.map(t => t[0]), shuffled.map(t => t[0]));
  assert.deepEqual(testSet.map(t => t[1]).sort(), shuffled.map(t => t[1]).sort());
  const paired = predictSecondNeuron(training, testSet);
  const control = predictSecondNeuron(training, shuffled);
  for (const [x] of testSet) near(paired.predict(x), control.predict(x));
  near(paired.baselineError, control.baselineError);
  assert.ok(paired.modelError < paired.baselineError);
  assert.ok(control.modelError > control.baselineError);
  const equal = predictSecondNeuron([[2, 1], [-2, -1], [0, Math.sqrt(3)], [0, -Math.sqrt(3)]], testSet);
  near(equal.predict(3), 1.5);
});

test('closed-form PPCA recovers the dominant axis, private variance, and signal variance', () => {
  const sample = {xx: 2, xy: 1, yy: 2};
  const fit = fitPPCA2(sample);
  near(fit.angle, Math.PI / 4);
  near(fit.variance, 1);
  near(fit.signal, 2);
  near(excessNll2(sample, fit, fit.angle), 0);
  near(excessNll2(sample, fit, fit.angle + Math.PI), 0);
  near(excessNll2(sample, fit, fit.angle + Math.PI / 2), 2 / 3);
});

test('sample covariance centers each neuron separately and uses divisor N', () => {
  const sample = covariance2([[1, 3], [3, 1], [2, 2]]);
  assert.deepEqual(sample.mean, [2, 2]);
  near(sample.xx, 2 / 3);
  near(sample.xy, -2 / 3);
  near(sample.yy, 2 / 3);
});

test('the fitted direction minimizes the likelihood objective with fixed covariance eigenvalues', () => {
  const samples = simulateRepeats(96, 1);
  assert.deepEqual(samples, simulateRepeats(96, 1));
  const sample = covariance2(samples);
  const fit = fitPPCA2(sample);
  near(excessNll2(sample, fit, fit.angle), 0);
  for (let i = 0; i <= 180; i++) {
    assert.ok(excessNll2(sample, fit, i * Math.PI / 180) >= -1e-10);
  }
});

test('scalar inference and prediction agree with the closed form', () => {
  const both = latentPosterior([3, 1], [1, 1], 1);
  near(both.mean, 4 / 3);
  near(both.variance, 1 / 3);
  const one = latentPosterior([3, null], [1, 1], 1);
  assert.deepEqual(one, {mean: 1.5, variance: 0.5, likelihoodMean: 3});
  assert.deepEqual(predictObservation(one, 1, 1), {mean: 1.5, variance: 1.5});
  assert.deepEqual(latentPosterior([null, null], [1, 1], 1),
    {mean: 0, variance: 1, likelihoodMean: undefined});
});

test('larger noise pulls the estimate toward zero and increases posterior uncertainty', () => {
  const clean = latentPosterior([3, 1], [1, 1], 0.1);
  const noisy = latentPosterior([3, 1], [1, 1], 4);
  assert.ok(clean.mean > noisy.mean);
  assert.ok(clean.variance < noisy.variance);
});
