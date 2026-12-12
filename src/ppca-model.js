// Units are baseline-centered activity, with one observation per neuron per repeat.
export function simulateRepeats(count, variance, seed = 23493) {
  function uniform() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  function normal() {
    return Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  }
  const deviation = Math.sqrt(variance);
  return Array.from({length: count}, () => {
    const latent = normal();
    return [latent + deviation * normal(), latent + deviation * normal()];
  });
}

// Covariance uses the maximum-likelihood divisor N.
export function covariance2(samples) {
  const count = samples.length;
  const mean = [0, 1].map(i => samples.reduce((sum, sample) => sum + sample[i], 0) / count);
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const [x, y] of samples) {
    const dx = x - mean[0];
    const dy = y - mean[1];
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  return {mean, xx: xx / count, xy: xy / count, yy: yy / count};
}

export function fitPPCA2({xx, xy, yy}) {
  const span = Math.hypot(xx - yy, 2 * xy);
  const angle = (0.5 * Math.atan2(2 * xy, xx - yy) + Math.PI) % Math.PI;
  return {angle, signal: span, variance: (xx + yy - span) / 2};
}

// With the two model eigenvalues fixed, log det C is constant across angles.
export function excessNll2({xx, xy, yy}, fit, angle) {
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  const along = x * x * xx + 2 * x * y * xy + y * y * yy;
  const across = xx + yy - along;
  return (along / (fit.signal + fit.variance) + across / fit.variance - 2) / 2;
}

export function latentPosterior(observations, loading, noiseVariance) {
  let precision = 1;
  let information = 0;
  observations.forEach((value, i) => {
    if (value === null) return;
    precision += loading[i] ** 2 / noiseVariance;
    information += loading[i] * value / noiseVariance;
  });
  return {
    mean: information / precision,
    variance: 1 / precision,
    likelihoodMean: precision > 1 ? information / (precision - 1) : undefined,
  };
}

export function predictObservation(posterior, loading, noiseVariance) {
  return {
    mean: loading * posterior.mean,
    variance: noiseVariance + loading ** 2 * posterior.variance,
  };
}

// Fit once on training trials. On new trials only neuron 1 enters the posterior.
export function predictSecondNeuron(training, trials) {
  const sample = covariance2(training);
  const {signal, angle, variance} = fitPPCA2(sample);
  const w = [Math.cos(angle), Math.sin(angle)].map(v => v * Math.sqrt(signal));
  const [mx, baseline] = sample.mean;
  const predict = x => {
    const state = latentPosterior([x - mx], w, variance);
    return baseline + predictObservation(state, w[1], variance).mean;
  };
  const mse = fn => trials.reduce((s, [x, y]) => s + (fn(x) - y) ** 2, 0) / trials.length;
  return {predict, baseline, modelError: mse(predict), baselineError: mse(() => baseline)};
}

// A reproducible permutation changes only the pairing of the two responses.
export function shuffleSecondNeuron(trials) {
  const second = trials.map(pair => pair[1]);
  let seed = 8241;
  for (let i = second.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = Math.floor((i + 1) * seed / 4294967296);
    [second[i], second[j]] = [second[j], second[i]];
  }
  return trials.map(([x], i) => [x, second[i]]);
}
