/* Inspector's file mockup. Plain DOM, one state object, whole-panel re-render with focus restore. */
(function () {
  "use strict";
  const D = window.NB_DATA;
  const { faceSVG } = window.NB_FACES;

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const person = (id) => D.people.find((p) => p.id === id);
  const face = (id) => D.faces.find((f) => f.id === id);
  const items = D.chapters.flatMap((c) => c.items.map((i) => Object.assign({ chapter: c }, i)));
  const itemById = (id) => items.find((i) => i.id === id);
  const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const lineNo = (pid) => D.people.findIndex((p) => p.id === pid) + 1;
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phoneQuery = window.matchMedia("(max-width: 760px), (orientation: portrait) and (max-width: 1024px)");

  const LOOK_ALT = {
    headwrap: "tall patterned headwrap, teal", beard: "full beard, wide face, rust", topbun: "top bun, round glasses, mustard",
    afro: "tall afro puff, stripes", cap: "round face, cycling cap, pink", buzz: "buzzcut, violet", shaggy: "shaggy hair, headphones, navy",
    long: "hair past the shoulders, olive", braid: "long braid, red", pilot: "cap with a winged badge, sky blue", bob: "short bob, green",
    curls: "curly hair, yellow", pip: "curly hair, grey hood", cat: "black cat, torn ear",
  };
  const sketchNo = (fid) => S.seen.indexOf(fid) + 1;
  const faceAlt = (f) => (f ? `sketch ${sketchNo(f.id) || "new"}, ${LOOK_ALT[f.look]}` : "no sketch");

  // ---------- state ----------
  let S;
  function load() {
    S = D.initialState();
    S.viewed = new Set(S.viewed);
    S.confirmed = new Set(S.confirmed);
    check();
  }
  const ui = { tab: "A", open: false, pending: null, picked: null, scroll: {}, slip: null, status: { C: "", D: "" } };
  const has = (k) => S.confirmed.has(k);

  // ---------- rules (mirrors docs/design.md "Confirmation") ----------
  function rowTruth(r) {
    return D.truthRows.findIndex((t) => {
      const pair = (t.a === r.a && t.b === r.b) || (t.a === r.b && t.b === r.a);
      if (!pair || t.kind !== r.kind) return false;
      if (t.pre) return true;
      return t.status === r.status && (t.status === "continuing" || t.how === r.how);
    });
  }
  const leaseDone = () => D.people.every((p) => has("lease:" + p.id));
  const chaptersDone = () => D.chapters.every((c) => has("chapter:" + c.n));
  const closingOpen = () => leaseDone() && chaptersDone();

  function check() {
    const done = [];
    const open = D.people.filter((p) => !has("lease:" + p.id));
    const right = open.filter((p) => (face(S.lease[p.id]) || {}).person === p.id);
    if (right.length > 0 && right.length >= Math.min(3, open.length)) {
      right.forEach((p) => S.confirmed.add("lease:" + p.id));
      done.push(`Schedule A: ${right.length} line${right.length > 1 ? "s" : ""} verified`);
    }
    D.chapters.forEach((c) => {
      const k = "chapter:" + c.n;
      if (!has(k) && c.items.every((i) => S.damage[i.id] === i.cause)) {
        S.confirmed.add(k);
        done.push(`Schedule B: ${c.label} assessed`);
      }
    });
    const used = new Set(S.rows.filter((r) => has("row:" + r.id)).map(rowTruth));
    S.rows.forEach((r) => {
      if (has("row:" + r.id)) return;
      const t = rowTruth(r);
      if (t < 0 || used.has(t)) return;
      used.add(t);
      S.confirmed.add("row:" + r.id);
      done.push(`Schedule C: ${r.pre ? "pre-printed entry" : "entry " + r.id} filed`);
    });
    D.households.forEach((m) => {
      const L = S.house[m[0]];
      const k = "house:" + m[0];
      if (!L || has(k)) return;
      const mine = D.people.filter((p) => S.house[p.id] === L).map((p) => p.id);
      if (mine.length === m.length && m.every((id) => mine.includes(id))) {
        S.confirmed.add(k);
        S.confirmed.add("letter:" + L);
        m.forEach((id) => S.confirmed.add("forward:" + id));
        done.push(`Schedule D: household ${L} forwarded`);
      }
    });
    const same = (a, b) => a.length === b.length && b.every((x) => a.includes(x));
    if (closingOpen() && !has("closing") && D.closing.every((q) => same(S.closing[q.id].filter(Boolean), q.answer))) {
      S.confirmed.add("closing");
      done.push("Closing declarations accepted");
    }
    return done;
  }

  // Moments: chapters 1-4 open; 5 after all of 1-4 viewed; 6 after 5; epilogue after 6. In order inside a chapter.
  function chapterOpen(c) {
    if (c.n <= 4) return true;
    const before = D.chapters.filter((x) => (c.n === 5 ? x.n <= 4 : x.n === c.n - 1));
    return before.every((x) => x.items.every((i) => S.viewed.has(i.id)));
  }
  function canView(raw) {
    const it = itemById(raw.id);
    if (!chapterOpen(it.chapter)) return false;
    const idx = it.chapter.items.findIndex((i) => i.id === it.id);
    return idx === 0 || S.viewed.has(it.chapter.items[idx - 1].id);
  }

  // ---------- progress ----------
  function progress(tab) {
    switch (tab) {
      case "A": {
        const ink = D.people.filter((p) => has("lease:" + p.id)).length;
        const pencil = D.people.filter((p) => S.lease[p.id] && !has("lease:" + p.id)).length;
        return { ink, pencil, total: 12, text: `${ink}/12`, sr: `${ink} of 12 lines verified, ${pencil} pencilled` };
      }
      case "B": {
        const ink = items.filter((i) => has("chapter:" + i.chapter.n)).length;
        const pencil = items.filter((i) => S.damage[i.id] && !has("chapter:" + i.chapter.n)).length;
        const ch = D.chapters.filter((c) => has("chapter:" + c.n)).length;
        return { ink, pencil, total: 17, text: `${ink}/17`, sr: `${ch} of 7 incidents assessed, ${ink + pencil} of 17 items filled in` };
      }
      case "C": {
        const ink = S.rows.filter((r) => has("row:" + r.id)).length;
        const pencil = S.rows.length - ink;
        return { ink, pencil, total: 14, text: `${ink}/14`, sr: `${ink} of 14 rows filed, ${pencil} pencilled` };
      }
      case "D": {
        const ink = D.people.filter((p) => has("forward:" + p.id)).length;
        const pencil = D.people.filter((p) => S.house[p.id] && !has("forward:" + p.id)).length;
        return { ink, pencil, total: 12, text: `${ink}/12`, sr: `${ink} of 12 tenants forwarded, ${pencil} pencilled` };
      }
      case "E": {
        if (!closingOpen()) return { ink: 0, pencil: 0, total: 3, text: "sealed", sr: "sealed until Schedules A and B are complete", sealed: true };
        const ink = has("closing") ? 3 : 0;
        const pencil = ink ? 0 : D.closing.filter((q) => S.closing[q.id].filter(Boolean).length === q.count).length;
        return { ink, pencil, total: 3, text: `${ink}/3`, sr: `${ink ? "accepted" : pencil + " of 3 answered"}` };
      }
    }
  }

  const TABS = [
    { id: "A", word: "Lease" },
    { id: "B", word: "Damage" },
    { id: "C", word: "Sched. C", long: "Schedule C" },
    { id: "D", word: "Forward", long: "Forwarding" },
    { id: "E", word: "Closing" },
  ];

  // ---------- small renderers ----------
  const stamp = (word, cls = "") => `<span class="stamp ${cls}" aria-hidden="true">${esc(word)}</span>`;
  const photo = (f, cls = "") => `<span class="photo ${cls}">${faceSVG(f)}</span>`;
  function causeText(c) {
    if (!c) return "";
    const p = person(c);
    if (p) return `${photo(face(S.lease[p.id]), "mini")}<span class="hand-write">${esc(p.line)}</span>`;
    return `<span class="hand-write">${esc(D.otherCauses.find((o) => o.id === c).label)}</span>`;
  }
  const causeLabel = (c) => (!c ? "blank" : person(c) ? person(c).line : D.otherCauses.find((o) => o.id === c).label);
  function meter(pr) {
    const w = (n) => Math.round((n / pr.total) * 100);
    return `<span class="meter" aria-hidden="true"><span class="m-ink" style="width:${w(pr.ink)}%"></span><span class="m-pencil" style="width:${w(pr.pencil)}%"></span></span>`;
  }
  function formHead(ref, title, small) {
    return `<header class="form-head">
      <p class="form-ref">PARADIDDLE PROPERTIES LTD &middot; MOVE-OUT FILE PP/0417 &middot; ${esc(ref)}</p>
      <h2 class="form-title" id="panel-title" tabindex="-1">${title}</h2>
      ${small ? `<p class="small-print">${small}</p>` : ""}
    </header>`;
  }

  // ---------- strip ----------
  function renderStrip() {
    const hf = face(S.hand);
    let note;
    if (!hf) {
      note = S.recent.length ? "Hands free. Pick up a sketch below, or tap a person in the scene." : "Tap a person in the scene to sketch their face.";
    } else if (hf.cat) {
      note = "A cat. Not a party to the lease.";
    } else {
      const owner = D.people.find((p) => S.lease[p.id] === hf.id);
      if (owner && has("lease:" + owner.id)) note = `Verified as line ${lineNo(owner.id)}, ${esc(owner.line)}.`;
      else if (owner) note = `Pencilled as line ${lineNo(owner.id)}, ${esc(owner.line)}. Tap a likeness box to move it.`;
      else note = "Not on the lease yet. Tap any likeness box on Schedule A to affix it.";
    }
    const recent = S.recent.slice(0, 4).map((fid) => {
      const f = face(fid);
      const on = fid === S.hand;
      return `<button type="button" class="recent-btn" data-action="hand" data-id="${fid}" data-key="hand-${fid}" aria-pressed="${on}" aria-label="${on ? "Holding" : "Pick up"} ${esc(faceAlt(f))}">${photo(f, "mini")}</button>`;
    }).join("");
    $("#strip").innerHTML = `
      <div class="in-hand">
        ${hf ? `<span class="clipped">${photo(hf, "held")}</span>` : `<span class="clipped empty" aria-hidden="true"></span>`}
        <div class="strip-text">
          <p class="type-label">${hf ? "In hand" : "Sketches"}</p>
          <p class="strip-note">${note}</p>
        </div>
      </div>
      <div class="strip-tools">
        <div class="recent" role="group" aria-label="Recent sketches">${recent}</div>
        ${hf ? `<button type="button" class="btn-quiet" data-action="drop-hand" data-key="drop-hand">Put down</button>` : ""}
        <button type="button" class="sheet-toggle" data-action="toggle-sheet" data-key="toggle-sheet" aria-expanded="${ui.open}" aria-controls="file-paper">${ui.open ? "Close file" : "Open file"}</button>
      </div>`;
  }

  // ---------- tabs ----------
  function renderTabs() {
    const nav = $("#tabs");
    nav.setAttribute("aria-orientation", phoneQuery.matches ? "horizontal" : "vertical");
    nav.innerHTML = TABS.map((t) => {
      const pr = progress(t.id);
      const sel = t.id === ui.tab;
      const here = t.id === "B" ? `<span class="tab-pin" title="Now viewing a checklist item" aria-hidden="true"></span>` : "";
      return `<button type="button" role="tab" id="tab-${t.id}" class="tab${sel ? " sel" : ""}${pr.sealed ? " sealed" : ""}${pr.ink === pr.total ? " done" : ""}"
        aria-selected="${sel}" aria-controls="panel" tabindex="${sel ? 0 : -1}" data-action="tab" data-id="${t.id}" data-key="tab-${t.id}"
        aria-label="${t.id}, ${t.long || t.word}: ${pr.sr}">
        <span class="tab-letter" aria-hidden="true">${t.id}</span><span class="tab-word" aria-hidden="true">${t.word}</span>
        <span class="tab-count" aria-hidden="true">${pr.text}</span>${pr.sealed ? "" : meter(pr)}${here}
      </button>`;
    }).join("");
  }

  // ---------- A: lease ----------
  function panelA() {
    const hf = face(S.hand);
    const holding = hf && !hf.cat;
    const rows = D.people.map((p, i) => {
      const f = face(S.lease[p.id]);
      const locked = has("lease:" + p.id);
      const label = `Likeness for line ${i + 1}, ${p.line}: ${f ? faceAlt(f) : "blank"}${locked ? ", verified" : f ? ", pencilled" : ""}.${locked ? "" : holding ? " Affix the sketch in hand." : " Choose a sketch."}`;
      const inner = f ? photo(f, locked ? "inked" : "pencil") : `<span class="photo-box">${holding ? "Affix sketch in hand" : "Affix likeness"}</span>`;
      return `<li class="lease-line${locked ? " locked" : f ? " pencilled" : ""}">
        <span class="ln" aria-hidden="true">${i + 1}.</span>
        <span class="party"><span class="typed party-name">${esc(p.line.toUpperCase())}</span><span class="moved">took possession ${ordinal(p.day)} March</span></span>
        <button type="button" class="likeness${holding && !locked ? " ready" : ""}" data-action="lease-slot" data-id="${p.id}" data-key="lease-${p.id}" aria-label="${esc(label)}"${locked ? ' aria-disabled="true"' : ""}>${inner}</button>
        ${locked ? stamp("Verified", "s-verified") : ""}
      </li>`;
    }).join("");
    return formHead("SCHEDULE A", "Parties to the tenancy",
      "Affix a likeness of each party in the box provided. Likenesses need not be flattering. Entries are verified in batches of three, for reasons of administrative efficiency.<sup>1</sup>") +
      `<ol class="lease" aria-label="Lease lines">${rows}</ol>
      <footer class="lease-foot">
        <span class="small-print">Countersigned for the lessor</span>
        <svg class="scribble" viewBox="0 0 160 40" aria-label="an illegible signature" role="img"><path d="M4 28 C 20 4, 26 40, 40 20 S 60 6, 64 26 S 84 34, 92 14 C 98 4, 104 34, 116 22 S 140 18, 156 12" fill="none" stroke="#2a3150" stroke-width="2"/></svg>
        <span class="small-print">Paradiddle Properties Ltd</span>
        <p class="footnote"><sup>1</sup> There are no reasons.</p>
      </footer>`;
  }

  // ---------- B: damage ----------
  function panelB() {
    const jump = D.chapters.map((c) => {
      const st = has("chapter:" + c.n) ? "stamped" : !chapterOpen(c) ? "sealed" : "";
      const cur = c.items.some((i) => i.id === S.current);
      const short = c.epilogue ? "Ep." : String(c.n);
      const sr = `${c.label}${st === "stamped" ? ", assessed" : st === "sealed" ? ", sealed" : ""}${cur ? ", now viewing" : ""}`;
      return `<button type="button" class="jump ${st}${cur ? " cur" : ""}" data-action="jump" data-id="${c.n}" data-key="jump-${c.n}" aria-label="Go to ${sr}"><span aria-hidden="true">${short}</span></button>`;
    }).join("");
    const chapters = D.chapters.map((c) => {
      const stamped = has("chapter:" + c.n);
      const open = chapterOpen(c);
      const list = c.items.map((it) => {
        const cur = it.id === S.current;
        const viewable = canView(it);
        const val = S.damage[it.id];
        const prev = c.items[c.items.indexOf(it) - 1];
        const reason = viewable ? "" : !open ? ", sealed" : `, after item ${prev.id}`;
        return `<li class="item${cur ? " current" : ""}${stamped ? " locked" : ""}" id="item-${it.id}">
          ${cur ? `<span class="here-flag" aria-hidden="true">Viewing</span>` : ""}
          <div class="item-top">
            <span class="no typed">No.&nbsp;${esc(it.id)}</span>
            <span class="what typed">${esc(it.item)}.</span>
            <button type="button" class="see${cur ? " on" : ""}" data-action="view" data-id="${it.id}" data-key="view-${it.id}"
              aria-label="${cur ? "Now viewing" : "See the moment"}: item ${esc(it.id)}, ${esc(it.item)}${reason}"${viewable ? "" : " disabled"}${cur ? ' aria-current="true"' : ""}>
              <svg viewBox="0 0 20 14" aria-hidden="true"><path d="M1 7 Q10 -2 19 7 Q10 16 1 7Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="7" r="2.6" fill="currentColor"/></svg>
              <span>${cur ? "Viewing" : viewable ? "See it" : open ? "Later" : "Sealed"}</span>
            </button>
          </div>
          <div class="cause-row">
            <span class="lbl typed" id="lbl-${it.id}">Caused by</span>
            <button type="button" class="blank-line${val ? (stamped ? " inked" : " pencil") : ""}" data-action="cause-slot" data-id="${it.id}" data-key="cause-${it.id}"
              aria-label="Item ${esc(it.id)}, caused by: ${esc(causeLabel(val))}${stamped ? ", assessed" : ""}"${stamped ? ' aria-disabled="true"' : ""}>${causeText(val) || '<span class="blank-hint">tap to fill in</span>'}</button>
          </div>
        </li>`;
      }).join("");
      return `<section class="chapter${stamped ? " stamped" : ""}" id="ch-${c.n}" aria-labelledby="chh-${c.n}">
        <h3 class="ch-head" id="chh-${c.n}" tabindex="-1"><span class="typed">${esc(c.label.toUpperCase())}</span><span class="date">${esc(c.date)}</span>${stamped ? '<span class="sr">, assessed</span>' : ""}</h3>
        ${stamped ? stamp("Assessed", "s-assessed") : ""}
        ${open ? "" : `<p class="sealed-note">Sealed pending inspection of ${c.n === 5 ? "Incidents 1 to 4" : "the incident above"}. Do not peel.</p>`}
        <ol class="items">${list}</ol>
      </section>`;
    }).join("");
    return formHead("SCHEDULE B", "Condition report",
      "Attribute each item to one party. &ldquo;The house&rdquo; is not a party. Pets are not tenants, whatever they have been told. An incident is assessed only when every item in it is attributed correctly.") +
      `<nav class="chapter-jump" aria-label="Jump to incident">${jump}</nav>${chapters}`;
  }

  // ---------- C: Schedule C web ----------
  const W = 440, CX = 220, CY = 214, R = 156, NR = 27;
  // Ring order interleaves the lease (1,7,2,8,...) so neighbouring lease lines, who are often couples,
  // sit two places apart and their line is long enough to carry its marks.
  const RING = [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11];
  const nodePos = (pid) => {
    const i = RING.indexOf(D.people.findIndex((p) => p.id === pid));
    const a = (-90 + i * 30) * Math.PI / 180;
    return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) };
  };
  const otherOf = (r, pid) => (r.a === pid ? r.b : r.a);
  const ender = (r) => (r.status && r.status.startsWith("ended:") ? r.status.slice(6) : null);

  function lineSVG(r) {
    const A = nodePos(r.a), B = nodePos(r.b);
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
    const u = { x: dx / len, y: dy / len }, n = { x: -u.y, y: u.x };
    const s = { x: A.x + u.x * (NR + 3), y: A.y + u.y * (NR + 3) };
    const e = { x: B.x - u.x * (NR + 3), y: B.y - u.y * (NR + 3) };
    const m = { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
    const locked = has("row:" + r.id);
    const by = ender(r);
    const kindCls = r.kind || "unknown";
    const offs = r.kind === "married" ? [-3.2, 3.2] : [0];
    const seg = (p, q, o) => `<line x1="${(p.x + n.x * o).toFixed(1)}" y1="${(p.y + n.y * o).toFixed(1)}" x2="${(q.x + n.x * o).toFixed(1)}" y2="${(q.y + n.y * o).toFixed(1)}"/>`;
    let body = "";
    offs.forEach((o) => {
      if (by) {
        const g1 = { x: m.x - u.x * 8, y: m.y - u.y * 8 }, g2 = { x: m.x + u.x * 8, y: m.y + u.y * 8 };
        body += seg(s, g1, o) + seg(g2, e, o);
      } else body += seg(s, e, o);
    });
    let marks = "";
    if (by) {
      // Snip: two short bars across the gap.
      [-8, 8].forEach((k) => {
        const c = { x: m.x + u.x * k, y: m.y + u.y * k };
        marks += `<line class="snip" x1="${(c.x - n.x * 8).toFixed(1)}" y1="${(c.y - n.y * 8).toFixed(1)}" x2="${(c.x + n.x * 8).toFixed(1)}" y2="${(c.y + n.y * 8).toFixed(1)}"/>`;
      });
      // Method badge sits on the ender's side.
      const E = by === r.a ? s : e, O = by === r.a ? e : s;
      const b = { x: E.x + (O.x - E.x) * 0.24, y: E.y + (O.y - E.y) * 0.24 };
      marks += `<g class="badge"><circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="9.5"/><text x="${b.x.toFixed(1)}" y="${(b.y + 4).toFixed(1)}" text-anchor="middle">${r.how || "?"}</text></g>`;
    }
    if (r.kind === "none") {
      marks += `<path class="void" d="M${m.x - 9} ${m.y - 9} L${m.x + 9} ${m.y + 9} M${m.x + 9} ${m.y - 9} L${m.x - 9} ${m.y + 9}"/>`;
    }
    if (r.pre && r.kind !== "none") {
      marks += `<text class="alleged" x="${(m.x + n.x * 14).toFixed(1)}" y="${(m.y + n.y * 14 + 4).toFixed(1)}" text-anchor="middle">alleged</text>`;
    }
    // Filed lines are inked over (see CSS); the stamp itself lives in the register, so the web stays readable.
    const sel = ui.slip && ui.slip.row === r.id ? " selected" : "";
    return `<g class="rel k-${kindCls}${locked ? " ink" : " pencil"}${by ? " ended" : ""}${sel}">
      <line class="hit" data-row-hit="${r.id}" x1="${s.x}" y1="${s.y}" x2="${e.x}" y2="${e.y}"/>
      <g class="strokes">${body}</g>${marks}</g>`;
  }

  function nodeSVG(p, i) {
    const { x, y } = nodePos(p.id);
    const f = face(S.lease[p.id]);
    const pend = ui.pending === p.id;
    const inner = f
      ? faceSVG(f).replace('<svg class="sketch ', `<svg x="${x - NR}" y="${y - NR - 4}" width="${NR * 2}" height="${NR * 2.4}" class="sketch `)
      : `<text class="node-q" x="${x}" y="${y + 6}" text-anchor="middle">?</text>`;
    const conns = S.rows.filter((r) => r.a === p.id || r.b === p.id).length;
    return `<g class="node${pend ? " pending" : ""}" role="button" tabindex="0" data-node="${p.id}" data-key="node-${p.id}"
      aria-label="${esc(p.line)}${f ? ", " + esc(faceAlt(f)) : ""}, ${conns} line${conns === 1 ? "" : "s"}. ${pend ? "Picked up. Press again to put down." : ui.pending ? "Press to draw a line to here." : "Press to start a line."}"${pend ? ' aria-pressed="true"' : ""}>
      <circle class="node-bg" cx="${x}" cy="${y}" r="${NR}"/>
      <clipPath id="clip-${i}"><circle cx="${x}" cy="${y}" r="${NR - 1}"/></clipPath>
      <g clip-path="url(#clip-${i})">${inner}</g>
      <circle class="node-ring" cx="${x}" cy="${y}" r="${NR}"/>
    </g>`;
  }
  // Labels are drawn in their own layer above every node so a neighbour's circle never covers them.
  function nodeLabel(p) {
    const { x, y } = nodePos(p.id);
    const ly = y > CY - 20 ? y + NR + 15 : y - NR - 7;
    const label = `${lineNo(p.id)}. ${p.short}`;
    const half = label.length * 4.3;
    const labelX = Math.min(Math.max(x, half + 2), W - half - 2);
    return `<text class="node-label" x="${labelX}" y="${ly}" text-anchor="middle" aria-hidden="true">${esc(label)}</text>`;
  }

  function rowSummary(r) {
    const A = person(r.a), B = person(r.b);
    const kind = r.kind ? (r.kind === "none" ? "no such relationship" : [...D.kinds].find((k) => k.id === r.kind).label.split(",")[0].toLowerCase()) : "kind not entered";
    let out = "";
    if (r.kind && r.kind !== "none") {
      const by = ender(r);
      out = r.status === "continuing" ? "continuing" : by ? `ended by ${person(by).short}${r.how ? ", method " + r.how : ", method not entered"}` : "outcome not entered";
    }
    return { pair: `${A.short} & ${B.short}`, rest: [kind, out].filter(Boolean).join(" · ") };
  }

  function panelC() {
    const lines = S.rows.map(lineSVG).join("");
    const nodes = D.people.map(nodeSVG).join("");
    const userRows = S.rows.filter((r) => !r.pre).length;
    const reg = S.rows.map((r) => {
      const sm = rowSummary(r);
      const locked = has("row:" + r.id);
      return `<li class="reg-row${locked ? " locked" : ""}">
        <button type="button" class="reg-btn" data-action="edit-row" data-id="${r.id}" data-key="reg-${r.id}"
          aria-label="${r.pre ? "Pre-printed entry" : "Entry " + r.id}: ${esc(sm.pair)}, ${esc(sm.rest)}${locked ? ", filed" : ""}. ${locked ? "View" : "Edit"}.">
          <span class="reg-no typed" aria-hidden="true">${r.pre ? "P." : r.id + "."}</span>
          <span class="reg-text" aria-hidden="true"><span class="typed">${esc(sm.pair.toUpperCase())}</span> <span class="${locked ? "inked-text" : "hand-write"}">${esc(sm.rest)}</span></span>
        </button>${locked ? stamp("Filed", "s-filed s-small") : ""}
      </li>`;
    }).join("");
    const kindSample = (k) => `<svg class="sample k-${k}" viewBox="0 0 44 12" aria-hidden="true"><g class="strokes">${k === "married" ? '<line x1="2" y1="3" x2="42" y2="3"/><line x1="2" y1="9" x2="42" y2="9"/>' : '<line x1="2" y1="6" x2="42" y2="6"/>'}</g></svg>`;
    return formHead("SCHEDULE C", "Relationship disclosure",
      "Under house agreement 4, tenants must keep this schedule current. They did not. Draw a line between any two parties who were, at any time during the tenancy, an item.") +
      `<p class="web-status" id="web-status" aria-live="polite">${esc(ui.status.C || "Drag from one party to another, or tap both, to draw a line. Tap a line to describe it.")}</p>
      <div class="web-wrap">
        <svg class="web" id="web" viewBox="0 0 ${W} ${W - 4}" role="group" aria-label="Relationship web. Each party is a button; choose two to draw a line. The register below lists every line.">
          <g class="lines">${lines}</g>
          <line class="temp" id="temp-line" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>
          <g class="nodes">${nodes}</g>
          <g class="labels">${D.people.map(nodeLabel).join("")}</g>
        </svg>
      </div>
      <div class="legend" aria-label="Key to line styles">
        <span>${kindSample("married")} married</span><span>${kindSample("partners")} partners</span><span>${kindSample("undeclared")} undeclared</span>
        <span><svg class="sample" viewBox="0 0 44 12" aria-hidden="true"><g class="strokes"><line x1="2" y1="6" x2="16" y2="6"/><line x1="28" y1="6" x2="42" y2="6"/></g><line class="snip" x1="16" y1="1" x2="16" y2="11"/><line class="snip" x1="28" y1="1" x2="28" y2="11"/></svg> ended; the numbered tag sits on the side of whoever ended it</span>
        <span>Grey pencil: not yet on file. Dark ink: filed.</span>
      </div>
      <h3 class="sub-head typed">Register of entries <span class="small-print">(${userRows} of 13 rows used, plus 1 pre-printed)</span></h3>
      <ol class="register">${reg}</ol>
      <details class="methods-ref">
        <summary class="typed">Schedule C-2: Recognised methods of ending</summary>
        <ol>${D.methods.map((m) => `<li>${esc(m[0].toUpperCase() + m.slice(1))}.</li>`).join("")}</ol>
        <p class="footnote">Methods not listed are not recognised. The relationship is deemed to be continuing.</p>
      </details>`;
  }

  // ---------- D: forwarding ----------
  const LETTERS = "ABCDEFGHIJKL".split("");
  function chip(pid, locked) {
    const p = person(pid);
    const f = face(S.lease[pid]);
    const on = ui.picked === pid;
    return `<button type="button" class="chip${on ? " picked" : ""}${locked ? " inked" : ""}" data-action="tenant" data-id="${pid}" data-key="chip-${pid}"
      aria-pressed="${on}" aria-label="${esc(p.line)}${locked ? ", forwarded" : on ? ", picked up" : ""}"${locked ? ' aria-disabled="true"' : ""}>${photo(f, "mini")}<span class="typed">${esc(p.short)}</span></button>`;
  }
  function panelD() {
    const tray = D.people.filter((p) => !S.house[p.id]).map((p) => chip(p.id, false)).join("");
    const used = LETTERS.filter((L) => D.people.some((p) => S.house[p.id] === L));
    const fresh = LETTERS.find((L) => !used.includes(L));
    const pickedP = ui.picked && person(ui.picked);
    const env = [...used, fresh].filter(Boolean).map((L) => {
      const members = D.people.filter((p) => S.house[p.id] === L);
      const locked = has("letter:" + L);
      const canDrop = pickedP && !locked && S.house[ui.picked] !== L;
      return `<section class="envelope${locked ? " locked" : ""}${members.length ? "" : " fresh"}" aria-labelledby="env-${L}">
        <h3 class="env-head typed" id="env-${L}">${members.length ? "Household " + L : "New household " + L}</h3>
        <div class="env-body">${members.map((p) => chip(p.id, locked)).join("") || '<span class="small-print">Empty envelope</span>'}</div>
        ${canDrop ? `<button type="button" class="drop" data-action="place" data-id="${L}" data-key="place-${L}">Put ${esc(pickedP.short)} in ${L}</button>` : ""}
        ${locked ? stamp("Forwarded", "s-forwarded") : ""}
      </section>`;
    }).join("");
    const back = pickedP && S.house[ui.picked] ? `<button type="button" class="drop" data-action="place" data-id="" data-key="place-tray">Back to the tray</button>` : "";
    return formHead("SCHEDULE D", "Forwarding addresses",
      "Group the tenants by the household they left in. Post is forwarded to the household, not the person, and the household can sort it out among themselves.") +
      `<p class="web-status" aria-live="polite">${esc(ui.status.D || (pickedP ? `Holding ${pickedP.short}. Choose an envelope.` : "Tap a tenant to pick them up, then tap an envelope."))}</p>
      <section class="tray" aria-labelledby="tray-h"><h3 class="env-head typed" id="tray-h">Not yet forwarded</h3><div class="env-body">${tray || '<span class="small-print">Everyone has an envelope.</span>'}</div>${back}</section>
      <div class="envelopes">${env}</div>`;
  }

  // ---------- E: closing ----------
  function panelE() {
    if (!closingOpen()) {
      const a = D.people.filter((p) => has("lease:" + p.id)).length;
      const b = D.chapters.filter((c) => has("chapter:" + c.n)).length;
      const bars = (q) => q.text.split(" ").map((w) => `<span class="bar" style="width:${w.length * 0.6}em"></span>`).join("");
      return formHead("SCHEDULE E", "Closing declarations",
        `This page is released when Schedules A and B are complete. Currently A: ${a} of 12 verified; B: ${b} of 7 incidents assessed. Do not hold it up to the light.`) +
        `<ol class="closing redacted" aria-label="Three questions, unreadable for now">${D.closing.map((q) => `<li><span class="bars" aria-hidden="true">${bars(q)}</span><span class="sr">Unreadable.</span></li>`).join("")}</ol>`;
    }
    const locked = has("closing");
    const qs = D.closing.map((q) => {
      const slots = Array.from({ length: q.count }, (_, k) => {
        const v = S.closing[q.id][k];
        return `<button type="button" class="blank-line${v ? (locked ? " inked" : " pencil") : ""}" data-action="closing-slot" data-id="${q.id}" data-n="${k}" data-key="cl-${q.id}-${k}"
          aria-label="${esc(q.text)}${q.count > 1 ? ", " + (k + 1) + " of " + q.count : ""}: ${v ? esc(person(v).line) : "blank"}"${locked ? ' aria-disabled="true"' : ""}>${v ? causeText(v) : '<span class="blank-hint">tap to fill in</span>'}</button>`;
      }).join("");
      return `<li class="q"><p class="typed">${esc(q.text)}${q.count > 1 ? " (two)" : ""}:</p><div class="q-slots">${slots}</div></li>`;
    }).join("");
    return formHead("SCHEDULE E", "Closing declarations", "Answer all three. They are checked together, in the interests of suspense.") +
      `<ol class="closing">${qs}</ol>${locked ? stamp("So declared", "s-declared") : ""}`;
  }

  // ---------- scene stand-in ----------
  function renderScene() {
    const it = itemById(S.current);
    const figs = [...it.present.map((pid) => D.faces.find((f) => f.person === pid)), ...(it.extra || []).map((x) => (x === "cat" ? face("f14") : face("f13")))];
    const people = figs.map((f) => {
      const seen = S.seen.includes(f.id);
      return `<button type="button" class="fig${f.cat ? " cat" : ""}${S.hand === f.id ? " held" : ""}" data-action="tap-face" data-id="${f.id}" data-key="fig-${f.id}"
        aria-label="A ${f.cat ? "cat" : "figure"} in the scene${seen ? "" : ", not sketched yet"}. Tap to ${seen ? "pick up their sketch" : "sketch them"}.">
        ${photo(f, "fig-head")}<span class="fig-body" style="background:${f.colour === "stripes" ? "repeating-linear-gradient(90deg,#2a1f17 0 5px,#f3ead6 5px 10px)" : f.colour}"></span>
      </button>`;
    }).join("");
    const opts = D.faces.map((f) => `<option value="${f.id}">${esc(f.id)}: ${esc(LOOK_ALT[f.look])}${S.seen.includes(f.id) ? "" : " (unseen)"}</option>`).join("");
    $("#scene").innerHTML = `
      <div class="scene-room" aria-hidden="false">
        <p class="scene-tag">3D scene stand-in &middot; frozen moment, item No. ${esc(it.id)}</p>
        <div class="scene-figs" role="group" aria-label="People in this moment">${people}</div>
      </div>
      <details class="debug">
        <summary>Mockup controls</summary>
        <div class="debug-body">
          <label for="dbg-face">Simulate a tap on</label>
          <select id="dbg-face">${opts}</select>
          <button type="button" data-action="dbg-tap" data-key="dbg-tap">Tap face</button>
          <button type="button" data-action="dbg-solve" data-key="dbg-solve">Fill current section correctly</button>
          <button type="button" data-action="dbg-solve-ab" data-key="dbg-solve-ab">Solve A and B (opens E)</button>
          <button type="button" data-action="dbg-viewall" data-key="dbg-viewall">Mark every moment viewed</button>
          <button type="button" data-action="dbg-reset" data-key="dbg-reset">Reset sample save</button>
        </div>
      </details>`;
  }

  // ---------- slips (dialogs) ----------
  const slip = $("#slip");
  function openSlip(spec) {
    ui.slip = spec;
    slip.innerHTML = spec.render();
    if (!slip.open) slip.showModal();
    const first = slip.querySelector("[aria-pressed='true']") || slip.querySelector("button:not([disabled])");
    if (first) first.focus();
    if (spec.row !== undefined && ui.tab === "C") renderPanel(false);
  }
  function refreshSlip() {
    if (!ui.slip || !slip.open) return;
    const key = document.activeElement && document.activeElement.dataset.key;
    slip.innerHTML = ui.slip.render();
    const el = key && slip.querySelector(`[data-key="${key}"]`);
    if (el) el.focus();
  }
  function closeSlip() {
    const back = ui.slip && ui.slip.returnKey;
    ui.slip = null;
    if (slip.open) slip.close();
    render();
    const el = back && document.querySelector(`[data-key="${back}"]`);
    if (el) el.focus();
  }
  slip.addEventListener("close", () => { if (ui.slip) { ui.slip = null; render(); } });
  slip.addEventListener("click", (e) => { if (e.target === slip) closeSlip(); });

  const slipHead = (title, sub) => `<div class="slip-clip" aria-hidden="true"></div><header class="slip-head"><h2 id="slip-title" class="typed">${title}</h2>${sub ? `<p class="small-print">${sub}</p>` : ""}</header>`;
  const slipFoot = (extra = "") => `<footer class="slip-foot">${extra}<button type="button" class="btn" data-action="close-slip" data-key="close-slip">Done</button></footer>`;

  function tenantGrid(action, idAttr, chosen, extraAttr = "") {
    const hf = face(S.hand);
    return `<div class="pick-grid tenants">${D.people.map((p) => {
      const f = face(S.lease[p.id]);
      const inHand = hf && S.lease[p.id] === hf.id;
      const on = chosen === p.id;
      return `<button type="button" class="pick${inHand ? " in-hand" : ""}" data-action="${action}" data-id="${idAttr}" data-val="${p.id}" ${extraAttr} data-key="pk-${p.id}" aria-pressed="${on}"
        aria-label="${esc(p.line)}${f ? ", " + esc(faceAlt(f)) : ", no likeness yet"}${inHand ? ", the sketch in hand" : ""}">${photo(f, "mini")}<span class="typed">${esc(p.line)}</span>${inHand ? '<span class="tag">in hand</span>' : ""}</button>`;
    }).join("")}</div>`;
  }

  function faceSlip(pid) {
    const p = person(pid);
    return {
      returnKey: "lease-" + pid,
      render: () => {
        const takenLocked = new Set(D.people.filter((q) => has("lease:" + q.id)).map((q) => S.lease[q.id]));
        const fs = S.seen.map(face).filter((f) => !f.cat && !takenLocked.has(f.id));
        const grid = fs.map((f) => {
          const on = S.lease[pid] === f.id;
          const other = D.people.find((q) => q.id !== pid && S.lease[q.id] === f.id);
          return `<button type="button" class="pick face-pick" data-action="pick-face" data-id="${pid}" data-val="${f.id}" data-key="pf-${f.id}" aria-pressed="${on}"
            aria-label="${esc(faceAlt(f))}${other ? ", pencilled on line " + lineNo(other.id) + "; picking it moves it here" : ""}${S.hand === f.id ? ", in hand" : ""}">
            ${photo(f)}${other ? `<span class="tag">line ${lineNo(other.id)}</span>` : S.hand === f.id ? '<span class="tag">in hand</span>' : ""}</button>`;
        }).join("");
        return slipHead("Affix a likeness", `Line ${lineNo(pid)}: ${esc(p.line.toUpperCase())}, took possession ${ordinal(p.day)} March. Sketches you have made in the scene:`) +
          `<div class="pick-grid faces">${grid}</div>` +
          slipFoot(`<button type="button" class="btn-quiet" data-action="pick-face" data-id="${pid}" data-val="" data-key="pf-none">Leave blank</button>`);
      },
    };
  }

  function causeSlip(mid) {
    const it = itemById(mid);
    return {
      returnKey: "cause-" + mid,
      render: () => slipHead("Caused by", `No. ${esc(it.id)}: ${esc(it.item)}. One party only.`) +
        `<h3 class="slip-sub typed">A tenant</h3>${tenantGrid("set-cause", mid, S.damage[mid])}
        <h3 class="slip-sub typed">Or</h3><div class="pick-grid others">${D.otherCauses.map((o) =>
          `<button type="button" class="pick other" data-action="set-cause" data-id="${mid}" data-val="${o.id}" data-key="pk-${o.id}" aria-pressed="${S.damage[mid] === o.id}"><span class="tickbox" aria-hidden="true"></span><span class="typed">${esc(o.label)}</span></button>`).join("")}</div>` +
        slipFoot(`<button type="button" class="btn-quiet" data-action="set-cause" data-id="${mid}" data-val="" data-key="pk-none">Leave blank</button>`),
    };
  }

  function closingSlip(qid, k) {
    const q = D.closing.find((x) => x.id === qid);
    return {
      returnKey: `cl-${qid}-${k}`,
      render: () => slipHead(esc(q.text), q.count > 1 ? `Name ${k + 1} of ${q.count}.` : "") +
        tenantGrid("set-closing", qid, S.closing[qid][k], `data-n="${k}"`) +
        slipFoot(`<button type="button" class="btn-quiet" data-action="set-closing" data-id="${qid}" data-n="${k}" data-val="" data-key="pk-none">Leave blank</button>`),
    };
  }

  // "returned their belongings" reads better as "returned Abernathy's belongings" once the ender is known.
  const personalise = (m, other) => m.replace("their", other + "'s").replace("the other", other).replace("for them", "for " + other);

  function rowSlip(id) {
    return {
      row: id,
      returnKey: "reg-" + id,
      render: () => {
        const r = S.rows.find((x) => x.id === id);
        if (!r) return "";
        const A = person(r.a), B = person(r.b);
        const locked = has("row:" + r.id);
        const dis = locked ? " disabled" : "";
        const kinds = r.pre ? [...D.kinds, D.noneKind] : D.kinds;
        const kindBtns = kinds.map((k) => `<button type="button" class="choice" data-action="row-kind" data-id="${r.id}" data-val="${k.id}" data-key="rk-${k.id}" aria-pressed="${r.kind === k.id}"${dis}>
          <svg class="sample k-${k.id}" viewBox="0 0 44 12" aria-hidden="true"><g class="strokes">${k.id === "married" ? '<line x1="2" y1="3" x2="42" y2="3"/><line x1="2" y1="9" x2="42" y2="9"/>' : '<line x1="2" y1="6" x2="42" y2="6"/>'}</g>${k.id === "none" ? '<path class="void" d="M16 0 L28 12 M28 0 L16 12"/>' : ""}</svg>
          <span>${esc(k.label)}</span></button>`).join("");
        const st = (val, label, f) => `<button type="button" class="choice" data-action="row-status" data-id="${r.id}" data-val="${val}" data-key="rs-${val}" aria-pressed="${r.status === val}"${dis}>${f !== undefined ? photo(f, "mini") : ""}<span>${label}</span></button>`;
        const showStatus = r.kind && r.kind !== "none";
        const by = ender(r);
        const methods = D.methods.map((m, i) => `<li><button type="button" class="choice method" data-action="row-how" data-id="${r.id}" data-val="${i + 1}" data-key="rh-${i + 1}" aria-pressed="${r.how === i + 1}"${dis}>
          <span class="m-no" aria-hidden="true">${i + 1}</span><span>${esc(by ? personalise(m, person(otherOf(r, by)).short) : m)}</span></button></li>`).join("");
        return slipHead(r.pre ? "Pre-printed entry" : `Schedule C, entry ${r.id}`,
            `${photo(face(S.lease[A.id]), "mini")} ${esc(A.line.toUpperCase())} and ${photo(face(S.lease[B.id]), "mini")} ${esc(B.line.toUpperCase())}${r.pre ? ". Alleged in a tenant's notice to quit." : ""}`) +
          (locked ? `<p class="on-file">${stamp("Filed", "s-filed")}<span>On file. No further alterations.</span></p>` : "") +
          `<fieldset class="field"><legend class="typed">1. Kind</legend><div class="choices">${kindBtns}</div></fieldset>` +
          (showStatus ? `<fieldset class="field"><legend class="typed">2. As at move-out</legend><div class="choices">
              ${st("continuing", "Continuing")}${st("ended:" + A.id, "Ended by " + esc(A.short), face(S.lease[A.id]))}${st("ended:" + B.id, "Ended by " + esc(B.short), face(S.lease[B.id]))}</div></fieldset>` : "") +
          (showStatus && by ? `<fieldset class="field"><legend class="typed">3. How (Schedule C-2)</legend><ol class="choices methods">${methods}</ol></fieldset>` : "") +
          slipFoot(!r.pre && !locked ? `<button type="button" class="btn-quiet danger" data-action="row-delete" data-id="${r.id}" data-key="row-delete">Strike out entry</button>` : "");
      },
    };
  }

  // ---------- render ----------
  const PANELS = { A: panelA, B: panelB, C: panelC, D: panelD, E: panelE };
  function renderPanel(keepFocus = true) {
    const paper = $("#file-paper");
    const key = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    const top = paper.scrollTop;
    paper.innerHTML = `<div role="tabpanel" id="panel" class="panel panel-${ui.tab}" aria-labelledby="tab-${ui.tab}">${PANELS[ui.tab]()}</div>`;
    paper.scrollTop = top;
    if (key) {
      const el = document.querySelector(`[data-key="${key}"]`);
      if (el && !slip.contains(el)) el.focus({ preventScroll: true });
    }
  }
  function render() {
    const key = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    $("#notebook").classList.toggle("open", ui.open);
    renderScene();
    renderStrip();
    renderTabs();
    renderPanel(false);
    if (key && !(slip.open && slip.contains(document.activeElement))) {
      const el = document.querySelector(`[data-key="${key}"]`);
      if (el) el.focus({ preventScroll: true });
    }
  }

  let toastTimer;
  function changed() {
    const done = check();
    render();
    refreshSlip();
    if (done.length) {
      const t = $("#toast");
      t.innerHTML = `<span class="typed">Office use only</span> ${done.map(esc).join("; ")}.`;
      t.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove("show"), 3600);
      announce(done.join("; ") + ".");
    }
  }
  const announce = (msg) => { $("#announce").textContent = ""; setTimeout(() => ($("#announce").textContent = msg), 30); };

  function setTab(id, focusPanel) {
    ui.scroll[ui.tab] = $("#file-paper").scrollTop;
    ui.tab = id;
    ui.pending = null;
    renderTabs();
    renderPanel(false);
    $("#file-paper").scrollTop = ui.scroll[id] || 0;
    if (id === "B" && ui.scroll.B === undefined) scrollToItem(S.current, false);
    if (focusPanel) $("#panel-title").focus({ preventScroll: true });
  }
  function scrollToItem(mid, smooth) {
    const el = document.getElementById("item-" + mid);
    if (el) el.scrollIntoView({ block: "center", behavior: smooth && !reduceMotion() ? "smooth" : "auto" });
  }
  const setOpen = (v) => { ui.open = v; $("#notebook").classList.toggle("open", v); renderStrip(); };

  // ---------- Schedule C drawing ----------
  function nodeTap(pid) {
    if (!ui.pending) {
      ui.pending = pid;
      ui.status.C = `${person(pid).short} picked up. Tap a second party to draw the line, or the same one to put it down.`;
    } else if (ui.pending === pid) {
      ui.pending = null;
      ui.status.C = "Put down.";
    } else {
      const a = ui.pending;
      ui.pending = null;
      connect(a, pid);
      return;
    }
    renderPanel();
  }
  function connect(a, b) {
    const existing = S.rows.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    if (existing) {
      ui.status.C = `${person(a).short} and ${person(b).short} already have a line.`;
      openSlip(Object.assign(rowSlip(existing.id), { returnKey: "node-" + b }));
      return;
    }
    if (S.rows.filter((r) => !r.pre).length >= 13) {
      ui.status.C = "All thirteen rows are used. Strike one out first.";
      renderPanel();
      return;
    }
    const r = { id: S.nextRow++, a, b, kind: null, status: null };
    S.rows.push(r);
    ui.status.C = `Line drawn: ${person(a).short} and ${person(b).short}.`;
    check();
    render();
    openSlip(Object.assign(rowSlip(r.id), { returnKey: "node-" + b }));
  }

  let drag = null;
  function svgPoint(svg, e) {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  function nodeAt(p) {
    const hit = D.people.find((q) => { const n = nodePos(q.id); return Math.hypot(n.x - p.x, n.y - p.y) <= NR + 10; });
    return hit ? hit.id : null;
  }
  const paper = $("#file-paper");
  paper.addEventListener("pointerdown", (e) => {
    const n = e.target.closest && e.target.closest(".node");
    if (!n || e.button > 0) return;
    const svg = n.ownerSVGElement;
    drag = { from: n.dataset.node, x: e.clientX, y: e.clientY, moved: false, svg };
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  paper.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (!drag.moved) return;
    const p = svgPoint(drag.svg, e);
    const a = nodePos(drag.from);
    const t = $("#temp-line");
    t.setAttribute("x1", a.x); t.setAttribute("y1", a.y); t.setAttribute("x2", p.x); t.setAttribute("y2", p.y);
    t.setAttribute("visibility", "visible");
    const target = nodeAt(p);
    drag.svg.querySelectorAll(".node").forEach((el) => el.classList.toggle("target", el.dataset.node === target && target !== drag.from));
  });
  paper.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const t = $("#temp-line");
    if (t) t.setAttribute("visibility", "hidden");
    if (d.moved) {
      const target = nodeAt(svgPoint(d.svg, e));
      if (target && target !== d.from) { ui.pending = null; connect(d.from, target); }
      else { ui.status.C = "No line drawn. Let go over a second party."; renderPanel(); }
    } else nodeTap(d.from);
  });
  paper.addEventListener("pointercancel", () => { drag = null; const t = $("#temp-line"); if (t) t.setAttribute("visibility", "hidden"); });
  paper.addEventListener("keydown", (e) => {
    const n = e.target.closest && e.target.closest(".node");
    if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); nodeTap(n.dataset.node); }
    if (e.key === "Escape" && ui.pending) { ui.pending = null; ui.status.C = "Put down."; renderPanel(); }
  });

  // ---------- actions ----------
  function tapFace(fid) {
    const f = face(fid);
    const isNew = !S.seen.includes(fid);
    if (isNew) S.seen.push(fid);
    S.recent = [fid, ...S.recent.filter((x) => x !== fid)].slice(0, 6);
    S.hand = fid;
    announce(isNew ? `New sketch added: ${faceAlt(f)}. It is in hand.` : `Sketch in hand: ${faceAlt(f)}.`);
    changed();
  }

  function solveSection(tab) {
    if (tab === "A") D.people.forEach((p) => { if (!has("lease:" + p.id)) { S.lease[p.id] = D.faces.find((f) => f.person === p.id).id; if (!S.seen.includes(S.lease[p.id])) S.seen.push(S.lease[p.id]); } });
    if (tab === "B") items.forEach((i) => (S.damage[i.id] = i.cause));
    if (tab === "C") {
      S.rows = S.rows.filter((r) => has("row:" + r.id));
      D.truthRows.forEach((t) => {
        if (S.rows.some((r) => rowTruth(r) === D.truthRows.indexOf(t))) return;
        S.rows.push({ id: t.pre ? "P" : S.nextRow++, a: t.a, b: t.b, kind: t.kind, status: t.status || null, how: t.how, pre: t.pre });
      });
    }
    if (tab === "D") D.households.forEach((m, i) => m.forEach((id) => { if (!has("forward:" + id)) S.house[id] = LETTERS[i]; }));
    if (tab === "E" && closingOpen()) D.closing.forEach((q) => (S.closing[q.id] = [...q.answer]));
  }

  const actions = {
    tab: (el) => { if (phoneQuery.matches && !ui.open) setOpen(true); setTab(el.dataset.id, false); },
    "toggle-sheet": () => setOpen(!ui.open),
    hand: (el) => { S.hand = S.hand === el.dataset.id ? null : el.dataset.id; changed(); },
    "drop-hand": () => { S.hand = null; changed(); },
    "tap-face": (el) => tapFace(el.dataset.id),
    "lease-slot": (el) => {
      const pid = el.dataset.id;
      if (has("lease:" + pid)) { announce("Verified. This line can no longer be altered."); return; }
      const hf = face(S.hand);
      if (hf && !hf.cat) {
        D.people.forEach((q) => { if (S.lease[q.id] === hf.id && !has("lease:" + q.id)) delete S.lease[q.id]; });
        S.lease[pid] = hf.id;
        S.hand = null;
        announce(`Affixed to line ${lineNo(pid)}.`);
        changed();
      } else openSlip(faceSlip(pid));
    },
    "pick-face": (el) => {
      const pid = el.dataset.id, fid = el.dataset.val;
      D.people.forEach((q) => { if (fid && S.lease[q.id] === fid && !has("lease:" + q.id)) delete S.lease[q.id]; });
      if (fid) S.lease[pid] = fid; else delete S.lease[pid];
      if (fid && S.hand === fid) S.hand = null;
      closeSlip();
      changed();
    },
    view: (el) => {
      S.current = el.dataset.id;
      S.viewed.add(el.dataset.id);
      if (phoneQuery.matches) setOpen(false);
      announce(`Now viewing item ${el.dataset.id}.`);
      changed();
      // On a phone the sheet folds away; keep keyboard focus on the control that reopens it.
      if (phoneQuery.matches) $('[data-key="toggle-sheet"]').focus();
    },
    jump: (el) => {
      const h = document.getElementById("chh-" + el.dataset.id);
      if (h) { h.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }); h.focus({ preventScroll: true }); }
    },
    "cause-slot": (el) => { if (!has("chapter:" + itemById(el.dataset.id).chapter.n)) openSlip(causeSlip(el.dataset.id)); },
    "set-cause": (el) => {
      if (el.dataset.val) S.damage[el.dataset.id] = el.dataset.val; else delete S.damage[el.dataset.id];
      closeSlip();
      changed();
    },
    "closing-slot": (el) => { if (!has("closing")) openSlip(closingSlip(el.dataset.id, +el.dataset.n)); },
    "set-closing": (el) => { S.closing[el.dataset.id][+el.dataset.n] = el.dataset.val || null; closeSlip(); changed(); },
    "edit-row": (el) => openSlip(rowSlip(el.dataset.id === "P" ? "P" : +el.dataset.id)),
    "row-kind": (el) => {
      const r = S.rows.find((x) => String(x.id) === el.dataset.id);
      r.kind = el.dataset.val;
      if (r.kind === "none") { r.status = null; r.how = null; changed(); closeSlip(); return; }
      changed();
    },
    "row-status": (el) => {
      const r = S.rows.find((x) => String(x.id) === el.dataset.id);
      const wasEnded = !!ender(r);
      r.status = el.dataset.val;
      if (r.status === "continuing") r.how = null;
      changed();
      if (r.status === "continuing" && r.kind) closeSlip();
      else if (!wasEnded) { const m = slip.querySelector('[data-action="row-how"]'); if (m) m.focus(); }
    },
    "row-how": (el) => {
      const r = S.rows.find((x) => String(x.id) === el.dataset.id);
      r.how = +el.dataset.val;
      changed();
      if (r.kind) closeSlip();
    },
    "row-delete": (el) => {
      S.rows = S.rows.filter((x) => String(x.id) !== el.dataset.id);
      ui.status.C = "Entry struck out.";
      ui.slip.returnKey = null;
      closeSlip();
      changed();
    },
    "close-slip": () => closeSlip(),
    tenant: (el) => {
      const pid = el.dataset.id;
      if (has("forward:" + pid)) return;
      ui.picked = ui.picked === pid ? null : pid;
      ui.status.D = "";
      renderPanel();
    },
    place: (el) => {
      const pid = ui.picked;
      if (!pid) return;
      if (el.dataset.id) S.house[pid] = el.dataset.id; else delete S.house[pid];
      ui.status.D = el.dataset.id ? `${person(pid).short} put in household ${el.dataset.id}.` : `${person(pid).short} back in the tray.`;
      ui.picked = null;
      changed();
      const chipEl = document.querySelector(`[data-key="chip-${pid}"]`);
      if (chipEl) chipEl.focus({ preventScroll: true });
    },
    "dbg-tap": () => tapFace($("#dbg-face").value),
    "dbg-solve": () => { solveSection(ui.tab); changed(); },
    "dbg-solve-ab": () => { solveSection("A"); solveSection("B"); changed(); },
    "dbg-viewall": () => { items.forEach((i) => S.viewed.add(i.id)); changed(); },
    "dbg-reset": () => { load(); ui.pending = null; ui.picked = null; ui.status = { C: "", D: "" }; render(); },
  };

  document.addEventListener("click", (e) => {
    const hit = e.target.closest && e.target.closest("[data-row-hit]");
    if (hit) { openSlip(rowSlip(hit.dataset.rowHit === "P" ? "P" : +hit.dataset.rowHit)); return; }
    const el = e.target.closest && e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) fn(el);
  });

  // Tabs: arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  $("#tabs").addEventListener("keydown", (e) => {
    const order = TABS.map((t) => t.id);
    let i = order.indexOf(ui.tab);
    if (["ArrowDown", "ArrowRight"].includes(e.key)) i = (i + 1) % order.length;
    else if (["ArrowUp", "ArrowLeft"].includes(e.key)) i = (i + order.length - 1) % order.length;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = order.length - 1;
    else return;
    e.preventDefault();
    setTab(order[i], false);
    $("#tab-" + order[i]).focus();
  });

  phoneQuery.addEventListener("change", () => render());

  load();
  render();
})();
