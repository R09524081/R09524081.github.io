/* Scene implementations: each scene gets init(slide) once and render(slide, step, {instant, forward}). */
(function () {
  const S = (window.SCENES = window.SCENES || {});
  const { el, LineChart, BarChart } = window.Charts;
  const C = { ours: "#CE2E31", base: "#1F77B4", green: "#2CA02C", gold: "#E69F00", sky: "#56B4E9", pink: "#CC79A7", grey: "#8C8C8C", ink: "#003C68", ink2: "#2E5577", ink3: "#6B7F93", rule: "#DCE3EA", p3: "#9467BD", paper: "#FFFFFF" };
  const SERIES_COLOR = { "Vanilla-BO": C.base, "Iso-BO": C.ours, BEACON: C.ours, "BEACON-SAAS": "#7A1517", MaxVar: C.base, "MaxVar-SAAS": C.sky, "NS-EA": C.green, "NS-DEA": C.pink, Sobol: C.gold, RS: C.grey, EI: C.sky, "UG-BEACON": C.p3, "ARD GP": C.base, "Isotropic GP": C.ours };
  const OURS = new Set(["Iso-BO", "BEACON", "BEACON-SAAS", "UG-BEACON", "Isotropic GP"]);
  const txt = (parent, x, y, s, attrs = {}) => { const t = el("text", Object.assign({ x, y }, attrs), parent); t.textContent = s; return t; };
  const lin = (d0, d1, r0, r1) => v => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  const pathOf = (xs, ys) => xs.map((x, i) => (i ? "L" : "M") + x.toFixed(1) + "," + ys[i].toFixed(1)).join("");
  const animate = (dur, f, done) => { const t0 = performance.now(); const tick = t => { const u = Math.min(1, (t - t0) / dur); f(u); if (u < 1) requestAnimationFrame(tick); else if (done) done(); }; requestAnimationFrame(tick); };
  const setStep = (node, k, until) => { node.classList.add("step"); node.dataset.step = k; if (until) node.dataset.until = until; return node; };


  /* ---------------------------------------------------------------- 1-D BO demo (layout after A. Terenin's talks) */
  S.bo1d = {
    N: 4, X0: [0.08, 0.6, 0.95], MODES: ["exploit", "exploit", "explore", "explore"],
    get steps() { return 3 + this.N; },
    init(s) {
      const svg = s.querySelector("#bo1d-svg"); this.svg = svg; this.slide = s;
      const f = x => Math.sin(10 * x) * 0.55 + 0.9 * Math.exp(-(((x - 0.72) / 0.07) ** 2)) + 0.35 * Math.cos(3 * x) - 0.3 * x;
      const xs = Array.from({ length: 200 }, (_, i) => i / 199), N = this.N, hp = { ls: 0.08, sf2: 0.5 };
      this.frames = []; const X = this.X0.slice();
      for (let it = 0; it <= N; it++) {
        const y = X.map(f); let mean, sd, a, next;
        if (!X.length) { mean = xs.map(() => 0); sd = xs.map(() => Math.sqrt(hp.sf2)); a = xs.map(() => 0); next = 0.5; }
        else { // exploitation: alpha leans on the prediction (mean + 0.5 sd); exploration: alpha = uncertainty (sd)
          const mode = this.MODES[Math.min(it, N - 1)], p = GP.posterior(X, y, xs, hp); mean = p.mean; sd = p.sd;
          a = mode === "exploit" ? mean.map((m, i) => m + 0.5 * sd[i])
            : xs.map(x0 => xs.reduce((t, x1, k) => t + Math.exp(-((x0 - x1) ** 2) / (2 * hp.ls * hp.ls)) * sd[k] * sd[k], 0)); // uncertainty around x
          let j = 0; a.forEach((v, i) => { if (v > a[j]) j = i; }); next = xs[j]; const lo = Math.min(...a), hi = a[j]; a = a.map(v => ((v - lo) / (hi - lo || 1)) ** 16); }
        this.frames.push({ mode: this.MODES[Math.min(it, N - 1)], X: X.slice(), y, up: mean.map((m, i) => m + 2 * sd[i]), lo: mean.map((m, i) => m - 2 * sd[i]), a, next, best: y.length ? Math.max(...y) : null });
        X.push(next);
      }
      this.xs = xs; this.f = f;
      const sx = (this.sx = lin(0, 1, 110, 1000)), sy = (this.sy = lin(-1.7, 2.0, 400, 30)), A0 = 545, sa = (this.sa = v => A0 - 85 * v);
      // static layers
      this.gF = setStep(el("g", {}, svg), 1);
      txt(this.gF, 28, 228, "f(x)", { style: "font-size:40px;font-style:italic" });
      this.band = el("path", { fill: C.base, "fill-opacity": 0.25, stroke: "none" }, this.gF);
      this.eUp = el("path", { fill: "none", stroke: C.base, "stroke-width": 4 }, this.gF);
      this.eLo = el("path", { fill: "none", stroke: C.base, "stroke-width": 4 }, this.gF);
      this.mLine = el("path", { fill: "none", stroke: C.base, "stroke-width": 7, "stroke-dasharray": "2 0", opacity: 0.9 }, this.gF);
      el("path", { d: pathOf(xs.map(sx), xs.map(x => sy(f(x)))), fill: "none", stroke: "#000", "stroke-width": 2.5, "stroke-dasharray": "8 7" }, this.gF);
      txt(this.gF, 555, 595, "x", { "text-anchor": "middle", style: "font-size:40px;font-style:italic" });
      this.gA = setStep(el("g", {}, svg), 2);
      txt(this.gA, 28, A0 - 18, "α(x)", { style: "font-size:40px;font-style:italic" });
      this.aLine = el("path", { fill: "none", stroke: C.base, "stroke-width": 4 }, this.gA);
      // dynamic overlays
      this.hLine = el("line", { x1: 100, x2: 1010, stroke: "#8C8C8C", "stroke-width": 2, "stroke-dasharray": "7 6", opacity: 0 }, svg);
      this.vLine = el("line", { y1: 20, y2: 565, stroke: "#8C8C8C", "stroke-width": 2, "stroke-dasharray": "7 6", opacity: 0 }, svg);
      this.gP = el("g", {}, svg);
      this.mk = el("circle", { r: 10, cy: A0 - 85, stroke: "#fff", "stroke-width": 2.5, opacity: 0 }, svg);
      this.modeTxt = el("text", { y: 22, style: "font-size:28px;font-style:italic", opacity: 0 }, svg);
      this.fitTxt = el("text", { x: 1000, y: 22, "text-anchor": "end", style: `font-size:28px;font-style:italic;fill:${C.base}`, opacity: 0 }, svg);
    },
    paint(up, lo, a) {
      const { sx, sy, sa, xs } = this, X = xs.map(sx);
      this.band.setAttribute("d", pathOf(X, up.map(sy)) + "L" + xs.map((x, i) => i).reverse().map(i => X[i].toFixed(1) + "," + sy(lo[i]).toFixed(1)).join("L") + "Z");
      this.eUp.setAttribute("d", pathOf(X, up.map(sy))); this.eLo.setAttribute("d", pathOf(X, lo.map(sy)));
      this.mLine.setAttribute("d", pathOf(X, up.map((u, i) => sy((u + lo[i]) / 2))));
      this.aLine.setAttribute("d", pathOf(X, a.map(sa)));
    },
    points(fr, fadeLast) {
      this.gP.innerHTML = "";
      const n0 = this.X0.length;
      fr.X.forEach((x, i) => { const c = i < n0 ? el("circle", { cx: this.sx(x), cy: this.sy(fr.y[i]), r: 8.5, fill: "#fff", stroke: "#000", "stroke-width": 2.8 }, this.gP)
          : el("circle", { cx: this.sx(x), cy: this.sy(fr.y[i]), r: 9, fill: C.ours, stroke: "#fff", "stroke-width": 2 }, this.gP);
        if (fadeLast && i === fr.X.length - 1) { c.style.opacity = 0; this.lastPt = c; } });
    },
    setH(fr) { if (fr.best == null) { this.hLine.setAttribute("opacity", 0); return; } const y = this.sy(fr.best); this.hLine.setAttribute("y1", y); this.hLine.setAttribute("y2", y); this.hLine.setAttribute("opacity", 1); },
    setV(x, on, mode) { const X = this.sx(x); this.vLine.setAttribute("x1", X); this.vLine.setAttribute("x2", X); this.vLine.setAttribute("opacity", on ? 1 : 0);
      const t = this.modeTxt; t.setAttribute("opacity", on && mode ? 1 : 0);
      this.mk.setAttribute("cx", X); this.mk.setAttribute("opacity", on && mode ? 1 : 0); if (!mode) return;
      this.mk.setAttribute("fill", mode === "exploit" ? C.ours : C.green);
      t.textContent = mode === "exploit" ? "exploitation: high prediction" : "exploration: high uncertainty";
      t.style.fill = mode === "exploit" ? C.ours : C.green; const right = X > 640;
      t.setAttribute("x", right ? X - 12 : X + 12); t.setAttribute("text-anchor", right ? "end" : "start"); },
    fitLoop(tok) {
      // all three observations at once: prior -> GP conditioned on them, with the lengthscale being fitted (long -> fitted value)
      const xs = this.xs, f = this.f, X = this.X0, y = X.map(f), a0 = this.frames[0].a, sf2 = 0.5, s0 = 2 * Math.sqrt(sf2), LS0 = 0.45, LS1 = 0.08;
      const alive = () => tok === this.tok && this.slide.classList.contains("active");
      const ease = u => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
      const wait = (ms, fn) => setTimeout(() => { if (alive()) fn(); }, ms);
      const post = ls => { const p = GP.posterior(X, y, xs, { ls, sf2 }); return [p.mean.map((m, i) => m + 2 * p.sd[i]), p.mean.map((m, i) => m - 2 * p.sd[i])]; };
      const prior = [xs.map(() => s0), xs.map(() => -s0)], P0 = post(LS0);
      const lab = this.fitTxt, setLab = (t, on) => { lab.textContent = t; lab.setAttribute("opacity", on ? 1 : 0); };
      const round = () => {
        this.points({ X: [], y: [] }, false); this.paint(prior[0], prior[1], a0); setLab("", false);
        wait(800, () => {
          this.points({ X, y }, false); const cs = [...this.gP.children]; cs.forEach(c => (c.style.opacity = 0));
          animate(450, u => { if (alive()) cs.forEach(c => (c.style.opacity = Math.max(0, u))); }, () => {
            if (!alive()) return; setLab("fitting the GP…", true);
            animate(700, u => { if (!alive()) return; const e = ease(Math.max(0, u)); this.paint(prior[0].map((v, i) => v + (P0[0][i] - v) * e), prior[1].map((v, i) => v + (P0[1][i] - v) * e), a0); }, () => {
              if (!alive()) return;
              animate(1800, u => { if (!alive()) return; const e = ease(Math.max(0, u)), ls = Math.exp(Math.log(LS0) + (Math.log(LS1) - Math.log(LS0)) * e), P = post(ls); this.paint(P[0], P[1], a0); }, () => {
                if (!alive()) return; setLab("fitted", true); wait(2200, round);
              });
            });
          });
        });
      };
      round();
    },
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1; const tok = this.tok, N = this.N;
      const i = Math.max(0, Math.min(N, k - 3)), fr = this.frames[i], pv = this.frames[Math.max(0, i - 1)];
      const showV = k >= 3 && k < 3 + N;
      this.fitTxt.setAttribute("opacity", 0);
      if (k === 1) { this.setH({ best: null }); this.setV(0, false); this.fitLoop(tok); return; }
      if (k === 0) { this.paint(fr.up, fr.lo, fr.a); this.points({ X: [], y: [] }, false); this.setH({ best: null }); this.setV(0, false); return; }   // start: no data points, no best-so-far line

      if (o.forward && !o.instant && k >= 4 && k <= 3 + N) {
        const ease = u => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)), mix = (p, q, e) => p.map((v, j) => v + (q[j] - v) * e);
        this.points(fr, true); this.setV(pv.next, true, pv.mode); this.setH(pv);
        animate(500, u => { if (tok === this.tok) this.lastPt.style.opacity = u; }, () => {
          if (tok !== this.tok) return; this.setH(fr); this.mk.setAttribute("opacity", 0);
          animate(1100, u => { if (tok !== this.tok) return; const e = ease(u); this.paint(mix(pv.up, fr.up, e), mix(pv.lo, fr.lo, e), mix(pv.a, fr.a, e)); }, () => {
            if (tok !== this.tok) return;
            if (i === N) { this.setV(fr.next, false); return; }
            this.setV(pv.next, true, fr.mode);
            animate(700, u => { if (tok === this.tok) this.setV(pv.next + (fr.next - pv.next) * ease(u), true, fr.mode); });
          });
        });
        return;
      }
      this.paint(fr.up, fr.lo, fr.a); this.points(fr, false); this.setH(fr); this.setV(fr.next, showV, fr.mode);
    },
  };


  /* ---------------------------------------------------------------- 2-D lengthscale fields */
  function drawField(cv, l1, l2, seed, noEllipse) {
    const ctx = cv.getContext("2d"), N = 85, M = 400, r = GP.rng(seed);
    const W = Array.from({ length: M }, () => [GP.gauss(r), GP.gauss(r), r() * 2 * Math.PI, GP.gauss(r)]);
    const img = ctx.createImageData(N, N); let vals = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i / (N - 1), y = 1 - j / (N - 1); let s = 0;
      for (const [a, b, c, w] of W) s += w * Math.cos((a * x) / l1 + (b * y) / l2 + c);
      vals.push(s * Math.sqrt(2 / M));
    }
    vals.forEach((v, idx) => {
      const t = Math.max(-1, Math.min(1, v / 1.8));
      const c0 = [251, 250, 246], cp = [213, 94, 0], cn = [0, 114, 178], cc = t > 0 ? cp : cn, u = Math.abs(t);
      img.data[idx * 4] = c0[0] + (cc[0] - c0[0]) * u; img.data[idx * 4 + 1] = c0[1] + (cc[1] - c0[1]) * u; img.data[idx * 4 + 2] = c0[2] + (cc[2] - c0[2]) * u; img.data[idx * 4 + 3] = 255;
    });
    const off = document.createElement("canvas"); off.width = N; off.height = N; off.getContext("2d").putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, cv.width, cv.height);
    ctx.strokeStyle = "#003C68"; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
    if (!noEllipse) { ctx.beginPath(); ctx.ellipse(cv.width / 2, cv.height / 2, l1 * cv.width, l2 * cv.height, 0, 0, 2 * Math.PI); ctx.stroke(); }
    ctx.setLineDash([]); ctx.font = "16px Palatino Linotype"; ctx.fillStyle = "#003C68";
    ctx.fillText("x₁ →", cv.width - 48, cv.height - 10); ctx.save(); ctx.translate(16, 46); ctx.rotate(-Math.PI / 2); ctx.fillText("x₂ →", 0, 0); ctx.restore();
  }
  S.ls2d = {
    steps: 5,
    LS: [0.03, 0.08, 0.2],
    init(s) {
      this.surf(s);
      const svg = s.querySelector("#ls1d-svg"), r = GP.rng(5), M = 300;
      const W = Array.from({ length: M }, () => [GP.gauss(r), r() * 2 * Math.PI, GP.gauss(r)]);
      const f = (x, l) => Math.sqrt(2 / M) * W.reduce((t, [a, c, w]) => t + w * Math.cos((a * x) / l + c), 0);
      const xs = Array.from({ length: 400 }, (_, i) => i / 399), X0 = 190, X1 = 765, sx = lin(0, 1, X0, X1);
      const cols = [C.base, C.base, C.base];   // one colour: only ℓ changes
      this.rows = this.LS.map((l, i) => {
        const g = setStep(el("g", {}, svg), i + 1), y0 = 20 + i * 190, sy = lin(-2.6, 2.6, y0 + 150, y0);
        el("line", { x1: X0, x2: X1, y1: y0 + 75, y2: y0 + 75, stroke: C.rule }, g);
        el("path", { d: pathOf(xs.map(sx), xs.map(x => sy(f(x, l)))), fill: "none", stroke: cols[i], "stroke-width": 3.5 }, g);
        txt(g, 0, y0 + 70, `ℓ = ${l}`, { style: `font-size:44px;fill:${C.ink};font-family:var(--serif)` });
        // scale bar showing the length of ℓ on the x-axis
        const bw = sx(l) - sx(0);
        el("line", { x1: 4, x2: 4 + bw, y1: y0 + 100, y2: y0 + 100, stroke: cols[i], "stroke-width": 6 }, g);
        [4, 4 + bw].forEach(x => el("line", { x1: x, x2: x, y1: y0 + 90, y2: y0 + 110, stroke: cols[i], "stroke-width": 3 }, g));
        txt(g, X1 + 12, y0 + 82, "x", { style: "font-size:34px;font-style:italic;fill:#6B7F93" });
        return g;
      });
      
      txt(setStep(el("g", {}, svg), 3), X0 + (X1 - X0) / 2, 590, "larger ℓ  →  smoother GP", { "text-anchor": "middle", style: `font-size:44px;fill:${C.ink}` });
    },
    surf(s) {
      // 3-D GP sample whose lengthscales can change: small l1 (wiggly along x1) and large l2 (smooth along x2) once fitted
      const cv = s.querySelector("#ls-3d"), ctx = cv.getContext("2d"), N = 50, M = 260, r = GP.rng(7);
      const W = Array.from({ length: M }, () => [GP.gauss(r), GP.gauss(r), r() * 2 * Math.PI, GP.gauss(r)]);
      const fv = (a, b, l1, l2) => { let t = 0; for (const [p, q, c, w] of W) t += w * Math.cos((p * a) / l1 + (q * b) / l2 + c); return Math.sqrt(2 / M) * t; };
      this.LF = [0.065, 0.7]; this.L0 = [0.3, 0.3];
      let Z = [], mx = 1, cur = [], ver = 0;
      // surface = GP sample with lengthscales (l1, l2), conditioned on the observations with weight w (w = 1: passes through the data)
      const kern = (a, b, c, d, l1, l2) => Math.exp(-0.5 * (((a - c) / l1) ** 2 + ((b - d) / l2) ** 2));
      const solve = (A, y) => { const n = y.length, M = A.map((r, i) => [...r, y[i]]);
        for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]];
          for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
        return M.map((r, i) => r[n] / r[i]); };
      let corr = () => 0;
      this.setL = (l1, l2, w = 0) => { if (cur[0] === l1 && cur[1] === l2 && cur[2] === w && cur[3] === ver) return; cur = [l1, l2, w, ver]; Z = []; mx = 0;
        for (let i = 0; i < N; i++) { Z.push([]); for (let j = 0; j < N; j++) { const v = fv(i / (N - 1), j / (N - 1), l1, l2); Z[i].push(v); mx = Math.max(mx, Math.abs(v)); } }
        Z.forEach(row => row.forEach((v, j) => (row[j] = v / mx)));
        corr = () => 0;
        if (w > 0 && this.obs) { const O = this.obs, K = O.map(p => O.map(q => kern(p[0], p[1], q[0], q[1], l1, l2) + (p === q ? 1e-3 : 0)));
          const al = solve(K, O.map(([a, b, z]) => z - fv(a, b, l1, l2) / mx));
          corr = (a, b) => w * O.reduce((t, p, m) => t + kern(a, b, p[0], p[1], l1, l2) * al[m], 0);
          for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) Z[i][j] += corr(i / (N - 1), j / (N - 1)); }
        this.cur = cur; };
      this.zAt = (a, b) => fv(a, b, cur[0], cur[1]) / mx + corr(a, b);
      // observations of the (fitted) function
      this.setL(...this.LF); const mxF = mx, r2 = GP.rng(19);
      // a fresh set of training-data locations for each round of the animation
      // each round also gets its own fitted lengthscales: 10 points are not enough to pin them down
      const r3 = GP.rng(23), lu = (lo, hi) => Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * r3());
      this.newObs = first => { ver++; this.obs = Array.from({ length: 10 }, () => { const a = 0.04 + 0.92 * r2(), b = 0.04 + 0.92 * r2(); return [a, b, fv(a, b, ...this.LF) / mxF]; });
        this.LT = first ? this.LF.slice() : [lu(0.04, 0.4), lu(0.08, 1.0)]; };
      this.newObs(true); this.nObs = 0;
      const base = [31, 119, 180], Lv = [-0.45, -0.55, 0.7], Ln = Math.hypot(...Lv);
      const col = (i, j) => { const zs = 0.5, gx = (Z[i + 1][j] - Z[i][j]) * (N - 1) * zs / 4, gy = (Z[i][j + 1] - Z[i][j]) * (N - 1) * zs / 4, n = Math.hypot(gx, gy, 1);
        const d = Math.max(0, (-gx * Lv[0] - gy * Lv[1] + Lv[2]) / (n * Ln)), u = 0.35 + 0.65 * d;
        return `rgb(${base.map(c => Math.round(255 - (255 - c) * (1.15 - 0.55 * u))).join(",")})`; };
      this.draw3d = (az, h) => {
        const cx = 265, cy = 200, S = 320, el = 0.62, ca = Math.cos(az), sa = Math.sin(az);
        const P = (x, y, z) => { const X = x * ca - y * sa, Y = x * sa + y * ca; return [cx + S * X, cy + S * Y * Math.sin(el) - S * 0.46 * h * z * Math.cos(el), Y]; };
        ctx.clearRect(0, 0, cv.width, cv.height);
        const bs = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => P(x, y, -1.05));
        ctx.strokeStyle = "#C9D3DD"; ctx.lineWidth = 1.5; ctx.beginPath(); bs.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
        const quads = [];
        for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
          const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => P(a / (N - 1) - 0.5, b / (N - 1) - 0.5, Z[a][b]));
          quads.push({ pts, d: (pts[0][2] + pts[2][2]) / 2, c: col(i, j) });
        }
        quads.sort((a, b) => a.d - b.d);
        ctx.lineWidth = 0.6;
        quads.forEach(q => { ctx.beginPath(); q.pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fillStyle = q.c; ctx.strokeStyle = q.c; ctx.fill(); ctx.stroke(); });
        // observations, with residual lines to the current surface
        this.obs.slice(0, this.nObs).forEach(([a, b, z]) => {
          const zs = this.zAt(a, b), p = P(a - 0.5, b - 0.5, z), q = P(a - 0.5, b - 0.5, zs);
          if (Math.abs(p[1] - q[1]) > 1.5) { ctx.strokeStyle = C.ours; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
          ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke(); });
        ctx.font = "italic 30px Palatino Linotype, Palatino, serif"; ctx.textAlign = "center";
        const a1 = P(0, -0.5, -1.05), a1b = P(0, 0.5, -1.05), a2 = P(-0.5, 0, -1.05), a2b = P(0.5, 0, -1.05);
        const L1 = a1[2] > a1b[2] ? a1 : a1b, L2 = a2[2] > a2b[2] ? a2 : a2b;
        ctx.fillStyle = C.ours; ctx.fillText("x₁", L1[0], L1[1] + 34); ctx.fillStyle = C.base; ctx.fillText("x₂", L2[0], L2[1] + 34);
      };
      this.draw3d(0.6, 1);
    },
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1; const tok = this.tok;
      const left = s.querySelector("#ls-left"), ard = s.querySelector("#ls-ard"), fit = s.querySelector("#ls-fit"), fit2 = s.querySelector("#ls-fit2");
      if (o.instant) { [left, ard].forEach(n => (n.style.transition = "none")); void ard.offsetWidth; }
      left.style.opacity = k >= 5 ? 0 : 1; ard.style.transform = k >= 5 ? "translateX(-335px)" : "";
      s.querySelector("#ls-ardtxt").style.display = k >= 5 ? "none" : "";
      if (o.instant) requestAnimationFrame(() => { left.style.transition = "opacity .5s"; ard.style.transition = "transform .7s ease"; });
      if (k < 4) return;
      const live = o.forward && k === 5 && !o.instant, grow = o.forward && k === 4 && !o.instant, n = this.obs.length;
      const lg = (a, b, u) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u);
      const setFit = (l1, l2, done) => { fit.innerHTML = `ℓ<sub>1</sub> = ${l1.toFixed(3)} · ℓ<sub>2</sub> = ${l2.toFixed(2)}`;
        fit2.innerHTML = done ? "<b>learned from the data ✓</b>" : (done === false ? "<span style='color:#6B7F93'>fitting ℓ to the data…</span>" : "&nbsp;"); };
      if (k === 4) { this.setL(...this.LF); this.nObs = 0; }
      else if (live) { this.setL(...this.L0); this.nObs = 0; setFit(...this.L0, null); }
      else { this.setL(...this.LT, 1); this.nObs = n; setFit(...this.LT, true); }
      // one round: reset to the untuned GP, new data drop in, fit l1 and l2, hold; then repeat with new data
      const T0 = live ? 0.9 : 0, PER = 7.2; let round = 0;
      const t0 = performance.now(), off = live ? 0 : 5.0;
      const tick = t => { if (tok !== this.tok || !s.classList.contains("active")) return;
        const e = (t - t0) / 1000, h = grow ? Math.min(1, e / 1.2) : 1;
        if (k >= 5) {
          const c = e + off - T0;
          if (c >= 0) {
            const r = Math.floor(c / PER), q = c - r * PER;
            if (r > round) { round = r; this.newObs(); }
            if (q < 0.4) { this.nObs = 0; this.setL(...this.L0); setFit(...this.L0, null); }
            else { this.nObs = Math.min(n, Math.floor((q - 0.4) / 1.1 * n));
              const u = Math.max(0, Math.min(1, (q - 1.8) / 2.6)), w = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
              if (q > 1.8) { const l1 = lg(this.L0[0], this.LT[0], w), l2 = lg(this.L0[1], this.LT[1], w); this.setL(l1, l2, w); setFit(l1, l2, u >= 1 ? true : false); } }
          }
        }
        this.draw3d(0.6 + 0.45 * Math.sin(e * 0.5), 1 - (1 - h) ** 3); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    },
  };


  /* ---------------------------------------------------------------- ARD overfits the marginal likelihood (synthetic, computed) */
  S.ardoverfit = {
    steps: 1,   // 1: figures appear at the true lengthscales, then the fit runs
    init(s) {
      const A = ARDFIT; this.A = A; this.s = s;
      const nF = A.it.length, fin = A.ls[nF - 1];
      this.order = fin.map((l, i) => i).sort((a, b) => fin[a] - fin[b]);
      // ---- horizontal bars: one row per input, from the truth line (ℓ = 1) to the fitted ℓ (log scale)
      const svg = s.querySelector("#ao-bars"), m = { l: 60, r: 30, t: 40, b: 80 }, W = 600, H = 640, pw = W - m.l - m.r, ph = H - m.t - m.b;
      const lo = Math.log(0.1), hi = Math.log(40);
      const X = v => m.l + pw * (Math.log(v) - lo) / (hi - lo); this.X = X;
      [0.1, 0.3, 1, 3, 10, 30].forEach(v => { txt(svg, X(v), m.t + ph + 30, String(v), { "text-anchor": "middle", style: "font-size:22px;fill:#6B7F93" });
        el("line", { x1: X(v), x2: X(v), y1: m.t + ph, y2: m.t + ph + 6, stroke: "#9FB0C0" }, svg); });
      el("line", { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, stroke: "#9FB0C0", "stroke-width": 1.5 }, svg);
      txt(svg, m.l + pw / 2, H - 12, "fitted lengthscale ℓ (log scale)", { "text-anchor": "middle", style: "font-size:24px;fill:#003C68" });
      const bh = ph / A.D;
      const yl = txt(svg, 0, 0, `${A.D} inputs (one bar each)`, { "text-anchor": "middle", style: "font-size:24px;fill:#003C68" });
      yl.setAttribute("transform", `translate(${m.l - 18},${m.t + ph / 2}) rotate(-90)`);
      // longest fitted ℓ at the top
      this.bars = this.order.slice().reverse().map((d, j) => {
        return { d, r: el("rect", { y: m.t + j * bh + 3, height: bh - 6, x: X(1), width: 0, fill: "#9FB0C0" }, svg) }; });
      el("line", { x1: X(1), x2: X(1), y1: m.t - 4, y2: m.t + ph, stroke: C.ink, "stroke-width": 4 }, svg);
      txt(svg, X(1) - 8, m.t - 12, "truth ℓ = 1", { "text-anchor": "end", style: "font-size:30px;fill:#003C68;font-weight:600" });
      // ---- 3-D GP along the two inputs whose ℓ grows the most (random-feature GP sample, mean-centred)
      this.pair = this.order.slice(-2);
      const cv3 = s.querySelector("#ao-3d"), ctx = cv3.getContext("2d"), N = 40, M = 220, r = GP.rng(11), SPAN = 4;
      const Wf = Array.from({ length: M }, () => [GP.gauss(r), GP.gauss(r), r() * 2 * Math.PI, GP.gauss(r)]);
      const fv = (a, b, l1, l2) => { let t = 0; for (const [p, q, c, w] of Wf) t += w * Math.cos((p * a * SPAN) / l1 + (q * b * SPAN) / l2 + c); return Math.sqrt(2 / M) * t; };
      let zmx = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) zmx = Math.max(zmx, Math.abs(fv(i / (N - 1), j / (N - 1), 1, 1)));
      const base = [31, 119, 180], Lv = [-0.45, -0.55, 0.7], Ln = Math.hypot(...Lv);
      this.draw3d = (l1, l2) => {
        const Z = []; let mean = 0;
        for (let i = 0; i < N; i++) { Z.push([]); for (let j = 0; j < N; j++) { const v = fv(i / (N - 1), j / (N - 1), l1, l2) / zmx; Z[i].push(v); mean += v; } }
        mean /= N * N; Z.forEach(row => row.forEach((v, j) => (row[j] = v - mean)));
        const cx = 260, cy = 225, Sc = 330, elv = 0.62, az = 0.6, ca = Math.cos(az), sa = Math.sin(az);
        const P = (x, y, z) => { const XX = x * ca - y * sa, YY = x * sa + y * ca; return [cx + Sc * XX, cy + Sc * YY * Math.sin(elv) - Sc * 0.42 * z * Math.cos(elv), YY]; };
        ctx.clearRect(0, 0, cv3.width, cv3.height);
        const bs = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => P(x, y, -1.05));
        ctx.strokeStyle = "#C9D3DD"; ctx.lineWidth = 1.5; ctx.beginPath(); bs.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
        const col = (i, j) => { const gx = (Z[i + 1][j] - Z[i][j]) * (N - 1) / 8, gy = (Z[i][j + 1] - Z[i][j]) * (N - 1) / 8, n = Math.hypot(gx, gy, 1);
          const d = Math.max(0, (-gx * Lv[0] - gy * Lv[1] + Lv[2]) / (n * Ln)), u = 0.35 + 0.65 * d;
          return `rgb(${base.map(c => Math.round(255 - (255 - c) * (1.15 - 0.55 * u))).join(",")})`; };
        const quads = [];
        for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
          const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => P(a / (N - 1) - 0.5, b / (N - 1) - 0.5, Z[a][b]));
          quads.push({ pts, d: (pts[0][2] + pts[2][2]) / 2, c: col(i, j) }); }
        quads.sort((a, b) => a.d - b.d); ctx.lineWidth = 0.6;
        quads.forEach(q => { ctx.beginPath(); q.pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fillStyle = q.c; ctx.strokeStyle = q.c; ctx.fill(); ctx.stroke(); });
        const sub = d => String(d + 1).replace(/\d/g, c => "₀₁₂₃₄₅₆₇₈₉"[c]);
        ctx.font = "italic 28px Palatino Linotype, Palatino, serif"; ctx.textAlign = "center"; ctx.fillStyle = C.ink;
        const a1 = P(0, 0.5, -1.05), a2 = P(0.5, 0, -1.05);
        ctx.fillText("x" + sub(this.pair[1]), a1[0] - 20, a1[1] + 36); ctx.fillText("x" + sub(this.pair[0]), a2[0] + 20, a2[1] + 36);
        ctx.font = "24px Palatino Linotype, Palatino, serif"; ctx.textAlign = "left"; ctx.fillStyle = "#6B7F93";
        ctx.textAlign = "center"; ctx.fillText(`ℓ = ${l2.toFixed(1)}, ${l1.toFixed(1)}`, cv3.width / 2, 26);
      };
      // ---- curves: training marginal likelihood and test error vs iteration
      const cv = s.querySelector("#ao-curves"), itMax = A.it[nF - 1];
      const panel = (y0, title, sub, vals, ref, ylo, yhi, colr) => {
        const px = 20, pw2 = 330, ph2 = 170, top = y0 + 64;
        txt(cv, px, y0 + 24, title, { style: "font-size:25px;font-weight:600;fill:#003C68" });
        txt(cv, px, y0 + 52, sub, { style: `font-size:22px;fill:${colr}` });
        el("rect", { x: px, y: top, width: pw2, height: ph2, fill: "none", stroke: "#C9D3DD" }, cv);
        const X = it => px + pw2 * it / itMax, YY = v => top + ph2 * (1 - (v - ylo) / (yhi - ylo));
        el("line", { x1: px, x2: px + pw2, y1: YY(ref), y2: YY(ref), stroke: C.ink, "stroke-width": 2.5, "stroke-dasharray": "7 6" }, cv);
        txt(cv, px + pw2 - 6, YY(ref) + (ref - ylo > (yhi - ylo) / 2 ? 26 : -10), "at true ℓ", { "text-anchor": "end", style: "font-size:20px;fill:#003C68" });
        txt(cv, px + pw2, top + ph2 + 26, "fitting iterations →", { "text-anchor": "end", style: "font-size:20px;fill:#6B7F93" });
        const path = el("path", { fill: "none", stroke: C.ours, "stroke-width": 4, "stroke-linejoin": "round" }, cv);
        const dot = el("circle", { r: 7, fill: C.ours }, cv);
        return f => { const n = Math.floor(f), w = f - n, xs = [], ys = [];
          for (let i = 0; i <= n; i++) { xs.push(X(A.it[i])); ys.push(YY(vals[i])); }
          if (n < nF - 1) { xs.push(X(A.it[n] + (A.it[n + 1] - A.it[n]) * w)); ys.push(YY(vals[n] + (vals[n + 1] - vals[n]) * w)); }
          path.setAttribute("d", pathOf(xs, ys)); dot.setAttribute("cx", xs[xs.length - 1]); dot.setAttribute("cy", ys[ys.length - 1]); };
      };
      this.p1 = panel(0, "Marginal likelihood (train)", "↑ higher than at the truth", A.lml, A.lml_true, -28.5, -17.5, C.ours);
    },
    lsAt(f) { const A = this.A, n = Math.floor(f), w = f - n, a = A.ls[n], b = A.ls[Math.min(n + 1, A.ls.length - 1)];
      return a.map((v, i) => Math.exp(Math.log(v) + (Math.log(b[i]) - Math.log(v)) * w)); },
    draw(f) {
      const ls = this.lsAt(f), X = this.X;
      this.bars.forEach(({ d, r }) => { const l = ls[d], x1 = X(Math.min(l, 1)), x2 = X(Math.max(l, 1));
        r.setAttribute("x", x1); r.setAttribute("width", Math.max(0, x2 - x1));
        r.setAttribute("fill", l > 2 ? C.ours : "#9FB0C0"); });
      this.p1(f);
      this.draw3d(ls[this.pair[0]], ls[this.pair[1]]);
      this.s.querySelector("#ao-3dcap").style.opacity = f >= this.A.it.length - 1.01 ? 1 : 0;
    },
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1; const tok = this.tok, nF = this.A.it.length;
      // message: centred (and larger) before the click, glides to its place as the figures appear
      const msg = s.querySelector("#ao-msg");
      if (msg) {
        if (k === 0) { const w = msg.offsetWidth, hh = msg.offsetHeight, sc = Math.min(1.15, 1440 / w);
          msg.style.transition = "none"; msg.style.transform = `translate(${800 - 60 - (w * sc) / 2}px, ${300 - (hh * sc) / 2}px) scale(${sc})`;
          void msg.offsetWidth; msg.style.transition = "transform .9s ease"; }
        else msg.style.transform = "none";
      }
      if (k === 0) { this.draw(0); return; }
      if (o.instant) { this.draw(nF - 1); return; }
      this.draw(0);
      setTimeout(() => { if (tok !== this.tok) return;   // short pause so the starting state (ℓ = 1) is visible first
        animate(5000, u => { u = Math.min(1, Math.max(0, u)); if (tok === this.tok) this.draw((nF - 1) * (1 - (1 - u) ** 1.6)); }); }, 1200);
    },
  };


  /* ---------------------------------------------------------------- iso vs ARD kernels */
  S.isokernel = {
    steps: 3,
    POS: [0.80, 0.34, 0.92, 0.58, 0.86],   // ARD: each lengthscale knob sits somewhere different
    SHARED: 0.55,
    init(s) {
      const svg = s.querySelector("#iso-svg"), labs = ["ℓ₁", "ℓ₂", "ℓ₃", "ℓ₄", "ℓ₅", "ℓ_D"];
      const rowsY = [134, 180, 226, 272, 318, 396], TW = 430;
      const panel = (x0, head, sub, colr, g) => {
        txt(g, x0, 36, head, { style: `font-size:36px;font-weight:600;fill:${colr};font-family:var(--serif)` });
        txt(g, x0, 72, sub, { style: "font-size:26px;fill:#6B7F93" });
        const tx = x0 + 100, knobs = [], rows = [];
        rowsY.forEach((y, i) => {
          const gl = el("g", {}, g);
          el("line", { x1: tx, x2: tx + TW, y1: y, y2: y, stroke: "#C9D3DD", "stroke-width": 6, "stroke-linecap": "round" }, gl);
          rows.push(txt(gl, x0 + 70, y + 11, labs[i] === "ℓ_D" ? "ℓ" : labs[i], { "text-anchor": "end", style: "font-size:32px;font-style:italic;fill:#003C68;font-family:var(--serif)" }));
          if (labs[i] === "ℓ_D") txt(gl, x0 + 70, y + 19, "D", { style: "font-size:20px;font-style:italic;fill:#003C68" });
          knobs.push(el("circle", { cx: tx, cy: y, r: 14, fill: colr, stroke: "#fff", "stroke-width": 3 }, gl));
        });
        txt(g, tx + TW / 2, 362, "⋮", { "text-anchor": "middle", style: "font-size:34px;fill:#9FB0C0" });
        txt(g, tx, 436, "wigglier", { style: "font-size:22px;fill:#9FB0C0" });
        txt(g, tx + TW, 436, "smoother", { "text-anchor": "end", style: "font-size:22px;fill:#9FB0C0" });
        txt(g, tx + TW / 2, 436, "← ℓ →", { "text-anchor": "middle", style: "font-size:22px;fill:#9FB0C0" });
        return { tx, knobs, rowsY };
      };
      // left: ARD, D independent knobs
      this.L = panel(0, "Vanilla-BO · ARD GP", "D lengthscales, each fitted from data", C.base, this.gL = el("g", { style: "transition:opacity .6s" }, svg));
      this.L.knobs.forEach((kn, i) => kn.setAttribute("cx", this.L.tx + TW * this.posOf(i)));
      // arrow
      const ga = setStep(el("g", {}, this.gA = el("g", { style: "transition:opacity .6s" }, svg)), 1);
      el("path", { d: "M640 265 L760 265 M740 247 L762 265 L740 283", fill: "none", stroke: "#9FB0C0", "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" }, ga);
      // right: Iso-BO, knobs tied together
      this.gM = el("g", { style: "transition:transform .8s cubic-bezier(.4,0,.2,1)" }, svg);
      const gr = setStep(el("g", {}, this.gM), 1);
      this.R = panel(830, "Iso-BO · isotropic GP", "one lengthscale, shared by all D inputs", C.ours, gr);
      this.tie = el("line", { y1: rowsY[0], y2: rowsY[rowsY.length - 1], stroke: C.ours, "stroke-width": 5, opacity: 0 }, gr);
      this.tieLab = txt(gr, 0, rowsY[0] - 30, "= ℓ for every input", { "text-anchor": "middle", style: `font-size:26px;font-weight:600;fill:${C.ours}`, opacity: 0 });
      this.TW = TW;
    },
    posOf(i) { return this.POS[i] !== undefined ? this.POS[i] : 0.72; },
    // u: 0 = knobs at ARD positions (blue), 1 = all at the shared value (red, tied); w = shared-value offset
    setR(u, w = 0) {
      const R = this.R, TW = this.TW, mix = (a, b) => Math.round(a + (b - a) * u);
      const cb = [31, 119, 180], cr = [206, 46, 49], col = `rgb(${mix(cb[0], cr[0])},${mix(cb[1], cr[1])},${mix(cb[2], cr[2])})`;
      const xs = this.SHARED + w;
      R.knobs.forEach((kn, i) => { kn.setAttribute("cx", R.tx + TW * (this.posOf(i) + (xs - this.posOf(i)) * u)); kn.setAttribute("fill", col); });
      const tx = R.tx + TW * xs, a = Math.max(0, (u - 0.8) / 0.2);
      this.tie.setAttribute("x1", tx); this.tie.setAttribute("x2", tx); this.tie.setAttribute("opacity", a);
      this.tieLab.setAttribute("x", tx); this.tieLab.setAttribute("opacity", a);
    },
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1; const tok = this.tok;
      // from step 2 the trade-off boxes describe Iso-BO only: drop ARD, centre the Iso-BO panel
      const focus = k >= 2;
      [this.gL, this.gA].forEach(g => (g.style.opacity = focus ? 0 : 1));
      this.gM.style.transform = focus ? "translateX(-355px)" : "none";
      if (k < 1) { this.setR(0); return; }
      if (o.instant || !o.forward || k > 1) { this.setR(1); return; }
      // knobs slide together and turn red, then the tied knobs sweep once as a single control
      this.setR(0);
      const t0 = performance.now();
      const tick = t => { if (tok !== this.tok) return;
        const e = (t - t0) / 1000;
        if (e < 0.5) this.setR(0);
        else if (e < 1.9) { const u = (e - 0.5) / 1.4; this.setR(1 - (1 - u) ** 3); }
        else if (e < 4.1) { const v = (e - 1.9) / 2.2; this.setR(1, -0.22 * Math.sin(Math.PI * 2 * v)); }
        else { this.setR(1); return; }
        requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    },
  };

  /* ---------------------------------------------------------------- Iso-BO takeaway: a balance (conceptual schematic) */
  S.isotakeaway = {
    steps: 2,
    PX: 740, PY: 330, HALF: 530,
    init(s) {
      const svg = s.querySelector("#it-svg"), PX = this.PX, PY = this.PY, H = this.HALF;
      // fulcrum + regime label (fixed)
      el("path", { d: `M${PX} ${PY + 8} L${PX - 58} ${PY + 112} L${PX + 58} ${PY + 112} Z`, fill: C.ink }, svg);
      el("line", { x1: PX - 120, x2: PX + 120, y1: PY + 114, y2: PY + 114, stroke: C.ink, "stroke-width": 6, "stroke-linecap": "round" }, svg);
      txt(svg, PX, PY + 162, "High dimensions · limited experimental budget", { "text-anchor": "middle", style: "font-size:29px;font-style:italic;fill:#6B7F93" });
      // beam (rotates)
      this.beam = el("g", {}, svg);
      el("rect", { x: PX - H, y: PY - 7, width: 2 * H, height: 14, rx: 7, fill: C.ink2 }, this.beam);
      el("circle", { cx: PX, cy: PY, r: 11, fill: "#fff", stroke: C.ink, "stroke-width": 4 }, this.beam);
      const block = (cx, w, h, colr, fill, tag, head, sub) => {
        const g = el("g", {}, this.beam), y = PY - 7 - h;
        el("rect", { x: cx - w / 2, y, width: w, height: h, fill, stroke: colr, "stroke-width": 4 }, g);
        txt(g, cx, y + 40, tag, { "text-anchor": "middle", style: `font-size:22px;letter-spacing:3px;font-weight:600;fill:${colr}` });
        txt(g, cx, y + h / 2 + 22, head, { "text-anchor": "middle", style: `font-size:34px;font-weight:700;fill:${colr}` });
        txt(g, cx, y + h - 26, sub, { "text-anchor": "middle", style: "font-size:24px;fill:#2E5577" });
        return g;
      };
      this.bL = block(PX - 360, 470, 150, "#6B7F93", "#F1F5F9", "COST", "✘ Less flexible", "same smoothness in every input");
      this.bR = block(PX + 365, 480, 200, C.ours, "#FDF0F0", "BENEFIT", "✔ No overfitted GP", "no overestimated lengthscales");
    },
    set(a, dL, dR) {
      this.beam.setAttribute("transform", `rotate(${a} ${this.PX} ${this.PY})`);
      [[this.bL, dL], [this.bR, dR]].forEach(([g, d]) => {
        g.setAttribute("transform", `translate(0 ${-(1 - d) * 260})`); g.setAttribute("opacity", Math.min(1, d * 1.6));
      });
    },
    TARGET: [[0, 0, 0], [-6, 1, 0], [7, 1, 1]],
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1; const tok = this.tok;
      const T = this.TARGET[Math.min(k, 2)];
      if (o.instant || !o.forward || k === 0) { this.set(...T); return; }
      const P = this.TARGET[k - 1], side = k === 1 ? 1 : 2;   // which block drops this step
      const back = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;   // ease-out with slight overshoot
      const t0 = performance.now();
      const tick = t => { if (tok !== this.tok) return;
        const e = (t - t0) / 1000, d = Math.min(1, e / 0.45), drop = d * d;
        const u = Math.max(0, Math.min(1, (e - 0.45) / 0.9)), a = P[0] + (T[0] - P[0]) * back(u);
        this.set(a, side === 1 ? drop : 1, side === 2 ? drop : 0);
        if (e < 1.35) requestAnimationFrame(tick); else this.set(...T); };
      this.set(P[0], side === 1 ? 0 : 1, 0);
      requestAnimationFrame(tick);
    },
  };

  /* ---------------------------------------------------------------- generic animated result charts */
  function resolve(path) {
    const i = path.indexOf("."), root = window[path.slice(0, i)], rest = path.slice(i + 1);
    if (rest in root) return root[rest];
    const key = Object.keys(root).sort((a, b) => b.length - a.length).find(k => rest.startsWith(k + "."));
    let node = root[key]; rest.slice(key.length + 1).split(".").forEach(p => (node = node[p])); return node;
  }
  S.results = {
    steps(s) { return Math.max(0, ...[...s.querySelectorAll(".rc")].map(e => +e.dataset.at || 0)); },
    init(s) {
      this.charts = this.charts || new WeakMap();
      const list = [];
      s.querySelectorAll(".rc").forEach(host => {
        const d = resolve(host.dataset.src), curves = d.curves || d;
        let names = Object.keys(curves).filter(n => curves[n] && curves[n].x);
        names = names.filter(n => !OURS.has(n)).concat(names.filter(n => OURS.has(n)));
        const series = names.map(n => ({ name: n, color: SERIES_COLOR[n] || C.grey, x: curves[n].x, y: curves[n].med || curves[n].mean, lo: curves[n].lo, hi: curves[n].hi, width: OURS.has(n) ? 4 : 3 }));
        const ds = host.dataset;
        const ch = new LineChart(host, { w: +ds.w || 460, h: +ds.h || 330, series, title: ds.title || d.title || "", xlabel: ds.xlabel || "Function evaluations", ylabel: ds.ylabel || "",
          ylog: !!ds.ylog, better: ds.better, ymin: ds.ymin !== undefined ? +ds.ymin : undefined, ymax: ds.ymax !== undefined ? +ds.ymax : undefined, budgetLabel: ds.budget || "evaluations",
          ...(s.classList.contains("big-charts") ? { m: { l: ds.ylabel ? 96 : 74, r: 18, t: 66, b: 78 }, titleY: 28, tickDy: 28, centerTitle: !!ds.centerTitle } : { m: { l: ds.ylabel ? 74 : 62, r: 16, t: 52, b: 58 } }) });
        if (ds.hband) {
          const [a, b] = ds.hband.split(",").map(Number);
          const r = el("rect", { x: ch.o.m.l, width: ch.pw, y: ch.sy(b), height: ch.sy(a) - ch.sy(b), fill: C.ink3, opacity: 0.13 });
          ch.svg.insertBefore(r, ch.svg.children[1]);
          txt(ch.svg, ch.o.m.l + ch.pw - 14, Math.min(ch.sy(b) + 26, ch.o.m.t + ch.ph - 6), "true lengthscale range", { "text-anchor": "end", class: "tick", style: "fill:#6B7F93" });
        }
        list.push({ ch, at: +ds.at || 0 });
      });
      // NLPD backup (error-bar style lines)
      const row = s.querySelector("#nlpd-row");
      if (row) ["30", "50", "100"].forEach(dim => {
        const D = ISOBO.nlpd[dim]; const host = document.createElement("div"); row.appendChild(host);
        const series = ["ARD GP", "Isotropic GP"].map(n => ({ name: n, color: SERIES_COLOR[n], x: D[n].x, y: D[n].mean, lo: D[n].mean.map((m, i) => m - D[n].ci[i]), hi: D[n].mean.map((m, i) => m + D[n].ci[i]) }));
        const ch = new LineChart(host, { w: 460, h: 380, series, title: `${dim}-D GP prior`, xlabel: "Number of training data", ylabel: dim === "30" ? "NLPD" : "", xticks: D["ARD GP"].x, showBudget: false, initial: 1 });
        list.push({ ch, at: 0 });
      });
      this.charts.set(s, list);
    },
    render(s, k, o) {
      (this.charts.get(s) || []).forEach(({ ch, at }) => {
        if (at === 0) return ch.setProgress(1);
        if (k < at) { ch.stop(); ch.setProgress(0); }
        else if (k === at && o.forward) ch.play(3200, 0, 1);
        else { ch.stop(); ch.setProgress(1); }
      });
    },
  };

  /* ---------------------------------------------------------------- BEACON on the Multi-Output Plus problem: video + reachability chart */
  S.beaconplus = {
    steps: 2,
    RATE: 3,   // playback speed of the video (1 = original)
    init(s) {
      this.vs = [s.querySelector("#bp-video"), s.querySelector("#bp-video2")]; this.rs = s.querySelector("#bp-rs");
      this.vs.forEach(v => v && (v.defaultPlaybackRate = v.playbackRate = this.RATE));
    },
    seek(v, t) { try { v.currentTime = t; } catch (e) {} },
    play(v) { this.seek(v, 0); v.playbackRate = this.RATE; v.play().catch(() => {}); },
    toEnd(v) { if (v.paused) this.seek(v, v.duration || 0); },
    render(s, k, o) {
      const [a, b] = this.vs; if (!a || !b) return;
      const anim = o.forward && !o.instant;
      this.rs.style.transform = k === 1 ? "translateX(286px)" : "none";   // random sampling alone is centred
      if (k < 1) { [a, b].forEach(v => { v.pause(); this.seek(v, 0); }); return; }
      if (k === 1) { b.pause(); this.seek(b, 0); if (anim) this.play(a); else this.toEnd(a); return; }
      if (anim && k === 2) { a.pause(); this.play(b); }   // random sampling stops where it is; BEACON plays
      else { this.toEnd(b); if (a.currentTime === 0) this.toEnd(a); }
    },
    leave() { (this.vs || []).forEach(v => v && v.pause()); },
  };


  /* ---------------------------------------------------------------- motivation: early-stage discovery needs a map of diverse outcomes (synthetic illustration) */
  const MAT_FAM = [[0.35, 0.3, 0.1, 0.09, 900], [0.6, 0.47, 0.07, 0.06, 300], [0.14, 0.82, 0.035, 0.04, 35], [0.84, 0.86, 0.035, 0.03, 30], [0.9, 0.18, 0.03, 0.04, 35], [0.5, 0.77, 0.04, 0.03, 35]];
  const matData = () => { const r = GP.rng(11), P = [], F = [];
    MAT_FAM.forEach(([mx, my, sx_, sy_, n], f) => { for (let k = 0; k < n; k++) { P.push([Math.min(0.98, Math.max(0.02, mx + sx_ * GP.gauss(r))), Math.min(0.98, Math.max(0.02, my + sy_ * GP.gauss(r)))]); F.push(f); } });
    const init = []; while (init.length < 8) { const j = Math.floor(r() * 1200); if (!init.includes(j)) init.push(j); }
    return { P, F, init, r }; };
  /* ---------------------------------------------------------------- slide 19: early-stage discovery (after the BEACON deck's MOF story)
     synthetic MOF candidates in (CH4 uptake, CO2 uptake) space; idealized searches, for illustration only */
  const dmData = () => { const r = GP.rng(23), P = [];
    // main family: a banana from a high-CH4 tail, through the bulk, to a high-CO2 tail
    while (P.length < 560) { const t = r() ** 0.85, w = 0.055 * (1 - 0.55 * Math.abs(2 * t - 1)) + 0.01;
      const cx = 0.88 - 1.0 * t + 0.45 * t * t, cy = 0.15 + 0.2 * t + 0.55 * t * t, nx = cy - 0.3, ny = -(cx - 0.3), nl = Math.hypot(nx, ny) || 1;
      const g = GP.gauss(r) * w * 1.8, q = [cx + (g * nx) / nl + 0.03 * GP.gauss(r), cy + (g * ny) / nl + 0.03 * GP.gauss(r)];
      if (q[0] > 0.2 && q[0] < 0.97 && q[1] > 0.04 && q[1] < 0.97) P.push(q); }
    const nMain = P.length;
    for (let i = 0; i < 16; i++) P.push([0.1 + 0.022 * GP.gauss(r), 0.6 + 0.03 * GP.gauss(r)]);   // a small, unexpected family
    const isl = Array.from({ length: 16 }, (_, i) => nMain + i);
    // more spread: a few small families and scattered materials away from the main family (none beats the main family on either axis)
    // unexpected outcomes: small families and scattered materials, all well away from the main family (none beats it on either axis)
    const dMain = q => Math.min(...P.slice(0, nMain).map(m => Math.hypot(m[0] - q[0], m[1] - q[1])));
    const fams = [isl];
    [[0.17, 0.17, 9], [0.76, 0.8, 10], [0.88, 0.66, 8], [0.3, 0.05, 7], [0.12, 0.86, 7]].forEach(([mx, my, n]) => { const f = []; for (let i = 0; i < n; i++) { f.push(P.length); P.push([mx + 0.02 * GP.gauss(r), my + 0.02 * GP.gauss(r)]); } fams.push(f); });
    const odd = P.map((q, j) => j).filter(j => j >= nMain);
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, near = c => P.reduce((b, q, j) => (j < nMain && d2(q, c) < d2(P[b], c) ? j : b), 0);
    const init = [[0.5, 0.36], [0.6, 0.27], [0.43, 0.5], [0.66, 0.38], [0.54, 0.47]].map(near);
    // objective-driven runs: each iteration improves the fixed objective until its optimum is reached
    const run = (f, n) => { const best = P.reduce((b, q, j) => (j < nMain && f(q) > f(P[b]) ? j : b), 0), f0 = Math.max(...init.map(j => f(P[j]))), fb = f(P[best]), out = [];
      for (let i = 1; i < n; i++) { const tgt = f0 + ((fb - f0) * i) / n; let bj = -1, bd = 9; P.forEach((q, j) => { if (j >= nMain || out.includes(j)) return; const d = Math.abs(f(q) - tgt) + 0.6 * d2(q, P[best]); if (d < bd) { bd = d; bj = j; } }); out.push(bj); }
      return out.concat([best]); };
    const ch4 = run(q => q[0], 5), co2 = run(q => q[1], 5);
    const front = P.map((q, j) => j).filter(j => j < nMain && !P.some((q, k) => k < nMain && q[0] >= P[j][0] && q[1] >= P[j][1] && (q[0] > P[j][0] || q[1] > P[j][1]))).sort((a, b) => P[a][0] - P[b][0]);
    // diversity-driven run (idealized farthest-point picks in property space)
    const div = [], seen = [...init];
    for (let t = 0; t < 26; t++) { let bj = -1, bs = -1; P.forEach((q, j) => { if (seen.includes(j)) return; const m = Math.min(...seen.map(k => d2(q, P[k]))); if (m > bs) { bs = m; bj = j; } }); div.push(bj); seen.push(bj); }
    return { P, nMain, isl, odd, fams, init, ch4, co2, front, div };
  };
  S.discmotiv = {
    steps: 3,
    init(s) {
      const svg = s.querySelector("#dm-svg"), D = dmData(); this.D = D; this.s = s;
      const sx = lin(0, 1, 130, 880), sy = lin(0, 1, 548, 70); Object.assign(this, { sx, sy });
      const defs = el("defs", {}, svg), mk = el("marker", { id: "dm-ax", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 9, markerHeight: 9, orient: "auto" }, defs);
      el("path", { d: "M0,0 L10,5 L0,10 z", style: `fill:${C.ink}` }, mk);
      this.gHull = el("g", {}, svg);
      el("line", { x1: 100, y1: 580, x2: 910, y2: 580, stroke: C.ink, "stroke-width": 3, "marker-end": "url(#dm-ax)" }, svg);
      el("line", { x1: 100, y1: 580, x2: 100, y2: 40, stroke: C.ink, "stroke-width": 3, "marker-end": "url(#dm-ax)" }, svg);
      txt(svg, 905, 618, "CH₄ uptake capacity (y₁)", { "text-anchor": "end", style: `font-size:28px;fill:${C.ink}` });
      txt(svg, 116, 40, "CO₂ uptake capacity (y₂)", { style: `font-size:28px;fill:${C.ink}` });
      const gc = el("g", {}, svg); D.P.forEach(q => el("circle", { cx: sx(q[0]), cy: sy(q[1]), r: 4.6, style: "fill:#C3CDD8" }, gc));
      this.gOpt = el("g", {}, svg); this.gDiv = el("g", {}, svg);
      D.init.forEach(j => el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 9.5, style: "fill:#111;stroke:#fff;stroke-width:2" }, svg));
      this.gTop = el("g", {}, svg);
      // legend
      const lg = el("g", {}, svg), item = (x, sty, lab, rr) => { el("circle", { cx: x, cy: 650, r: rr, style: sty }, lg); txt(lg, x + 17, 660, lab, { style: `font-size:30px;fill:${C.ink}` }); };
      item(30, "fill:#C3CDD8", "candidate MOFs", 7); item(285, "fill:#111", "observed", 9);
      this.lgNew = el("circle", { cx: 440, cy: 650, r: 9, style: `fill:${C.ours}` }, lg); txt(lg, 457, 660, "new experiments", { style: `font-size:30px;fill:${C.ink}` });
      this.lgOdd = el("g", { style: "transition:opacity .5s" }, lg);
      el("circle", { cx: 718, cy: 650, r: 14, style: `fill:rgba(206,46,49,0.07);stroke:${C.ours};stroke-width:3` }, this.lgOdd);
      txt(this.lgOdd, 741, 660, "unexpected", { style: `font-size:30px;fill:${C.ink}` });
      this.items = [...s.querySelectorAll("#dm-pan [data-k]")];
    },
    star(g, x, y, col, R = 20) { return el("path", { d: starPath(x, y, R), style: `fill:${col};stroke:#fff;stroke-width:2` }, g); },
    // the fixed-objective run; n = how many of its points are shown
    drawRun(ids, n) {
      const { sx, sy, D } = this, g = el("g", {}, this.gOpt);
      ids.slice(0, n).forEach((j, i) => { const last = i === ids.length - 1;
        if (i > 0) el("line", { x1: sx(D.P[ids[i - 1]][0]), y1: sy(D.P[ids[i - 1]][1]), x2: sx(D.P[j][0]), y2: sy(D.P[j][1]), stroke: C.ours, "stroke-width": 2.5, "stroke-dasharray": "6 6", opacity: 0.7 }, g);
        if (last) { this.star(g, sx(D.P[j][0]), sy(D.P[j][1]), C.ours, 22);
          txt(g, sx(D.P[j][0]) + 40, sy(D.P[j][1]) - 34, "optimum: max CH₄", { "text-anchor": "end", style: `font-size:29px;font-weight:700;fill:${C.ours};stroke:#fff;stroke-width:8px;paint-order:stroke;stroke-linejoin:round` }); }
        else el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 9, style: `fill:${C.ours};stroke:#fff;stroke-width:2` }, g); });
    },
    drawDiv(n) {
      const { sx, sy, D } = this; this.gDiv.innerHTML = "";
      D.div.slice(0, n).forEach(j => el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 10, style: `fill:${C.base};stroke:#fff;stroke-width:2.5` }, this.gDiv));
    },
    // after sampling: circle every outlying family that the diverse search reached
    drawCircles(u) {
      const { sx, sy, D } = this, g = this.gTop; g.innerHTML = ""; g.style.opacity = u;
      D.fams.forEach((f, fi) => { if (!f.some(j => D.div.includes(j))) return;
        const pts = f.map(j => [sx(D.P[j][0]), sy(D.P[j][1])]), cx = pts.reduce((t, p) => t + p[0], 0) / pts.length, cy = pts.reduce((t, p) => t + p[1], 0) / pts.length;
        const R = Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy))) + 18;
        el("circle", { cx, cy, r: R * (0.6 + 0.4 * u), style: `fill:rgba(206,46,49,0.07);stroke:${C.ours};stroke-width:3.5` }, g);
        if (fi === 0) { const b = D.fams[1].map(j => [sx(D.P[j][0]), sy(D.P[j][1])]), by = b.reduce((t, p) => t + p[1], 0) / b.length, bR = Math.max(...b.map(p => Math.hypot(p[0] - b.reduce((t, q) => t + q[0], 0) / b.length, p[1] - by))) + 18;
          txt(g, cx + 10, (cy + R + by - bR) / 2 + 10, "unexpected!", { "text-anchor": "middle", style: `font-size:29px;font-weight:700;fill:${C.ours};stroke:#fff;stroke-width:8px;paint-order:stroke;stroke-linejoin:round` }); } });
    },
    // payoff: the range of properties revealed, and what the unexpected ones suggest
    drawPayoff() {
      const { sx, sy, D } = this, g = this.gHull; g.innerHTML = "";
      const pts = D.init.concat(D.div).map(j => [sx(D.P[j][0]), sy(D.P[j][1])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
      pts.forEach(p => { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); });
      pts.slice().reverse().forEach(p => { while (up.length > 1 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); });
      const H = lo.slice(0, -1).concat(up.slice(0, -1));
      el("path", { d: "M" + H.map(p => p.join(",")).join("L") + "Z", style: "fill:#DCEBF7;stroke:#1F77B4;stroke-width:2.5;stroke-dasharray:9 7;stroke-linejoin:round" }, g);
      const lg = el("g", {}, g); el("rect", { x: 600, y: 22, width: 30, height: 22, style: "fill:#DCEBF7;stroke:#1F77B4;stroke-width:2;stroke-dasharray:5 4" }, lg);
      txt(lg, 640, 42, "range of possible properties", { style: `font-size:24px;fill:${C.ink}` });
    },
    render(s, k, o) {
      const tok = (this.tok = (this.tok || 0) + 1), ok = () => tok === this.tok && s.classList.contains("active"), D = this.D;
      const anim = o.forward && !o.instant;
      this.items.forEach(e => { const [a, b] = e.dataset.k.split("-").map(Number); e.style.opacity = k >= a && k <= (isNaN(b) ? 9 : b) ? 1 : 0; e.style.display = k >= a && k <= (isNaN(b) ? 9 : b) ? "" : "none"; });
      this.gOpt.innerHTML = ""; this.gDiv.innerHTML = ""; this.gTop.innerHTML = ""; this.gHull.innerHTML = "";
      this.lgNew.style.fill = k >= 2 ? C.base : C.ours; this.lgOdd.style.opacity = k >= 3 ? 1 : 0;
      if (k === 0) return;
      if (k === 1) {   // a fixed objective walks to one optimum
        if (anim) { let n = 0; const tick = () => { if (!ok()) return; n++; this.gOpt.innerHTML = ""; this.drawRun(D.ch4, n); if (n < D.ch4.length) setTimeout(tick, 480); }; tick(); }
        else this.drawRun(D.ch4, 99);
        return;
      }
      const N = D.div.length, circles = () => { this.lgOdd.style.opacity = 1; animate(700, u => ok() && this.drawCircles(u), () => ok() && k >= 3 && this.drawPayoff()); };
      if (k === 2 && anim) { let n = 0; const tick = () => { if (!ok()) return; n++; this.drawDiv(n); if (n < N) setTimeout(tick, 260); else setTimeout(() => ok() && circles(), 350); }; setTimeout(tick, 400); }
      else { this.drawDiv(N); this.drawCircles(1); this.lgOdd.style.opacity = 1; if (k >= 3) this.drawPayoff(); }
    },
  };

  /* ---------------------------------------------------------------- discovery vs optimization on a synthetic material property space (illustration) */
  /* shared plot frame for the MOF property-space slides (19-21) */
  const mofAxes = (svg, id) => {
    const sx = lin(0, 1, 130, 880), sy = lin(0, 1, 548, 70), defs = el("defs", {}, svg), mk = el("marker", { id, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 9, markerHeight: 9, orient: "auto" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", style: `fill:${C.ink}` }, mk);
    el("line", { x1: 100, y1: 580, x2: 910, y2: 580, stroke: C.ink, "stroke-width": 3, "marker-end": `url(#${id})` }, svg);
    el("line", { x1: 100, y1: 580, x2: 100, y2: 40, stroke: C.ink, "stroke-width": 3, "marker-end": `url(#${id})` }, svg);
    txt(svg, 905, 618, "CH₄ uptake capacity (y₁)", { "text-anchor": "end", style: `font-size:28px;fill:${C.ink}` });
    txt(svg, 116, 40, "CO₂ uptake capacity (y₂)", { style: `font-size:28px;fill:${C.ink}` });
    return { sx, sy, defs };
  };
  const starPath = (x, y, R = 20) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? R * 0.42 : R; return (i ? "L" : "M") + (x + q * Math.cos(a)).toFixed(1) + "," + (y + q * Math.sin(a)).toFixed(1); }).join("") + "Z";
  const KNN = 3, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const novelty = (q, pts) => pts.map(o => dist(q, o)).sort((u, v) => u - v).slice(0, KNN).reduce((u, v) => u + v, 0) / Math.min(KNN, pts.length);

  /* ---------------------------------------------------------------- sample efficiency: random vs spread-out picks under a fixed budget (synthetic illustration) */
  S.sampeff = {
    steps: 2, N: 12, R: 0.08,
    init(s) {
      const D = dmData(), N = this.N, r = GP.rng(7);
      // random picks drawn from the dense bulk around the observed data (where most candidates are), so they cluster
      const cen = [0, 1].map(i => D.init.reduce((u, j) => u + D.P[j][i], 0) / D.init.length), pool = D.P.map((q, j) => j).filter(j => j < D.nMain && !D.init.includes(j) && dist(D.P[j], cen) < 0.2);
      const rand = []; while (rand.length < N) { const j = pool[Math.floor(r() * pool.length)]; if (!rand.includes(j)) rand.push(j); }
      const runs = [rand, D.div.slice(0, N)];
      this.cols = ["#se-L", "#se-R"].map((id, ci) => {
        const c = s.querySelector(id), svg = c.querySelector("svg"), { sx, sy } = mofAxes(svg, "se-ax" + ci);
        const gc = el("g", {}, svg); D.P.forEach(q => el("circle", { cx: sx(q[0]), cy: sy(q[1]), r: 4.6, style: "fill:#C3CDD8" }, gc));
        D.init.forEach(j => el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 9.5, style: "fill:#111;stroke:#fff;stroke-width:2" }, svg));
        const g = el("g", {}, svg);
        // classify each pick: similar = within R of anything already observed (initial data + earlier picks)
        const seen = D.init.map(j => D.P[j]), sim = runs[ci].map(j => { const q = D.P[j], m = Math.min(...seen.map(o => dist(q, o))); seen.push(q); return m < this.R; });
        const fams = D.fams.filter(f => f.some(j => runs[ci].includes(j))).length;
        return { c, g, sx, sy, ids: runs[ci], sim, fams, col: C.base, sum: c.querySelector(".se-sum") };
      });
      this.D = D; this.s = s;
    },
    draw(P, n) {
      const { D } = this; P.g.innerHTML = "";
      P.ids.slice(0, n).forEach((j, i) => { const x = P.sx(D.P[j][0]), y = P.sy(D.P[j][1]);
        el("circle", { cx: x, cy: y, r: 10.5, style: `fill:${P.col};stroke:#fff;stroke-width:2.5` }, P.g); });
      const ns = P.sim.filter(Boolean).length;
      P.sum.innerHTML = n < P.ids.length ? "" : (ns ? `<b style="color:#6B7F93">${ns === P.ids.length ? "All " + ns : ns + " of " + P.ids.length}</b> experiments gave <b>similar</b> properties` : `<b style="color:${P.col}">Every</b> experiment revealed something <b>new</b>`) ;
    },
    render(s, k, o) {
      const tok = (this.tok = (this.tok || 0) + 1), ok = () => tok === this.tok && s.classList.contains("active");
      this.cols[1].c.style.opacity = k >= 2 ? 1 : 0.3;
      this.cols.forEach((P, i) => {
        if (k < i + 1) return this.draw(P, 0);
        if (k === i + 1 && o.forward && !o.instant) { let n = 0; const tick = () => { if (!ok()) return; this.draw(P, ++n); if (n < P.ids.length) setTimeout(tick, 380); }; this.draw(P, 0); setTimeout(tick, 300); }
        else this.draw(P, P.ids.length);
      });
    },
  };

  /* ---------------------------------------------------------------- slide 20: novelty search finds diverse and unexpected outcomes */
  S.discover = {
    steps: 2,
    init(s) {
      const svg = s.querySelector("#dv-svg"), D = dmData(), { sx, sy } = mofAxes(svg, "dv-ax"); Object.assign(this, { D, sx, sy, s });
      const gc = el("g", {}, svg); D.P.forEach(q => el("circle", { cx: sx(q[0]), cy: sy(q[1]), r: 4.6, style: "fill:#C3CDD8" }, gc));
      this.gL = el("g", {}, svg); this.gN = el("g", {}, svg);
      D.init.forEach(j => el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 9.5, style: "fill:#111;stroke:#fff;stroke-width:2" }, svg));
      this.gT = el("g", {}, svg);
      this.iter = txt(svg, -999, -999, "", { "text-anchor": "end", style: `font-size:28px;font-style:italic;fill:${C.ink}` });
      // legend: two rows, text sized to match slide 14 on screen (this SVG is drawn at 730/940 scale)
      const lg = el("g", {}, svg), item = (x, y, sty, lab, rr) => { el("circle", { cx: x, cy: y, r: rr, style: sty }, lg); txt(lg, x + 22, y + 13, lab, { style: `font-size:38px;fill:${C.ink}` }); };
      item(110, 652, "fill:#C3CDD8", "candidate MOFs", 9); item(520, 652, "fill:#111", "observed", 11);
      item(110, 706, `fill:${C.base}`, "BEACON picks", 11);
      this.lgOdd = el("g", { style: "transition:opacity .5s" }, lg); el("circle", { cx: 520, cy: 706, r: 17, style: `fill:rgba(206,46,49,0.07);stroke:${C.ours};stroke-width:3` }, this.lgOdd); txt(this.lgOdd, 548, 719, "unexpected", { style: `font-size:38px;fill:${C.ink}` });
      // novelty search run (k-nearest-neighbour novelty in outcome space; idealized: candidate outcomes known)
      const obs = D.init.map(j => D.P[j]), seq = [], used = new Set(D.init);
      for (let t = 0; t < 30; t++) { let bj = -1, bs = -1; D.P.forEach((q, j) => { if (used.has(j)) return; const v = novelty(q, obs); if (v > bs) { bs = v; bj = j; } }); seq.push(bj); used.add(bj); obs.push(D.P[bj]); }
      const cen = [0, 1].map(i => D.init.reduce((u, j) => u + D.P[j][i], 0) / D.init.length);
      let low = -1, ld = 9; D.P.forEach((q, j) => { if (D.init.includes(j) || j >= D.nMain) return; const d = dist(q, [cen[0] + 0.03, cen[1] - 0.06]); if (d < ld) { ld = d; low = j; } });
      Object.assign(this, { seq, low, high: seq[0] });
      this.items = [...s.querySelectorAll("#dv-pan [data-k]")];
      this.buildLoop(s.querySelector("#dv-loop"));
    },
    // BEACON as a closed loop: GP -> predicted properties -> novelty acquisition -> run experiment -> back to the GP
    buildLoop(svg) {
      this.loop = svg; const defs = el("defs", {}, svg), mk = el("marker", { id: "dv-lar", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, defs);
      el("path", { d: "M0,0 L10,5 L0,10 z", style: `fill:${C.ink}` }, mk);
      txt(svg, 385, 34, "", { "text-anchor": "middle", style: `font-size:34px;fill:${C.ink}` }).innerHTML = `<tspan style="fill:${C.ours};font-weight:700">BEACON</tspan>: a closed loop`;
      const W = 320, H = 128, B = [[20, 70], [430, 70], [430, 330], [20, 330]];
      const spec = [["① GP surrogate", "learns MOF descriptors x", "→ properties", C.base],
                    ["Predicted properties", "CH₄ & CO₂ uptake", "± uncertainty", "#6B7F93"],
                    ["② Novelty acquisition", "score how novel the", "predicted properties are", C.ours],
                    ["Run the experiment", "test the most novel MOF,", "add it to our data", "#6B7F93"]];
      this.boxes = spec.map(([t, a, b, col], i) => { const [x, y] = B[i], g = el("g", {}, svg);
        const r = el("rect", { x, y, width: W, height: H, rx: 14, style: `fill:#fff;stroke:${col};stroke-width:3` }, g);
        txt(g, x + W / 2, y + 40, t, { "text-anchor": "middle", style: `font-size:29px;font-weight:700;fill:${col}` });
        txt(g, x + W / 2, y + 78, a, { "text-anchor": "middle", style: `font-size:24px;fill:${C.ink}` });
        txt(g, x + W / 2, y + 108, b, { "text-anchor": "middle", style: `font-size:24px;fill:${C.ink}` });
        return { r, col }; });
      // the loop path (also the dot's track), drawn as four flowing arrows
      const P = [[340, 134], [430, 134], [590, 198], [590, 330], [430, 394], [340, 394], [180, 330], [180, 198]];
      [[0, 1], [2, 3], [4, 5], [6, 7]].forEach(([a, b]) => el("path", { d: `M${P[a]}L${P[b]}`, class: "flow", stroke: C.ink, "stroke-width": 3, fill: "none", "marker-end": "url(#dv-lar)" }, svg));
      txt(svg, 385, 488, "update the GP with the new data, repeat", { "text-anchor": "middle", style: `font-size:24px;font-style:italic;fill:#6B7F93` });
      txt(svg, 385, 250, "↻", { "text-anchor": "middle", style: `font-size:90px;fill:#DCE3EA` });
      // full dot track around the loop: along each arrow, then along each box edge to the next arrow
      this.track = [[180, 134], [340, 134], [430, 134], [590, 134], [590, 198], [590, 330], [590, 394], [430, 394], [340, 394], [180, 394], [180, 330], [180, 198], [180, 134]];
      this.dot = el("circle", { r: 11, style: `fill:${C.ours};stroke:#fff;stroke-width:3`, opacity: 0 }, svg);
      this.nodeAt = [0, 3, 6, 9];   // track indices at the four box centres' sides
    },
    runLoop(ok) {
      // the dot rides each arrow, then pauses in the next box while that box lights up
      const A = [[[340, 134], [430, 134]], [[590, 198], [590, 330]], [[430, 394], [340, 394]], [[180, 330], [180, 198]]], next = [1, 2, 3, 0];
      const RIDE = 650, STAY = 550, per = 4 * (RIDE + STAY), t0 = performance.now(); this.loop.classList.add("flowing");
      const lit = b => this.boxes.forEach((x, j) => { x.r.style.strokeWidth = j === b ? 6 : 3; x.r.style.fill = j === b ? "#F6F8FB" : "#fff"; });
      const f = t => { if (!ok()) return; const e = (t - t0) % per, a = Math.floor(e / (RIDE + STAY)), q = e - a * (RIDE + STAY);
        if (q < RIDE) { const [p0, p1] = A[a], u = q / RIDE; this.dot.setAttribute("opacity", 1); this.dot.setAttribute("cx", p0[0] + (p1[0] - p0[0]) * u); this.dot.setAttribute("cy", p0[1] + (p1[1] - p0[1]) * u); lit(a === 0 ? 0 : a); }
        else { this.dot.setAttribute("opacity", 0); lit(next[a]); }
        requestAnimationFrame(f); };
      requestAnimationFrame(f);
    },
    nn(j, obsIds) { return obsIds.slice().sort((u, v) => dist(this.D.P[u], this.D.P[j]) - dist(this.D.P[v], this.D.P[j])).slice(0, KNN); },
    lines(g, j, obsIds, col, w = 3) { const { sx, sy, D } = this;
      this.nn(j, obsIds).forEach(k => el("line", { x1: sx(D.P[j][0]), y1: sy(D.P[j][1]), x2: sx(D.P[k][0]), y2: sy(D.P[k][1]), stroke: col, "stroke-width": w, "stroke-dasharray": "8 6" }, g)); },
    // circ (0..1): after the run, circle every outlying family the search reached (as on the previous slide)
    drawPicks(n, withLines, circ = 0) {
      const { sx, sy, D } = this; this.gL.innerHTML = ""; this.gN.innerHTML = ""; this.gT.innerHTML = "";
      const ids = this.seq.slice(0, n);
      if (withLines && n) this.lines(this.gL, ids[n - 1], D.init.concat(ids.slice(0, n - 1)), C.base, 3);
      ids.forEach((j, i) => el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: i === n - 1 && withLines ? 13 : 10, style: `fill:${C.base};stroke:#fff;stroke-width:2.5` }, this.gN));
      this.lgOdd.style.opacity = circ > 0 ? 1 : 0;
      if (circ <= 0) return;
      const g = el("g", { opacity: circ }, this.gT);
      D.fams.forEach((f, fi) => { if (!f.some(j => ids.includes(j))) return;
        const pts = f.map(j => [sx(D.P[j][0]), sy(D.P[j][1])]), cx = pts.reduce((t, p) => t + p[0], 0) / pts.length, cy = pts.reduce((t, p) => t + p[1], 0) / pts.length;
        const R = Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy))) + 18;
        el("circle", { cx, cy, r: R * (0.6 + 0.4 * circ), style: `fill:rgba(206,46,49,0.07);stroke:${C.ours};stroke-width:3.5` }, g);
        if (fi === 0) { const b = D.fams[1].map(j => [sx(D.P[j][0]), sy(D.P[j][1])]), by = b.reduce((t, p) => t + p[1], 0) / b.length, bR = Math.max(...b.map(p => Math.hypot(p[0] - b.reduce((t, q) => t + q[0], 0) / b.length, p[1] - by))) + 18;
          txt(g, cx + 10, (cy + R + by - bR) / 2 + 10, "unexpected!", { "text-anchor": "middle", style: `font-size:36px;font-weight:700;fill:${C.ours};stroke:#fff;stroke-width:8px;paint-order:stroke;stroke-linejoin:round` }); } });
    },
    render(s, k, o) {
      const tok = (this.tok = (this.tok || 0) + 1), ok = () => tok === this.tok && s.classList.contains("active"), { sx, sy, D } = this;
      this.dot.setAttribute("opacity", 0); this.loop.classList.remove("flowing");
      // click 1: highlight the GP surrogate; click 2: highlight the novelty acquisition (and run the search on the left)
      const hi = k === 1 ? 0 : k >= 2 ? 2 : -1;
      this.boxes.forEach((x, j) => { x.r.style.strokeWidth = j === hi ? 6 : 3; x.r.style.fill = j === hi ? "#F6F8FB" : "#fff"; });
            this.iter.textContent = ""; this.gL.innerHTML = ""; this.gN.innerHTML = ""; this.gT.innerHTML = ""; this.lgOdd.style.opacity = 0;
      if (k < 2) return;   // BEACON loop on the right; the search runs on click 2
      if (false) { // (unused) low vs high novelty candidate
        [[this.low, "#E07B00", "low novelty", 46, 52, "start"], [this.high, C.ours, "high novelty: test this next", 26, 10, "start"]].forEach(([j, col, lab, dx, dy, anc]) => {
          this.lines(this.gL, j, D.init, col, 3.5);
          el("circle", { cx: sx(D.P[j][0]), cy: sy(D.P[j][1]), r: 13, style: `fill:#fff;stroke:${col};stroke-width:4.5` }, this.gT);
          txt(this.gT, sx(D.P[j][0]) + dx, sy(D.P[j][1]) + dy, lab, { "text-anchor": anc, style: `font-size:42px;font-weight:700;fill:${col};stroke:#fff;stroke-width:9px;paint-order:stroke;stroke-linejoin:round` }); });
        return;
      }
      const N = this.seq.length;
      if (k === 2 && o.forward && !o.instant) { let n = 0; const tick = () => { if (!ok()) return; n++; this.drawPicks(n, true); this.iter.textContent = `Iteration ${n} of ${N}`; if (n < N) setTimeout(tick, 330); else setTimeout(() => ok() && animate(700, u => ok() && this.drawPicks(N, false, u)), 500); }; setTimeout(tick, 300); }
      else { this.drawPicks(N, false, 1); this.iter.textContent = `Iteration ${N} of ${N}`; }
    },
  };











  /* ---------------------------------------------------------------- slide 2: two motivating examples (MOF, flowsheet) */
  // one scene definition, two slides: the MOF example, then the process example
  /* ---------------------------------------------------------------- slide 4 header: x -> expensive black box -> f(x), plays on entry */
  S.bbintro = {
    init(s) {
      const q = id => s.querySelector("#" + id);
      Object.assign(this, { parts: ["bb-x", "bb-a1", "bb-box", "bb-a2", "bb-f", "bb-q"].map(q), dot: q("bb-dot"), ring: q("bb-ring"), svg: q("bb-svg") });
    },
    setRing(u) { if (u <= 0) return this.ring.setAttribute("d", ""); const a = Math.min(u, 0.999) * 2 * Math.PI, cx = 764, cy = 60, r = 14;
      this.ring.setAttribute("d", `M${cx},${cy - r} A${r},${r} 0 ${a > Math.PI ? 1 : 0} 1 ${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`); },
    render(s, k, o) {
      const tok = (this.tok = (this.tok || 0) + 1), ok = () => tok === this.tok && s.classList.contains("active");
      const [X, A1, BOX, A2, F, Q] = this.parts, dot = this.dot, show = (n, v) => { n.style.opacity = v; };
      const fade = (n, d, next) => animate(d, u => ok() && show(n, u), () => ok() && next && next());
      // move the experiment dot along a polyline
      const move = (pts, d, next) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        dot.setAttribute("opacity", 1);
        animate(d, u => { if (!ok()) return; const t = u * L.at(-1); let i = 1; while (i < L.length - 1 && L[i] < t) i++;
          const w = (t - L[i - 1]) / (L[i] - L[i - 1] || 1); dot.setAttribute("cx", pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * w); dot.setAttribute("cy", pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * w); },
          () => { if (!ok()) return; dot.setAttribute("opacity", 0); next && next(); }); };
      const run = (d, next) => animate(d, u => ok() && this.setRing(u), () => { if (!ok()) return; this.setRing(0); next && next(); });
      const IN = [[370, 60], [452, 60]], OUT = [[792, 60], [874, 60]], BACK = [[1039, 100], [1039, 150], [190, 150], [190, 100]];
      // one experiment: into the black box, out to f(x), back through the feedback loop to the next x
      const cycle = () => { if (!ok()) return; move(IN, 550, () => run(1200, () => move(OUT, 550, () => move(BACK, 1600, () => setTimeout(cycle, 300))))); };
      this.setRing(0); dot.setAttribute("opacity", 0);
      if (k === 0 && (o.entering || !o.instant)) {   // build the diagram when the slide opens
        this.svg.classList.remove("flowing"); this.parts.forEach(n => show(n, 0));
        const seq = [n => fade(X, 450, n), n => fade(A1, 300, n), n => fade(BOX, 450, n), n => move(IN, 550, n), n => run(1200, n),
                     n => fade(A2, 300, n), n => move(OUT, 550, n), n => fade(F, 450, n), n => fade(Q, 500, n),
                     n => { this.svg.classList.add("flowing"); move(BACK, 1600, n); }, () => setTimeout(cycle, 300)];
        const step = i => ok() && seq[i](() => step(i + 1));
        setTimeout(() => step(0), 300);
      } else { this.parts.forEach(n => show(n, 1)); this.svg.classList.add("flowing"); setTimeout(cycle, 600); }
    },
  };

  const makeMotiv = part => ({
    steps: 2,
    init(s) {
      const svg = s.querySelector(part === "mof" ? "#motiv-svg" : "#motiv2-svg"); this.svg = svg;
      const defs = el("defs", {}, svg);
      el("marker", { id: "mv-ar-" + part, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, defs).appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", fill: C.ink }));
      el("marker", { id: "mv-arr-" + part, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: "auto-start-reverse" }, defs).appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", style: `fill:${C.ours}` }));
      const T = (g, x, y, t, st, a) => txt(g, x, y, t, Object.assign({ style: st || "font-size:25px" }, a || {}));
      const clock = (g, cx, cy, label) => { el("circle", { cx, cy, r: 30, fill: "none", stroke: "#DCE3EA", "stroke-width": 7 }, g);
        const arc = el("path", { fill: "none", stroke: C.ink, "stroke-width": 7, "stroke-linecap": "round" }, g);
        T(g, cx + 44, cy - 4, label[0], "font-size:23px"); T(g, cx + 44, cy + 22, label[1], "font-size:21px;fill:#6B7F93");
        return u => { if (u <= 0) { arc.setAttribute("d", ""); return; } const a = Math.min(u, 0.999) * 2 * Math.PI; arc.setAttribute("d", `M${cx},${cy - 30} A30,30 0 ${a > Math.PI ? 1 : 0} 1 ${cx + 30 * Math.sin(a)},${cy - 30 * Math.cos(a)}`); }; };
      // mini-plot with the (shaded) black-box function f(x) and the evaluated points
      const plot = (g, x0, y0, w, h, ylab, f, xlab) => {
        const sx = x => x0 + 8 + x * (w - 16), sy = v => y0 + h - (v / 4) * (h - 14);
        const xs = Array.from({ length: 121 }, (_, i) => i / 120), ys = xs.map(f);
                el("path", { d: pathOf(xs.map(sx), ys.map(sy)), fill: "none", stroke: "#000", "stroke-width": 3, "stroke-dasharray": "8 6", opacity: 0.55 }, g);
        T(g, x0 + w - 4, y0 + 6, "black-box f(x)", "font-size:25px;fill:#6B7F93;font-style:italic", { "text-anchor": "end" });
        el("circle", { cx: x0 + 10, cy: y0 + h + 72, r: 9, fill: "#fff", stroke: "#000", "stroke-width": 3 }, g); T(g, x0 + 28, y0 + h + 81, "initial data", "font-size:27px;fill:#6B7F93");
        el("circle", { cx: x0 + 250, cy: y0 + h + 72, r: 9, fill: C.ours }, g); T(g, x0 + 268, y0 + h + 81, "new experiments", "font-size:27px;fill:#6B7F93");
        el("line", { x1: x0, x2: x0 + w, y1: y0 + h, y2: y0 + h, stroke: C.ink, "stroke-width": 2 }, g); el("line", { x1: x0, x2: x0, y1: y0 - 8, y2: y0 + h, stroke: C.ink, "stroke-width": 2 }, g);
        if (xlab) T(g, x0 + w / 2, y0 + h + 34, xlab, "font-size:28px", { "text-anchor": "middle" });
        else T(g, x0 + w / 2, y0 + h + 34, "x", "font-size:32px;font-style:italic", { "text-anchor": "middle" });
        T(g, x0 - 16, y0 + h / 2, ylab, "font-size:28px", { "text-anchor": "middle", transform: `rotate(-90 ${x0 - 16} ${y0 + h / 2})` });
        const init = el("g", {}, g), pts = el("g", {}, g);
        return { pts, init, f, sx, sy };
      };

      /* ---- MOF panel ---- */
      const gm = this.gm = setStep(el("g", {}, svg), 1);
      if (part !== "mof") gm.style.display = "none";
      T(gm, 740, 34, "Materials: which MOF pore size next?", "font-size:34px", { "text-anchor": "middle" });
      this.mofG = el("g", {}, gm);
      this.chips = T(gm, 120, 572, "", "font-size:27px");
      this.mofClock = clock(gm, 90, 112, ["molecular simulation", "hours per candidate"]);
      const fm = x => 1.3 + 0.7 * Math.sin(6.5 * x + 0.6) + 1.6 * Math.exp(-(((x - 0.8) / 0.08) ** 2)) + 0.4 * x;
      this.mofPlot = plot(gm, 660, 110, 780, 400, "CO₂ uptake", fm, "pore size, x");
      // one MOF type (fixed metal + linker chemistry); the only design variable is the pore size
      this.mof0 = { x: 0.55, init: [0.05, 0.35, 0.55] };
      this.mofs = [0.15, 0.95, 0.7, 0.25, 0.86, 0.77, 0.81].map(x => ({ x }));

      /* ---- flowsheet panel ---- */
      const gf = this.gf = setStep(el("g", {}, svg), 1);
      if (part !== "proc") gf.style.display = "none";
      const X0 = 40;
      T(gf, 740, 34, "Processes: which operating conditions next?", "font-size:34px", { "text-anchor": "middle" });
      const box = (x, y, w, h, t) => { const r = el("rect", { x, y, width: w, height: h, rx: 10, fill: "#fff", stroke: C.ink, "stroke-width": 2.5 }, gf); T(gf, x + w / 2, y + h / 2 + 8, t, "font-size:24px", { "text-anchor": "middle" }); return r; };
      const flow = d => el("path", { d, class: "flow", stroke: C.base, "stroke-width": 3, fill: "none", "marker-end": `url(#mv-ar-${part})` }, gf);
      T(gf, X0, 126, "feed", "font-size:21px");
      flow(`M${X0},135 H${X0 + 96}`);
      this.reactor = box(X0 + 100, 92, 130, 86, "Reactor");
      flow(`M${X0 + 230},135 H${X0 + 296}`);
      box(X0 + 300, 92, 140, 86, "Separator");
      flow(`M${X0 + 440},135 H${X0 + 520}`); T(gf, X0 + 526, 141, "product", "font-size:21px");
      flow(`M${X0 + 370},178 V232 H${X0 + 165} V182`); T(gf, X0 + 268, 254, "recycle", "font-size:21px;fill:#6B7F93", { "text-anchor": "middle" });
      this.sliders = ["Reactor T", "Pressure", "Recycle ratio"].map((name, i) => {
        const y = 336 + i * 64, x1 = X0 + 180, x2 = X0 + 520;
        T(gf, X0, y + 8, name, "font-size:26px");
        el("line", { x1, x2, y1: y, y2: y, stroke: "#DCE3EA", "stroke-width": 6, "stroke-linecap": "round" }, gf);
        const knob = el("circle", { cx: x1, cy: y, r: 13, fill: C.base, stroke: "#fff", "stroke-width": 2 }, gf);
        return { knob, x1, x2 };
      });
      this.fsClock = clock(gf, X0 + 50, 568, ["process simulation", "or pilot-plant run"]);
      const ff = x => 0.6 + 2.2 * Math.exp(-(((x - 0.3) / 0.12) ** 2)) + 1.4 * Math.exp(-(((x - 0.72) / 0.2) ** 2));
      this.fsPlot = plot(gf, 700, 110, 740, 400, "throughput", ff);
      this.initPts(this.mofPlot, this.mof0.init);
      this.ops0 = { u: [0.55, 0.4, 0.5] }; this.opsInit = [0.1, 0.55, 0.9]; this.initPts(this.fsPlot, this.opsInit);
      this.ops = [0.7, 0.42, 0.82, 0.22, 0.62, 0.34, 0.3].map((x, i) => ({ x, u: [x, 0.2 + 0.6 * ((x * 3.7 + i * 0.3) % 1), 0.15 + 0.7 * ((x * 2.3 + 0.4) % 1)] }));

      return;   // the x -> black box -> f(x) summary now opens the next slide

      const ga = setStep(el("g", {}, svg), 3), y = 598;
      const ab = (x, w, t, dark) => { el("rect", { x, y, width: w, height: 62, rx: 10, fill: dark ? C.ink : "#fff", stroke: C.ink, "stroke-width": 2 }, ga); T(ga, x + w / 2, y + 40, t, `font-size:26px;fill:${dark ? "#fff" : C.ink}`, { "text-anchor": "middle" }); };
      ab(2, 330, "x = framework / conditions"); el("path", { d: `M332,${y + 31} H388`, stroke: C.ink, "stroke-width": 2.5, "marker-end": `url(#mv-ar-${part})` }, ga);
      ab(392, 290, "expensive black box", true); el("path", { d: `M682,${y + 31} H738`, stroke: C.ink, "stroke-width": 2.5, "marker-end": `url(#mv-ar-${part})` }, ga);
      ab(742, 390, "f(x) = CO₂ uptake / throughput");
      T(ga, 1160, y + 26, "Which x should", `font-size:34px;fill:${C.ours}`); T(ga, 1160, y + 60, "we try next?", `font-size:34px;fill:${C.ours}`);
    },
    drawMOF(m, u, prev) { // lattice of metal nodes joined by linkers; spacing = pore size
      const g = this.mofG; g.innerHTML = "";
      const px = prev ? prev.x + (m.x - prev.x) * u : m.x, cx = 270, cy = 330, L = 55 + 65 * px, wrap = el("g", {}, g);
      const P = (a, b) => [cx + (a - 1) * L * 1.5, cy + (b - 1) * L * 1.5];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) [[1, 0], [0, 1]].forEach(([da, db]) => { if (a + da > 2 || b + db > 2) return;
        const [x1, y1] = P(a, b), [x2, y2] = P(a + da, b + db), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        el("line", { x1, y1, x2, y2, stroke: "#8C99A6", "stroke-width": 4 }, wrap);
        const r = 11, hex = Array.from({ length: 6 }, (_, q) => { const t = Math.PI / 6 + (q * Math.PI) / 3 + (da ? Math.PI / 6 : 0); return `${(mx + r * Math.cos(t)).toFixed(1)},${(my + r * Math.sin(t)).toFixed(1)}`; }).join(" ");
        el("polygon", { points: hex, fill: "#fff", stroke: "#6B7F93", "stroke-width": 2.5 }, wrap);
      });
      // shaded pores + a dimension arrow across one pore
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const [x, y] = P(a, b), d = L * 1.5;
        el("rect", { x: x + 18, y: y + 18, width: d - 36, height: d - 36, rx: 8, style: "fill:#CE2E31;fill-opacity:0.08" }, wrap); }
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const [x, y] = P(a, b); el("rect", { x: x - 15, y: y - 15, width: 30, height: 30, rx: 5, transform: `rotate(45 ${x} ${y})`, fill: "#1F77B4", stroke: "#fff", "stroke-width": 2 }, wrap); }
      const [ax, ay] = P(0, 1), bx = P(1, 1)[0], yy = ay - L * 0.75;
      el("line", { x1: ax + 22, x2: bx - 22, y1: yy, y2: yy, stroke: C.ours, "stroke-width": 3, "marker-start": "url(#mv-arr-mof)", "marker-end": "url(#mv-arr-mof)" }, wrap);
      const pore = (4 + 16 * px).toFixed(1);
      this.chips.innerHTML = "";
      [["MOF type", "fixed"], ["pore size", pore + " Å"]].forEach(([k, v], j) => { const t = el("tspan", { x: 120, dy: j ? 36 : 0 }, this.chips);
        t.innerHTML = `<tspan style="fill:#6B7F93">${k}</tspan>  ` + (j ? `<tspan style="fill:${C.ours};font-weight:700">${v}</tspan>` : v); });
    },
    drawOps(i, u) { const o = i < 0 ? this.ops0 : this.ops[i], prev = i <= 0 ? this.ops0 : this.ops[i - 1];
      this.sliders.forEach((sl, j) => { const a = prev.u[j] + (o.u[j] - prev.u[j]) * u; sl.knob.setAttribute("cx", sl.x1 + a * (sl.x2 - sl.x1)); });
    },
    addPt(P, x, last) { [...P.pts.children].forEach(c => c.setAttribute("r", 9));
      el("circle", { cx: P.sx(x), cy: P.sy(P.f(x)), r: last ? 13 : 9, fill: C.ours, stroke: "#fff", "stroke-width": 2 }, P.pts); },
    initPts(P, xs) { P.pts.innerHTML = ""; xs.forEach(x => el("circle", { cx: P.sx(x), cy: P.sy(P.f(x)), r: 10, fill: "#fff", stroke: "#000", "stroke-width": 3 }, P.init)); },
    run(P, list, draw, clk, final) { P.pts.innerHTML = "";
      const n = list.length;
      if (final) { draw(n - 1, 1); list.forEach((m, i) => this.addPt(P, m.x, i === n - 1)); clk(0); return; }
      const tok = this.tok; const one = i => { if (tok !== this.tok || i >= n) return;
        animate(350, u => tok === this.tok && draw(i, u), () => animate(500, u => tok === this.tok && clk(u), () => { if (tok !== this.tok) return; clk(0); this.addPt(P, list[i].x, true); setTimeout(() => one(i + 1), 150); })); };
      one(0); },
    render(s, k, o) {
      this.tok = (this.tok || 0) + 1;
      this.svg.classList.toggle("flowing", part === "proc" && k >= 2);
      const live = j => k === j && o.forward && !o.instant;
      if (part === "mof") {
        if (k < 2) { this.mofPlot.pts.innerHTML = ""; this.drawMOF(this.mof0, 1); this.mofClock(0); }
        else this.run(this.mofPlot, this.mofs, (i, u) => this.drawMOF(this.mofs[i], u, i ? this.mofs[i - 1] : this.mof0), this.mofClock, !live(2));
      } else {
        if (k < 2) { this.fsPlot.pts.innerHTML = ""; this.drawOps(-1, 1); this.fsClock(0); }
        else this.run(this.fsPlot, this.ops, (i, u) => this.drawOps(i, u), this.fsClock, !live(2));
      }
    },
  });
  S.motiv = makeMotiv("mof");
  S.motivproc = makeMotiv("proc");
  /* ---------------------------------------------------------------- Part II intro: highlight moves from problem 1 to problem 2 */
  S.part2focus = { steps: 1, render(s, k) { s.classList.toggle("p2on", k >= 1); } };

  /* ---------------------------------------------------------------- slide 4: the two problems on the BO loop */
  S.problems = {
    steps: 3,
    init(s) {
      this.slide = s;
      const svg = s.querySelector("#prob-loop"), cx = 300, cy = 300, R = 205;
      const defs = el("defs", {}, svg);
      el("marker", { id: "pl-ar", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }, defs).appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", fill: C.ink3 }));
      // loop arcs between three nodes (angles in degrees, clockwise from top)
      const ang = [-90, 30, 150], P = a => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
      ang.forEach((a0, i) => { const a1 = ang[(i + 1) % 3] + (i === 2 ? 360 : 0), s0 = a0 + 34, s1 = a1 - 34, [x0, y0] = P(s0), [x1, y1] = P(s1);
        el("path", { d: `M${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1}`, fill: "none", stroke: C.ink3, "stroke-width": 3, "marker-end": "url(#pl-ar)" }, svg); });
      this.dot = el("circle", { r: 7, fill: C.base }, svg);
      const nodes = [["Model", "fit GP surrogate"], ["Decide", "maximize α(x)"], ["Experiment", "observe f(x)"]];
      this.nodes = nodes.map(([h, t], i) => { const [x, y] = P(ang[i]), g = el("g", {}, svg);
        const r = el("rect", { x: x - 112, y: y - 46, width: 224, height: 92, rx: 12, fill: "#fff", stroke: C.ink, "stroke-width": 2.5 }, g);
        txt(g, x, y - 6, h, { "text-anchor": "middle", style: "font-size:28px" });
        txt(g, x, y + 26, t, { "text-anchor": "middle", style: "font-size:21px;fill:#6B7F93" });
        const b = el("g", { opacity: 0 }, g); el("circle", { cx: x - 112, cy: y - 46, r: 20, fill: C.ours }, b);
        txt(b, x - 112, y - 37, String(i + 1), { "text-anchor": "middle", style: "font-size:24px;fill:#fff" });
        return { r, b }; });
      // goal in the centre (problem 3 changes it)
      this.goal = el("g", {}, svg);
      txt(this.goal, cx, cy - 62, "goal", { "text-anchor": "middle", style: "font-size:22px;fill:#6B7F93;font-style:italic" });
      this.goalT = txt(this.goal, cx, cy - 26, "find max f(x)", { "text-anchor": "middle", style: "font-size:28px" });
      this.strike = el("line", { x1: cx - 85, x2: cx - 85, y1: cy - 36, y2: cy - 36, stroke: C.ours, "stroke-width": 3 }, this.goal);
      this.goal2 = txt(this.goal, cx, cy + 10, "discover what is possible?", { "text-anchor": "middle", style: `font-size:23px;fill:${C.ours};font-style:italic`, opacity: 0 });
      this.b3 = el("g", { opacity: 0 }, svg); el("circle", { cx: cx - 118, cy: cy - 36, r: 20, fill: C.ours }, this.b3);
      txt(this.b3, cx - 118, cy - 27, "2", { "text-anchor": "middle", style: "font-size:24px;fill:#fff" });
      this.P = P; this.ang = ang;
      this.minis(s);
    },
    minis(s) {
      // 1: same 6 points look dense in 1-D, sparse in 2-D, hopeless in 100-D
      const m1 = s.querySelector("#mini-hd"), pts = [0.1, 0.27, 0.45, 0.62, 0.8, 0.93], q = [0.7, 0.2, 0.9, 0.35, 0.6, 0.1];
      el("line", { x1: 8, x2: 70, y1: 92, y2: 92, stroke: C.ink, "stroke-width": 2 }, m1); pts.forEach(p => el("circle", { cx: 8 + 62 * p, cy: 92, r: 4, fill: C.ink }, m1));
      el("rect", { x: 88, y: 30, width: 62, height: 62, fill: "none", stroke: C.ink, "stroke-width": 2 }, m1); pts.forEach((p, i) => el("circle", { cx: 88 + 62 * p, cy: 30 + 62 * q[i], r: 4, fill: C.ink }, m1));
      txt(m1, 36, 116, "d = 1", { "text-anchor": "middle", style: "font-size:17px;fill:#6B7F93" }); txt(m1, 119, 116, "d = 2", { "text-anchor": "middle", style: "font-size:17px;fill:#6B7F93" });
      txt(m1, 190, 70, "…", { "text-anchor": "middle", style: "font-size:30px" }); txt(m1, 190, 98, "d = 100", { "text-anchor": "middle", style: `font-size:17px;fill:${C.ours}` });
      // 2: acquisition with a local and a global maximum
      const m2 = s.querySelector("#mini-acq");
      if (m2) {
      const xs = Array.from({ length: 101 }, (_, i) => i / 100), a = x => 0.45 * Math.exp(-(((x - 0.22) / 0.09) ** 2)) + 0.9 * Math.exp(-(((x - 0.74) / 0.06) ** 2)) + 0.25 * Math.exp(-(((x - 0.5) / 0.08) ** 2));
      const X = x => 10 + 180 * x, Y = v => 100 - 80 * v;
      el("path", { d: pathOf(xs.map(X), xs.map(x => Y(a(x)))), fill: "none", stroke: C.base, "stroke-width": 3 }, m2);
      el("circle", { cx: X(0.22), cy: Y(a(0.22)), r: 7, fill: "#fff", stroke: C.ink, "stroke-width": 2.5 }, m2); txt(m2, X(0.22), Y(a(0.22)) - 14, "local", { "text-anchor": "middle", style: "font-size:17px;fill:#6B7F93" });
      el("circle", { cx: X(0.74), cy: Y(a(0.74)), r: 7, fill: C.ours }, m2); txt(m2, X(0.74), Y(a(0.74)) - 14, "global", { "text-anchor": "middle", style: `font-size:17px;fill:${C.ours}` });
      }
      // 3: outcome space -- one optimum vs. many diverse outcomes
      const m3 = s.querySelector("#mini-div"), cells = [[0, 2], [1, 0], [2, 3], [3, 1], [4, 2], [1, 3], [3, 3], [0, 0], [2, 1], [4, 0]], cols = [C.base, C.green, C.p3, C.gold, C.ours];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) el("rect", { x: 10 + i * 36, y: 8 + j * 26, width: 36, height: 26, fill: "none", stroke: C.rule }, m3);
      cells.forEach(([i, j], n) => el("circle", { cx: 28 + i * 36, cy: 21 + j * 26, r: 7, fill: cols[n % 5] }, m3));
      txt(m3, 100, 118, "outcome space", { "text-anchor": "middle", style: "font-size:16px;fill:#6B7F93" });
    },
    render(s, k) {
      // problem 1 = the model node; problem 2 = the goal (acquisition-optimization problem moved to backup)
      this.nodes.forEach((n, i) => { const on = k === 1 && i === 0; n.r.setAttribute("stroke", on ? C.ours : C.ink); n.r.setAttribute("stroke-width", on ? 4 : 2.5); n.b.setAttribute("opacity", k >= 1 && i === 0 ? 1 : 0); });
      this.slide.classList.toggle("pfocus", k >= 3);   // step 3: boxes slide to the centre, box 2 fades (Part I intro)
      const g3 = k >= 2; this.b3.setAttribute("opacity", g3 ? 1 : 0); this.goal2.setAttribute("opacity", g3 ? 1 : 0);
      this.goalT.style.fill = g3 ? "#9FB0C0" : C.ink; this.strike.setAttribute("x2", g3 ? 300 + 85 : 300 - 85);
      // travelling dot around the loop
      this.tok = (this.tok || 0) + 1; const tok = this.tok, t0 = performance.now(), R = 205;
      const tick = t => { if (tok !== this.tok || !this.slide.classList.contains("active")) return;
        const a = -90 + (((t - t0) / 30) % 360); const [x, y] = this.P(a); this.dot.setAttribute("cx", x); this.dot.setAttribute("cy", y); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    },
  };
})();
