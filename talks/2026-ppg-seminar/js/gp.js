/* Tiny exact-GP toolkit for the live 1-D demonstrations (RBF kernel, Cholesky, posterior sampling). */
(function () {
  function rng(seed) { // mulberry32
    return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const k = (a, b, ls, sf2) => sf2 * Math.exp(-0.5 * ((a - b) / ls) ** 2);
  function chol(A) {
    const n = A.length, L = A.map(r => new Float64Array(n));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = A[i][j]; for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
    }
    return L;
  }
  function solveL(L, b) { const n = b.length, x = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let q = 0; q < i; q++) s -= L[i][q] * x[q]; x[i] = s / L[i][i]; } return x; }
  function solveLT(L, b) { const n = b.length, x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let q = i + 1; q < n; q++) s -= L[q][i] * x[q]; x[i] = s / L[i][i]; } return x; }

  /* posterior at grid xs given data (X,y); prior mean = mean(y) */
  function posterior(X, y, xs, o = {}) {
    const ls = o.ls ?? 0.12, sf2 = o.sf2 ?? 1, noise = o.noise ?? 1e-4, wantCov = !!o.cov;
    const mu0 = o.mu0 ?? (y.length ? y.reduce((a, b) => a + b, 0) / y.length : 0);
    const n = X.length, m = xs.length;
    if (!n) return { mean: xs.map(() => mu0), sd: xs.map(() => Math.sqrt(sf2)), cov: wantCov ? xs.map(a => xs.map(b => k(a, b, ls, sf2))) : null };
    const K = X.map(a => X.map(b => k(a, b, ls, sf2))); for (let i = 0; i < n; i++) K[i][i] += noise;
    const L = chol(K), alpha = solveLT(L, solveL(L, y.map(v => v - mu0)));
    const Ks = xs.map(a => X.map(b => k(a, b, ls, sf2)));
    const V = Ks.map(r => solveL(L, r));
    const mean = Ks.map(r => mu0 + r.reduce((s, v, i) => s + v * alpha[i], 0));
    const sd = V.map(v => Math.sqrt(Math.max(1e-12, sf2 - v.reduce((s, a) => s + a * a, 0))));
    let cov = null;
    if (wantCov) { cov = []; for (let i = 0; i < m; i++) { cov.push(new Float64Array(m)); for (let j = 0; j <= i; j++) { let s = k(xs[i], xs[j], ls, sf2); const a = V[i], b = V[j]; for (let q = 0; q < n; q++) s -= a[q] * b[q]; cov[i][j] = s; if (j < i) cov[j][i] = s; } } }
    return { mean, sd, cov };
  }
  function sample(post, r) {
    const m = post.mean.length, A = post.cov.map((row, i) => { const c = Array.from(row); c[i] += 1e-6; return c; });
    const L = chol(A), z = Array.from({ length: m }, () => gauss(r));
    return post.mean.map((mu, i) => { let s = mu; for (let q = 0; q <= i; q++) s += L[i][q] * z[q]; return s; });
  }
  function normcdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
  function ei(mean, sd, best) { return mean.map((mu, i) => { const s = sd[i]; if (s < 1e-9) return 0; const z = (mu - best) / s; return (mu - best) * normcdf(z) + s * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); }); }
  window.GP = { rng, gauss, posterior, sample, ei, kern: k };
})();
