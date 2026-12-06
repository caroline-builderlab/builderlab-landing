/* =========================================================
   Block trail — BuilderLab cursor effect
   ---------------------------------------------------------
   As the pointer moves, small blocks are laid on the same
   24px grid the drawing panels use, then settle and fade.
   Clicking snaps four blocks together into the logo's shape.

   - Canvas overlay, pointer-events: none (never blocks clicks)
   - Off on touch devices and with prefers-reduced-motion
   - Blocks turn light over dark sections ([data-dark] or .why/.footer/.window.dark)
   - API: window.BlockTrail.enable() / .disable()
   ========================================================= */
(function () {
  const canvas = document.getElementById('block-trail');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const CFG = {
    cell: 24,          // grid size in px (matches .fig-grid)
    size: 18,          // block size inside a cell
    radius: 4,
    life: 900,         // ms, total lifetime of a trail block
    popIn: 160,        // ms
    maxBlocks: 140,
    accentEvery: 6,    // roughly 1 in N blocks is blue
    ink: '12,12,13',
    accent: '47,102,232',
    light: '255,255,255'
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  let enabled = !reduced.matches && !coarse.matches;

  let dpr = 1, W = 0, H = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const blocks = [];          // {x,y,born,life,accent,dark,fromX,fromY,delay}
  const alive = new Map();    // "cx,cy" -> block (one block per cell at a time)
  let counter = 0;
  let last = null;
  let darkCache = { t: 0, x: -1, y: -1, v: false };

  function isDarkAt(x, y) {
    const now = performance.now();
    if (now - darkCache.t < 80 && Math.abs(x - darkCache.x) < 48 && Math.abs(y - darkCache.y) < 48) return darkCache.v;
    const el = document.elementFromPoint(x, y);
    const v = !!(el && el.closest('[data-dark], .why, .footer, .window.dark'));
    darkCache = { t: now, x, y, v };
    return v;
  }

  function spawn(cx, cy, opts = {}) {
    const key = cx + ',' + cy;
    const now = performance.now();
    const existing = alive.get(key);
    if (existing && now - existing.born < existing.life * 0.6 && !opts.force) return;
    if (blocks.length >= CFG.maxBlocks) blocks.shift();
    const px = cx * CFG.cell + CFG.cell / 2;
    const py = cy * CFG.cell + CFG.cell / 2;
    const b = {
      x: px, y: py,
      born: now + (opts.delay || 0),
      life: opts.life || CFG.life,
      accent: opts.accent ?? (++counter % CFG.accentEvery === 0),
      dark: isDarkAt(px, py),
      fromX: opts.fromX ?? 0, fromY: opts.fromY ?? 0,
      w: opts.w || CFG.size, h: opts.h || CFG.size
    };
    blocks.push(b);
    alive.set(key, b);
    kick();
  }

  // Walk every grid cell between two points so fast moves leave a continuous line
  function trail(x0, y0, x1, y1) {
    const c = CFG.cell;
    let cx0 = Math.floor(x0 / c), cy0 = Math.floor(y0 / c);
    const cx1 = Math.floor(x1 / c), cy1 = Math.floor(y1 / c);
    const dx = Math.abs(cx1 - cx0), dy = Math.abs(cy1 - cy0);
    const sx = cx0 < cx1 ? 1 : -1, sy = cy0 < cy1 ? 1 : -1;
    let err = dx - dy, guard = 0;
    while (guard++ < 64) {
      spawn(cx0, cy0);
      if (cx0 === cx1 && cy0 === cy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; cx0 += sx; }
      if (e2 < dx) { err += dx; cy0 += sy; }
    }
  }

  function onMove(e) {
    if (!enabled) return;
    const x = e.clientX, y = e.clientY;
    if (last) trail(last.x, last.y, x, y); else spawn(Math.floor(x / CFG.cell), Math.floor(y / CFG.cell));
    last = { x, y };
  }

  // Click: four blocks fly in and snap into the logo's 2×2 shape
  function onDown(e) {
    if (!enabled) return;
    const c = CFG.cell;
    const cx = Math.floor(e.clientX / c), cy = Math.floor(e.clientY / c);
    const parts = [
      { dx: 0, dy: 0, fx: -30, fy: -30, w: 18, h: 18 },
      { dx: 1, dy: 0, fx: 30, fy: -34, w: 18, h: 14 },
      { dx: 0, dy: 1, fx: -34, fy: 30, w: 18, h: 18 },
      { dx: 1, dy: 1, fx: 30, fy: 30, w: 18, h: 18 }
    ];
    parts.forEach((p, i) => spawn(cx + p.dx, cy + p.dy, {
      force: true, accent: i === 0, life: 1100, delay: i * 40, fromX: p.fx, fromY: p.fy, w: p.w, h: p.h
    }));
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  let raf = null;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function frame(now) {
    raf = null;
    ctx.clearRect(0, 0, W, H);
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      const age = now - b.born;
      if (age < 0) continue;
      if (age > b.life) { blocks.splice(i, 1); continue; }

      const tIn = Math.min(age / CFG.popIn, 1);
      const scale = 0.35 + 0.65 * easeOutBack(tIn);
      const fadeStart = b.life * 0.45;
      const tOut = age > fadeStart ? (age - fadeStart) / (b.life - fadeStart) : 0;
      const alpha = 1 - easeOut(tOut);
      const settle = 5 * easeOut(tOut); // drops a few px as it fades, like a layer settling
      const fly = 1 - easeOut(tIn);
      const x = b.x + b.fromX * fly;
      const y = b.y + b.fromY * fly + settle;
      const w = b.w * scale, h = b.h * scale;

      const base = b.dark ? CFG.light : CFG.ink;
      if (b.accent) {
        ctx.fillStyle = `rgba(${CFG.accent},${0.9 * alpha})`;
        roundRect(x - w / 2, y - h / 2, w, h, CFG.radius);
        ctx.fill();
      } else {
        ctx.fillStyle = b.dark ? `rgba(${base},${0.08 * alpha})` : `rgba(255,255,255,${0.85 * alpha})`;
        roundRect(x - w / 2, y - h / 2, w, h, CFG.radius);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(${base},${(b.dark ? 0.55 : 0.5) * alpha})`;
        ctx.stroke();
      }
    }
    if (blocks.length) kick();
  }

  function enable() { enabled = true; }
  function disable() { enabled = false; blocks.length = 0; alive.clear(); ctx.clearRect(0, 0, W, H); }

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { last = null; });
  window.addEventListener('blur', () => { last = null; });
  reduced.addEventListener?.('change', m => (m.matches ? disable() : enable()));

  window.BlockTrail = { enable, disable, config: CFG };
})();
