/* Small SVG charting helpers with budget-driven reveal animations. No dependencies. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  let uid = 0;

  function niceTicks(a, b, n = 5) {
    const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const err = step0 / mag, step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const out = []; for (let v = Math.ceil(a / step) * step; v <= b + 1e-9 * span; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  const fmtNum = v => {
    const a = Math.abs(v);
    if (a >= 10000) return (v / 1000).toFixed(0) + "k";
    if (a >= 1000) return (v / 1000).toFixed(a % 1000 === 0 ? 0 : 1) + "k";
    if (a === 0) return "0";
    if (a < 0.1) return v.toFixed(2);
    if (a < 1) return +v.toFixed(2) + "";
    return String(+v.toFixed(2));
  };
  function interp(xs, ys, x) {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) if (xs[i] >= x) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + t * (ys[i] - ys[i - 1]); }
    return ys[ys.length - 1];
  }

  /* LineChart: series [{name,color,x,y(mid),lo,hi,width,dash}] */
  class LineChart {
    constructor(host, o) {
      this.o = Object.assign({ w: 460, h: 330, m: { l: 74, r: 18, t: 52, b: 62 }, xlabel: "Evaluations", ylabel: "", title: "", budgetLabel: "evaluations", showBudget: true, dot: true, bands: true }, o);
      const { w, h, m } = this.o;
      this.svg = el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, class: "chart" });
      host.appendChild(this.svg);
      this.pw = w - m.l - m.r; this.ph = h - m.t - m.b;
      const all = this.o.series;
      const xs = all.flatMap(s => s.x), ys = all.flatMap(s => (this.o.bands && s.lo ? s.lo.concat(s.hi) : s.y));
      this.x0 = o.xmin ?? Math.min(...xs); this.x1 = o.xmax ?? Math.max(...xs);
      let y0 = o.ymin ?? Math.min(...ys), y1 = o.ymax ?? Math.max(...ys);
      if (o.ymin === undefined && !o.ylog) { const pad = (y1 - y0) * 0.04; y0 -= pad; y1 += pad; }
      this.y0 = y0; this.y1 = y1; this.ylog = !!o.ylog;
      this.build();
      this.setProgress(o.initial ?? 0);
    }
    sx(x) { return this.o.m.l + ((x - this.x0) / (this.x1 - this.x0)) * this.pw; }
    sy(y) {
      if (this.ylog) { const a = Math.log10(this.y0), b = Math.log10(this.y1); return this.o.m.t + (1 - (Math.log10(Math.max(y, 1e-12)) - a) / (b - a)) * this.ph; }
      return this.o.m.t + (1 - (y - this.y0) / (this.y1 - this.y0)) * this.ph;
    }
    build() {
      const { m, w, h } = this.o, g = el("g", {}, this.svg);
      // grid + ticks
      const yt = this.o.yticks || (this.ylog ? (() => { const t = []; for (let p = Math.ceil(Math.log10(this.y0)); p <= Math.floor(Math.log10(this.y1)); p++) t.push(Math.pow(10, p)); return t; })() : niceTicks(this.y0, this.y1, 4));
      yt.forEach(v => {
        const y = this.sy(v); if (y < m.t - 1 || y > m.t + this.ph + 1) return;
        el("line", { x1: m.l, x2: m.l + this.pw, y1: y, y2: y, class: "gridline" }, g);
        el("text", { x: m.l - 8, y: y + 5, "text-anchor": "end", class: "tick" }, g).textContent = (this.o.yfmt || fmtNum)(v);
      });
      const xt = this.o.xticks || niceTicks(this.x0, this.x1, 4);
      xt.forEach(v => {
        const x = this.sx(v); if (x < m.l - 1 || x > m.l + this.pw + 1) return;
        el("line", { x1: x, x2: x, y1: m.t + this.ph, y2: m.t + this.ph + 5, stroke: "#9FB0C0" }, g);
        el("text", { x, y: m.t + this.ph + (this.o.tickDy || 22), "text-anchor": "middle", class: "tick" }, g).textContent = (this.o.xfmt || fmtNum)(v);
      });
      el("line", { x1: m.l, x2: m.l + this.pw, y1: m.t + this.ph, y2: m.t + this.ph, stroke: "#9FB0C0" }, g);
      el("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + this.ph, stroke: "#9FB0C0" }, g);
      if (this.o.title) el("text", this.o.centerTitle ? { x: w / 2, y: this.o.titleY || 20, "text-anchor": "middle", class: "chart-title" } : { x: m.l, y: this.o.titleY || 20, class: "chart-title" }, g).textContent = this.o.title;
      if (this.o.xlabel) el("text", { x: m.l + this.pw / 2, y: h - 14, "text-anchor": "middle", class: "axis-label" }, g).textContent = this.o.xlabel;
      if (this.o.ylabel) el("text", { x: 18, y: m.t + this.ph / 2, "text-anchor": "middle", class: "axis-label", transform: `rotate(-90 18 ${m.t + this.ph / 2})` }, g).textContent = this.o.ylabel;
      if (this.o.better) { // arrow showing direction of "better"
        const up = this.o.better === "up", x = m.l + 10, y = up ? m.t + 8 : m.t + this.ph - 8;
        el("text", { x, y: up ? y + 6 : y, "text-anchor": "start", class: "tick", "font-style": "italic" }, g).textContent = up ? "better ↑" : "better ↓";
      }
      // clip
      const id = "clip" + ++uid; const cp = el("clipPath", { id }, el("defs", {}, this.svg));
      this.clipRect = el("rect", { x: m.l - 2, y: m.t - 10, width: 0, height: this.ph + 20 }, cp);
      const pg = el("g", { "clip-path": `url(#${id})` }, this.svg);
      this.dots = [];
      this.o.series.forEach(s => {
        if (this.o.bands && s.lo) {
          const pts = s.x.map((x, i) => `${this.sx(x)},${this.sy(s.hi[i])}`).concat(s.x.map((x, i) => [x, i]).reverse().map(([x, i]) => `${this.sx(x)},${this.sy(s.lo[i])}`));
          el("polygon", { points: pts.join(" "), fill: s.color, opacity: s.bandOpacity ?? 0.17 }, pg);
        }
      });
      this.o.series.forEach(s => {
        const d = s.x.map((x, i) => (i ? "L" : "M") + this.sx(x).toFixed(1) + "," + this.sy(s.y[i]).toFixed(1)).join("");
        el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 3.5, "stroke-dasharray": s.dash || "", "stroke-linejoin": "round", "stroke-linecap": "round" }, pg);
      });
      // budget line + dots
      this.bl = el("line", { y1: m.t, y2: m.t + this.ph, class: "budget-line" }, this.svg);
      this.bt = el("text", { y: m.t - 8, "text-anchor": "end", class: "budget-text" }, this.svg);
      if (this.o.dot) this.o.series.forEach(s => this.dots.push([s, el("circle", { r: 6.5, fill: s.color, stroke: "#fff", "stroke-width": 2 }, this.svg)]));
      if (this.o.legend) {
        const lg = el("g", {}, this.svg); let lx = m.l + 10, ly = m.t + 14;
        this.o.series.forEach((s, i) => {
          const yy = ly + i * 22;
          el("line", { x1: lx, x2: lx + 24, y1: yy, y2: yy, stroke: s.color, "stroke-width": 4, "stroke-dasharray": s.dash || "" }, lg);
          el("text", { x: lx + 32, y: yy + 5, class: "tick", style: "fill:#333" }, lg).textContent = s.name;
        });
      }
    }
    setProgress(p) {
      this.p = p = Math.max(0, Math.min(1, p));
      const { m } = this.o, xv = this.x0 + p * (this.x1 - this.x0), X = this.sx(xv);
      this.clipRect.setAttribute("width", Math.max(0, X - m.l + 2));
      const show = this.o.showBudget && p > 0 && p < 1;
      this.bl.setAttribute("x1", X); this.bl.setAttribute("x2", X); this.bl.style.display = p > 0 && this.o.showBudget ? "" : "none";
      this.bt.setAttribute("x", Math.max(X, m.l + 120)); this.bt.style.display = p > 0 && this.o.showBudget ? "" : "none";
      const xr = this.x1 - this.x0 > 300 ? Math.round(xv / 10) * 10 : Math.round(xv);
      this.bt.textContent = `${xr.toLocaleString()} ${this.o.budgetLabel}`;
      this.dots.forEach(([s, c]) => {
        const ok = p > 0 && xv >= s.x[0];
        c.style.display = ok ? "" : "none";
        if (ok) { const xx = Math.min(xv, s.x[s.x.length - 1]); c.setAttribute("cx", this.sx(xx)); c.setAttribute("cy", this.sy(interp(s.x, s.y, xx))); }
      });
      if (this.o.onProgress) this.o.onProgress(xv, p);
    }
    play(dur = 2600, from = this.p, to = 1) {
      cancelAnimationFrame(this._raf);
      const t0 = performance.now();
      const tick = t => {
        const u = Math.min(1, (t - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        this.setProgress(from + (to - from) * (this.o.linear ? u : e));
        if (u < 1) this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
    }
    stop() { cancelAnimationFrame(this._raf); }
    valueAt(name, x) { const s = this.o.series.find(s => s.name === name); return interp(s.x, s.y, x); }
  }

  /* Bar chart (vertical) with grow animation; bars [{label,value,err,color}] */
  class BarChart {
    constructor(host, o) {
      this.o = Object.assign({ w: 640, h: 380, m: { l: 70, r: 20, t: 40, b: 80 } }, o);
      const { w, h, m } = this.o;
      this.svg = el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h }); host.appendChild(this.svg);
      const pw = w - m.l - m.r, ph = h - m.t - m.b, ymax = o.ymax;
      const sy = v => m.t + ph * (1 - v / ymax);
      niceTicks(0, ymax, 4).forEach(v => {
        el("line", { x1: m.l, x2: m.l + pw, y1: sy(v), y2: sy(v), class: "gridline" }, this.svg);
        el("text", { x: m.l - 8, y: sy(v) + 5, "text-anchor": "end", class: "tick" }, this.svg).textContent = v;
      });
      el("line", { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, stroke: "#9FB0C0" }, this.svg);
      if (o.ylabel) el("text", { x: 18, y: m.t + ph / 2, "text-anchor": "middle", class: "axis-label", transform: `rotate(-90 18 ${m.t + ph / 2})` }, this.svg).textContent = o.ylabel;
      if (o.title) el("text", this.o.centerTitle ? { x: w / 2, y: this.o.titleY || 20, "text-anchor": "middle", class: "chart-title" } : { x: m.l, y: this.o.titleY || 20, class: "chart-title" }, this.svg).textContent = o.title;
      const n = o.bars.length, slot = pw / n, bw = slot * 0.6;
      this.items = o.bars.map((b, i) => {
        const x = m.l + slot * i + (slot - bw) / 2;
        const r = el("rect", { x, width: bw, y: sy(0), height: 0, fill: b.color, rx: 3 }, this.svg);
        const e = b.err ? el("line", { x1: x + bw / 2, x2: x + bw / 2, y1: sy(b.value - b.err), y2: sy(b.value + b.err), stroke: "#333", "stroke-width": 2 }, this.svg) : null;
        const t = el("text", { x: x + bw / 2, y: sy(b.value) - (b.err ? 18 : 8) - (b.err ? (sy(b.value) - sy(b.value + b.err)) : 0), "text-anchor": "middle", class: "budget-text", style: "font-weight:600" }, this.svg);
        t.textContent = b.text ?? b.value.toFixed(2);
        b.label.split("\n").forEach((ln, j) => (el("text", { x: x + bw / 2, y: m.t + ph + 24 + j * 20, "text-anchor": "middle", class: "tick", style: "fill:#444;font-size:16px" }, this.svg).textContent = ln));
        return { b, r, e, t, sy };
      });
      this.set(0);
    }
    set(p) {
      this.items.forEach(({ b, r, e, t, sy }) => {
        const v = b.value * p; r.setAttribute("y", sy(v)); r.setAttribute("height", sy(0) - sy(v));
        if (e) e.style.opacity = p >= 1 ? 1 : 0; t.style.opacity = p >= 1 ? 1 : 0;
      });
    }
    play(dur = 1200) { const t0 = performance.now(); const f = t => { const u = Math.min(1, (t - t0) / dur); this.set(1 - Math.pow(1 - u, 3)); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  }

  window.Charts = { LineChart, BarChart, el, niceTicks, fmtNum, interp };
})();
