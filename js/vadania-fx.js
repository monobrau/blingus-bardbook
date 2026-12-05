/**
 * Ranger trail artifacts for Vadania only.
 * Arrows, falling leaves, and woodland critters that peek or dash across.
 * Occasionally the four-fairy unicorn costume runs by, chased by a real unicorn.
 * Pointer-events none. Stops when another character is active.
 * Add ?unicorn=1 to the URL to trigger the chase immediately (for testing).
 */
(function () {
  'use strict';

  const LEAF = ['#6b7a32', '#8a6a2f', '#c27a2a', '#556b2f', '#a38b3a'];
  const FUR = {
    fox: '#c36a2a',
    squirrel: '#8a5a2a',
    rabbit: '#c9b89a',
    owl: '#7a6240',
    raccoon: '#6a655c',
    hedgehog: '#5a4a38',
  };
  const SPECIES = Object.keys(FUR);
  const MAX_PARTICLES = 70;
  const TICK_MIN = 4200;
  const TICK_SPAN = 8500;
  // Chase is rarer than a critter run: about 1 in 4 dash events, and at
  // least once every couple of minutes if none has appeared yet.
  const CHASE_ON_RUN = 0.25;
  const CHASE_MIN_GAP = 80000;
  const CHASE_MAX_GAP = 150000;

  let canvas = null;
  let ctx = null;
  let raf = 0;
  let timer = 0;
  let running = false;
  let last = 0;
  let lastChaseAt = 0;
  const particles = [];

  function reducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isVadania() {
    const locked = window.BlingusSite?.lockedCharacterId?.();
    if (locked) return locked === 'vadania';
    return (window.CharacterSheet?.getActiveId?.() || '') === 'vadania';
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function isDark() {
    return document.body.classList.contains('dark-mode');
  }

  function chasePending() {
    return particles.some((p) => p.kind === 'costumeUnicorn' || p.kind === 'realUnicorn');
  }

  function wantForcedUnicorn() {
    try {
      const v = new URLSearchParams(window.location.search).get('unicorn');
      if (v == null) return false;
      return /^(1|true|yes|on)$/i.test(String(v).trim());
    } catch (e) {
      return false;
    }
  }

  function sizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ensureLayer() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'vadaniaFxLayer';
    canvas.className = 'party-fx-layer vadania-fx-layer';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);
  }

  function addParticle(spec) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(spec);
  }

  function fallingLeaves(count) {
    const n = count || (8 + Math.floor(Math.random() * 8));
    for (let i = 0; i < n; i += 1) {
      addParticle({
        kind: 'leaf',
        x: rand(0, window.innerWidth),
        y: rand(-50, 10),
        vx: rand(-0.35, 0.45),
        vy: rand(0.35, 1.05),
        life: rand(1400, 2600),
        age: 0,
        size: rand(4.5, 8.5),
        spin: rand(-0.08, 0.08),
        rot: rand(0, Math.PI),
        color: pick(LEAF),
        gravity: 0.003,
        wander: true,
      });
    }
  }

  function flyArrow(fromX, fromY) {
    const left = fromX == null ? Math.random() < 0.5 : fromX < window.innerWidth * 0.5;
    const y = fromY != null ? fromY : rand(70, window.innerHeight * 0.62);
    const x = left ? -40 : window.innerWidth + 40;
    const speed = rand(7.5, 11.5);
    const vx = left ? speed : -speed;
    const vy = rand(-0.35, 0.55);
    addParticle({
      kind: 'arrow',
      x, y, vx, vy,
      life: rand(900, 1400),
      age: 0,
      size: rand(22, 30),
      rot: Math.atan2(vy, vx),
      spin: 0,
      color: '#3a2a16',
      gravity: 0.006,
    });
  }

  function runCritter() {
    const left = Math.random() < 0.5;
    const species = pick(SPECIES);
    const y = rand(window.innerHeight * 0.68, window.innerHeight - 36);
    addParticle({
      kind: 'run',
      species,
      x: left ? -30 : window.innerWidth + 30,
      y,
      vx: left ? rand(2.1, 3.4) : -rand(2.1, 3.4),
      vy: 0,
      life: rand(2200, 3400),
      age: 0,
      size: species === 'hedgehog' || species === 'squirrel' ? rand(15, 19) : (species === 'owl' ? rand(17, 22) : rand(16, 21)),
      rot: 0,
      spin: 0,
      color: FUR[species],
      gravity: 0,
    });
  }

  function peekCritter(nearX) {
    const side = nearX != null
      ? (nearX < window.innerWidth * 0.5 ? 'left' : 'right')
      : (Math.random() < 0.5 ? 'left' : 'right');
    const species = pick(SPECIES);
    const size = species === 'owl' ? rand(26, 34) : rand(20, 28);
    const y = rand(110, window.innerHeight * 0.72);
    addParticle({
      kind: 'peek',
      species,
      side,
      x: side === 'left' ? -size * 2 : window.innerWidth + size * 2,
      y,
      vx: 0,
      vy: 0,
      life: rand(3400, 5600),
      age: 0,
      size,
      rot: 0,
      spin: 0,
      color: FUR[species],
      gravity: 0,
      blinkAt: rand(0.42, 0.7),
    });
  }

  function playRandom() {
    const now = Date.now();
    if (!chasePending() && lastChaseAt && now - lastChaseAt >= CHASE_MAX_GAP) {
      runUnicornChase();
      return;
    }
    const roll = Math.random();
    if (roll < 0.34) peekCritter();
    else if (roll < 0.56) {
      const gapOk = !lastChaseAt || now - lastChaseAt >= CHASE_MIN_GAP;
      if (!chasePending() && gapOk && Math.random() < CHASE_ON_RUN) runUnicornChase();
      else runCritter();
    } else if (roll < 0.78) flyArrow();
    else fallingLeaves();
  }

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function peekProgress(p) {
    const t = p.age / p.life;
    if (t < 0.2) return ease(t / 0.2);
    if (t < 0.78) return 1;
    return 1 - ease((t - 0.78) / 0.22);
  }

  function drawLeaf(p) {
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.quadraticCurveTo(p.size * 0.7, -p.size * 0.15, 0, p.size);
    ctx.quadraticCurveTo(-p.size * 0.7, -p.size * 0.15, 0, -p.size);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 29, 15, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 0.7);
    ctx.lineTo(0, p.size * 0.55);
    ctx.stroke();
  }

  function drawArrow(p) {
    const len = p.size;
    ctx.strokeStyle = p.color;
    ctx.fillStyle = '#6b4a24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(len * 0.35, 0);
    ctx.stroke();
    ctx.fillStyle = '#8a8f7a';
    ctx.beginPath();
    ctx.moveTo(len * 0.35, 0);
    ctx.lineTo(len * 0.12, -3.4);
    ctx.lineTo(len * 0.55, 0);
    ctx.lineTo(len * 0.12, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9b07a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(-len * 0.32, -3.6);
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(-len * 0.32, 3.6);
    ctx.stroke();
  }

  function drawEyes(s, look, blink, owl) {
    const eyes = [
      { x: s * 0.16, y: -s * 0.06, r: owl ? s * 0.22 : s * 0.155 },
      { x: -s * 0.2, y: -s * 0.05, r: owl ? s * 0.19 : s * 0.13 },
    ];
    eyes.forEach((e) => {
      ctx.fillStyle = '#f6f0de';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.r, e.r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 29, 15, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (blink > 0.5) {
        ctx.strokeStyle = '#2a1d0f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(e.x - e.r * 0.85, e.y);
        ctx.lineTo(e.x + e.r * 0.85, e.y);
        ctx.stroke();
        return;
      }
      const pr = e.r * 0.42;
      ctx.fillStyle = '#1b140c';
      ctx.beginPath();
      ctx.arc(e.x + look * e.r * 0.48, e.y + e.r * 0.08, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(e.x + look * e.r * 0.28, e.y - pr * 0.25, pr * 0.24, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawFaceExtras(species, s, color) {
    ctx.fillStyle = color;
    if (species === 'fox' || species === 'squirrel') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.55);
      ctx.lineTo(-s * 0.02, -s * 0.9);
      ctx.lineTo(s * 0.16, -s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.28, -s * 0.42);
      ctx.lineTo(s * 0.48, -s * 0.82);
      ctx.lineTo(s * 0.55, -s * 0.32);
      ctx.closePath();
      ctx.fill();
    } else if (species === 'rabbit') {
      ctx.beginPath();
      ctx.ellipse(-s * 0.08, -s * 0.95, s * 0.12, s * 0.42, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s * 0.22, -s * 0.92, s * 0.11, s * 0.4, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (species === 'owl') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.55);
      ctx.lineTo(-s * 0.42, -s * 0.95);
      ctx.lineTo(-s * 0.02, -s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.2, -s * 0.5);
      ctx.lineTo(s * 0.42, -s * 0.95);
      ctx.lineTo(s * 0.48, -s * 0.42);
      ctx.closePath();
      ctx.fill();
    } else if (species === 'hedgehog') {
      for (let i = 0; i < 6; i += 1) {
        const a = -Math.PI * 0.9 + i * 0.32;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35 - s * 0.1);
        ctx.lineTo(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85 - s * 0.15);
        ctx.lineTo(Math.cos(a + 0.16) * s * 0.35, Math.sin(a + 0.16) * s * 0.35 - s * 0.1);
        ctx.fill();
      }
    }
    if (species === 'raccoon') {
      ctx.fillStyle = 'rgba(20, 16, 12, 0.55)';
      ctx.beginPath();
      ctx.ellipse(s * 0.08, -s * 0.02, s * 0.42, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (species === 'fox') {
      ctx.fillStyle = '#f3e6c8';
      ctx.beginPath();
      ctx.moveTo(s * 0.55, s * 0.12);
      ctx.lineTo(s * 0.95, s * 0.22);
      ctx.lineTo(s * 0.48, s * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    if (species === 'owl') {
      ctx.fillStyle = '#d4a24a';
      ctx.beginPath();
      ctx.moveTo(s * 0.42, s * 0.08);
      ctx.lineTo(s * 0.72, s * 0.18);
      ctx.lineTo(s * 0.4, s * 0.26);
      ctx.closePath();
      ctx.fill();
    }
  }

  function furStroke() {
    ctx.strokeStyle = isDark() ? 'rgba(16, 12, 8, 0.72)' : 'rgba(42, 29, 15, 0.5)';
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }

  function fillAndStroke() {
    ctx.fill();
    furStroke();
  }

  function eyeDot(x, y, r, blink) {
    if (blink) {
      ctx.strokeStyle = '#2a1d0f';
      ctx.lineWidth = Math.max(1.2, r * 0.7);
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = '#f6f0de';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    furStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(x + r * 0.28, y + r * 0.08, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + r * 0.05, y - r * 0.28, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function quadLegs(s, gait, opts) {
    const len = opts.len || s * 0.72;
    const thick = opts.thick || s * 0.13;
    const rearX = opts.rearX != null ? opts.rearX : -s * 0.55;
    const frontX = opts.frontX != null ? opts.frontX : s * 0.45;
    const y0 = opts.y0 != null ? opts.y0 : s * 0.28;
    const color = opts.color || ctx.fillStyle;
    const lift = opts.lift || s * 0.28;
    const pairs = [
      { x: rearX, g: gait },
      { x: rearX + s * 0.28, g: -gait },
      { x: frontX, g: -gait * 0.9 },
      { x: frontX + s * 0.26, g: gait * 0.9 },
    ];
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    pairs.forEach((leg) => {
      const footX = leg.x + leg.g * lift;
      const footY = y0 + len - Math.abs(leg.g) * s * 0.08;
      ctx.beginPath();
      ctx.moveTo(leg.x, y0);
      ctx.lineTo(footX, footY);
      ctx.stroke();
      if (opts.paw) {
        ctx.fillStyle = opts.paw;
        ctx.beginPath();
        ctx.ellipse(footX, footY + s * 0.04, thick * 0.7, thick * 0.35, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawFoxRun(s, gait, color) {
    // bushy tail
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, 0);
    ctx.quadraticCurveTo(-s * 1.85, -s * 0.85, -s * 2.15, -s * 0.15);
    ctx.quadraticCurveTo(-s * 1.7, s * 0.25, -s * 0.85, s * 0.15);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.ellipse(-s * 2.05, -s * 0.12, s * 0.18, s * 0.14, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.15, s * 0.5, -0.08, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.ellipse(s * 0.25, s * 0.18, s * 0.55, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    // legs
    quadLegs(s, gait, { color: '#3a2418', thick: s * 0.11, len: s * 0.7, paw: '#1b140c' });
    // neck + head + snout
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(s * 0.95, -s * 0.28, s * 0.32, s * 0.38, 0.45, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 1.28, -s * 0.38, s * 0.38, s * 0.3, 0.2, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.moveTo(s * 1.35, -s * 0.32);
    ctx.lineTo(s * 1.85, -s * 0.22);
    ctx.lineTo(s * 1.35, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s * 1.15, -s * 0.58);
    ctx.lineTo(s * 1.08, -s * 0.95);
    ctx.lineTo(s * 1.35, -s * 0.55);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 1.38, -s * 0.55);
    ctx.lineTo(s * 1.42, -s * 0.92);
    ctx.lineTo(s * 1.58, -s * 0.48);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 1.85, -s * 0.22, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 1.38, -s * 0.45, s * 0.08, 0);
  }

  function drawSquirrelRun(s, gait, color) {
    // plume tail curling over the back
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, s * 0.05);
    ctx.quadraticCurveTo(-s * 1.7, s * 0.15, -s * 1.55, -s * 0.7);
    ctx.quadraticCurveTo(-s * 0.85, -s * 1.35, -s * 0.15, -s * 0.85);
    ctx.quadraticCurveTo(-s * 0.55, -s * 0.55, -s * 0.45, 0);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0.05 * s, s * 0.05, s * 0.85, s * 0.48, -0.25, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8d5b0';
    ctx.beginPath();
    ctx.ellipse(s * 0.15, s * 0.22, s * 0.45, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    quadLegs(s, gait * 1.2, { color, thick: s * 0.12, len: s * 0.55, rearX: -s * 0.4, frontX: s * 0.35, lift: s * 0.22 });
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s * 0.75, -s * 0.22, s * 0.32, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.62, -s * 0.4);
    ctx.lineTo(s * 0.55, -s * 0.72);
    ctx.lineTo(s * 0.8, -s * 0.42);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.8, -s * 0.38);
    ctx.lineTo(s * 0.82, -s * 0.7);
    ctx.lineTo(s * 0.98, -s * 0.35);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 1.0, -s * 0.15, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.85, -s * 0.25, s * 0.07, 0);
  }

  function drawRabbitRun(s, gait, color) {
    const hop = Math.max(0, gait) * s * 0.28;
    ctx.translate(0, -hop);
    // cotton tail
    ctx.fillStyle = '#f6f0de';
    ctx.beginPath();
    ctx.arc(-s * 0.95, -s * 0.05, s * 0.22, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.95, s * 0.5, -0.2, 0, Math.PI * 2);
    fillAndStroke();
    // long hind legs + shorter forelegs
    const hind = Math.max(0.15, gait);
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, s * 0.2);
    ctx.lineTo(-s * 0.55 - hind * s * 0.15, s * 0.75);
    ctx.moveTo(-s * 0.15, s * 0.2);
    ctx.lineTo(-s * 0.05 + hind * s * 0.1, s * 0.72);
    ctx.stroke();
    ctx.lineWidth = s * 0.12;
    ctx.beginPath();
    ctx.moveTo(s * 0.45, s * 0.15);
    ctx.lineTo(s * 0.55 - hind * s * 0.35, s * 0.55);
    ctx.moveTo(s * 0.65, s * 0.12);
    ctx.lineTo(s * 0.8 - hind * s * 0.3, s * 0.52);
    ctx.stroke();
    // head + swept-back ears
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(s * 0.85, -s * 0.22, s * 0.38, s * 0.32, 0.15, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.62, -s * 0.85, s * 0.11, s * 0.45, -0.35, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.85, -s * 0.8, s * 0.1, s * 0.42, -0.15, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#f0c0c0';
    ctx.beginPath();
    ctx.ellipse(s * 0.62, -s * 0.85, s * 0.05, s * 0.3, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 0.85, -s * 0.8, s * 0.045, s * 0.28, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 1.18, -s * 0.18, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.98, -s * 0.28, s * 0.075, 0);
  }

  function drawOwlRun(s, gait, color) {
    const flap = Math.sin(gait * Math.PI) * 0.45;
    // wings
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, -s * 0.15, s * 0.7, s * 0.32, -0.3 + flap, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.35, -s * 0.2, s * 0.65, s * 0.28, 0.35 - flap, 0, Math.PI * 2);
    fillAndStroke();
    // body
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.7, s * 0.75, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8d9b0';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.2, s * 0.4, s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // talons
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = s * 0.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, s * 0.7);
    ctx.lineTo(-s * 0.25 + gait * s * 0.1, s * 0.95);
    ctx.moveTo(s * 0.2, s * 0.7);
    ctx.lineTo(s * 0.25 - gait * s * 0.1, s * 0.95);
    ctx.stroke();
    // head
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.52, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.85);
    ctx.lineTo(-s * 0.48, -s * 1.15);
    ctx.lineTo(-s * 0.1, -s * 0.9);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.85);
    ctx.lineTo(s * 0.48, -s * 1.15);
    ctx.lineTo(s * 0.1, -s * 0.9);
    ctx.closePath();
    fillAndStroke();
    eyeDot(-s * 0.16, -s * 0.55, s * 0.16, 0);
    eyeDot(s * 0.16, -s * 0.55, s * 0.16, 0);
    ctx.fillStyle = '#d4a24a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.38);
    ctx.lineTo(0, -s * 0.18);
    ctx.lineTo(s * 0.08, -s * 0.38);
    ctx.closePath();
    ctx.fill();
  }

  function drawRaccoonRun(s, gait, color) {
    // ringed tail
    const rings = ['#2a2218', '#d4c4a8', '#2a2218', '#d4c4a8', '#2a2218'];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 1.35, s * 0.05, s * 0.7, s * 0.2, -0.15, 0, Math.PI * 2);
    fillAndStroke();
    rings.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(-s * 0.95 - i * s * 0.18, s * 0.02 + i * 0.02 * s, s * 0.16, s * 0.18, -0.15, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.0, s * 0.52, -0.1, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.ellipse(s * 0.15, s * 0.18, s * 0.5, s * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    quadLegs(s, gait, { color: '#3a3228', thick: s * 0.13, len: s * 0.62, paw: '#1b140c' });
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(s * 0.95, -s * 0.2, s * 0.4, s * 0.32, 0.15, 0, Math.PI * 2);
    fillAndStroke();
    // mask
    ctx.fillStyle = 'rgba(20, 16, 12, 0.72)';
    ctx.beginPath();
    ctx.ellipse(s * 1.05, -s * 0.22, s * 0.38, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    // rounded ears
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(s * 0.8, -s * 0.48, s * 0.12, s * 0.16, -0.2, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 1.08, -s * 0.5, s * 0.12, s * 0.16, 0.15, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 1.35, -s * 0.08, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 1.08, -s * 0.24, s * 0.075, 0);
  }

  function drawHedgehogRun(s, gait, color) {
    // spiny dome
    const spine = color;
    ctx.fillStyle = spine;
    for (let i = 0; i < 11; i += 1) {
      const a = -Math.PI * 0.95 + i * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.28);
      ctx.lineTo(Math.cos(a + 0.05) * s * 0.95, Math.sin(a + 0.05) * s * 0.72 - s * 0.05);
      ctx.lineTo(Math.cos(a + 0.16) * s * 0.35, Math.sin(a + 0.16) * s * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.85, s * 0.45, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8d5b0';
    ctx.beginPath();
    ctx.ellipse(s * 0.55, s * 0.08, s * 0.45, s * 0.32, 0.15, 0, Math.PI * 2);
    fillAndStroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, s * 0.35);
    ctx.lineTo(-s * 0.2 + gait * s * 0.12, s * 0.6);
    ctx.moveTo(s * 0.3, s * 0.35);
    ctx.lineTo(s * 0.35 - gait * s * 0.12, s * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.95, s * 0.1, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.7, 0, s * 0.07, 0);
  }

  function drawFoxPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 0.2, s * 0.25, s * 0.7, s * 0.55, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.15, 0, s * 0.55, s * 0.48, 0.1, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.moveTo(s * 0.25, s * 0.05);
    ctx.lineTo(s * 0.95, s * 0.18);
    ctx.lineTo(s * 0.2, s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.05, -s * 0.4);
    ctx.lineTo(-s * 0.15, -s * 0.9);
    ctx.lineTo(s * 0.22, -s * 0.35);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.28, -s * 0.32);
    ctx.lineTo(s * 0.45, -s * 0.85);
    ctx.lineTo(s * 0.55, -s * 0.22);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.95, s * 0.18, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.22 + look * s * 0.08, -s * 0.08, s * 0.12, blink);
    eyeDot(-s * 0.12 + look * s * 0.08, -s * 0.06, s * 0.1, blink);
  }

  function drawSquirrelPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.2);
    ctx.quadraticCurveTo(-s * 1.1, -s * 0.7, -s * 0.15, -s * 0.55);
    ctx.quadraticCurveTo(-s * 0.2, 0, -s * 0.1, s * 0.25);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.6, s * 0.55, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.4);
    ctx.lineTo(-s * 0.2, -s * 0.85);
    ctx.lineTo(s * 0.15, -s * 0.4);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.35, -s * 0.8);
    ctx.lineTo(s * 0.48, -s * 0.28);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#e8d5b0';
    ctx.beginPath();
    ctx.ellipse(s * 0.15, s * 0.15, s * 0.35, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.55, s * 0.12, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.18 + look * s * 0.08, -s * 0.05, s * 0.11, blink);
    eyeDot(-s * 0.12 + look * s * 0.08, -s * 0.02, s * 0.09, blink);
  }

  function drawRabbitPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.25, s * 0.7, s * 0.55, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.1, -s * 0.05, s * 0.5, s * 0.45, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, -s * 0.85, s * 0.13, s * 0.48, -0.12, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.25, -s * 0.82, s * 0.12, s * 0.46, 0.12, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#f0c0c0';
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, -s * 0.85, s * 0.06, s * 0.32, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 0.25, -s * 0.82, s * 0.055, s * 0.3, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.52, s * 0.08, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.22 + look * s * 0.08, -s * 0.08, s * 0.11, blink);
    eyeDot(-s * 0.12 + look * s * 0.08, -s * 0.05, s * 0.1, blink);
  }

  function drawOwlPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, s * 0.35, s * 0.7, s * 0.6, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, -s * 0.45);
    ctx.lineTo(-s * 0.55, -s * 0.95);
    ctx.lineTo(-s * 0.08, -s * 0.55);
    ctx.closePath();
    fillAndStroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.4, -s * 0.45);
    ctx.lineTo(s * 0.55, -s * 0.95);
    ctx.lineTo(s * 0.08, -s * 0.55);
    ctx.closePath();
    fillAndStroke();
    ctx.fillStyle = '#e8d9b0';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.55, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(-s * 0.2 + look * s * 0.06, -s * 0.08, s * 0.22, blink);
    eyeDot(s * 0.2 + look * s * 0.06, -s * 0.08, s * 0.22, blink);
    ctx.fillStyle = '#d4a24a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, s * 0.12);
    ctx.lineTo(0, s * 0.38);
    ctx.lineTo(s * 0.1, s * 0.12);
    ctx.closePath();
    ctx.fill();
  }

  function drawRaccoonPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 0.15, s * 0.3, s * 0.7, s * 0.55, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.1, 0, s * 0.55, s * 0.48, 0.1, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = 'rgba(20, 16, 12, 0.72)';
    ctx.beginPath();
    ctx.ellipse(s * 0.12, 0, s * 0.5, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, -s * 0.45, s * 0.16, s * 0.22, -0.2, 0, Math.PI * 2);
    fillAndStroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.28, -s * 0.42, s * 0.16, s * 0.22, 0.2, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.moveTo(s * 0.3, s * 0.12);
    ctx.lineTo(s * 0.8, s * 0.22);
    ctx.lineTo(s * 0.28, s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.8, s * 0.22, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.22 + look * s * 0.08, -s * 0.02, s * 0.11, blink);
    eyeDot(-s * 0.12 + look * s * 0.08, 0, s * 0.1, blink);
  }

  function drawHedgehogPeek(s, look, blink, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i += 1) {
      const a = -Math.PI * 0.95 + i * 0.28;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3);
      ctx.lineTo(Math.cos(a + 0.05) * s * 0.85, Math.sin(a + 0.05) * s * 0.85 - s * 0.1);
      ctx.lineTo(Math.cos(a + 0.18) * s * 0.3, Math.sin(a + 0.18) * s * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.7, s * 0.55, 0, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#e8d5b0';
    ctx.beginPath();
    ctx.ellipse(s * 0.25, s * 0.05, s * 0.42, s * 0.38, 0.1, 0, Math.PI * 2);
    fillAndStroke();
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(s * 0.62, s * 0.12, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    eyeDot(s * 0.22 + look * s * 0.06, -s * 0.02, s * 0.1, blink);
    eyeDot(-s * 0.02 + look * s * 0.06, 0, s * 0.09, blink);
  }

  function drawPeek(p, alpha, look, blink) {
    const facing = p.side === 'left' ? 1 : -1;
    const shown = peekProgress(p);
    const inset = p.size * 0.55;
    const from = p.side === 'left' ? -p.size * 2.2 : window.innerWidth + p.size * 2.2;
    const to = p.side === 'left' ? inset : window.innerWidth - inset;
    const x = from + (to - from) * shown;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, p.y);
    ctx.scale(facing, 1);
    const s = p.size;
    const blinkOn = blink > 0.5;
    const drawers = {
      fox: drawFoxPeek,
      squirrel: drawSquirrelPeek,
      rabbit: drawRabbitPeek,
      owl: drawOwlPeek,
      raccoon: drawRaccoonPeek,
      hedgehog: drawHedgehogPeek,
    };
    const draw = drawers[p.species] || drawFoxPeek;
    draw(s, look, blinkOn, p.color);
    ctx.restore();
  }

  function drawRun(p, alpha) {
    const facing = p.vx >= 0 ? 1 : -1;
    const bob = Math.sin(p.age * 0.02) * 2.4;
    const gait = Math.sin(p.age * 0.028);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y + bob);
    ctx.scale(facing, 1);
    const s = p.size;
    const drawers = {
      fox: drawFoxRun,
      squirrel: drawSquirrelRun,
      rabbit: drawRabbitRun,
      owl: drawOwlRun,
      raccoon: drawRaccoonRun,
      hedgehog: drawHedgehogRun,
    };
    const draw = drawers[p.species] || drawFoxRun;
    draw(s, gait, p.color);
    ctx.restore();
  }

  function unicornSize() {
    const w = window.innerWidth || 800;
    const base = Math.max(34, Math.min(w, 1100) / 22);
    return rand(base * 0.92, base * 1.12);
  }

  function runUnicornChase() {
    if (chasePending()) return;
    const left = Math.random() < 0.5;
    const size = unicornSize();
    const y = rand(window.innerHeight * 0.64, window.innerHeight - size * 1.8);
    const speed = rand(3.15, 4.05);
    const vx = left ? speed : -speed;
    const bodyLen = size * 4.6;
    const trailGap = size * 3.1;
    const startCostume = left ? -bodyLen : window.innerWidth + bodyLen;
    const startReal = left
      ? startCostume - trailGap
      : startCostume + trailGap;
    const span = window.innerWidth + bodyLen * 2 + trailGap + size * 2;
    const life = (span / speed) * 16 + 240;
    lastChaseAt = Date.now();
    addParticle({
      kind: 'costumeUnicorn',
      x: startCostume,
      y,
      vx,
      vy: 0,
      life,
      age: 0,
      size,
      rot: 0,
      spin: 0,
      color: '#e6d5b0',
      gravity: 0,
      seed: Math.random() * 100,
    });
    addParticle({
      kind: 'realUnicorn',
      x: startReal,
      y: y - size * 0.08,
      vx,
      vy: 0,
      life,
      age: 0,
      size: size * 1.08,
      rot: 0,
      spin: 0,
      color: '#f7f4ee',
      gravity: 0,
      seed: Math.random() * 100,
    });
  }

  function outlineColor() {
    return isDark() ? 'rgba(20, 18, 12, 0.78)' : 'rgba(42, 29, 15, 0.55)';
  }

  function strokeShape(width) {
    ctx.strokeStyle = outlineColor();
    ctx.lineWidth = width || 1.15;
    ctx.stroke();
  }

  function withGlow(draw) {
    if (isDark()) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 250, 230, 0.55)';
      ctx.shadowBlur = 16;
      draw();
      ctx.restore();
    } else {
      draw();
    }
  }

  function drawTinyFace(x, y, s, opts) {
    const skin = opts.skin || '#e8c8a0';
    const hair = opts.hair || '#3a2a16';
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.55, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    strokeShape(0.8);
    // ears
    if (opts.ears === 'point') {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.42, y - s * 0.2);
      ctx.lineTo(x - s * 0.62, y - s * 0.85);
      ctx.lineTo(x - s * 0.12, y - s * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + s * 0.42, y - s * 0.2);
      ctx.lineTo(x + s * 0.62, y - s * 0.85);
      ctx.lineTo(x + s * 0.12, y - s * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.42, s * 0.52, s * 0.32, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    if (opts.beard) {
      ctx.fillStyle = opts.beard;
      ctx.beginPath();
      ctx.ellipse(x, y + s * 0.42, s * 0.42, s * 0.38, 0, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#1b140c';
    ctx.beginPath();
    ctx.arc(x - s * 0.16, y - s * 0.02, s * 0.08, 0, Math.PI * 2);
    ctx.arc(x + s * 0.16, y - s * 0.02, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - s * 0.13, y - s * 0.05, s * 0.03, 0, Math.PI * 2);
    ctx.arc(x + s * 0.19, y - s * 0.05, s * 0.03, 0, Math.PI * 2);
    ctx.fill();
    if (opts.smirk) {
      ctx.strokeStyle = '#5a3020';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x + s * 0.06, y + s * 0.22, s * 0.16, 0.15, Math.PI * 0.7);
      ctx.stroke();
    }
  }

  function drawFairyWings(x, y, s, color, flap) {
    ctx.save();
    ctx.globalAlpha *= 0.72;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x - s * 0.7, y, s * 0.45, s * 0.7, -0.4 + flap, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + s * 0.7, y, s * 0.45, s * 0.7, 0.4 - flap, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStitches(x1, y1, x2, y2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(62, 42, 22, 0.7)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2.2, 2.4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCostumeUnicorn(p, alpha) {
    const s = p.size;
    const facing = p.vx >= 0 ? 1 : -1;
    const t = p.age;
    const wobHead = Math.sin(t * 0.021 + p.seed) * s * 0.14;
    const wobNeck = Math.sin(t * 0.028 + p.seed + 1.1) * s * 0.12;
    const wobFront = Math.sin(t * 0.019 + p.seed + 2.0) * s * 0.09;
    const wobRear = Math.sin(t * 0.017 + p.seed + 3.2) * s * 0.16;
    const gaitF = Math.sin(t * 0.026);
    const gaitR = Math.sin(t * 0.022 + 1.4);
    const tilt = Math.sin(t * 0.012 + p.seed) * 0.06;
    const fabric = '#e8d8b4';
    const fabric2 = '#d7c49a';
    const fabricDark = '#c4ad84';
    const stitch = 'rgba(62, 42, 22, 0.72)';

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.scale(facing, 1);
    ctx.rotate(tilt);

    ctx.save();
    ctx.globalAlpha = isDark() ? 0.3 : 0.18;
    ctx.fillStyle = '#1a140c';
    ctx.beginPath();
    ctx.ellipse(s * 0.2, s * 1.18, s * 2.45, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    withGlow(() => {
      // Yarn tail, droopy and uneven
      ctx.fillStyle = '#c8b48c';
      ctx.beginPath();
      ctx.moveTo(-s * 1.95, wobRear);
      ctx.quadraticCurveTo(
        -s * 2.7,
        wobRear - s * 0.7 + Math.sin(t * 0.03) * s * 0.22,
        -s * 2.45,
        wobRear + s * 0.35
      );
      ctx.quadraticCurveTo(-s * 2.15, wobRear + s * 0.12, -s * 1.85, wobRear + s * 0.08);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.8);

      // ---- Rear (Vadania) ----
      ctx.fillStyle = fabric2;
      ctx.beginPath();
      ctx.ellipse(-s * 1.05, wobRear + s * 0.04, s * 1.05, s * 0.68, -0.08, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.2);
      drawStitches(-s * 0.25, wobRear - s * 0.4, -s * 0.15, wobRear + s * 0.45);
      // patch
      ctx.fillStyle = '#c9b07a';
      ctx.beginPath();
      ctx.ellipse(-s * 1.35, wobRear + s * 0.18, s * 0.28, s * 0.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(0.7);

      ctx.strokeStyle = '#5a6a38';
      ctx.lineWidth = s * 0.18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 1.4, wobRear + s * 0.42);
      ctx.lineTo(-s * 1.52 + gaitR * s * 0.38, wobRear + s * 1.18);
      ctx.moveTo(-s * 0.75, wobRear + s * 0.42);
      ctx.lineTo(-s * 0.62 - gaitR * s * 0.34, wobRear + s * 1.15);
      ctx.stroke();
      ctx.fillStyle = '#3d2c16';
      ctx.beginPath();
      ctx.ellipse(-s * 1.5 + gaitR * s * 0.38, wobRear + s * 1.22, s * 0.2, s * 0.09, 0.2, 0, Math.PI * 2);
      ctx.ellipse(-s * 0.55 - gaitR * s * 0.34, wobRear + s * 1.19, s * 0.2, s * 0.09, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // longbow peeking off the rump
      ctx.strokeStyle = '#3d2c16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 1.55, wobRear - s * 0.35);
      ctx.quadraticCurveTo(-s * 1.95, wobRear - s * 1.0, -s * 1.25, wobRear - s * 0.75);
      ctx.stroke();
      ctx.strokeStyle = '#c9b07a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-s * 1.55, wobRear - s * 0.35);
      ctx.lineTo(-s * 1.25, wobRear - s * 0.75);
      ctx.stroke();
      drawTinyFace(-s * 0.95, wobRear - s * 0.42, s * 0.4, {
        skin: '#d9c09a',
        hair: '#3a4a22',
        ears: 'point',
      });

      // ---- Front (Brawn) ----
      ctx.fillStyle = fabric;
      ctx.beginPath();
      ctx.ellipse(s * 0.45, wobFront + s * 0.06, s * 1.12, s * 0.78, 0.04, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.2);
      drawStitches(s * 0.05, wobFront - s * 0.5, s * 0.12, wobFront + s * 0.52);
      ctx.fillStyle = fabricDark;
      ctx.beginPath();
      ctx.ellipse(s * 0.35, wobFront + s * 0.48, s * 0.72, s * 0.28, 0.08, 0, Math.PI * 2);
      ctx.fill();
      // short stout legs
      ctx.strokeStyle = '#c48a5a';
      ctx.lineWidth = s * 0.26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.15, wobFront + s * 0.55);
      ctx.lineTo(s * 0.08 + gaitF * s * 0.22, wobFront + s * 1.02);
      ctx.moveTo(s * 0.8, wobFront + s * 0.55);
      ctx.lineTo(s * 0.9 - gaitF * s * 0.22, wobFront + s * 1.0);
      ctx.stroke();
      ctx.fillStyle = '#4a3020';
      ctx.beginPath();
      ctx.ellipse(s * 0.1 + gaitF * s * 0.22, wobFront + s * 1.06, s * 0.18, s * 0.09, 0.15, 0, Math.PI * 2);
      ctx.ellipse(s * 0.96 - gaitF * s * 0.22, wobFront + s * 1.04, s * 0.18, s * 0.09, -0.1, 0, Math.PI * 2);
      ctx.fill();
      drawTinyFace(s * 0.35, wobFront - s * 0.08, s * 0.4, {
        skin: '#c48a5a',
        hair: '#6a3a22',
        beard: '#6a3a22',
      });

      // ---- Neck (Blingus) ----
      const nx = s * 1.38;
      const ny = wobNeck - s * 0.22;
      ctx.fillStyle = fabric2;
      ctx.beginPath();
      ctx.ellipse(nx, ny, s * 0.5, s * 0.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.1);
      drawStitches(nx - s * 0.25, ny - s * 0.3, nx + s * 0.05, ny + s * 0.32);
      drawFairyWings(nx - s * 0.1, ny + s * 0.12, s * 0.42, 'rgba(214, 180, 90, 0.6)', Math.sin(t * 0.04) * 0.2);
      drawTinyFace(nx + s * 0.08, ny - s * 0.04, s * 0.4, {
        skin: '#e8c8a0',
        hair: '#4a3020',
        ears: 'point',
        smirk: true,
      });
      // cigarette, long enough to read at a glance
      ctx.strokeStyle = '#f4efe4';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(nx + s * 0.26, ny + s * 0.1);
      ctx.lineTo(nx + s * 0.72, ny + s * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#c45a2a';
      ctx.beginPath();
      ctx.arc(nx + s * 0.76, ny + s * 0.23, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 180, 80, 0.85)';
      ctx.beginPath();
      ctx.arc(nx + s * 0.76, ny + s * 0.23, 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 210, 210, 0.7)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(nx + s * 0.8, ny + s * 0.16);
      ctx.quadraticCurveTo(nx + s * 0.98, ny - s * 0.2, nx + s * 0.86, ny - s * 0.5);
      ctx.stroke();

      // ---- Head (cloth unicorn, Puck inside) ----
      const hx = s * 2.15;
      const hy = wobHead - s * 0.85;

      // yarn mane behind the head
      ctx.fillStyle = '#c4b089';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.ellipse(
          hx - s * 0.45 - i * s * 0.08,
          hy - s * 0.15 + i * s * 0.1 + Math.sin(t * 0.02 + i) * s * 0.05,
          s * 0.16,
          s * 0.28,
          -0.6 + i * 0.12,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // cloth head + snout
      ctx.fillStyle = fabric;
      ctx.beginPath();
      ctx.ellipse(hx, hy, s * 0.62, s * 0.5, 0.18, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.2);
      ctx.beginPath();
      ctx.ellipse(hx + s * 0.5, hy + s * 0.08, s * 0.38, s * 0.26, 0.2, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.0);
      // ear
      ctx.beginPath();
      ctx.moveTo(hx - s * 0.1, hy - s * 0.35);
      ctx.lineTo(hx - s * 0.05, hy - s * 0.78);
      ctx.lineTo(hx + s * 0.22, hy - s * 0.38);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.8);
      // button eye on the costume
      ctx.fillStyle = '#3a2a16';
      ctx.beginPath();
      ctx.arc(hx + s * 0.22, hy - s * 0.02, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a24a';
      ctx.beginPath();
      ctx.arc(hx + s * 0.22, hy - s * 0.02, s * 0.04, 0, Math.PI * 2);
      ctx.fill();
      // nostril on snout
      ctx.fillStyle = 'rgba(60, 40, 20, 0.45)';
      ctx.beginPath();
      ctx.ellipse(hx + s * 0.72, hy + s * 0.1, s * 0.05, s * 0.03, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // crooked cardboard horn, planted on the forehead
      ctx.save();
      ctx.translate(hx + s * 0.28, hy - s * 0.42);
      ctx.rotate(-0.7 + Math.sin(t * 0.03 + p.seed) * 0.16);
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, s * 0.05);
      ctx.lineTo(s * 0.04, -s * 0.95);
      ctx.lineTo(s * 0.16, s * 0.06);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.9);
      ctx.strokeStyle = 'rgba(90, 60, 10, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-s * 0.01, -s * 0.05);
      ctx.lineTo(s * 0.07, -s * 0.8);
      ctx.stroke();
      ctx.restore();

      // Puck peeks from a mouth / cheek opening
      drawFairyWings(hx - s * 0.05, hy + s * 0.28, s * 0.38, 'rgba(200, 150, 255, 0.55)', Math.sin(t * 0.05) * 0.25);
      drawTinyFace(hx + s * 0.1, hy + s * 0.32, s * 0.38, {
        skin: '#f0d0b8',
        hair: '#c070c8',
        ears: 'point',
      });
      ctx.fillStyle = 'rgba(180, 120, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(hx + s * 0.4, hy + s * 0.42, 1.5 + Math.sin(t * 0.08) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawRealUnicorn(p, alpha) {
    const s = p.size;
    const facing = p.vx >= 0 ? 1 : -1;
    const t = p.age;
    const gait = Math.sin(t * 0.024);
    const bob = Math.sin(t * 0.018) * s * 0.06;
    const maneWave = Math.sin(t * 0.03);
    const coat = isDark() ? '#fbf8f1' : '#f4efe6';
    const shade = isDark() ? '#e4ddd0' : '#e0d6c6';
    const mane = isDark() ? '#fff8ee' : '#f7f1e6';
    const gold = '#d4b056';

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y + bob);
    ctx.scale(facing, 1);

    ctx.save();
    ctx.globalAlpha = isDark() ? 0.32 : 0.16;
    ctx.fillStyle = '#1a140c';
    ctx.beginPath();
    ctx.ellipse(0, s * 1.12, s * 1.7, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    withGlow(() => {
      // tail
      ctx.fillStyle = mane;
      ctx.beginPath();
      ctx.moveTo(-s * 1.35, -s * 0.05);
      ctx.quadraticCurveTo(-s * 2.15, -s * 0.55 + maneWave * s * 0.2, -s * 2.4, s * 0.45 + maneWave * s * 0.15);
      ctx.quadraticCurveTo(-s * 1.85, s * 0.25, -s * 1.25, s * 0.15);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.8);

      // body
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.35, s * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.25);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.ellipse(-s * 0.15, s * 0.22, s * 0.95, s * 0.38, 0.05, 0, Math.PI * 2);
      ctx.fill();

      // neck
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.ellipse(s * 1.05, -s * 0.45, s * 0.42, s * 0.7, 0.55, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.1);

      // flowing mane along the neck (locks, not a wing)
      ctx.fillStyle = mane;
      for (let i = 0; i < 5; i += 1) {
        const mx = s * 1.15 - i * s * 0.16;
        const my = -s * 0.85 + i * s * 0.1;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.quadraticCurveTo(
          mx - s * 0.28,
          my + s * 0.15 + maneWave * s * 0.08,
          mx - s * 0.18,
          my + s * 0.55 + maneWave * s * 0.1
        );
        ctx.quadraticCurveTo(mx - s * 0.02, my + s * 0.25, mx + s * 0.08, my + s * 0.08);
        ctx.closePath();
        ctx.fill();
      }

      // head
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.ellipse(s * 1.55, -s * 0.85, s * 0.55, s * 0.38, 0.28, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(1.1);
      // muzzle
      ctx.beginPath();
      ctx.ellipse(s * 2.0, -s * 0.72, s * 0.32, s * 0.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
      strokeShape(0.9);
      // ear
      ctx.beginPath();
      ctx.moveTo(s * 1.35, -s * 1.1);
      ctx.lineTo(s * 1.28, -s * 1.45);
      ctx.lineTo(s * 1.55, -s * 1.12);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.8);
      // eye
      ctx.fillStyle = '#1b140c';
      ctx.beginPath();
      ctx.ellipse(s * 1.62, -s * 0.9, s * 0.07, s * 0.09, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s * 1.65, -s * 0.93, s * 0.025, 0, Math.PI * 2);
      ctx.fill();
      // nostril
      ctx.fillStyle = 'rgba(80, 50, 40, 0.45)';
      ctx.beginPath();
      ctx.ellipse(s * 2.18, -s * 0.7, s * 0.04, s * 0.025, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // spiral horn
      ctx.save();
      ctx.translate(s * 1.85, -s * 1.15);
      ctx.rotate(-0.85);
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(-s * 0.07, 0);
      ctx.lineTo(0, -s * 1.15);
      ctx.lineTo(s * 0.07, 0);
      ctx.closePath();
      ctx.fill();
      strokeShape(0.8);
      ctx.strokeStyle = 'rgba(255, 245, 210, 0.75)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const yy = -s * 0.08 - i * s * 0.14;
        const w = s * 0.055 * (1 - i / 8);
        ctx.moveTo(-w, yy);
        ctx.lineTo(w, yy - s * 0.05);
      }
      ctx.stroke();
      ctx.restore();

      // graceful legs
      ctx.strokeStyle = coat;
      ctx.lineWidth = s * 0.16;
      ctx.lineCap = 'round';
      const legs = [
        { x: -s * 0.7, p: gait },
        { x: -s * 0.25, p: -gait },
        { x: s * 0.55, p: -gait * 0.9 },
        { x: s * 0.95, p: gait * 0.9 },
      ];
      legs.forEach((leg) => {
        ctx.beginPath();
        ctx.moveTo(leg.x, s * 0.5);
        ctx.lineTo(leg.x + leg.p * s * 0.28, s * 1.08);
        ctx.stroke();
        ctx.fillStyle = '#3a2a16';
        ctx.beginPath();
        ctx.ellipse(leg.x + leg.p * s * 0.28, s * 1.12, s * 0.12, s * 0.07, 0.15, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    ctx.restore();
  }

  function drawParticle(p, alpha) {
    if (p.kind === 'peek') {
      const t = p.age / p.life;
      const look = t < 0.28 ? 0.15 : Math.min(1, (t - 0.28) / 0.22);
      const blink = Math.abs(t - p.blinkAt) < 0.018 ? 1 : 0;
      drawPeek(p, alpha, look, blink);
      return;
    }
    if (p.kind === 'run') {
      drawRun(p, alpha);
      return;
    }
    if (p.kind === 'costumeUnicorn') {
      drawCostumeUnicorn(p, alpha);
      return;
    }
    if (p.kind === 'realUnicorn') {
      drawRealUnicorn(p, alpha);
      return;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot || 0);
    if (p.kind === 'leaf') drawLeaf(p);
    else if (p.kind === 'arrow') drawArrow(p);
    ctx.restore();
  }

  function tick(ts) {
    if (!running) return;
    const dt = last ? Math.min(32, ts - last) : 16;
    last = ts;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'peek') {
        const t = p.age / p.life;
        const alpha = t < 0.08 ? t / 0.08 : t > 0.9 ? (1 - t) / 0.1 : 1;
        drawParticle(p, Math.max(0, alpha));
        continue;
      }
      if (p.wander) {
        p.vx += rand(-0.03, 0.03);
      }
      p.vy += p.gravity || 0;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      p.rot += p.spin || 0;
      if (p.kind === 'arrow') p.rot = Math.atan2(p.vy, p.vx);
      const t = p.age / p.life;
      let alpha;
      if (p.kind === 'costumeUnicorn' || p.kind === 'realUnicorn') {
        alpha = t < 0.06 ? t / 0.06 : t > 0.9 ? (1 - t) / 0.1 : 1;
      } else {
        alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      }
      drawParticle(p, Math.max(0, alpha));
    }
    raf = window.requestAnimationFrame(tick);
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!running) return;
    timer = window.setTimeout(() => {
      if (!running) return;
      playRandom();
      schedule();
    }, TICK_MIN + Math.random() * TICK_SPAN);
  }

  function start() {
    if (running || !fxAllowed()) return;
    ensureLayer();
    running = true;
    document.body.classList.add('vadania-book');
    last = 0;
    fallingLeaves(10);
    peekCritter();
    lastChaseAt = Date.now();
    if (wantForcedUnicorn()) runUnicornChase();
    raf = window.requestAnimationFrame(tick);
    schedule();
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
    window.clearTimeout(timer);
    particles.length = 0;
    document.body.classList.remove('vadania-book');
    if (window.BlingusSite?.applyTheme) window.BlingusSite.applyTheme();
    if (ctx && canvas) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function fxAllowed() {
    if (reducedMotion()) return false;
    if (window.BlingusSite?.fxEnabled && !window.BlingusSite.fxEnabled()) return false;
    return true;
  }

  function sync() {
    if (isVadania() && fxAllowed()) start();
    else stop();
  }

  function onPointer(ev) {
    if (!running || ev.button) return;
    if (Math.random() > 0.28) return;
    if (Math.random() < 0.55) peekCritter(ev.clientX);
    else flyArrow(ev.clientX, ev.clientY);
  }

  document.addEventListener('blingus-character-change', sync);
  document.addEventListener('blingus-fx-toggle', sync);
  document.addEventListener('click', onPointer, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync);
  } else {
    sync();
  }

  window.VadaniaFx = { sync, playRandom, peek: peekCritter, chase: runUnicornChase };
})();
