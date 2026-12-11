(() => {
  const USER = "0xpraet0rian";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("#year").textContent = new Date().getFullYear();

  /* ---------- typed tagline (height reserved, so the page does not jump) ---------- */
  const typed = $("#typed");
  if (typed && !reduce) {
    const full = typed.textContent;
    const lead = typed.parentElement;
    lead.style.minHeight = lead.offsetHeight + "px";
    let i = 0;
    typed.textContent = "";
    typed.classList.add("typing");
    const t = setInterval(() => {
      typed.textContent = full.slice(0, ++i);
      if (i >= full.length) {
        clearInterval(t);
        lead.style.minHeight = "";
        setTimeout(() => typed.classList.remove("typing"), 1800);
      }
    }, 24);
  }

  /* ---------- mobile menu ---------- */
  const menuBtn = $(".menu-btn"), menu = $("#menu");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  menuBtn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  matchMedia("(max-width:760px)").addEventListener("change", (e) => { if (!e.matches) setMenu(false); });
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); menuBtn.focus(); } });
  document.addEventListener("click", (e) => { if (menu.classList.contains("open") && !e.target.closest(".nav")) setMenu(false); });

  /* ---------- active section in the nav + reveal on scroll ---------- */
  if ("IntersectionObserver" in window) {
    const links = $$("#menu a[href^='#']");
    let current = "";
    const mark = (id) => links.forEach((a) => {
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { current = en.target.id; mark(current); } });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach((s) => spy.observe(s));
    /* the last section never reaches the middle band, so mark it at the page bottom */
    addEventListener("scroll", () => {
      mark(innerHeight + scrollY >= document.documentElement.scrollHeight - 4 ? "contact" : current);
    }, { passive: true });

    const rev = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); rev.unobserve(en.target); } });
    }, { threshold: 0, rootMargin: "0px 0px -10% 0px" });
    $$(".reveal").forEach((el) => rev.observe(el));
  } else {
    $$(".reveal").forEach((el) => el.classList.add("in"));
  }

  /* ---------- Background: a survey grid with a slow scan sweep ----------
     A trench grid with coordinate ticks; a scan line drifts down and lights up
     cells with hex readings as it passes. The static grid is drawn once. */
  const canvas = $("#bg");
  const ctx = canvas.getContext("2d");
  const CELL = 56, TOP = 72;
  let W, H, cols, rows, scan = 0, marks = [], grid = null, raf = 0, last = 0;

  function drawGrid(dpr) {
    grid = document.createElement("canvas");
    grid.width = W * dpr; grid.height = H * dpr;
    const g = grid.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineWidth = 1;
    g.strokeStyle = "rgba(159,176,195,.07)";
    g.beginPath();
    for (let x = 0; x <= cols; x++) { g.moveTo(x * CELL + .5, 0); g.lineTo(x * CELL + .5, H); }
    for (let y = 0; y <= rows; y++) { g.moveTo(0, y * CELL + .5); g.lineTo(W, y * CELL + .5); }
    g.stroke();
    g.fillStyle = "rgba(159,176,195,.22)";
    g.font = "10px ui-monospace,Consolas,monospace";
    for (let x = 0; x <= cols; x++) for (let y = 0; y <= rows; y++) g.fillRect(x * CELL - 1, y * CELL - 1, 3, 3);
    for (let x = 1; x < cols; x += 2) g.fillText("E" + String(x).padStart(2, "0"), x * CELL + 4, 12);
    for (let y = 1; y < rows; y += 2) g.fillText("N" + String(y).padStart(2, "0"), 4, y * CELL - 4);
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1;
    drawGrid(dpr);
    frame(0);
  }
  function frame(dt) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(grid, 0, 0, W, H);
    if (reduce) return;
    scan += dt * 0.035;
    if (scan > H + 120) scan = -120;
    const g = ctx.createLinearGradient(0, scan - 90, 0, scan);
    g.addColorStop(0, "rgba(255,102,0,0)"); g.addColorStop(1, "rgba(255,102,0,.10)");
    ctx.fillStyle = g; ctx.fillRect(0, scan - 90, W, 90);
    ctx.fillStyle = "rgba(255,102,0,.35)"; ctx.fillRect(0, scan, W, 1);
    ctx.font = "10px ui-monospace,Consolas,monospace";
    /* readings under the scan line, kept below the nav bar */
    if (Math.random() < 0.5) {
      const cx = (Math.random() * cols) | 0, cy = Math.floor(scan / CELL);
      if (cy >= 0 && cy < rows && cy * CELL + 20 > TOP) marks.push({ x: cx * CELL + 6, y: cy * CELL + 20, t: 1, s: ((Math.random() * 256) | 0).toString(16).padStart(2, "0").toUpperCase() });
    }
    marks = marks.filter((m) => m.t > 0.02);
    for (const m of marks) {
      ctx.fillStyle = `rgba(255,140,60,${m.t * 0.45})`;
      ctx.fillText(m.s, m.x, m.y);
      m.t *= 0.985;
    }
  }
  function loop(now) { frame(Math.min(now - last, 60)); last = now; raf = requestAnimationFrame(loop); }
  resize();
  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(resize, 150); });
  if (!reduce) { last = performance.now(); raf = requestAnimationFrame(loop); }
  document.addEventListener("visibilitychange", () => {
    if (reduce) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  });

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Private work ----------
     Add entries as { name, blurb, tech } — the code stays locked, the work is described. */
  const PRIVATE = [
    { repo: "AFR", name: "AFR — Archaeological Field Recorder", featured: true,
      blurb: "An extensive web and mobile app for recording archaeological field data, built with Svelte so the same tool follows the team from the desk to the trench.",
      tech: "Svelte · web + mobile", langs: ["Svelte", "JavaScript"], url: "https://afrapp.uk", urlLabel: "afrapp.uk" },
    { repo: "colorsplit", name: "colorsplit",
      blurb: "A browser-based colour splitting tool for 3D printing. It runs in the browser, so there is nothing to install, and it is live for anyone to use.",
      tech: "JavaScript", langs: ["JavaScript"], url: "https://colorsplit.afrapp.uk", urlLabel: "colorsplit.afrapp.uk" },
    { repo: "stratafab", name: "stratafab",
      blurb: "Modular, support-free 3D-printable scale bars, drawing-board frames and a two-colour north arrow for field photography. Parts slide together on blind dovetails and print flat, with nothing to glue.",
      tech: "Python · build123d · CAD", langs: ["Python"],
      images: [["hero_scale_1m", "1 m scale bar"], ["hero_board_40x30", "Drawing frame"], ["hero_joint_exploded", "Dovetail joint"], ["hero_north_arrow", "North arrow"]] },
    { repo: "AutoAWC", name: "AutoAWC",
      blurb: "An automated water change system for aquariums, built on AquaPi. In practice it is an aquarium computer that takes over the routine water changes.",
      tech: "AquaPi", langs: ["Python"] },
    { repo: "DroneMissionPlanner", name: "DroneMissionPlanner",
      blurb: "A basic mission planner for DJI drones: plan the flight on the ground, then fly it.",
      tech: "Python", langs: ["Python"] },
  ];

  /* Public repos whose GitHub description is empty or rough */
  const OVERRIDE = {
    "Archaeological-survey-photo-organizer": "Organize and classify archaeological field photos with a few clicks, so survey images end up sorted instead of buried in a camera roll.",
    "dotfiles": "My terminal setup: shell configuration and tooling, kept in one repository.",
  };
  const lock = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const fmt = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short" }); };
  function renderPrivate(list) {
  $("#st-private").textContent = list.length;
  $("#private-repos").innerHTML = list.length
    ? list.map((p) => `<article class="card${p.featured ? " featured-lg" : ""}${p.images ? " expandable" : ""}"><span class="tag">${lock} private</span><h3>${esc(p.name)}</h3>${p.blurb ? `<p>${esc(p.blurb)}</p>` : ""}${p.tech || p.url || fmt(p.pushed) ? `<div class="row">${p.tech ? `<span>${esc(p.tech)}</span>` : ""}${fmt(p.pushed) ? `<span>updated ${fmt(p.pushed)}</span>` : ""}${p.url ? `<a href="${esc(p.url)}" rel="noopener">&#8599; ${esc(p.urlLabel || p.url)}</a>` : ""}</div>` : ""}${p.images ? `<details class="renders"><summary>./renders</summary><div class="gallery">${p.images.map(([f, c]) => `<figure><img src="assets/stratafab/${f}.png" alt="${esc(c)}" loading="lazy"><figcaption>${esc(c)}</figcaption></figure>`).join("")}</div></details>` : ""}</article>`).join("")
    : `<article class="card"><span class="tag">${lock} private</span><h3>Closed-source projects</h3><p>Several of my repositories are private. Happy to talk about what they do and how they're built. Get in touch.</p></article>`;

  /* clicking anywhere on the stratafab card reveals its renders */
  $$(".card.expandable").forEach((card) => {
    const d = card.querySelector("details");
    card.addEventListener("click", (e) => { if (e.target.closest("a, summary")) return; d.open = !d.open; });
  });
  }
  renderPrivate(PRIVATE);

  /* data/portfolio.json is rebuilt daily by a GitHub Action (see scripts/update_data.py):
     it carries last-push dates for the private repos listed in portfolio.config.json,
     any private repo tagged with the topic "portfolio", and language counts that include private repos. */
  const dataP = fetch("data/portfolio.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  function mergePrivate(data) {
    if (!data || !Array.isArray(data.private)) return PRIVATE;
    const entries = data.private.filter((e) => e && typeof e.repo === "string");
    const byRepo = new Map(entries.map((e) => [e.repo.toLowerCase(), e]));
    const merged = PRIVATE.map((p) => { const e = byRepo.get(String(p.repo).toLowerCase()); return e ? { ...p, pushed: e.pushed_at } : p; });
    entries.forEach((e) => {
      if (!e.description || PRIVATE.some((p) => String(p.repo).toLowerCase() === String(e.repo).toLowerCase())) return;
      merged.push({ repo: e.repo, name: e.repo, blurb: e.description, tech: e.language || "", pushed: e.pushed_at });
    });
    return merged;
  }
  dataP.then((data) => { if (data) renderPrivate(mergePrivate(data)); });

  /* ---------- Live GitHub data ---------- */
  const colors = { JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", C: "#a0a0a0", "C++": "#f34b7d", Rust: "#dea584", Go: "#00ADD8", Shell: "#89e051", HTML: "#e34c26", CSS: "#563d7c", Assembly: "#6E4C13", Java: "#b07219", PHP: "#4F5D95", Ruby: "#701516", Svelte: "#ff3e00" };

  const col = (l) => (Object.hasOwn(colors, l) ? colors[l] : "#ff6600");

  function renderStack(repos, data) {
    const counts = {};
    if (data && data.has_private && data.languages && Object.keys(data.languages).length) {
      Object.entries(data.languages).forEach(([l, n]) => { if (Number.isFinite(n) && n > 0) counts[l] = n; });
    } else {
      repos.forEach((r) => { if (r.language) counts[r.language] = (counts[r.language] || 0) + 1; });
      PRIVATE.forEach((p) => (p.langs || []).forEach((l) => { counts[l] = (counts[l] || 0) + 1; }));
    }
    const langs = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const total = langs.reduce((s, [, n]) => s + n, 0) || 1;
    $("#st-langs").textContent = langs.length;
    $("#langs").innerHTML = langs.map(([l, n]) => `<span class="chip"><span class="dot" style="background:${col(l)}"></span>${esc(l)}<i>${n}</i></span>`).join("");
    const bar = $("#langbar");
    bar.innerHTML = langs.map(([l, n]) => `<span title="${esc(l)}: ${n}" style="width:${(n / total * 100).toFixed(1)}%;background:${col(l)}"></span>`).join("");
    bar.hidden = !langs.length;
  }

  fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=updated`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((all) => {
      const repos = all.filter((r) => !r.fork && r.name !== "0x").sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at));
      $("#st-public").textContent = repos.length;

      const box = $("#repos");
      if (!repos.length) {
        box.innerHTML = `<p class="empty">No public original repositories yet. Watch <a href="https://github.com/${USER}">github.com/${USER}</a>.</p>`;
      } else {
        box.innerHTML = repos.map((r) => `
          <article class="card">
            <h3><a href="${esc(r.html_url)}" rel="noopener">${esc(r.name)}</a></h3>
            <p>${esc(OVERRIDE[r.name] || (r.description || "").replace(/[*_`]/g, "")) || "No description yet."}</p>
            <div class="row">
              ${r.language ? `<span><span class="dot" style="background:${col(r.language)}"></span>${esc(r.language)}</span>` : ""}
              <span>&#9733; ${r.stargazers_count}</span>
              <span>&#9095; ${r.forks_count}</span>
              <span>updated ${new Date(r.pushed_at).toLocaleDateString(undefined, { year: "numeric", month: "short" })}</span>
            </div>
          </article>`).join("");
      }

      return dataP.then((data) => renderStack(repos, data));
    })
    .catch(() => {
      $("#repos").innerHTML = `<p class="empty">Couldn't reach the GitHub API right now. Browse <a href="https://github.com/${USER}?tab=repositories">my repositories on GitHub</a>.</p>`;
      return dataP.then((data) => renderStack([], data));
    });
})();
