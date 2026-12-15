/* Minimal, dependency-free slide engine.
   - Slides: <section class="slide" data-scene="name" data-title="...">, notes in <aside class="notes" data-time="m:ss">.
   - Builds: elements with class "step" (optional data-step="k") appear at step k. Scenes (js/scenes.js) receive the
     step index and can animate anything (charts, canvases).
   Keys: → / Space / PgDn next · ← / PgUp previous · F fullscreen · S speaker view · O overview · B black screen
         G jump to slide · R replay current animation · H help · Home / End.                                         */
(function () {
  const SCENES = (window.SCENES = window.SCENES || {});
  const isPresenter = location.hash === "#presenter";
  let slides = [], cur = 0, stepIdx = 0, presenterWin = null, startTime = null;

  function parseTime(s) { if (!s) return 0; const [m, x] = s.split(":").map(Number); return m * 60 + (x || 0); }
  function fmt(t) { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }

  function setup() {
    slides = [...document.querySelectorAll("#stage > section.slide")];
    let main = 0, backup = 0;
    slides.forEach((s, i) => {
      // assign implicit step numbers
      let auto = 0;
      s.querySelectorAll(".step").forEach(el => {
        if (el.dataset.step) auto = Math.max(auto, +el.dataset.step); else el.dataset.step = ++auto;
      });
      const sc = SCENES[s.dataset.scene];
      s._nsteps = Math.max(auto, sc ? (typeof sc.steps === "function" ? sc.steps(s) : sc.steps || 0) : 0);
      const notes = s.querySelector("aside.notes");
      s._notes = notes ? notes.innerHTML : "";
      s._time = notes ? parseTime(notes.dataset.time) : 0;
      s._backup = s.hasAttribute("data-backup");
      s._label = s._backup ? "B" + (++backup) : String(++main);
      s._title = s.dataset.title || (s.querySelector("h1") ? s.querySelector("h1").textContent.trim() : "Slide " + s._label);
      if (!s.classList.contains("title-slide")) {
        const pn = document.createElement("div"); pn.className = "pageno"; pn.textContent = s._label; s.appendChild(pn);
      }
    });
    const totalMain = slides.filter(s => !s._backup).length;
    let cum = 0;
    slides.forEach(s => { s._cumStart = cum; if (!s._backup) cum += s._time; });
    slides.forEach((s, i) => {
      if (s._backup) return;
      const p = document.createElement("div"); p.className = "progress";
      p.innerHTML = `<div style="width:${(100 * (i + 1)) / totalMain}%"></div>`; s.appendChild(p);
    });
    window.DECK_TOTAL_TIME = cum;
  }

  function fit() {
    const st = document.getElementById("stage");
    const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    st.style.transform = `scale(${s})`;
  }

  function applySteps(s, k, opts) {
    s.querySelectorAll(".step").forEach(el => {
      const n = +el.dataset.step, until = el.dataset.until ? +el.dataset.until : Infinity;
      el.classList.toggle("hidden", !(k >= n && k < until));
    });
    const sc = SCENES[s.dataset.scene];
    if (sc && sc.render) { try { sc.render(s, k, opts); } catch (e) { console.error(e); } }
  }

  function go(i, k, opts = {}) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[i];
    if (k === "end") k = s._nsteps;
    k = Math.max(0, Math.min(s._nsteps, k || 0));
    if (i !== cur || opts.force) {
      const old = slides[cur];
      if (old && old !== s) { old.classList.remove("active"); const osc = SCENES[old.dataset.scene]; if (osc && osc.leave) osc.leave(old); }
      s.classList.add("active");
      const sc = SCENES[s.dataset.scene];
      if (sc && sc.init && !s._inited) { s._inited = true; try { sc.init(s); } catch (e) { console.error(e); } }
      cur = i; stepIdx = k;
      applySteps(s, k, { instant: true, entering: true });
    } else {
      const forward = k > stepIdx; stepIdx = k;
      applySteps(s, k, { instant: !forward, forward });
    }
    history.replaceState(null, "", `#/${cur + 1}/${stepIdx}`);
    if (startTime === null && (cur > 0 || stepIdx > 0)) startTime = Date.now();
    sync();
  }
  function next() { const s = slides[cur]; if (stepIdx < s._nsteps) go(cur, stepIdx + 1); else if (cur < slides.length - 1) go(cur + 1, 0); }
  function prev() { if (stepIdx > 0) go(cur, stepIdx - 1); else if (cur > 0) go(cur - 1, "end"); }
  window.DECK = { go, next, prev, get cur() { return cur; }, get step() { return stepIdx; } };

  /* ---------- speaker view ---------- */
  function state() {
    const s = slides[cur], n = slides[cur + 1];
    return { type: "state", i: cur, k: stepIdx, nsteps: s._nsteps, label: s._label, title: s._title, notes: s._notes,
      time: s._time, cumStart: s._cumStart, total: window.DECK_TOTAL_TIME, backup: s._backup,
      next: n ? n._label + " · " + n._title : "— end —", count: slides.length, startTime };
  }
  function sync() { if (presenterWin && !presenterWin.closed) presenterWin.postMessage(state(), "*"); }
  function openPresenter() {
    presenterWin = window.open(location.href.split("#")[0] + "#presenter", "deck-presenter", "width=1200,height=800");
    setTimeout(sync, 600); setTimeout(sync, 1500);
  }
  window.addEventListener("message", e => {
    const m = e.data || {};
    if (m.type === "nav") { if (m.dir === "next") next(); else if (m.dir === "prev") prev(); else if (m.dir === "goto") go(m.i, 0); else if (m.dir === "reset") { startTime = Date.now(); sync(); } }
    if (m.type === "hello") sync();
  });

  /* ---------- overview / help / jump ---------- */
  function toggleOverview(show) {
    const ov = document.getElementById("overview");
    const on = show !== undefined ? show : ov.style.display !== "block";
    if (on) {
      ov.innerHTML = '<div style="font-size:18px;margin-bottom:14px;color:#aaa">Click a slide (Esc to close)</div><div class="grid">' +
        slides.map((s, i) => `<div class="cell ${i === cur ? "cur" : ""} ${s._backup ? "backup" : ""}" data-i="${i}"><b>${s._label}</b>${s._title}<div style="color:#888;margin-top:6px">${s._time ? fmt(s._time) : ""}</div></div>`).join("") + "</div>";
      ov.querySelectorAll(".cell").forEach(c => c.onclick = () => { toggleOverview(false); go(+c.dataset.i, 0); });
    }
    ov.style.display = on ? "block" : "none";
  }
  let jumpBuf = "";
  function onKey(e) {
    const k = e.key;
    if (document.getElementById("overview").style.display === "block" && k === "Escape") return toggleOverview(false);
    if (/^[0-9]$/.test(k)) { jumpBuf += k; const j = document.getElementById("jump"); j.style.display = "block"; j.textContent = "Go to slide " + jumpBuf; return; }
    if (k === "Enter" && jumpBuf) { const t = jumpBuf; jumpBuf = ""; document.getElementById("jump").style.display = "none";
      const idx = slides.findIndex(s => s._label === t); if (idx >= 0) go(idx, 0); return; }
    if (k === "Escape" && jumpBuf) { jumpBuf = ""; document.getElementById("jump").style.display = "none"; return; }
    if (["ArrowRight", "PageDown", " ", "ArrowDown", "n", "N"].includes(k)) { e.preventDefault(); next(); }
    else if (["ArrowLeft", "PageUp", "ArrowUp", "p", "P", "Backspace"].includes(k)) { e.preventDefault(); prev(); }
    else if (k === "Home") go(0, 0);
    else if (k === "End") go(slides.findIndex(s => s._backup) > 0 ? slides.findIndex(s => s._backup) - 1 : slides.length - 1, "end");
    else if (k === "f" || k === "F") { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); }
    else if (k === "s" || k === "S") openPresenter();
    else if (k === "o" || k === "O") toggleOverview();
    else if (k === "b" || k === "B" || k === ".") { const b = document.getElementById("blackout"); b.style.display = b.style.display === "block" ? "none" : "block"; }
    else if (k === "h" || k === "H" || k === "?") { const h = document.getElementById("help"); h.style.display = h.style.display === "block" ? "none" : "block"; }
    else if (k === "r" || k === "R") { const s = slides[cur]; const k0 = stepIdx; if (k0 > 0) { applySteps(s, k0 - 1, { instant: true }); applySteps(s, k0, { forward: true }); } }
  }

  /* ---------- presenter window ---------- */
  function presenterMode() {
    document.title = "Speaker view";
    document.body.innerHTML = `
    <div id="pv" style="position:fixed;inset:0;background:#15171b;color:#e8e8e8;font-family:Segoe UI,Arial,sans-serif;display:grid;grid-template-columns:1fr 380px;gap:0">
      <div style="padding:26px 30px;overflow:auto">
        <div id="pv-title" style="font-size:30px;font-weight:600;margin-bottom:4px"></div>
        <div id="pv-step" style="font-size:16px;color:#9aa;margin-bottom:18px"></div>
        <div id="pv-notes" style="font-size:24px;line-height:1.5;color:#f2f2f2"></div>
      </div>
      <div style="background:#1d2025;padding:26px 24px;display:flex;flex-direction:column;gap:18px">
        <div><div style="color:#889;font-size:14px">ELAPSED</div><div id="pv-clock" style="font-size:54px;font-variant-numeric:tabular-nums;font-weight:300">0:00</div></div>
        <div><div style="color:#889;font-size:14px">PLANNED AT THIS SLIDE</div><div id="pv-plan" style="font-size:28px;font-variant-numeric:tabular-nums"></div><div id="pv-delta" style="font-size:18px"></div></div>
        <div><div style="color:#889;font-size:14px">THIS SLIDE</div><div id="pv-slidetime" style="font-size:24px"></div></div>
        <div><div style="color:#889;font-size:14px">NEXT</div><div id="pv-next" style="font-size:20px;color:#cfd"></div></div>
        <div style="margin-top:auto;display:flex;gap:10px">
          <button id="pv-prev" style="flex:1;font-size:20px;padding:12px">◀ Prev</button>
          <button id="pv-nextb" style="flex:1;font-size:20px;padding:12px">Next ▶</button></div>
        <button id="pv-reset" style="font-size:15px;padding:8px">Reset timer</button>
        <div style="font-size:13px;color:#778">Keys work here too (→ ← Space PgUp/PgDn).</div>
      </div></div>`;
    let st = null;
    const send = m => window.opener && window.opener.postMessage(m, "*");
    document.getElementById("pv-prev").onclick = () => send({ type: "nav", dir: "prev" });
    document.getElementById("pv-nextb").onclick = () => send({ type: "nav", dir: "next" });
    document.getElementById("pv-reset").onclick = () => send({ type: "nav", dir: "reset" });
    window.addEventListener("keydown", e => {
      if (["ArrowRight", "PageDown", " ", "ArrowDown"].includes(e.key)) { e.preventDefault(); send({ type: "nav", dir: "next" }); }
      if (["ArrowLeft", "PageUp", "ArrowUp"].includes(e.key)) { e.preventDefault(); send({ type: "nav", dir: "prev" }); }
    });
    window.addEventListener("message", e => {
      st = e.data; if (!st || st.type !== "state") return;
      document.getElementById("pv-title").textContent = `${st.label}. ${st.title}`;
      document.getElementById("pv-step").textContent = `build ${st.k} / ${st.nsteps}` + (st.backup ? "   ·   BACKUP SLIDE" : "");
      document.getElementById("pv-notes").innerHTML = st.notes || "<i>No notes.</i>";
      document.getElementById("pv-plan").textContent = `${fmt(st.cumStart)} → ${fmt(st.cumStart + st.time)}  (of ${fmt(st.total)})`;
      document.getElementById("pv-slidetime").textContent = st.time ? fmt(st.time) : "—";
      document.getElementById("pv-next").textContent = st.next;
    });
    setInterval(() => {
      if (!st) return;
      const el = st.startTime ? (Date.now() - st.startTime) / 1000 : 0;
      document.getElementById("pv-clock").textContent = fmt(el);
      const d = el - st.cumStart; const dd = document.getElementById("pv-delta");
      if (st.backup) { dd.textContent = ""; return; }
      if (el > st.cumStart + st.time) { dd.style.color = "#f88"; dd.textContent = `behind by ${fmt(el - st.cumStart - st.time)}`; }
      else { dd.style.color = "#8d8"; dd.textContent = d < 0 ? `ahead by ${fmt(-d)}` : "on time"; }
    }, 500);
    send({ type: "hello" });
    if (!window.opener) document.getElementById("pv-notes").innerHTML = "<i>Open this view from the main deck window by pressing <b>S</b> there; it follows that window.</i>";
  }

  window.addEventListener("DOMContentLoaded", () => {
    if (isPresenter) return presenterMode();
    setup(); fit();
    window.addEventListener("resize", fit);
    document.addEventListener("keydown", onKey);
    const m = location.hash.match(/#\/(\d+)\/(\d+)/);
    cur = -1;
    if (m) { cur = 0; go(+m[1] - 1, +m[2], { force: true }); } else { cur = 0; go(0, 0, { force: true }); }
  });
})();
