/* Current Affairs 2026 — mock tests, practice, analytics. No dependencies. */
(function () {
  "use strict";
  const Q = window.QUESTIONS, CH = window.CHAPTERS;
  const byId = new Map(Q.map(q => [q.id, q]));
  const app = document.getElementById("app");
  const LS_ATT = "ca26_attempts", LS_RUN = "ca26_running";

  // ---------- sections used in mock tests (chapter groups) ----------
  const SECTIONS = [
    { name: "Polity, Schemes & Appointments", ch: [2, 3, 7] },
    { name: "Economy, Budget & Reports", ch: [1, 9] },
    { name: "Science, Tech & Defence", ch: [0, 10] },
    { name: "Sports, Awards, Days & Books", ch: [4, 5, 6, 8] },
    { name: "National & International", ch: [11, 12] },
  ];

  // ---------- exam patterns ----------
  const EXAMS = {
    "wbpsc-misc": {
      title: "WBPSC Miscellaneous — General Knowledge",
      short: "WBPSC Misc GK", n: 75, minutes: 68, plus: 2, minus: 0.5,
      note: "Prelims GK part: 75 Qs × 2 marks, −0.5 per wrong. Full paper is 100 Qs in 90 min (incl. 25 arithmetic), so the GK share is timed at 68 min.",
    },
    "wbcs": {
      title: "WBCS Prelims style — Current Events",
      short: "WBCS CA", n: 100, minutes: 75, plus: 1, minus: 0.25,
      note: "WBCS prelims runs 200 Qs in 150 min, +1 / −0.25. This is a 100-question current-events block at the same pace.",
    },
    "ntpc": {
      title: "RRB NTPC CBT-1 — General Awareness",
      short: "NTPC GA", n: 40, minutes: 36, plus: 1, minus: 1 / 3,
      note: "CBT-1 has 40 GA Qs in a 100-Q, 90-min paper, −1/3 per wrong. GA share timed at 36 min.",
    },
    "ntpc-full": {
      title: "RRB NTPC length — 100 Current Affairs Qs",
      short: "NTPC 100", n: 100, minutes: 90, plus: 1, minus: 1 / 3,
      note: "Full CBT-1 length and timing, all questions from current affairs, −1/3 per wrong.",
    },
  };
  const SETS = 10;

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = sec => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const r2 = x => Math.round(x * 100) / 100;
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function shuffle(arr, rand) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function hashStr(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const attempts = () => load(LS_ATT, []);

  // ---------- build a paper ----------
  function buildPaper(examKey, set) {
    const ex = EXAMS[examKey];
    const pools = SECTIONS.map(s => Q.filter(q => s.ch.includes(q.c)).map(q => q.id));
    const total = pools.reduce((a, p) => a + p.length, 0);
    let quotas = pools.map(p => Math.floor(ex.n * p.length / total));
    let rem = ex.n - quotas.reduce((a, b) => a + b, 0);
    const fr = pools.map((p, i) => [ex.n * p.length / total - quotas[i], i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < rem; k++) quotas[fr[k][1]]++;
    const isRandom = set === "random";
    return SECTIONS.map((s, i) => {
      const seed = isRandom ? (Date.now() + i * 7919) : hashStr(examKey + "|" + s.name);
      const order = shuffle(pools[i], rng(seed));
      let ids;
      if (isRandom) ids = order.slice(0, quotas[i]);
      else { const start = ((+set - 1) * quotas[i]) % order.length; ids = []; for (let k = 0; k < quotas[i]; k++) ids.push(order[(start + k) % order.length]); }
      return { name: s.name, ids };
    }).filter(s => s.ids.length);
  }

  // ---------- router ----------
  window.addEventListener("hashchange", route);
  function route() {
    stopTicker();
    const h = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
    document.querySelectorAll(".nav a").forEach(a => a.classList.toggle("active", a.dataset.nav === (h[0] || "home") || (h[0] === "" && a.dataset.nav === "home")));
    window.scrollTo(0, 0);
    if (!h[0]) return viewHome();
    if (h[0] === "start") return viewStart(h[1], h[2]);
    if (h[0] === "exam") return viewExam();
    if (h[0] === "result") return viewResult(h[1]);
    if (h[0] === "practice") return viewPractice();
    if (h[0] === "bank") return viewBank();
    if (h[0] === "analytics") return viewAnalytics();
    viewHome();
  }

  // ---------- home ----------
  function viewHome() {
    const run = load(LS_RUN, null);
    const done = attempts();
    const doneKey = new Set(done.map(a => a.exam + "|" + a.set));
    let html = `<h1>Mock tests</h1><p class="sub">${Q.length} questions from ${CH.length} chapters. Each mock draws from every topic in proportion, split into ${SECTIONS.length} timed sections.</p>`;
    if (run) html += `<div class="card" style="border-color:var(--accent)"><h3>Test in progress</h3><div class="meta">${esc(run.title)} · ${run.set === "random" ? "Random set" : "Set " + run.set} · ${fmt(run.remaining)} left</div><div class="row"><a class="btn primary" href="#/exam">Resume</a><button class="btn ghost" id="discard">Discard</button></div></div><div style="height:12px"></div>`;
    html += `<div class="grid">`;
    for (const [k, ex] of Object.entries(EXAMS)) {
      html += `<div class="card"><h3>${esc(ex.title)}</h3><div class="meta">${ex.n} Qs · ${ex.minutes} min · +${r2(ex.plus)} / −${r2(ex.minus)}</div><p class="muted" style="font-size:13px;margin:0 0 10px">${esc(ex.note)}</p><div class="row">`;
      for (let s = 1; s <= SETS; s++) html += `<a class="btn small ${doneKey.has(k + "|" + s) ? "" : "ghost"}" href="#/start/${k}/${s}" title="${doneKey.has(k + "|" + s) ? "Attempted" : "Not attempted"}">${doneKey.has(k + "|" + s) ? "✓ " : ""}Set ${s}</a>`;
      html += `<a class="btn small primary" href="#/start/${k}/random">Random</a></div></div>`;
    }
    html += `</div><h2>Topic practice</h2><div class="grid">`;
    CH.forEach((c, i) => { const n = Q.filter(q => q.c === i).length; html += `<a class="card" href="#/practice?ch=${i}" style="color:inherit"><h3>${esc(c)}</h3><div class="meta">${n} questions · instant feedback</div></a>`; });
    html += `</div>`;
    app.innerHTML = html;
    const d = $("#discard"); if (d) d.onclick = () => { localStorage.removeItem(LS_RUN); viewHome(); };
  }

  // ---------- start screen ----------
  function viewStart(examKey, set) {
    const ex = EXAMS[examKey]; if (!ex) return viewHome();
    const paper = buildPaper(examKey, set);
    const per = ex.minutes * 60 / ex.n;
    app.innerHTML = `<h1>${esc(ex.title)}</h1><p class="sub">${set === "random" ? "Random set" : "Set " + set} · ${ex.n} questions · ${ex.minutes} minutes · +${r2(ex.plus)} correct, −${r2(ex.minus)} wrong, 0 skipped</p>
    <div class="tablewrap"><table><tr><th>Section</th><th>Questions</th><th>Section time</th></tr>
    ${paper.map(s => `<tr><td>${esc(s.name)}</td><td>${s.ids.length}</td><td>${fmt(s.ids.length * per)}</td></tr>`).join("")}</table></div>
    <h2>Options</h2>
    <div class="card"><div class="row" style="gap:16px">
      <label class="f">Section time limits<select id="secLim"><option value="0">Off — move freely (real exam style)</option><option value="1">On — each section locks when its time ends</option></select></label>
      <label class="f">Per-question alert<select id="qLim"><option value="0">Off</option><option value="${Math.round(per)}" selected>Warn after ${Math.round(per)}s (exam pace)</option><option value="60">Warn after 60s</option></select></label>
    </div><p class="muted" style="font-size:13px;margin:10px 0 0">The overall timer always runs. Time spent on every question and section is recorded for analytics.</p></div>
    <div class="row" style="margin-top:14px"><button class="btn primary" id="go">Start test</button><a class="btn ghost" href="#/">Back</a></div>`;
    $("#go").onclick = () => {
      const run = {
        exam: examKey, set, title: ex.title, plus: ex.plus, minus: ex.minus, total: ex.minutes * 60, remaining: ex.minutes * 60,
        secLimit: $("#secLim").value === "1", qAlert: +$("#qLim").value, per,
        sections: paper.map(s => ({ name: s.name, ids: s.ids, limit: Math.round(s.ids.length * per), used: 0, locked: false })),
        ans: {}, rev: {}, visited: {}, qtime: {}, cur: { s: 0, i: 0 }, started: Date.now(),
      };
      save(LS_RUN, run); location.hash = "#/exam";
    };
  }

  // ---------- running exam ----------
  let ticker = null, lastTick = 0, RUN = null;
  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } if (RUN) { save(LS_RUN, RUN); RUN = null; } }

  function viewExam() {
    RUN = load(LS_RUN, null);
    if (!RUN) { location.hash = "#/"; return; }
    renderExam();
    lastTick = Date.now();
    ticker = setInterval(tick, 1000);
  }
  function curId() { const s = RUN.sections[RUN.cur.s]; return s.ids[RUN.cur.i]; }
  function tick() {
    const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
    if (document.hidden) { /* still counts: real exams don't pause */ }
    RUN.remaining -= dt;
    const sec = RUN.sections[RUN.cur.s]; sec.used += dt;
    const id = curId(); RUN.qtime[id] = (RUN.qtime[id] || 0) + dt;
    if (RUN.remaining <= 0) { RUN.remaining = 0; return finishExam(true); }
    if (RUN.secLimit && sec.used >= sec.limit) {
      sec.locked = true;
      const nxt = RUN.sections.findIndex((s, i) => i > RUN.cur.s && !s.locked);
      if (nxt === -1) return finishExam(true);
      RUN.cur = { s: nxt, i: 0 }; renderExam(); toast("Section time over — moved to " + RUN.sections[nxt].name);
    }
    updateTimers();
    if (Math.round(RUN.remaining) % 5 === 0) save(LS_RUN, RUN);
  }
  function updateTimers() {
    const sec = RUN.sections[RUN.cur.s], id = curId(), qt = RUN.qtime[id] || 0;
    const o = $("#tOverall"), s = $("#tSection"), q = $("#tQuestion");
    if (!o) return;
    o.querySelector("b").textContent = fmt(RUN.remaining); o.classList.toggle("low", RUN.remaining < 300);
    s.querySelector("b").textContent = RUN.secLimit ? fmt(sec.limit - sec.used) : fmt(sec.used);
    s.classList.toggle("low", RUN.secLimit && sec.limit - sec.used < 60);
    q.querySelector("b").textContent = fmt(qt); q.classList.toggle("low", RUN.qAlert && qt > RUN.qAlert);
  }
  function status(id) {
    const a = RUN.ans[id] !== undefined, r = RUN.rev[id];
    if (r && a) return "revans"; if (r) return "rev"; if (a) return "ans"; if (RUN.visited[id]) return "na"; return "";
  }
  function renderExam() {
    const S = RUN.sections, cs = S[RUN.cur.s], id = curId(), q = byId.get(id);
    RUN.visited[id] = true;
    let gidx = 0; for (let k = 0; k < RUN.cur.s; k++) gidx += S[k].ids.length; gidx += RUN.cur.i + 1;
    const nTot = S.reduce((a, s) => a + s.ids.length, 0);
    const counts = { ans: 0, na: 0, rev: 0, nv: 0 };
    S.forEach(s => s.ids.forEach(x => { const st = status(x); if (st === "ans" || st === "revans") counts.ans++; else if (st === "rev") counts.rev++; else if (st === "na") counts.na++; else counts.nv++; }));
    app.innerHTML = `
    <div class="exam-head"><div><h3 style="margin:0">${esc(RUN.title)}</h3><div class="muted" style="font-size:13px">${RUN.set === "random" ? "Random set" : "Set " + RUN.set} · Q ${gidx}/${nTot}</div></div>
      <div class="timers"><div class="timer" id="tOverall">Overall left<b></b></div><div class="timer" id="tSection">${RUN.secLimit ? "Section left" : "Section time"}<b></b></div><div class="timer" id="tQuestion">This question<b></b></div></div></div>
    <div class="tabs">${S.map((s, i) => { const done = s.ids.filter(x => RUN.ans[x] !== undefined).length; const dis = RUN.secLimit && i !== RUN.cur.s; return `<button class="tab ${i === RUN.cur.s ? "active" : ""}" data-sec="${i}" ${dis ? "disabled" : ""}>${s.locked ? "🔒 " : ""}${esc(s.name)} · ${done}/${s.ids.length}</button>`; }).join("")}</div>
    <div class="exam-body"><div>
      <div class="qcard"><div class="qnum"><span>Question ${RUN.cur.i + 1} of ${cs.ids.length} in this section</span><span>${esc(CH[q.c])}</span></div>
        <div class="qtext">${esc(q.q)}</div>
        ${q.o.map((o, k) => `<button class="opt ${RUN.ans[id] === k ? "sel" : ""}" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></button>`).join("")}
        <div class="actions"><div class="row"><button class="btn" id="prev">‹ Prev</button><button class="btn" id="clear">Clear</button></div>
          <div class="row"><button class="btn" id="mark" style="color:var(--review)">${RUN.rev[id] ? "Unmark" : "Mark for review"} &amp; next</button>${RUN.secLimit && RUN.cur.i === cs.ids.length - 1 && RUN.cur.s < S.length - 1 ? `<button class="btn primary" id="nextSec">Save &amp; next section ›</button>` : `<button class="btn primary" id="next">Save &amp; next ›</button>`}</div></div>
      </div>
      <div class="row" style="margin-top:12px;justify-content:flex-end">${RUN.secLimit && RUN.cur.s < S.length - 1 ? `<button class="btn" id="endSec">Finish section early</button>` : ""}<button class="btn good" id="submit">Submit test</button></div>
    </div>
    <aside class="palette"><div class="muted" style="font-size:12px;margin-bottom:6px">${esc(cs.name)}</div>
      <div class="pal">${cs.ids.map((x, i) => `<button class="pb ${status(x)} ${i === RUN.cur.i ? "cur" : ""}" data-i="${i}">${i + 1}</button>`).join("")}</div>
      <div class="legend"><span><i style="background:var(--good)"></i>Answered ${counts.ans}</span><span><i style="background:var(--bad-soft);border:1px solid var(--bad)"></i>Not answered ${counts.na}</span><span><i style="background:var(--review)"></i>Review ${counts.rev}</span><span><i style="border:1px solid var(--line)"></i>Not visited ${counts.nv}</span></div>
    </aside></div>`;
    updateTimers();
    app.querySelectorAll(".opt").forEach(b => b.onclick = () => { RUN.ans[id] = +b.dataset.k; save(LS_RUN, RUN); renderExam(); });
    app.querySelectorAll(".pb").forEach(b => b.onclick = () => { RUN.cur.i = +b.dataset.i; renderExam(); });
    app.querySelectorAll(".tab").forEach(b => b.onclick = () => { if (b.disabled) return; RUN.cur = { s: +b.dataset.sec, i: 0 }; renderExam(); });
    $("#prev").onclick = () => move(-1);
    const nb = $("#next"); if (nb) nb.onclick = () => move(1);
    const ns = $("#nextSec"); if (ns) ns.onclick = () => { cs.locked = true; RUN.cur = { s: RUN.cur.s + 1, i: 0 }; renderExam(); };
    $("#clear").onclick = () => { delete RUN.ans[id]; renderExam(); };
    $("#mark").onclick = () => { if (RUN.rev[id]) delete RUN.rev[id]; else RUN.rev[id] = true; move(1); };
    $("#submit").onclick = confirmSubmit;
    const es = $("#endSec"); if (es) es.onclick = () => { cs.locked = true; RUN.cur = { s: RUN.cur.s + 1, i: 0 }; renderExam(); };
  }
  function move(d) {
    const S = RUN.sections; let { s, i } = RUN.cur; i += d;
    if (i >= S[s].ids.length) { if (RUN.secLimit) i = S[s].ids.length - 1; else if (s < S.length - 1) { s++; i = 0; } else i = S[s].ids.length - 1; }
    if (i < 0) { if (RUN.secLimit) i = 0; else if (s > 0) { s--; i = S[s].ids.length - 1; } else i = 0; }
    RUN.cur = { s, i }; save(LS_RUN, RUN); renderExam();
  }
  function confirmSubmit() {
    const all = RUN.sections.flatMap(s => s.ids), a = all.filter(x => RUN.ans[x] !== undefined).length;
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="card"><h3>Submit test?</h3><p class="muted">Answered ${a} of ${all.length}. ${all.length - a} unanswered. ${fmt(RUN.remaining)} still left.</p><div class="row"><button class="btn good" id="yes">Submit</button><button class="btn ghost" id="no">Keep going</button></div></div>`;
    document.body.appendChild(m);
    $("#no", m).onclick = () => m.remove();
    $("#yes", m).onclick = () => { m.remove(); finishExam(false); };
  }
  function finishExam(auto) {
    clearInterval(ticker); ticker = null;
    const R = RUN; RUN = null;
    const per = [];
    R.sections.forEach((s, si) => s.ids.forEach(id => { const q = byId.get(id); per.push({ id, c: q.c, s: si, sel: R.ans[id] ?? null, ok: R.ans[id] === q.a, t: Math.round(R.qtime[id] || 0), rev: !!R.rev[id] }); }));
    const att = makeAttempt({ type: "mock", exam: R.exam, set: R.set, title: R.title, plus: R.plus, minus: R.minus, per, secNames: R.sections.map(s => s.name), secTime: R.sections.map(s => Math.round(s.used)), timeUsed: Math.round(R.total - R.remaining), timeTotal: R.total, auto });
    localStorage.removeItem(LS_RUN);
    location.hash = "#/result/" + att.id;
  }
  function makeAttempt(o) {
    const c = o.per.filter(p => p.sel !== null && p.ok).length, w = o.per.filter(p => p.sel !== null && !p.ok).length;
    const att = Object.assign({ id: Date.now().toString(36), date: Date.now(), n: o.per.length, correct: c, wrong: w, skipped: o.per.length - c - w, score: r2(c * o.plus - w * o.minus), max: r2(o.per.length * o.plus) }, o);
    const list = attempts(); list.push(att); save(LS_ATT, list); return att;
  }
  function toast(msg) { const t = document.createElement("div"); t.className = "modal"; t.style.background = "transparent"; t.style.pointerEvents = "none"; t.innerHTML = `<div class="card" style="max-width:360px;pointer-events:auto">${esc(msg)}</div>`; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }

  // ---------- result ----------
  function viewResult(id) {
    const att = attempts().find(a => a.id === id);
    if (!att) { app.innerHTML = `<div class="empty">Result not found.</div>`; return; }
    const att2 = att.n - att.skipped;
    const secRows = (att.secNames || ["All questions"]).map((nm, si) => {
      const ps = att.per.filter(p => (att.secNames ? p.s === si : true));
      const c = ps.filter(p => p.sel !== null && p.ok).length, w = ps.filter(p => p.sel !== null && !p.ok).length, t = att.secTime ? att.secTime[si] : ps.reduce((a, p) => a + p.t, 0);
      return { nm, n: ps.length, c, w, sc: r2(c * att.plus - w * att.minus), acc: pct(c, c + w), t, avg: ps.length ? t / ps.length : 0 };
    });
    const chRows = CH.map((nm, ci) => { const ps = att.per.filter(p => p.c === ci); if (!ps.length) return null; const c = ps.filter(p => p.sel !== null && p.ok).length, w = ps.filter(p => p.sel !== null && !p.ok).length; return { nm, n: ps.length, c, w, acc: pct(c, c + w), t: ps.reduce((a, p) => a + p.t, 0) }; }).filter(Boolean);
    const avgT = att.per.reduce((a, p) => a + p.t, 0) / att.n;
    app.innerHTML = `<h1>${esc(att.title)}</h1><p class="sub">${att.type === "mock" ? (att.set === "random" ? "Random set" : "Set " + att.set) : "Practice"} · ${new Date(att.date).toLocaleString()}${att.auto ? " · auto-submitted when time ran out" : ""}</p>
    <div class="stats">
      <div class="stat"><div class="v">${att.score}<span class="muted" style="font-size:14px"> / ${att.max}</span></div><div class="l">Score</div></div>
      <div class="stat"><div class="v">${pct(att.correct, att2)}%</div><div class="l">Accuracy (of attempted)</div></div>
      <div class="stat"><div class="v good-t">${att.correct}</div><div class="l">Correct</div></div>
      <div class="stat"><div class="v bad-t">${att.wrong}</div><div class="l">Wrong (−${r2(att.wrong * att.minus)})</div></div>
      <div class="stat"><div class="v">${att.skipped}</div><div class="l">Skipped</div></div>
      <div class="stat"><div class="v">${fmt(att.timeUsed)}</div><div class="l">Time used${att.timeTotal ? " of " + fmt(att.timeTotal) : ""}</div></div>
      <div class="stat"><div class="v">${Math.round(avgT)}s</div><div class="l">Avg per question</div></div>
    </div>
    <h2>Section-wise</h2><div class="tablewrap"><table><tr><th>Section</th><th>Qs</th><th>Correct</th><th>Wrong</th><th>Score</th><th>Accuracy</th><th>Time</th><th>Avg/Q</th></tr>
    ${secRows.map(r => `<tr><td>${esc(r.nm)}</td><td>${r.n}</td><td class="good-t">${r.c}</td><td class="bad-t">${r.w}</td><td>${r.sc}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar"><span style="width:${r.acc}%"></span></div>${r.acc}%</div></td><td>${fmt(r.t)}</td><td>${Math.round(r.avg)}s</td></tr>`).join("")}</table></div>
    <h2>Topic-wise</h2><div class="tablewrap"><table><tr><th>Chapter</th><th>Qs</th><th>Correct</th><th>Wrong</th><th>Accuracy</th><th>Time</th></tr>
    ${chRows.map(r => `<tr><td>${esc(r.nm)}</td><td>${r.n}</td><td class="good-t">${r.c}</td><td class="bad-t">${r.w}</td><td>${r.acc}%</td><td>${fmt(r.t)}</td></tr>`).join("")}</table></div>
    <h2>Time on each question</h2><div class="card">${timeChart(att)}<div class="legend" style="grid-template-columns:repeat(3,auto);justify-content:start;gap:12px"><span><i style="background:var(--good)"></i>Correct</span><span><i style="background:var(--bad)"></i>Wrong</span><span><i style="background:var(--muted)"></i>Skipped</span></div></div>
    <h2>Review answers</h2><div class="row" style="margin-bottom:10px" id="flt">
      <button class="btn small primary" data-f="all">All ${att.n}</button><button class="btn small" data-f="w">Wrong ${att.wrong}</button><button class="btn small" data-f="s">Skipped ${att.skipped}</button><button class="btn small" data-f="c">Correct ${att.correct}</button><button class="btn small" data-f="slow">Slowest 10</button></div>
    <div id="rev"></div>
    <div class="row" style="margin-top:14px">${att.type === "mock" ? `<a class="btn primary" href="#/start/${att.exam}/${att.set}">Retake</a>` : `<a class="btn primary" href="#/practice">Practice again</a>`}<a class="btn" href="#/analytics">Analytics</a><a class="btn ghost" href="#/">Home</a></div>`;
    const renderRev = f => {
      let ps = att.per.map((p, i) => Object.assign({ n: i + 1 }, p));
      if (f === "w") ps = ps.filter(p => p.sel !== null && !p.ok); if (f === "s") ps = ps.filter(p => p.sel === null); if (f === "c") ps = ps.filter(p => p.ok);
      if (f === "slow") ps = ps.sort((a, b) => b.t - a.t).slice(0, 10);
      $("#rev").innerHTML = ps.length ? ps.map(p => { const q = byId.get(p.id); const tag = p.sel === null ? `<span class="tag s">Skipped</span>` : p.ok ? `<span class="tag c">Correct</span>` : `<span class="tag w">Wrong</span>`;
        return `<div class="review-item"><div class="qnum"><span>Q${p.n} · ${esc(CH[q.c])}</span><span>${tag} · ${p.t}s</span></div><div class="qtext" style="font-size:15px">${esc(q.q)}</div>
        ${q.o.map((o, k) => `<div class="opt ${k === q.a ? "right" : (k === p.sel ? "wrong" : "")}" style="cursor:default"><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></div>`).join("")}<div class="expl">${esc(q.e)}</div></div>`; }).join("") : `<div class="empty">Nothing here.</div>`;
    };
    $("#flt").querySelectorAll("button").forEach(b => b.onclick = () => { $("#flt").querySelectorAll("button").forEach(x => x.classList.remove("primary")); b.classList.add("primary"); renderRev(b.dataset.f); });
    renderRev("all");
  }
  function timeChart(att) {
    const W = 600, H = 200, P = 30, n = att.per.length, mx = Math.max(10, ...att.per.map(p => p.t));
    const bw = (W - P * 2) / n;
    let bars = att.per.map((p, i) => { const h = (H - P * 2) * p.t / mx; const col = p.sel === null ? "var(--muted)" : p.ok ? "var(--good)" : "var(--bad)"; return `<rect x="${P + i * bw + bw * 0.12}" y="${H - P - h}" width="${Math.max(1, bw * 0.76)}" height="${h}" rx="1.5" fill="${col}"><title>Q${i + 1}: ${p.t}s</title></rect>`; }).join("");
    const pace = att.timeTotal ? att.timeTotal / n : 0;
    const py = pace ? H - P - (H - P * 2) * Math.min(pace, mx) / mx : 0;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seconds spent per question"><line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" stroke="var(--line)"/>${bars}${pace ? `<line x1="${P}" x2="${W - P}" y1="${py}" y2="${py}" stroke="var(--warn)" stroke-dasharray="5 4"/><text x="${W - P}" y="${py - 5}" text-anchor="end" font-size="15" fill="var(--warn)">exam pace ${Math.round(pace)}s</text>` : ""}<text x="${P}" y="14" font-size="15" fill="var(--muted)">max ${mx}s</text><text x="${P}" y="${H - 8}" font-size="15" fill="var(--muted)">Q1</text><text x="${W - P}" y="${H - 8}" font-size="15" fill="var(--muted)" text-anchor="end">Q${n}</text></svg>`;
  }

  // ---------- practice ----------
  let PR = null;
  function viewPractice() {
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const pre = params.get("ch"), mode = params.get("mode");
    const wrongIds = mistakeIds();
    app.innerHTML = `<h1>Topic practice</h1><p class="sub">Answer and see the correct option with an explanation straight away.</p>
    <div class="card"><div class="row" style="gap:14px;align-items:flex-end">
      <label class="f">Chapter<select id="pch"><option value="all">All chapters</option>${CH.map((c, i) => `<option value="${i}" ${pre == i ? "selected" : ""}>${esc(c)} (${Q.filter(q => q.c === i).length})</option>`).join("")}<option value="mist" ${mode === "mist" ? "selected" : ""}>My mistakes (${wrongIds.length})</option></select></label>
      <label class="f">Questions<select id="pn"><option>10</option><option selected>20</option><option>50</option><option value="9999">All</option></select></label>
      <label class="f">Time per question<select id="pt"><option value="0">No limit</option><option value="20">20 s</option><option value="30" selected>30 s</option><option value="45">45 s</option><option value="60">60 s</option></select></label>
      <label class="f">Order<select id="po"><option value="r">Shuffled</option><option value="b">Book order</option></select></label>
      <button class="btn primary" id="pgo">Start</button></div></div>`;
    $("#pgo").onclick = () => {
      const ch = $("#pch").value, n = +$("#pn").value, t = +$("#pt").value;
      let pool = ch === "all" ? Q.map(q => q.id) : ch === "mist" ? wrongIds : Q.filter(q => q.c === +ch).map(q => q.id);
      if (!pool.length) { toast("No questions here yet."); return; }
      if ($("#po").value === "r") pool = shuffle(pool, rng(Date.now()));
      PR = { ids: pool.slice(0, n), i: 0, sel: {}, t: {}, lim: t, title: ch === "all" ? "Practice — all chapters" : ch === "mist" ? "Practice — my mistakes" : "Practice — " + CH[+ch], start: Date.now() };
      renderPractice(); lastTick = Date.now(); ticker = setInterval(prTick, 250);
    };
  }
  function prTick() {
    if (!PR) return; const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
    const id = PR.ids[PR.i]; if (PR.sel[id] !== undefined) return;
    PR.t[id] = (PR.t[id] || 0) + dt;
    const el = $("#ptime"); if (el) { el.querySelector("b").textContent = PR.lim ? fmt(PR.lim - PR.t[id]) : fmt(PR.t[id]); el.classList.toggle("low", PR.lim && PR.lim - PR.t[id] < 6); }
    if (PR.lim && PR.t[id] >= PR.lim) { PR.sel[id] = null; renderPractice(); }
  }
  function renderPractice() {
    const id = PR.ids[PR.i], q = byId.get(id), done = PR.sel[id] !== undefined;
    const c = PR.ids.filter(x => PR.sel[x] === byId.get(x).a).length, ans = PR.ids.filter(x => PR.sel[x] !== undefined).length;
    app.innerHTML = `<div class="exam-head"><div><h3 style="margin:0">${esc(PR.title)}</h3><div class="muted" style="font-size:13px">Q ${PR.i + 1}/${PR.ids.length} · ${c} correct of ${ans}</div></div>
    <div class="timers"><div class="timer" id="ptime">${PR.lim ? "Time left" : "This question"}<b>${fmt(PR.lim ? PR.lim - (PR.t[id] || 0) : (PR.t[id] || 0))}</b></div><div class="timer">Elapsed<b>${fmt((Date.now() - PR.start) / 1000)}</b></div></div></div>
    <div class="qcard"><div class="qnum"><span>${esc(CH[q.c])}</span><span>${done ? Math.round(PR.t[id] || 0) + "s" : ""}</span></div><div class="qtext">${esc(q.q)}</div>
    ${q.o.map((o, k) => { let cls = ""; if (done) { if (k === q.a) cls = "right"; else if (k === PR.sel[id]) cls = "wrong"; } return `<button class="opt ${cls}" data-k="${k}" ${done ? "disabled" : ""}><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></button>`; }).join("")}
    ${done ? `<div class="expl">${PR.sel[id] === null ? "<b>Time up.</b> " : PR.sel[id] === q.a ? "<b>Correct.</b> " : "<b>Not quite.</b> "}${esc(q.e)}</div>` : ""}
    <div class="actions"><button class="btn" id="pprev" ${PR.i ? "" : "disabled"}>‹ Prev</button><div class="row">${done ? "" : `<button class="btn" id="pskip">Skip</button>`}${PR.i < PR.ids.length - 1 ? `<button class="btn primary" id="pnext">Next ›</button>` : ""}<button class="btn good" id="pend">Finish</button></div></div></div>`;
    app.querySelectorAll(".opt").forEach(b => b.onclick = () => { if (PR.sel[id] !== undefined) return; PR.sel[id] = +b.dataset.k; renderPractice(); });
    $("#pprev").onclick = () => { PR.i--; renderPractice(); };
    const nx = $("#pnext"); if (nx) nx.onclick = () => { PR.i++; renderPractice(); };
    const sk = $("#pskip"); if (sk) sk.onclick = () => { if (PR.i < PR.ids.length - 1) { PR.i++; renderPractice(); } };
    $("#pend").onclick = () => {
      clearInterval(ticker); ticker = null;
      const per = PR.ids.filter(x => PR.sel[x] !== undefined || PR.t[x]).map(x => { const qq = byId.get(x); const s = PR.sel[x] ?? null; return { id: x, c: qq.c, s: 0, sel: s, ok: s === qq.a, t: Math.round(PR.t[x] || 0) }; });
      if (!per.length) { location.hash = "#/practice"; return; }
      const att = makeAttempt({ type: "practice", exam: "practice", set: "-", title: PR.title, plus: 1, minus: 0, per, timeUsed: Math.round((Date.now() - PR.start) / 1000) });
      PR = null; location.hash = "#/result/" + att.id;
    };
  }
  function mistakeIds() {
    const last = new Map();
    attempts().forEach(a => a.per.forEach(p => { if (p.sel !== null) last.set(p.id, p.ok); }));
    return [...last].filter(([, ok]) => !ok).map(([id]) => id);
  }

  // ---------- bank ----------
  function viewBank() {
    app.innerHTML = `<h1>Question bank</h1><p class="sub">Browse all ${Q.length} questions. Use it for revision before a mock.</p>
    <div class="row" style="margin-bottom:10px"><select id="bch"><option value="all">All chapters</option>${CH.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join("")}</select>
    <input type="search" id="bq" placeholder="Search words…" style="flex:1;min-width:160px"><label class="row" style="font-size:14px"><input type="checkbox" id="bshow"> Show answers</label></div>
    <div class="muted" id="bcount" style="font-size:13px"></div><div class="card" id="blist"></div><div class="row" style="margin-top:10px;justify-content:center" id="bpager"></div>`;
    let page = 0; const per = 40;
    const draw = () => {
      const ch = $("#bch").value, s = $("#bq").value.trim().toLowerCase(), show = $("#bshow").checked;
      const list = Q.filter(q => (ch === "all" || q.c === +ch) && (!s || (q.q + " " + q.o.join(" ") + " " + q.e).toLowerCase().includes(s)));
      const pages = Math.max(1, Math.ceil(list.length / per)); page = Math.min(page, pages - 1);
      $("#bcount").textContent = `${list.length} questions`;
      $("#blist").innerHTML = list.slice(page * per, page * per + per).map(q => `<div class="bankq"><div class="muted" style="font-size:12px">#${q.id} · ${esc(CH[q.c])}</div><div style="font-weight:600;margin:2px 0 4px">${esc(q.q)}</div><div style="font-size:14px">${q.o.map((o, k) => `<span class="${show && k === q.a ? "ans" : ""}">${"ABCD"[k]}) ${esc(o)}</span>`).join(" &nbsp; ")}</div>${show ? `<div class="muted" style="font-size:13px;margin-top:4px">${esc(q.e)}</div>` : ""}</div>`).join("") || `<div class="empty">No matches.</div>`;
      $("#bpager").innerHTML = pages > 1 ? `<button class="btn small" id="bp" ${page ? "" : "disabled"}>‹</button><span class="muted">Page ${page + 1} / ${pages}</span><button class="btn small" id="bn" ${page < pages - 1 ? "" : "disabled"}>›</button>` : "";
      const bp = $("#bp"), bn = $("#bn"); if (bp) bp.onclick = () => { page--; draw(); scrollTo(0, 0); }; if (bn) bn.onclick = () => { page++; draw(); scrollTo(0, 0); };
    };
    $("#bch").onchange = () => { page = 0; draw(); }; $("#bq").oninput = () => { page = 0; draw(); }; $("#bshow").onchange = draw; draw();
  }

  // ---------- analytics ----------
  function viewAnalytics() {
    const A = attempts();
    if (!A.length) { app.innerHTML = `<h1>Analytics</h1><div class="card empty">No attempts yet. Take a mock test or a practice round and your analytics will appear here.<div style="margin-top:12px"><a class="btn primary" href="#/">Take a test</a></div></div>`; return; }
    const allP = A.flatMap(a => a.per), att = allP.filter(p => p.sel !== null), corr = att.filter(p => p.ok).length;
    const seen = new Set(allP.map(p => p.id));
    const mocks = A.filter(a => a.type === "mock");
    const chStats = CH.map((nm, ci) => { const ps = allP.filter(p => p.c === ci), at = ps.filter(p => p.sel !== null), c = at.filter(p => p.ok).length; return { nm, ci, n: ps.length, at: at.length, c, acc: pct(c, at.length), avgT: ps.length ? ps.reduce((a, p) => a + p.t, 0) / ps.length : 0, cover: new Set(ps.map(p => p.id)).size, total: Q.filter(q => q.c === ci).length }; });
    const weak = chStats.filter(s => s.at >= 3).sort((a, b) => a.acc - b.acc).slice(0, 3);
    const mist = mistakeIds().length;
    app.innerHTML = `<h1>Analytics</h1><p class="sub">Across ${A.length} attempts in this browser.</p>
    <div class="stats">
      <div class="stat"><div class="v">${mocks.length}</div><div class="l">Mock tests taken</div></div>
      <div class="stat"><div class="v">${pct(corr, att.length)}%</div><div class="l">Overall accuracy</div></div>
      <div class="stat"><div class="v">${att.length}</div><div class="l">Questions attempted</div></div>
      <div class="stat"><div class="v">${seen.size}<span class="muted" style="font-size:14px"> / ${Q.length}</span></div><div class="l">Unique questions seen</div></div>
      <div class="stat"><div class="v">${Math.round(allP.reduce((a, p) => a + p.t, 0) / allP.length)}s</div><div class="l">Avg time per question</div></div>
      <div class="stat"><div class="v bad-t">${mist}</div><div class="l">Open mistakes</div></div>
    </div>
    ${weak.length ? `<div class="card" style="border-color:var(--warn)"><h3>Focus next on</h3><div class="row">${weak.map(w => `<a class="btn small" href="#/practice?ch=${w.ci}">${esc(w.nm)} · ${w.acc}%</a>`).join("")}${mist ? `<a class="btn small primary" href="#/practice?mode=mist">Redo ${mist} mistakes</a>` : ""}</div></div>` : ""}
    <h2>Score trend (mock tests)</h2><div class="card">${mocks.length ? trendChart(mocks) : `<div class="empty">Take a mock test to see your trend.</div>`}</div>
    <h2>Chapter-wise performance</h2><div class="tablewrap"><table><tr><th>Chapter</th><th>Attempted</th><th>Accuracy</th><th>Avg time</th><th>Coverage</th></tr>
    ${chStats.map(s => `<tr><td><a href="#/practice?ch=${s.ci}">${esc(s.nm)}</a></td><td>${s.at}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar"><span style="width:${s.acc}%;background:${s.acc >= 70 ? "var(--good)" : s.acc >= 45 ? "var(--warn)" : "var(--bad)"}"></span></div>${s.at ? s.acc + "%" : "–"}</div></td><td>${s.n ? Math.round(s.avgT) + "s" : "–"}</td><td>${s.cover}/${s.total}</td></tr>`).join("")}</table></div>
    <h2>Section-wise (mock tests)</h2>${sectionAgg(mocks)}
    <h2>All attempts</h2><div class="tablewrap"><table><tr><th>Date</th><th>Test</th><th>Score</th><th>Accuracy</th><th>Time</th><th></th></tr>
    ${A.slice().reverse().map(a => `<tr><td>${new Date(a.date).toLocaleDateString()}</td><td>${esc(a.type === "mock" ? EXAMS[a.exam]?.short + " · " + (a.set === "random" ? "Random" : "Set " + a.set) : a.title)}</td><td>${a.score}/${a.max}</td><td>${pct(a.correct, a.correct + a.wrong)}%</td><td>${fmt(a.timeUsed)}</td><td><a href="#/result/${a.id}">View</a></td></tr>`).join("")}</table></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="exp">Export data</button><label class="btn" style="cursor:pointer">Import data<input type="file" id="imp" accept=".json" class="hidden"></label><button class="btn ghost" id="clr" style="color:var(--bad)">Clear all data</button></div>`;
    $("#exp").onclick = () => { const b = new Blob([JSON.stringify(A)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "ca26-analytics.json"; a.click(); };
    $("#imp").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (Array.isArray(d)) { const m = new Map(attempts().map(a => [a.id, a])); d.forEach(a => m.set(a.id, a)); save(LS_ATT, [...m.values()].sort((a, b) => a.date - b.date)); viewAnalytics(); } } catch (err) { toast("That file couldn't be read."); } }); };
    $("#clr").onclick = () => { if (confirm("Delete all attempts and analytics from this browser?")) { localStorage.removeItem(LS_ATT); viewAnalytics(); } };
  }
  function sectionAgg(mocks) {
    if (!mocks.length) return `<div class="card empty">No mock tests yet.</div>`;
    const rows = SECTIONS.map((s, si) => { let n = 0, c = 0, w = 0, t = 0; mocks.forEach(a => { const idx = (a.secNames || []).indexOf(s.name); if (idx < 0) return; const ps = a.per.filter(p => p.s === idx); n += ps.length; c += ps.filter(p => p.sel !== null && p.ok).length; w += ps.filter(p => p.sel !== null && !p.ok).length; t += a.secTime[idx] || 0; }); return { nm: s.name, n, c, w, acc: pct(c, c + w), avg: n ? t / n : 0, att: pct(c + w, n) }; });
    return `<div class="tablewrap"><table><tr><th>Section</th><th>Questions</th><th>Attempt rate</th><th>Accuracy</th><th>Avg time/Q</th></tr>${rows.map(r => `<tr><td>${esc(r.nm)}</td><td>${r.n}</td><td>${r.att}%</td><td>${r.acc}%</td><td>${Math.round(r.avg)}s</td></tr>`).join("")}</table></div>`;
  }
  function trendChart(mocks) {
    const W = 600, H = 240, P = 44, n = mocks.length;
    const pts = mocks.map((a, i) => ({ x: n === 1 ? W / 2 : P + i * (W - 2 * P) / (n - 1), y: H - P - (H - 2 * P) * Math.max(0, a.score) / a.max, v: pct(Math.max(0, a.score), a.max), a }));
    const acc = mocks.map((a, i) => ({ x: pts[i].x, y: H - P - (H - 2 * P) * pct(a.correct, a.correct + a.wrong) / 100 }));
    const grid = [0, 25, 50, 75, 100].map(g => { const y = H - P - (H - 2 * P) * g / 100; return `<line x1="${P}" x2="${W - P}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${P - 6}" y="${y + 4}" font-size="14" text-anchor="end" fill="var(--muted)">${g}%</text>`; }).join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score percent and accuracy over mock tests">${grid}
      <polyline fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 4" points="${acc.map(p => p.x + "," + p.y).join(" ")}"/>
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${pts.map(p => p.x + "," + p.y).join(" ")}"/>
      ${pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="var(--accent)"><title>${esc(EXAMS[p.a.exam]?.short || "")} ${p.a.set}: ${p.v}%</title></circle>`).join("")}
    </svg><div class="legend" style="grid-template-columns:repeat(2,auto);justify-content:start;gap:12px"><span><i style="background:var(--accent)"></i>Score % (after negative marks)</span><span><i style="background:var(--muted)"></i>Accuracy %</span></div>`;
  }

  route();
})();
