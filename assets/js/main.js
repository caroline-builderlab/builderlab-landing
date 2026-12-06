/* =========================================================
   BuilderLab — landing page interactions
   No dependencies. Every effect respects prefers-reduced-motion.
   ========================================================= */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const onView = (el, fn, threshold = 0.3) => {
    if (!el) return;
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { fn(); o.disconnect(); } }, { threshold }).observe(el);
  };

  /* ---------- header border on scroll ---------- */
  const header = $('.site-header');
  const onScrollHeader = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  /* ---------- mobile menu (simple) ---------- */
  const menuBtn = $('.menu-btn');
  menuBtn?.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open));
    $('.nav').style.display = open ? 'flex' : '';
  });

  /* ---------- reveal: headings, staggered groups, image wipes ---------- */
  $$('[data-stagger]').forEach(g => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal, [data-stagger], [data-wipe]').forEach(el => io.observe(el));

  /* =========================================================
     HERO — layered exploded view
     The render is split into 10 cut-out layers. A single value
     `spread` drives every layer: 0.3 = assembled pile, 1 = the
     Figma exploded view, >1 = pulled further apart.
     ========================================================= */
  const ex = $('[data-explode]');
  if (ex) {
    // positions in % of the 1100 × 1071 source render (exported from Figma)
    const LAYERS = [
      { n: 'knob',     l: 'Knob',              x: 45.545, y: 0.56,   w: 8.909,  cy: 5.509 },
      { n: 'encoder',  l: 'Rotary encoder',    x: 46.273, y: 10.551, w: 7.455,  cy: 16.293 },
      { n: 'case-top', l: 'Case top · PLA',    x: 35.818, y: 22.222, w: 27.818, cy: 31.746 },
      { n: 'oled',     l: '0.96″ OLED',        x: 41.091, y: 39.496, w: 17.091, cy: 43.838 },
      { n: 'board',    l: 'ESP32-C3 board',    x: 40.364, y: 46.965, w: 18.818, cy: 51.727 },
      { n: 'buzzer',   l: 'Buzzer',            x: 44.545, y: 54.995, w: 6.273,  cy: 58.543 },
      { n: 'battery',  l: '1000 mAh battery',  x: 39.182, y: 60.784, w: 21.0,   cy: 65.78 },
      { n: 'usb',      l: 'USB-C charger',     x: 42.455, y: 69.655, w: 11.545, cy: 73.389 },
      { n: 'base',     l: 'Case base · PLA',   x: 34.364, y: 76.844, w: 26.818, cy: 87.255 },
      { n: 'screws',   l: 'M2 × 6 screws',     x: 63.182, y: 76.471, w: 6.364,  cy: 83.007, left: true }
    ];
    const C = 50; // stack centre (% of height) that layers collapse toward
    const els = LAYERS.map((L, i) => {
      const d = document.createElement('div');
      d.className = 'layer' + (L.left ? ' left' : '');
      d.style.cssText = `left:${L.x}%;top:${L.y}%;width:${L.w}%;z-index:${20 - i}`;
      const src = (window.BL_ASSETS && window.BL_ASSETS[L.n]) || `assets/img/hero/${L.n}.webp`;
      d.innerHTML = `<img src="${src}" alt="" draggable="false"><span class="layer-label"><b>${String(i + 1).padStart(2, '0')}</b>${L.l}</span>`;
      ex.appendChild(d);
      return d;
    });
    const axis = $('.explode-axis', ex);
    let loaded = 0;
    els.forEach(d => { const img = $('img', d); const done = () => { if (++loaded === els.length) ex.classList.add('ready'); }; img.complete ? done() : (img.onload = img.onerror = done); });

    // springs: one per layer so they move with a slight stagger
    const state = LAYERS.map(() => ({ v: reduced ? 1 : 0.3, vel: 0 }));
    let target = 1, hover = 0, scrollBoost = 0, mx = 0, my = 0, t0 = performance.now();
    const fig = ex.closest('.fig');

    function frame(now) {
      const H = ex.clientHeight;
      const t = (now - t0) / 1000;
      const breathe = reduced ? 0 : Math.sin(t * 1.4) * 0.035 * (target > 0.9 ? 1 : 0);
      LAYERS.forEach((L, i) => {
        const s = state[i];
        // launch order: centre parts first, outer parts follow
        const delay = Math.abs(L.cy - C) / 50 * 0.35;
        const goal = (now - t0) / 1000 < 0.25 + delay && !reduced ? 0.3 : target + hover * 0.14 + scrollBoost + breathe;
        // critically-damped-ish spring
        s.vel += (goal - s.v) * 0.075;
        s.vel *= 0.78;
        s.v += s.vel;
        const dy = ((L.cy - C) * (s.v - 1) / 100) * H;
        const depth = (i - 4.5) / 4.5; // −1 (top) … +1 (bottom)
        const px = hover ? mx * 10 * -depth : 0;
        const py = hover ? my * 4 * depth : 0;
        els[i].style.transform = `translate3d(${px.toFixed(2)}px, ${(dy + py).toFixed(2)}px, 0)`;
      });
      // dashed assembly axis follows the knob and the base
      const top = (LAYERS[0].cy + (LAYERS[0].cy - C) * (state[0].v - 1));
      const bot = (LAYERS[8].cy - 8 + (LAYERS[8].cy - 8 - C) * (state[8].v - 1));
      axis.style.setProperty('--axis-top', top + '%');
      axis.style.setProperty('--axis-h', Math.max(bot - top, 0) + '%');
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // hover: pull apart a little more + depth parallax; part labels on hover
    fig.addEventListener('pointerenter', () => { hover = 1; });
    fig.addEventListener('pointerleave', () => { hover = 0; els.forEach(e => e.classList.remove('hot')); });
    fig.addEventListener('pointermove', e => {
      const r = fig.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - 0.5;
      my = (e.clientY - r.top) / r.height - 0.5;
    });
    els.forEach(d => {
      const img = $('img', d);
      img.addEventListener('pointerenter', () => { els.forEach(e => e.classList.remove('hot')); d.classList.add('hot'); });
      img.addEventListener('pointerleave', () => d.classList.remove('hot'));
    });

    // scroll: keeps exploding as the hero leaves the screen
    window.addEventListener('scroll', () => {
      const r = $('.hero').getBoundingClientRect();
      scrollBoost = clamp(-r.top / r.height, 0, 1) * 0.35;
    }, { passive: true });

    // Assembled / Exploded toggle (same control as the app's 3D viewer)
    const seg = $$('.seg button', fig);
    seg.forEach(b => b.addEventListener('click', () => {
      seg.forEach(x => x.classList.toggle('on', x === b));
      target = b.dataset.view === 'assembled' ? 0.3 : 1;
      const cap = $('[data-fig-cap]', fig);
      if (cap) cap.textContent = target < 1 ? 'Fig. 01 — Focus timer, assembled' : 'Fig. 01 — Focus timer, exploded';
    }));
  }

  /* ---------- hero figure: crosshair + mm readout ---------- */
  const cross = $('[data-crosshair]');
  if (cross) {
    const out = $('.fig-readout', cross);
    cross.addEventListener('pointermove', e => {
      const r = cross.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      cross.style.setProperty('--cx', x + 'px');
      cross.style.setProperty('--cy', y + 'px');
      const mm = 86 / r.width;
      out.textContent = `X ${(x * mm).toFixed(1)} · Y ${(y * mm).toFixed(1)} MM`;
    });
  }

  /* ---------- hero prompt: rotating placeholder ---------- */
  const heroInput = $('#prompt-hero');
  const ideas = [
    'What do you want to build?',
    'A desk timer with a knob and a small display',
    'A plant monitor that tells me when to water',
    'A cat toy that waves a feather when my cat comes close',
    'A phone stand that charges my phone'
  ];
  // Every prompt marked data-typewriter types and deletes example ideas in its placeholder.
  // It pauses while the box is focused or has text in it.
  const typeIdeas = (input, list, offset = 0) => {
    let i = offset, ch = 0, deleting = false, wait = 0;
    setInterval(() => {
      if (input.value || document.activeElement === input) return;
      const word = list[i];
      if (wait > 0) { wait--; return; }
      if (!deleting) { ch++; if (ch >= word.length) { deleting = true; wait = 40; } }
      else { ch -= 2; if (ch <= 0) { ch = 0; deleting = false; i = (i + 1) % list.length; wait = 6; } }
      const text = word.slice(0, Math.max(ch, 0));
      input.setAttribute('placeholder', text ? text + (deleting || wait ? '' : '|') : ' ');
    }, 45);
  };
  if (!reduced) {
    const closingIdeas = [
      'What do you want to build?',
      'A night light that turns on when I walk past',
      'A dice roller with a tiny screen',
      'A reminder that buzzes when I’ve sat too long',
      'A stand for my game controller that charges it'
    ];
    $$('[data-typewriter]').forEach(el => typeIdeas(el, el.id === 'prompt-hero' ? ideas : closingIdeas));
  }

  /* ---------- idea chips + "Try this idea" fill the hero prompt ---------- */
  function sendToPrompt(text) {
    $('#start').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    setTimeout(async () => {
      heroInput.focus({ preventScroll: true });
      heroInput.value = '';
      if (reduced) { heroInput.value = text; return; }
      for (let k = 1; k <= text.length; k++) { heroInput.value = text.slice(0, k); await sleep(14); }
    }, reduced ? 0 : 500);
  }
  $$('[data-idea]').forEach(btn => btn.addEventListener('click', () => sendToPrompt(btn.dataset.idea)));
  $$('[data-focus-prompt]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    $('#start').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => heroInput.focus({ preventScroll: true }), reduced ? 0 : 450);
  }));

  /* ---------- composers: submit (prototype behaviour) ---------- */
  $$('[data-composer]').forEach(form => {
    const ta = $('textarea', form), note = $('.composer-note', form);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = ta.value.trim();
      if (!v) {
        note.textContent = 'Describe your idea first, in a sentence or two.';
        form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
        ta.focus();
        return;
      }
      // DEV: replace with sign-up → spec flow. Carry the prompt through (e.g. ?prompt=...)
      note.textContent = `Prototype: this opens sign-up, then the spec sheet for “${v}”.`;
    });
  });

  /* ---------- magnetic primary buttons (desktop only) ---------- */
  if (fine && !reduced) {
    $$('.send-btn, .site-header .btn-primary').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 6}px ${((e.clientY - r.top) / r.height - 0.5) * 6}px`;
      });
      b.addEventListener('pointerleave', () => (b.style.translate = ''));
    });
  }

  /* =========================================================
     WHY — scroll-stacking problem cards
     Figma note: each card slides up and stacks. Earlier cards
     shrink and dim, and the white card lands last.
     Stacked cards collapse to their title so nothing is cut mid-line.
     ========================================================= */
  const why = $('[data-why]');
  if (why) {
    const cards = $$('.pcard', why);
    const stack = $('.why-stack', why);
    const dashes = $$('.why-progress i', why);
    let STEP = 72, ticking = false, last = -1;
    const layout = () => {
      const small = window.innerHeight < 760 || window.innerWidth < 720;
      STEP = small ? 58 : 72;
      const fix = cards[cards.length - 1];
      stack.style.setProperty('--stack-h', (STEP * (cards.length - 1) + fix.offsetHeight) + 'px');
    };
    const update = () => {
      ticking = false;
      const r = why.getBoundingClientRect();
      const total = why.offsetHeight - window.innerHeight;
      const p = clamp(-r.top / total, 0, 1);
      const active = Math.min(cards.length - 1, Math.floor(p * cards.length * 1.08));
      cards.forEach((c, i) => {
        if (i <= active) {
          const depth = active - i;
          c.style.setProperty('--y', i * STEP + 'px');
          c.style.setProperty('--s', String(1 - depth * 0.035));
          c.style.setProperty('--o', '1');
          c.style.filter = depth ? `brightness(${1 - Math.min(depth * 0.2, 0.55)})` : 'none';
          c.classList.toggle('stacked', depth > 0);
        } else {
          c.style.setProperty('--y', '110%');
          c.style.setProperty('--s', '1');
          c.style.setProperty('--o', '0');
          c.classList.remove('stacked');
        }
      });
      cards[cards.length - 1].classList.toggle('landed', active === cards.length - 1);
      dashes.forEach((d, i) => { d.classList.toggle('on', i <= active); d.classList.toggle('now', i === active); });
      last = active;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    layout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => { layout(); onScroll(); });
    update();
  }

  /* ---------- step 1: typing demo ---------- */
  const s1 = $('[data-step1]');
  if (s1) {
    const out = $('[data-step1-text]', s1), send = $('.w1-send', s1);
    const lines = [
      'A small desk timer with a knob and a display…',
      'A plant monitor that lights up when it needs water',
      'A toy that reacts when my cat comes close'
    ];
    async function loop() {
      for (let k = 0; ; k = (k + 1) % lines.length) {
        const line = lines[k];
        for (let i = 1; i <= line.length; i++) { out.textContent = line.slice(0, i); await sleep(38); }
        await sleep(900);
        send.classList.remove('pulse'); void send.offsetWidth; send.classList.add('pulse');
        await sleep(1600);
        out.textContent = '';
        await sleep(400);
      }
    }
    if (reduced) out.textContent = lines[0]; else onView(s1, loop, 0.4);
  }

  /* ---------- step 2: interactive spec sheet ----------
     Tags tick in, sections open on click, "Size and shape" must be
     confirmed before "Approve and build" unlocks, then a build runs. */
  const spec = $('[data-spec]');
  if (spec) {
    const sections = $$('.spec', spec);
    const approve = $('[data-approve]', spec);
    const note = $('[data-approve-note]', spec);
    const status = $('.w2-status', spec);
    const thumb = $('[data-thumb]', spec);
    $$('.tag.ok', spec).forEach((t, i) => (t.style.transitionDelay = `${200 + i * 200}ms`));
    onView(spec, () => {
      spec.classList.add('checked');
      // after the ticks land, open "Size and shape" to point at what needs checking
      if (!reduced) setTimeout(() => { const w = $('[data-check]', spec); if (w && !w.classList.contains('open')) toggle(w, true); }, 1500);
    }, 0.45);

    function toggle(sec, force) {
      const open = force ?? !sec.classList.contains('open');
      if (open) sections.forEach(o => { if (o !== sec) { o.classList.remove('open'); $('.spec-h', o).setAttribute('aria-expanded', 'false'); } });
      sec.classList.toggle('open', open);
      $('.spec-h', sec).setAttribute('aria-expanded', String(open));
    }
    sections.forEach(sec => $('.spec-h', sec).addEventListener('click', () => toggle(sec)));

    $('[data-confirm]', spec)?.addEventListener('click', e => {
      e.stopPropagation();
      const sec = $('[data-check]', spec);
      const tag = $('.tag.warn', sec);
      tag.className = 'tag ok pop'; tag.textContent = '✓ Checked'; tag.style.transitionDelay = '0ms';
      sec.classList.remove('warn');
      $('.spec-confirm', sec).remove();
      setTimeout(() => toggle(sec, false), 500);
      status.classList.add('ok'); status.lastChild.textContent = 'Ready to approve';
      approve.disabled = false;
      note.textContent = 'About 3 minutes · 3 credits. You see the cost before anything is built.';
    });

    approve.addEventListener('click', () => {
      if (approve.dataset.busy) return;
      approve.dataset.busy = '1';
      const label = $('[data-build-label]', spec), bar = $('[data-build-bar]', spec);
      const steps = $$('.w2-side ol li', spec);
      const phases = ['Choosing parts', 'Designing the case and knob', 'Checking everything fits'];
      thumb.classList.add('building');
      let pct = 0;
      const t = setInterval(() => {
        pct = Math.min(100, pct + 4 + Math.random() * 6);
        const ph = Math.min(2, Math.floor(pct / 34));
        label.textContent = pct < 100 ? `${phases[ph]} · ${Math.round(pct)}%` : 'Ready · open the 3D layout';
        bar.style.width = pct + '%';
        steps.forEach((li, i) => li.classList.toggle('done', i < ph || pct >= 100));
        approve.textContent = pct < 100 ? 'Building…' : 'Ready ✓';
        if (pct >= 100) {
          clearInterval(t);
          setTimeout(() => { thumb.classList.remove('building'); approve.textContent = 'Approve and build · 3 credits'; bar.style.width = '0'; steps.forEach(li => li.classList.remove('done')); delete approve.dataset.busy; }, 2600);
        }
      }, 160);
    });
  }

  /* =========================================================
     STEP 3 — working app tabs: 3D layout, Parts, Files, Build guide
     ========================================================= */
  const s3 = $('[data-step3]');
  if (s3) {
    const tabs = $('[data-tabs]', s3), pill = $('.w3-tab-pill', tabs);
    const btns = $$('[data-tab]', tabs), panels = $$('[data-panel]', s3);
    const url = $('.url', s3);
    const paths = { layout: '3d', parts: 'parts', files: 'files', guide: 'guide' };
    let current = 'layout';
    const pillTo = el => { pill.style.left = el.offsetLeft + 'px'; pill.style.width = el.offsetWidth + 'px'; };
    const select = name => {
      current = name;
      btns.forEach(b => { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      panels.forEach(p => p.classList.toggle('on', p.dataset.panel === name));
      pillTo(btns.find(b => b.dataset.tab === name));
      url.textContent = `app.builderlab.sg/focus-timer/${paths[name]}`;
    };
    requestAnimationFrame(() => pillTo(btns[0]));
    window.addEventListener('resize', () => pillTo(btns.find(b => b.dataset.tab === current)));
    btns.forEach(b => {
      b.addEventListener('click', () => { autoplay = false; select(b.dataset.tab); });
      b.addEventListener('mouseenter', () => { btns.forEach(x => x.classList.toggle('peek', x === b)); pillTo(b); });
    });
    tabs.addEventListener('mouseleave', () => { btns.forEach(x => x.classList.remove('peek')); pillTo(btns.find(b => b.dataset.tab === current)); });
    tabs.addEventListener('keydown', e => {
      const i = btns.findIndex(b => b.dataset.tab === current);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
        autoplay = false; select(n.dataset.tab); n.focus();
      }
    });

    // 3D layout: part card tours the build
    const tip = $('[data-tip]', s3), name = $('[data-tip-name]', s3), meta = $('[data-tip-meta]', s3);
    const legend = $$('.w3-legend span', s3);
    // DEV: prices/suppliers below are from the Figma parts list; wire to real data.
    // In the real viewer the card follows the selected part; here it stays put and cycles.
    const tour = [
      { n: 'ESP32-C3 mini board', m: 'Buy · 1 × US$3.70 from LCSC', g: 1, row: 'board' },
      { n: '0.96″ OLED display', m: 'Buy · 1 × US$2.90 from AliExpress', g: 1, row: 'oled' },
      { n: 'Case, top', m: 'Print · PLA · we print and post it', g: 0, row: 'case-top' },
      { n: 'Rotary encoder with push button', m: 'Buy · 1 × US$1.20 from LCSC', g: 1, row: 'encoder' },
      { n: 'M2 × 6 mm screws', m: 'Buy · 4 × US$0.15 from AliExpress', g: 2, row: 'screws' },
      { n: '1000 mAh LiPo battery', m: 'Buy · 1 × US$5.90 from Digi-Key', g: 1, row: 'battery' }
    ];
    let k = 0, autoplay = true;
    const showLegend = () => legend.forEach((l, i) => l.classList.toggle('on', i === tour[k].g));
    showLegend();
    if (!reduced) setInterval(() => {
      if (document.hidden || current !== 'layout') return;
      tip.classList.add('swap');
      setTimeout(() => { k = (k + 1) % tour.length; name.textContent = tour[k].n; meta.textContent = tour[k].m; showLegend(); tip.classList.remove('swap'); }, 300);
    }, 2800);
    // "Show in parts list" jumps to the row and flashes it
    $('[data-goto-parts]', s3).addEventListener('click', () => {
      autoplay = false; select('parts');
      const row = $(`[data-row="${tour[k].row}"]`, s3);
      if (row) setTimeout(() => { const pane = row.closest('.w3-scroll'); pane.scrollTo({ top: row.offsetTop - pane.clientHeight / 2, behavior: reduced ? 'auto' : 'smooth' }); row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); }, 250);
    });

    // Parts: order button feedback
    const order = $('[data-order]', s3);
    order?.addEventListener('click', () => {
      const t = order.textContent; order.textContent = 'Added to cart ✓';
      setTimeout(() => (order.textContent = t), 1600);
    });

    // Files: per-file and "download all" feedback (prototype; no real files)
    $$('.fdl', s3).forEach(b => b.addEventListener('click', () => {
      b.classList.add('done'); b.innerHTML = '✓';
      setTimeout(() => { b.classList.remove('done'); b.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2v7M4 6.5 7 9.5l3-3M2.5 12h9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }, 1600);
    }));
    const zip = $('[data-zip]', s3), zbar = $('[data-zip-bar]', s3);
    zip?.addEventListener('click', () => {
      if (zip.dataset.busy) return; zip.dataset.busy = '1';
      const label = zip.innerHTML; let p = 0;
      const t = setInterval(() => {
        p = Math.min(100, p + 8 + Math.random() * 10); zbar.style.width = p + '%';
        zip.textContent = p < 100 ? `Preparing… ${Math.round(p)}%` : 'Downloaded ✓';
        if (p >= 100) { clearInterval(t); setTimeout(() => { zip.innerHTML = label; zbar.style.width = '0'; delete zip.dataset.busy; }, 1600); }
      }, 140);
    });

    // Build guide: 12 clickable steps
    const STEPS = [
      { t: 'Print the case and knob', d: '3 parts · about 3 h 40 min of printing', b: 'Already done for you: we print the case top, case base and knob in PLA and post them with your parts.', img: 'case-top' },
      { t: 'Check your parts', d: '10 parts · about 5 min', b: 'Lay everything out and tick it off against the parts list. Each part has a photo, so you know what you’re looking for.', img: 'board', need: ['Parts list'] },
      { t: 'Load the code onto the board', d: 'about 5 min', b: 'Plug the ESP32 board into your computer with a USB-C cable and open focus_timer.ino. Press Upload; the screen code is already set up.', img: 'board', need: ['USB-C cable', 'Computer'] },
      { t: 'Solder the rotary encoder', d: 'about 10 min', b: 'Solder a short wire from each encoder pin to the matching pin on the ESP32 board. Keep wires under 6 cm so they fit inside the case.', img: 'encoder', pins: [['A (CLK)', 'GPIO 2'], ['B (DT)', 'GPIO 3'], ['SW (push)', 'GPIO 4'], ['GND · +', 'GND · 3V3']], need: ['Soldering iron', '6 short wires'], warn: 'Don’t connect the battery yet. You’ll do that in step 8, after the wiring is checked.' },
      { t: 'Connect the display', d: 'about 5 min', b: 'The OLED has four pins. Connect them to the board as shown. The display should light up with “25:00” when the board has power.', img: 'oled', pins: [['VCC', '3V3'], ['GND', 'GND'], ['SCL', 'GPIO 9'], ['SDA', 'GPIO 8']] },
      { t: 'Add the buzzer', d: 'about 3 min', b: 'Solder the buzzer’s long leg to GPIO 5 and the short leg to GND. It beeps three times when the timer ends.', img: 'buzzer', pins: [['+ (long leg)', 'GPIO 5'], ['− (short leg)', 'GND']] },
      { t: 'Wire the charging board', d: 'about 5 min', b: 'Connect the charging board’s OUT pins to the ESP32’s 5V and GND. This is what lets you charge with any phone cable.', img: 'usb' },
      { t: 'Connect the battery', d: 'about 2 min', b: 'Plug the battery into the charging board’s BAT socket. Red to +, black to −. The board’s light turns on while it charges.', img: 'battery', warn: 'Check red goes to + before you plug it in.' },
      { t: 'Test everything', d: 'about 3 min', b: 'Turn the knob: the time should change. Press it: the countdown starts. Let it reach zero to hear the buzzer.', img: 'knob' },
      { t: 'Fit the electronics in the base', d: 'about 5 min', b: 'Place the battery first, then the board and charging board. The USB-C port lines up with the hole in the side.', img: 'base' },
      { t: 'Close the case', d: 'about 2 min', b: 'Lower the top over the display and screw it down with the four M2 screws. Don’t overtighten; PLA cracks.', img: 'screws', need: ['Small screwdriver'] },
      { t: 'Push on the knob', d: 'about 1 min', b: 'Press the printed knob onto the encoder shaft until it clicks. That’s it: your focus timer is ready.', img: 'knob' }
    ];
    const list = $('[data-guide-list]', s3), detail = $('[data-guide-detail]', s3);
    const gImg = $('[data-guide-img]', s3), gK = $('[data-guide-k]', s3), gT = $('[data-guide-title]', s3), gB = $('[data-guide-body]', s3), gX = $('[data-guide-extra]', s3);
    const prev = $('[data-guide-prev]', s3), next = $('[data-guide-next]', s3), prog = $('[data-guide-prog]', s3);
    const imgSrc = n => (window.BL_ASSETS && window.BL_ASSETS[n]) || `assets/img/hero/${n}.webp`;
    let step = 3; const done = new Set([0, 1, 2]);
    list.innerHTML = STEPS.map((st, i) => `<li data-i="${i}"><button type="button"><span class="dot"><span>${i + 1}</span></span>${st.t}</button></li>`).join('');
    const items = $$('li', list);
    const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const render = () => {
      const st = STEPS[step];
      items.forEach((li, i) => { li.classList.toggle('cur', i === step); li.classList.toggle('done', done.has(i) && i !== step); });
      const box = list.parentElement, li = items[step];
      if (li.offsetTop < box.scrollTop || li.offsetTop + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = li.offsetTop - box.clientHeight / 2;
      gImg.src = imgSrc(st.img); gK.textContent = `Step ${step + 1} of ${STEPS.length} · ${st.d}`; gT.textContent = st.t; gB.textContent = st.b;
      let x = '';
      if (st.pins) x += `<div class="pins"><span>Encoder pin</span><span>ESP32 pin</span>${st.pins.map(p => `<span>${esc(p[0])}</span><span>${esc(p[1])}</span>`).join('')}</div>`;
      if (st.need) x += `<div class="need">You’ll need ${st.need.map(n => `<i>${esc(n)}</i>`).join('')}</div>`;
      if (st.warn) x += `<div class="warn-note">${esc(st.warn)}</div>`;
      if (st.pins && st.img !== 'encoder') x = x.replace('Encoder pin', 'Part pin');
      gX.innerHTML = x;
      prev.disabled = step === 0;
      next.textContent = step === STEPS.length - 1 ? 'Finish build ✓' : 'Done, next step →';
      prog.style.width = (done.size / STEPS.length * 100) + '%';
      detail.classList.remove('swap'); void detail.offsetWidth; detail.classList.add('swap');
    };
    items.forEach((li, i) => $('button', li).addEventListener('click', () => { step = i; render(); }));
    prev.addEventListener('click', () => { if (step > 0) { step--; render(); } });
    next.addEventListener('click', () => {
      done.add(step);
      if (step < STEPS.length - 1) step++; else { next.textContent = 'Built ✓'; prog.style.width = '100%'; items.forEach(li => li.classList.add('done')); return; }
      render();
    });
    render();
  }

  /* ---------- parts: list ↔ markers, with an idle tour ---------- */
  const list = $('[data-parts]');
  if (list) {
    const items = $$('li', list), dots = $$('.hotspot');
    dots.forEach((d, i) => $('.hs-dot', d).style.setProperty('--d', `${i * 0.35}s`));
    let userActive = false, tour = 0, timer = null;
    const set = n => {
      items.forEach(li => li.classList.toggle('on', li.dataset.part === n));
      dots.forEach(d => d.classList.toggle('on', d.dataset.hot === n));
    };
    const bind = (el, n) => {
      el.addEventListener('mouseenter', () => { userActive = true; set(n); });
      el.addEventListener('focus', () => { userActive = true; set(n); });
    };
    items.forEach(li => { li.tabIndex = 0; bind(li, li.dataset.part); });
    dots.forEach(d => { bind(d, d.dataset.hot); d.addEventListener('click', () => set(d.dataset.hot)); });
    const leave = () => { userActive = false; set(null); };
    list.addEventListener('mouseleave', leave);
    $('.fig-parts')?.addEventListener('mouseleave', leave);
    if (!reduced) onView(list, () => {
      timer = setInterval(() => {
        if (userActive || document.hidden) return;
        tour = tour % 6 + 1; set(String(tour));
      }, 1800);
    }, 0.5);
  }

  /* ---------- idea cards: tilt toward the cursor ---------- */
  if (fine && !reduced) {
    $$('[data-tilt]').forEach(card => {
      const fig = $('.fig-idea', card);
      card.addEventListener('pointermove', e => {
        const r = fig.getBoundingClientRect();
        const x = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        const y = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
        fig.style.setProperty('--ry', `${x * 10}deg`);
        fig.style.setProperty('--rx', `${-y * 8}deg`);
        fig.style.setProperty('--px', `${x * 10}px`);
        fig.style.setProperty('--py', `${y * 8}px`);
      });
      card.addEventListener('pointerleave', () => ['--rx', '--ry', '--px', '--py'].forEach(v => fig.style.removeProperty(v)));
    });
  }

  /* ---------- FAQ: one open at a time, animated height ---------- */
  const faq = $('[data-faq]');
  if (faq) {
    const expand = el => {
      const a = $('.ans', el);
      el.open = true;
      if (reduced) return;
      a.animate([{ height: '0px', opacity: 0 }, { height: a.scrollHeight + 'px', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    const collapse = el => {
      const a = $('.ans', el);
      if (reduced) { el.open = false; return; }
      const anim = a.animate([{ height: a.scrollHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 200, easing: 'ease-in' });
      anim.onfinish = () => (el.open = false);
    };
    $$('details', faq).forEach(d => {
      $('summary', d).addEventListener('click', e => {
        e.preventDefault();
        const opening = !d.open;
        $$('details[open]', faq).forEach(o => { if (o !== d) collapse(o); });
        opening ? expand(d) : collapse(d);
      });
    });
  }

  /* ---------- closing prompt: rises in, briefly lights its border ---------- */
  const glow = $('[data-glow]');
  if (glow) {
    io.observe(glow);
    onView(glow, () => { setTimeout(() => glow.classList.add('lit'), 600); setTimeout(() => glow.classList.remove('lit'), 2400); }, 0.6);
  }

  /* ---------- placeholder links (not designed yet) ---------- */
  $$('[data-todo]').forEach(el => el.addEventListener('click', e => { if (el.tagName === 'A') e.preventDefault(); }));
})();
