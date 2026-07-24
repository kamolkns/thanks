/* =============================================
   RV Connex — Cinematic Experience
   Canvas Environment, Story & Motion
   ============================================= */

'use strict';

const $$ = (s, c) => [...(c || document).querySelectorAll(s)];
const $ = (s, c) => (c || document).querySelector(s);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;

const ease = 'power3.out';
const easeSlow = 'power2.out';

// ══ GSAP ══
gsap.registerPlugin(ScrollTrigger);

// ══ LENIS ══
const lenis = new Lenis({
  wrapper: $('#smooth-wrapper'),
  content: $('#smooth-content'),
  duration: 1.4,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
  syncTouch: true,
  syncTouchLerp: 0.075,
  wheelMultiplier: 0.5,
  touchMultiplier: 1.2,
});

lenis.on('scroll', (e) => {
  ScrollTrigger.update();
  if (!reduced() && e.velocity) {
    const vel = e.velocity * 0.03;
    const bgLayers = [document.getElementById('noise'), document.getElementById('ambient'), document.querySelector('.vignette')];
    bgLayers.forEach((el) => {
      if (el) el.style.transform = `translateY(${vel}px)`;
    });
  }
});
if (!reduced()) window.lenis = lenis;

let lenisRunning = !document.hidden;
function raf(t) {
  if (!lenisRunning) return;
  lenis.raf(t);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

document.addEventListener('visibilitychange', () => {
  lenisRunning = !document.hidden;
  if (lenisRunning) requestAnimationFrame(raf);
});

ScrollTrigger.scrollerProxy('#smooth-content', {
  scrollTop(v) {
    if (arguments.length) lenis.scrollTo(v, { immediate: true, duration: 0 });
    return lenis.scroll;
  },
  getBoundingClientRect() {
    return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
  },
  pinType: 'transform',
  pinSpacing: false,
});

ScrollTrigger.addEventListener('refresh', () => lenis.raf(Date.now()));
ScrollTrigger.refresh();

// ═════════════════════════════════════════
// 1. CANVAS ENVIRONMENT
// ═════════════════════════════════════════

const canvas = $('#stage');
const ctx = canvas.getContext('2d');
let W, H, dpr;
let particles = [];
let dataStreams = [];
let telemetryRings = [];
let drone = { x: 0, y: 0, targetX: 0, targetY: 0 };
let mouseX = 0, mouseY = 0;
let sceneEnergy = 0;
let signalTime = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, touch() ? 1.5 : 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
}
window.__mainCanvasResize = resize;

function initParticles() {
  particles = [];
  const count = touch() ? 30 : 80;
  for (let i = 0; i < count; i++) {
    const isSignal = Math.random() < 0.2;
    particles.push({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      r: isSignal ? Math.random() * 1.2 + 0.8 : Math.random() * 1.2 + 0.3,
      o: isSignal ? Math.random() * 0.4 + 0.2 : Math.random() * 0.25 + 0.05,
      phase: Math.random() * Math.PI * 2,
      isSignal: isSignal,
    });
  }
}

// ── Drawing helpers ──

function drawGrid(energy) {
  if (energy < 0.25) return;
  const a = (energy - 0.25) * 0.2;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#5B3FA0';
  ctx.lineWidth = 0.3;
  const sp = 60;
  for (let x = 0; x < W; x += sp) {
    ctx.beginPath();
    ctx.setLineDash([2, 6]);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += sp) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawScanLines(energy) {
  if (energy < 0.15) return;
  ctx.save();
  ctx.globalAlpha = 0.012;
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = '#5B3FA0';
    ctx.fillRect(0, y, W, 0.5);
  }
  ctx.restore();
}

function drawHorizonGlow(energy) {
  if (energy < 0.05) return;
  const g = ctx.createLinearGradient(0, H * 0.85, 0, H);
  g.addColorStop(0, 'transparent');
  g.addColorStop(1, `rgba(91, 63, 160, ${0.04 * energy})`);
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, H * 0.85, W, H * 0.15);
  ctx.restore();
}

function drawParticles(t, energy) {
  for (const p of particles) {
    const wave = energy * 0.03;
    p.x += p.vx + Math.sin(signalTime + p.phase) * wave;
    p.y += p.vy + Math.cos(signalTime * 0.7 + p.phase) * wave;
    if (p.x < 0) p.x = W;
    if (p.x > W) p.x = 0;
    if (p.y < 0) p.y = H;
    if (p.y > H) p.y = 0;

    const color = p.isSignal ? '#6B4FC0' : '#5B3FA0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.isSignal ? '107,79,192' : '91,63,160'}, ${p.o * energy * 2})`;
    ctx.fill();
  }
}

function drawConnections(energy) {
  if (energy <= 0.1) return;
  const cd = 100 + energy * 100;
  const pulse = Math.sin(signalTime * 2) * 0.3 + 0.7;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const a = particles[i], b = particles[j];
      const dx = a.x - b.x, dy = a.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < cd) {
        const alpha = (1 - dist / cd) * 0.08 * energy * pulse;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(91, 63, 160, ${alpha})`;
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }
    }
  }
}

function drawDataStreams(t, energy) {
  if (energy < 0.2 || Math.random() > 0.02) return;
  const x = Math.random() * W;
  const speed = 0.5 + energy * 0.5;
  dataStreams.push({ x, y: -20, speed, len: 20 + Math.random() * 40, o: 0.02 + energy * 0.03 });
  if (dataStreams.length > 20) dataStreams.shift();
  for (let i = dataStreams.length - 1; i >= 0; i--) {
    const s = dataStreams[i];
    s.y += s.speed;
    ctx.save();
    ctx.globalAlpha = s.o;
    ctx.strokeStyle = '#5B3FA0';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - s.len);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.restore();
    if (s.y > H) dataStreams.splice(i, 1);
  }
}

function drawTelemetryRings(t, energy) {
  if (energy < 0.1 || Math.random() > 0.005) return;
  telemetryRings.push({ x: drone.x, y: drone.y, r: 5, o: 0.15 * energy, life: 0 });
  for (let i = telemetryRings.length - 1; i >= 0; i--) {
    const ring = telemetryRings[i];
    ring.r += 0.5;
    ring.o *= 0.97;
    ring.life++;
    if (ring.o < 0.005 || ring.r > Math.max(W, H) * 0.5) {
      telemetryRings.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = ring.o;
    ctx.strokeStyle = '#5B3FA0';
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDrone(t, energy) {
  const sZ = 30 + energy * 20;
  const dO = 0.02 + energy * 0.1;

  drone.x += (drone.targetX - drone.x) * 0.02;
  drone.y += (drone.targetY - drone.y) * 0.02;

  ctx.save();
  ctx.translate(drone.x, drone.y);
  ctx.globalAlpha = dO;

  // Drone glow
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, sZ * 1.4);
  glow.addColorStop(0, `rgba(91, 63, 160, ${0.04 * energy})`);
  glow.addColorStop(0.5, `rgba(91, 63, 160, ${0.015 * energy})`);
  glow.addColorStop(1, 'rgba(91, 63, 160, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, sZ * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Arms (X configuration)
  const armLen = sZ * 0.7;
  const angles = [-135, -45, 45, 135].map(d => d * Math.PI / 180);
  for (const ang of angles) {
    const ex = Math.cos(ang) * armLen;
    const ey = Math.sin(ang) * armLen;
    ctx.strokeStyle = '#5B3FA0';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Rotor discs — simplified on mobile (no gradient creation)
  for (const ang of angles) {
    const rx = Math.cos(ang) * armLen;
    const ry = Math.sin(ang) * armLen;
    if (touch()) {
      // Light rotor — single circle, no gradient
      ctx.globalAlpha = dO * 0.12;
      ctx.fillStyle = 'rgba(91,63,160,0.3)';
      ctx.beginPath();
      ctx.arc(rx, ry, sZ * 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rotO = 0.08 * energy;
      ctx.globalAlpha = dO * rotO;
      const rotorG = ctx.createRadialGradient(rx, ry, 0, rx, ry, sZ * 0.22);
      rotorG.addColorStop(0, `rgba(91, 63, 160, ${0.06 * energy})`);
      rotorG.addColorStop(1, 'rgba(91, 63, 160, 0)');
      ctx.fillStyle = rotorG;
      ctx.beginPath();
      ctx.arc(rx, ry, sZ * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = dO * 0.4;
      ctx.strokeStyle = '#5B3FA0';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.arc(rx, ry, sZ * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = dO;

  // Body
  ctx.strokeStyle = '#5B3FA0';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, sZ * 0.35, sZ * 0.08, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, sZ * 0.04, 0, Math.PI * 2);
  ctx.fillStyle = '#5B3FA0';
  ctx.fill();

  // Navigation lights — skipped on mobile (shadowBlur is GPU-intensive)
  if (energy > 0.05 && !touch()) {
    const blink = Math.sin(t * 0.005) > 0;
    const blink2 = Math.sin(t * 0.006 + 1.5) > 0;
    const blink3 = Math.sin(t * 0.003 + 3) > 0;

    // Red (port/left)
    ctx.globalAlpha = dO * (blink ? 0.7 : 0.03);
    ctx.fillStyle = '#FF3344';
    ctx.shadowColor = '#FF3344';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(-sZ * 0.08, -sZ * 0.1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Green (starboard/right)
    ctx.globalAlpha = dO * (blink2 ? 0.7 : 0.03);
    ctx.fillStyle = '#33FF66';
    ctx.shadowColor = '#33FF66';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(sZ * 0.08, -sZ * 0.1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // White rear
    ctx.globalAlpha = dO * (blink3 ? 0.4 : 0.02);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 3;
    ctx.beginPath();
    ctx.arc(0, sZ * 0.14, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

function drawScene(t) {
  if (!sceneRunning) return;
  ctx.clearRect(0, 0, W, H);

  const energy = sceneEnergy;
  signalTime += 0.01;

  drawHorizonGlow(energy);
  drawGrid(energy);
  if (!touch()) { drawScanLines(energy); drawDataStreams(t, energy); }
  drawParticles(t, energy);
  drawConnections(energy);
  drawTelemetryRings(t, energy);
  drawDrone(t, energy);

  requestAnimationFrame(drawScene);
}

// ── Start canvas ──
resize();
if (!reduced() && !document.hidden) {
  initParticles();
  drone.x = W * 0.35;
  drone.y = H * 0.5;
  drone.targetX = drone.x;
  drone.targetY = drone.y;
  requestAnimationFrame(drawScene);
}

let sceneRunning = !document.hidden;
document.addEventListener('visibilitychange', () => {
  sceneRunning = !document.hidden;
  if (!document.hidden && !reduced()) requestAnimationFrame(drawScene);
});

let sceneResizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(sceneResizeTimer);
  sceneResizeTimer = setTimeout(() => {
    resize();
    if (!reduced()) initParticles();
  }, 200);
});

// ── Mouse parallax ──
if (!touch()) {
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    const nx = (mouseX / W - 0.5) * 2;
    const ny = (mouseY / H - 0.5) * 2;
    drone.targetX = W * 0.35 + nx * 40;
    drone.targetY = H * 0.5 + ny * 25;
  });
}

// ═════════════════════════════════════════
// 2. SCENE DETECTOR & ATMOSPHERE
// ═════════════════════════════════════════

const acts = $$('[data-act]');
const light = $('#light');
const bgEl = document.body;

// Canvas background tints per scene
const sceneBg = [
  { r: 16, g: 10, b: 42 },  // 0 awakening — deep purple
  { r: 18, g: 12, b: 48 },  // 1 signals — slight violet
  { r: 20, g: 14, b: 52 },  // 2 knowledge — deeper purple
  { r: 22, g: 15, b: 55 },  // 3 sync — peak cool purple
  { r: 28, g: 17, b: 48 },  // 4 stillness — warm magenta tint
  { r: 26, g: 16, b: 46 },  // 5 letter — muted purple
  { r: 17, g: 11, b: 44 },  // 6 departure — cooler
  { r: 16, g: 10, b: 40 },  // 7 epilogue — return to deep
];
let targetBg = { r: 2, g: 4, b: 8 };
let currentBg = { r: 2, g: 4, b: 8 };
let bgLerpRunning = false;

function bgLerp() {
  bgLerpRunning = true;
  currentBg.r += (targetBg.r - currentBg.r) * 0.02;
  currentBg.g += (targetBg.g - currentBg.g) * 0.02;
  currentBg.b += (targetBg.b - currentBg.b) * 0.02;
  // Apply via canvas background — subtle shift
  canvas.style.backgroundColor = `rgb(${Math.round(currentBg.r)},${Math.round(currentBg.g)},${Math.round(currentBg.b)})`;
  if (sceneEnergy > 0.01) requestAnimationFrame(bgLerp);
  else bgLerpRunning = false;
}

function setScene(idx) {
  const i = parseInt(idx);

  // Scene energy for canvas
  if (i >= 0 && i <= 1) sceneEnergy = 0.15 + i * 0.15;
  else if (i === 2) sceneEnergy = 0.5;
  else if (i === 3) sceneEnergy = 0.6;
  else if (i === 4) sceneEnergy = 0.25;
  else if (i === 5) sceneEnergy = 0.1;
  else sceneEnergy = 0.15;

  // Canvas background tint
  if (sceneBg[i]) {
    targetBg = sceneBg[i];
    if (sceneEnergy > 0.01 && !bgLerpRunning) bgLerp();
  }

  // Atmosphere light
  if (i === 4 || i === 5) {
    light.className = 'light light--active light--warm';
  } else if (i >= 0 && i <= 3) {
    light.className = 'light light--active light--cool';
  } else {
    light.className = 'light light--active light--cool';
  }
}

const sceneObs = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        setScene(entry.target.dataset.act);
      }
    }
  },
  { threshold: 0.25 }
);

acts.forEach((a) => sceneObs.observe(a));

// ═════════════════════════════════════════
// 3. CHAPTER NAVIGATION
// ═════════════════════════════════════════

(function chapterNav() {
  const links = $$('.chapters__link');
  if (!links.length) return;

  const navItems = links.map((link) => ({
    el: link,
    act: document.getElementById(link.getAttribute('href').slice(1)),
  }));

  navItems.forEach((item) => {
    if (!item.act) return;
    ScrollTrigger.create({
      trigger: item.act,
      scroller: '#smooth-content',
      start: 'top center',
      end: 'bottom center',
      onToggle: (self) => {
        if (self.isActive) {
          links.forEach((l) => l.classList.remove('chapters__link--active'));
          item.el.classList.add('chapters__link--active');
        }
      },
    });
  });

  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById(link.getAttribute('href').slice(1));
      if (target && lenis) lenis.scrollTo(target, { duration: 1.5, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    });
  });
})();

// ═════════════════════════════════════════
// 4. SECTION CROSS-FADE TRANSITIONS & GRAIN PULSE
// ═════════════════════════════════════════

(function sectionTransitions() {
  const noise = document.getElementById('noise');
  const sections = $$('.act');
  if (reduced()) return;

  sections.forEach((section) => {
    // Determine content wrapper for this section
    let content;
    const id = section.id;
    if (id === 'act-awakening') content = section.querySelector('.act__inner');
    else if (id === 'act-signals') content = section.querySelector('.signals') || section.querySelector('.act__header');
    else if (id === 'act-knowledge') content = section.querySelector('.constellation') || section.querySelector('.act__header');
    else if (id === 'act-sync') content = section.querySelector('.sync__line');
    else if (id === 'act-stillness') content = section.querySelector('.stillness');
    else if (id === 'act-letter') content = section.querySelector('.letter');
    else if (id === 'act-departure') content = section.querySelector('.departure');
    else if (id === 'act-epilogue') content = section.querySelector('.epilogue');
    if (!content) return;

    // Subtle exit fade — only triggers in the last portion of section's travel
    const st = ScrollTrigger.create({
      trigger: section,
      scroller: '#smooth-content',
      start: 'top+=30% top',
      end: 'bottom top',
      scrub: 0.5,
      onUpdate: (self) => {
        const p = self.progress;
        gsap.set(content, {
          opacity: 1 - p * 0.15,
          scale: 1 - p * 0.01,
        });
      },
    });

    // Grain pulse: increase noise opacity briefly during transitions
    if (noise) {
      ScrollTrigger.create({
        trigger: section,
        scroller: '#smooth-content',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.3,
        onUpdate: (self) => {
          const p = self.progress;
          // peak noise at midpoint of transition
          const nO = Math.sin(p * Math.PI) * 0.025;
          noise.style.opacity = 0.018 + nO;
        },
      });
    }
  });
})();

// ═════════════════════════════════════════
// 5. CHAPTER KICKER RULE DRAW-IN
// ═════════════════════════════════════════

(function kickerRule() {
  const kickers = $$('.chapter__kicker');
  if (!kickers.length) return;

  kickers.forEach((k) => {
    gsap.to(k, {
      '--kicker-w': '40px',
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: k.closest('[data-act]') || k,
        scroller: '#smooth-content',
        start: 'top 88%',
        toggleActions: 'play none none none',
      },
    });
  });
})();

// ═════════════════════════════════════════
// 6. LOADING SEQUENCE
// ═════════════════════════════════════════

// ── Matrix rain helper (returns cleanup) ──
function initMatrixRain(container) {
  try {
    const canvas = document.createElement('canvas');
    canvas.dataset.matrix = '1';
    canvas.style.cssText = 'position:absolute;inset:0;z-index:0;width:100%;height:100%;pointer-events:none;opacity:0.15';
    container.insertBefore(canvas, container.firstChild);

    const ctx = canvas.getContext('2d');
    const chars = '0123456789ABCDEF';
    const drops = [];
    const COUNT = touch() ? 20 : 50;
    let W, H, running = !document.hidden;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * devicePixelRatio;
      canvas.height = H * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };
    resize();
    let matrixResizeTimer;
    const onResize = () => {
      if (!running) return;
      clearTimeout(matrixResizeTimer);
      matrixResizeTimer = setTimeout(resize, 200);
    };
    window.addEventListener('resize', onResize);

    for (let i = 0; i < COUNT; i++) {
      drops.push({
        x: Math.random() * W,
        y: -30 - Math.random() * H * 0.6,
        speed: 0.4 + Math.random() * 0.8,
        c: chars[Math.floor(Math.random() * chars.length)],
      });
    }

    const colors = ['#5B3FA0', '#6B4FC0'];

    function draw() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (const d of drops) {
        d.y += d.speed;
        if (d.y > H + 20) { d.y = -20; d.x = Math.random() * W; }
        d.c = chars[Math.floor(Math.random() * chars.length)];
        ctx.globalAlpha = 0.02 + Math.random() * 0.04;
        ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        ctx.font = '10px monospace';
        ctx.fillText(d.c, d.x, d.y);
      }
      requestAnimationFrame(draw);
    }
    const onVis = () => { running = !document.hidden; if (!document.hidden) requestAnimationFrame(draw); };
    document.addEventListener('visibilitychange', onVis);

    draw();

    return () => {
      running = false;
      clearTimeout(matrixResizeTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  } catch (_) {
    return () => {};
  }
}

(function boot() {
  const loading = $('#loading');
  const counter = $('#loadCounter');
  const bar = $('#loadBar');
  const phrases = $('#loadPhrases');
  if (!loading) return;

  loading.classList.add('loading--active');

  // Lock scroll immediately — lenis stop or native fallback
  if (window.lenis) window.lenis.stop();
  document.body.style.overflow = 'hidden';

  let animationDone = false;
  let assetsReady = false;

  const assetsPromise = Promise.race([
    Promise.all([
      document.fonts.ready,
      new Promise(res => window.addEventListener('load', res, { once: true }))
    ]),
    new Promise(res => setTimeout(res, 4000))
  ]);
  assetsPromise.then(() => { assetsReady = true; tryReveal(); });

  function tryReveal() {
    if (!animationDone || !assetsReady) return;
    // Authoritative measurement pass before reveal
    if (window.__mainCanvasResize) window.__mainCanvasResize();
    if (window.__bgParticlesResize) window.__bgParticlesResize();
    ScrollTrigger.refresh();
    if (window.lenis) window.lenis.start();
    document.body.style.overflow = '';
    loading.classList.remove('loading--active', 'loading--glitch');
    loading.classList.add('loading--hidden');
    gsap.set(loading, { clearProps: 'transform,filter,opacity,clipPath' });
    safeCleanup();
    gsap.to('.sound', { opacity: 1, duration: 1, ease, delay: 0.3, onComplete: () => { $('.sound').classList.add('sound--visible'); } });
  }

  const phraseList = [
    'Establishing secure channel...',
    'Authenticating credentials...',
    'Decrypting payload...',
    'Mounting encrypted filesystem...',
    'Validating access tokens...',
    'Access granted',
  ];

  const bootLogs = [
    '[OK] Initializing secure environment',
    '[OK] Firewall rules applied',
    '[OK] Threat database synced',
    '[OK] Network handshake complete',
    '[OK] Encryption verified',
    '[OK] Gratitude compiled',
  ];

  // ── Shared cleanup: stop all dynamic effects, remove orphan elements ──
  let matrixStop = null;
  let tickEls = [];

  function safeCleanup() {
    if (matrixStop) { matrixStop(); matrixStop = null; }
    // Remove any stray matrix canvas
    const strayMatrix = document.querySelector('canvas[data-matrix]');
    if (strayMatrix && strayMatrix.parentNode) strayMatrix.parentNode.removeChild(strayMatrix);
    // Remove any orphan flash
    const strayFlash = document.querySelector('[data-load-flash]');
    if (strayFlash) strayFlash.remove();
  }

  // ── Reduced-motion path: simplified ──
  if (reduced()) {
    const proxy = { v: 0 };
    const tl = gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 0.9 } });

    const milestones = [
      { pct: 15, phraseIdx: 0 }, { pct: 35, phraseIdx: 1 }, { pct: 55, phraseIdx: 2 },
      { pct: 70, phraseIdx: 3 }, { pct: 85, phraseIdx: 4 }, { pct: 100, phraseIdx: 5 },
    ];

    for (const m of milestones) {
      tl
        .call(() => { if (phrases) phrases.textContent = phraseList[m.phraseIdx]; })
        .to(proxy, {
          v: m.pct,
          onUpdate() { if (counter) counter.textContent = String(Math.round(proxy.v)).padStart(2, '0'); },
        })
        .to(bar, { height: `${m.pct * 0.6}px` }, '<');
    }

    tl.to(loading, { opacity: 0, duration: 1.5, ease, delay: 0.8 })
      .call(() => {
        animationDone = true;
        if (!assetsReady) gsap.set(loading, { clearProps: 'opacity' });
        tryReveal();
      });

    // Safety net — forces reveal if something hangs
    setTimeout(() => {
      if (!assetsReady || !animationDone) {
        animationDone = true;
        assetsReady = true;
        gsap.set(loading, { clearProps: 'opacity' });
        tryReveal();
      }
    }, 30000);
    return;
  }

  // ── Full cinematic path ──

  // Start matrix rain
  try { matrixStop = initMatrixRain(loading); } catch (_) {}

  // ── Bar ticks ──
  const TICK_COUNT = 10;
  const tickContainer = bar ? bar.parentNode : null;
  if (tickContainer) {
    for (let i = 0; i < TICK_COUNT; i++) {
      const t = document.createElement('span');
      t.className = 'loading__tick';
      t.style.left = `${(i / (TICK_COUNT - 1)) * 100}%`;
      tickContainer.appendChild(t);
      tickEls.push(t);
    }
  }

  // ── Boot logs container ──
  let logsEl = null;
  let currentLogTween = null;
  const logsContainer = document.createElement('div');
  logsContainer.className = 'loading__logs';
  if (phrases && phrases.parentNode) {
    phrases.parentNode.appendChild(logsContainer);
    logsEl = logsContainer;
  }

  const showLog = (idx) => {
    if (!logsEl) return;
    if (currentLogTween) { currentLogTween.kill(); currentLogTween = null; }
    const line = document.createElement('div');
    line.className = 'loading__log';
    line.textContent = bootLogs[idx];
    logsEl.appendChild(line);
    // Fade in briefly, then fade out and remove
    gsap.set(line, { opacity: 0 });
    currentLogTween = gsap.to(line, {
      opacity: 1, duration: 0.2, ease,
      onComplete: () => {
        gsap.to(line, {
          opacity: 0, duration: 0.8, ease, delay: 0.4,
          onComplete: () => { if (line.parentNode) line.parentNode.removeChild(line); },
        });
      },
    });
  };

  const proxy = { v: 0 };
  const tl = gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 0.9 } });

  const milestones = [
    { pct: 15, phraseIdx: 0 }, { pct: 35, phraseIdx: 1 }, { pct: 55, phraseIdx: 2 },
    { pct: 70, phraseIdx: 3 }, { pct: 85, phraseIdx: 4 }, { pct: 100, phraseIdx: 5 },
  ];

  // ── Typewriter ──
  let currentTyper = null;
  const typePhrase = (text) => {
    if (currentTyper) { currentTyper.kill(); currentTyper = null; }
    const p = { i: 0 };
    currentTyper = gsap.to(p, {
      i: text.length,
      duration: Math.min(0.7, text.length * 0.025),
      ease: 'none',
      onUpdate() { if (phrases) phrases.textContent = text.substring(0, Math.floor(p.i)); },
      onComplete() { if (phrases) phrases.textContent = text; },
    });
  };

  for (const m of milestones) {
    tl
      .call(() => {
        try {
          typePhrase(phraseList[m.phraseIdx]);

          // Counter glitch
          if (counter) {
            counter.classList.remove('glitch');
            void counter.offsetWidth;
            counter.classList.add('glitch');
          }

          // Bar glow >50%
          if (bar && m.pct >= 50) bar.classList.add('glow');

          // Light up ticks
          const activeTick = Math.floor(m.pct / (100 / TICK_COUNT));
          tickEls.forEach((t, i) => {
            t.classList.toggle('loading__tick--on', i < activeTick);
          });

          // Boot log
          showLog(m.phraseIdx);
        } catch (_) {
          // Single milestone error shouldn't halt the timeline
        }
      })
      .to(proxy, {
        v: m.pct,
        onUpdate() { if (counter) counter.textContent = String(Math.round(proxy.v)).padStart(2, '0'); },
      })
      .to(bar, { height: `${m.pct * 0.6}px` }, '<');
  }

  // ── 100% payoff → dramatic exit ──
  tl.call(() => {
    try {
      if (currentTyper) { currentTyper.kill(); currentTyper = null; }
      if (phrases) phrases.textContent = phraseList[5];

      // Flash overlay — standalone tween
      const flash = document.createElement('div');
      flash.dataset.loadFlash = '1';
      flash.style.cssText = 'position:fixed;inset:0;z-index:1001;background:rgba(208,96,184,0.5);pointer-events:none';
      document.body.appendChild(flash);
      gsap.to(flash, { opacity: 0, delay: 0.05, duration: 0.15, onComplete: () => { if (flash.parentNode) flash.remove(); } });

      // Brief glitch jitter
      loading.classList.add('loading--glitch');
      setTimeout(() => loading.classList.remove('loading--glitch'), 350);
    } catch (_) {
      const stray = document.querySelector('[data-load-flash]');
      if (stray) stray.remove();
    }
  })
  // Enhanced exit: clip-path sweep + blur/brightness + fade
  .fromTo(loading,
    { clipPath: 'inset(0% 0% 0% 0%)' },
    {
      clipPath: 'inset(0% 0% 100% 0%)',
      filter: 'blur(6px) brightness(0.5)',
      opacity: 0,
      duration: 0.7,
      ease: 'power2.inOut',
    },
    '+=0.35'
  )
  .call(() => {
    animationDone = true;
    if (!assetsReady) gsap.set(loading, { clearProps: 'transform,filter,opacity,clipPath' });
    tryReveal();
  });

  // Safety net — forces reveal if something hangs
  setTimeout(() => {
    if (!assetsReady || !animationDone) {
      animationDone = true;
      assetsReady = true;
      gsap.set(loading, { clearProps: 'transform,filter,opacity,clipPath' });
      tryReveal();
    }
  }, 30000);
})();

// ═════════════════════════════════════════
// 7. ORDINAL COUNT-UP & NODE EXPAND
// ═════════════════════════════════════════

(function ordinalsAndNodes() {
  // Count-up ordinals on scroll
  const ordinals = $$('[data-count]');
  ordinals.forEach((el) => {
    const target = el.dataset.count;
    const targetNum = parseInt(target);
    if (isNaN(targetNum)) return;

    const proxy = { v: 0 };
    gsap.to(proxy, {
      v: targetNum,
      duration: 1.5,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: el.closest('[data-act], .signal, .node, .letter') || el,
        scroller: '#smooth-content',
        start: 'top 85%',
        toggleActions: 'play none none none',
      },
      onUpdate() {
        el.textContent = String(Math.round(proxy.v)).padStart(2, '0');
      },
      onComplete() {
        el.textContent = target;
      },
    });
  });

  // Expandable nodes (Act III)
  const nodes = $$('.node');
  nodes.forEach((n) => {
    n.addEventListener('click', () => {
      const was = n.classList.contains('node--expanded');
      nodes.forEach((other) => other.classList.remove('node--expanded'));
      if (!was) n.classList.add('node--expanded');
    });
    n.setAttribute('role', 'button');
    n.setAttribute('tabindex', '0');
    n.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        n.click();
      }
    });
  });

  // Hover lift on knowledge nodes
  if (!touch() && !reduced()) {
    nodes.forEach((n) => {
      n.addEventListener('mouseenter', () => {
        gsap.to(n, { y: -2, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
      });
      n.addEventListener('mouseleave', () => {
        gsap.to(n, { y: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
      });
    });
  }
})();

// ═════════════════════════════════════════
// 8. ACT I — AWAKENING
// ═════════════════════════════════════════

(function actAwakening() {
  const lines = $$('.mask .line');
  const lede = $('.act__lede');
  const meta = $('.act__meta');
  const cue = $('.cue');

  const tl = gsap.timeline({
    delay: reduced() ? 0.2 : 1.2,
    defaults: { ease },
  });

  tl
    .to(lines, {
      y: 0,
      opacity: 1,
  duration: touch() ? 0.9 : 1.4,
      stagger: 0.3,
      ease: 'power4.out',
    })
    .to(lede, { opacity: 1, y: 0, duration: 1.2 }, '-=0.4')
    .to(meta, { opacity: 1, duration: 1 }, '-=0.2')
    .to(cue, {
      opacity: 1,
      duration: 1,
      onComplete() {
        if (cue) {
          cue.classList.add('cue--visible');
          cue.style.opacity = '';
        }
      },
    }, '-=0.2');
})();

// ═════════════════════════════════════════
// 9. ACT II — SIGNALS
// ═════════════════════════════════════════

(function actSignals() {
  const signals = $$('.signal');

  signals.forEach((sig, i) => {
    const d = parseFloat(sig.dataset.idx) * 0.15;
    const date = sig.querySelector('.signal__date');
    const stamp = sig.querySelector('.signal__stamp');

    gsap.fromTo(sig,
      { opacity: 0, y: 60, scale: 0.98 },
      {
        opacity: 1, y: 0, scale: 1, duration: 1.4, delay: d, ease: 'power4.out',
        scrollTrigger: {
          trigger: sig, scroller: '#smooth-content',
          start: 'top 88%', toggleActions: 'play none none none',
        },
      }
    );

    if (stamp) {
      gsap.fromTo(stamp,
        { opacity: 0, y: 10 },
        {
          opacity: 1, y: 0, duration: 0.6, delay: d + 0.3, ease,
          scrollTrigger: {
            trigger: sig, scroller: '#smooth-content',
            start: 'top 88%', toggleActions: 'play none none none',
          },
        }
      );
    }

    if (date) {
      ScrollTrigger.create({
        trigger: sig, scroller: '#smooth-content', start: 'top 75%',
        onEnter: () => {
          if (i === signals.length - 1) date.classList.add('signal__date--final');
          else date.classList.add('signal__date--active');
        },
        onLeaveBack: () => {
          date.classList.remove('signal__date--active', 'signal__date--final');
        },
      });
    }
  });

  // Connecting line — vertical scrub through signal ordinals
  if (!reduced() && signals.length >= 2) {
    const container = $('.signals');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', `0 0 ${container.offsetWidth} ${container.offsetHeight}`);
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
    svg.appendChild(path);
    container.style.position = 'relative';
    container.prepend(svg);

    const buildPath = () => {
      let pts = '';
      signals.forEach((sig, i) => {
        const ord = sig.querySelector('.signal__ordinal');
        if (ord) {
          const r = ord.getBoundingClientRect();
          const cr = container.getBoundingClientRect();
          const x = r.left - cr.left + r.width / 2;
          const y = r.top - cr.top + r.height / 2;
          pts += (i === 0 ? 'M' : 'L') + x + ',' + y;
        }
      });
      path.setAttribute('d', pts);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'rgba(91,63,160,0.2)');
      path.setAttribute('stroke-width', '1');
      path.setAttribute('stroke-dasharray', path.getTotalLength());
      path.setAttribute('stroke-dashoffset', path.getTotalLength());
      return path.getTotalLength();
    };

    let len = buildPath();
    const rebuildSignalsPath = () => {
      svg.setAttribute('viewBox', `0 0 ${container.offsetWidth} ${container.offsetHeight}`);
      len = buildPath();
      ScrollTrigger.refresh();
    };
    let stResizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(stResizeTimer);
      stResizeTimer = setTimeout(rebuildSignalsPath, 200);
    });
    ScrollTrigger.create({
      trigger: container, scroller: '#smooth-content',
      start: 'top 60%', end: 'bottom 40%',
      scrub: 1.2,
      onUpdate: (self) => {
        path.setAttribute('stroke-dashoffset', len * (1 - self.progress));
      },
    });
  }
})();

// ═════════════════════════════════════════
// 10. ACT III — KNOWLEDGE
// ═════════════════════════════════════════

(function actKnowledge() {
  const nodes = $$('.node');

  nodes.forEach((n, i) => {
    const ord = n.querySelector('.node__ordinal');

    gsap.fromTo(n,
      { opacity: 0, y: 40, scale: 0.97 },
      {
        opacity: 1, y: 0, scale: 1, duration: 1.2, delay: i * 0.12, ease: 'power4.out',
        scrollTrigger: {
          trigger: n, scroller: '#smooth-content',
          start: 'top 88%', toggleActions: 'play none none none',
          onEnter: () => n.classList.add('node--active'),
        },
      }
    );

    if (ord) {
      gsap.fromTo(ord,
        { opacity: 0, y: -8 },
        { opacity: 1, y: 0, duration: 0.6, delay: i * 0.12, ease,
          scrollTrigger: {
            trigger: n, scroller: '#smooth-content',
            start: 'top 88%', toggleActions: 'play none none none',
          },
        }
      );

      // Idle breathing on ordinal
      if (!reduced()) {
        ScrollTrigger.create({
          trigger: n, scroller: '#smooth-content', start: 'top 80%', once: true,
          onEnter: () => {
            gsap.to(ord, {
              opacity: 0.6, duration: 2.5, yoyo: true, repeat: -1, ease: 'sine.inOut',
              delay: 1.5,
            });
          },
        });
      }
    }
  });
})();

// ═════════════════════════════════════════
// 11. ACT IV — SYNCHRONIZATION (pinned + scrub)
// ═════════════════════════════════════════

(function actSync() {
  const line = $('.sync__line');
  const sub = $('.sync__sub');
  if (!line) return;

  gsap.fromTo(line,
    { opacity: 0, y: 20 },
    { opacity: 1, y: 0, duration: 1.2, ease,
      scrollTrigger: {
        trigger: '#act-sync', scroller: '#smooth-content',
        start: 'top 80%', toggleActions: 'play none none none',
      },
    }
  );

  if (sub) {
    gsap.fromTo(sub,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 1, delay: 0.3, ease,
        scrollTrigger: {
          trigger: '#act-sync', scroller: '#smooth-content',
          start: 'top 80%', toggleActions: 'play none none none',
        },
      }
    );
  }
})();

// ═════════════════════════════════════════
// 12. ACT V — STILLNESS
// ═════════════════════════════════════════

(function actStillness() {
  const lines = $$('.stillness__line');
  const attr = $('.stillness__attr');
  if (!lines.length) return;

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#act-stillness', scroller: '#smooth-content',
      start: 'top 78%', toggleActions: 'play none none none',
    },
    defaults: { ease: 'power4.out' },
  });

  tl
    .to(lines, { opacity: 1, y: 0, duration: 1.2, stagger: 0.3 })
    .to(attr, { opacity: 1, duration: 1.2 }, '-=0.2');
})();

// ═════════════════════════════════════════
// 13. ACT VI — LETTER
// ═════════════════════════════════════════

(function actLetter() {
  const letter = $('.letter');
  if (!letter) return;

  gsap.fromTo(letter,
    { opacity: 0, y: 60, scale: 0.97 },
    {
      opacity: 1, y: 0, scale: 1, duration: 2, ease: 'power4.out',
      scrollTrigger: {
        trigger: letter, scroller: '#smooth-content',
        start: 'top 82%', toggleActions: 'play none none none',
      },
    }
  );

  // Team-card stagger in
  const teamCards = $$('.team-card', letter);
  teamCards.forEach((c, i) => {
    gsap.fromTo(c,
      { opacity: 0, y: 24 },
      {
        opacity: 1, y: 0, duration: 1, delay: i * 0.12, ease,
        scrollTrigger: {
          trigger: c, scroller: '#smooth-content',
          start: 'top 88%', toggleActions: 'play none none none',
        },
      }
    );
  });

  // Signature clip-path reveal + date typewriter
  const sig = letter.querySelector('.letter__sig');
  const sigDate = letter.querySelector('.letter__sig-date');
  if (sig) {
    if (!reduced()) {
      // Animate signature block with a vertical clip-path unroll
      const proxy = { v: 100 };
      gsap.to(proxy, {
        v: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: letter,
          scroller: '#smooth-content',
          start: 'top 20%',
          end: 'bottom 20%',
          scrub: 1.2,
        },
        onUpdate: () => {
          sig.style.clipPath = `inset(${proxy.v}% 0 0 0)`;
        },
      });
    } else {
      gsap.set(sig, { opacity: 0 });
      ScrollTrigger.create({
        trigger: letter, scroller: '#smooth-content', start: 'top 55%', once: true,
        onEnter: () => gsap.to(sig, { opacity: 1, duration: 1 }),
      });
    }
  }

  if (sigDate && !reduced()) {
    const text = sigDate.textContent;
    sigDate.textContent = '';
    ScrollTrigger.create({
      trigger: letter, scroller: '#smooth-content', start: 'top 40%', once: true,
      onEnter: () => {
        let i = 0;
        const iv = setInterval(() => {
          sigDate.textContent += text[i]; i++;
          if (i >= text.length) clearInterval(iv);
        }, 40);
      },
    });
  }
})();



// ═════════════════════════════════════════
// 14. ACT VII — DEPARTURE
// ═════════════════════════════════════════

(function actDeparture() {
  const items = $$('.departure__item');
  const result = $('.departure__result');

  items.forEach((item, i) => {
    gsap.fromTo(item,
      { opacity: 0, y: 24 },
      {
        opacity: 1, y: 0, duration: 0.8, delay: i * 0.2, ease: 'power4.out',
        scrollTrigger: {
          trigger: '#act-departure', scroller: '#smooth-content',
          start: 'top 75%', toggleActions: 'play none none none',
        },
      }
    );
  });

  if (result) {
    gsap.fromTo(result,
      { opacity: 0, y: 40 },
      {
        opacity: 1, y: 0, duration: 2, delay: 2.5, ease: 'power4.out',
        scrollTrigger: {
          trigger: '#act-departure', scroller: '#smooth-content',
          start: 'top 60%', toggleActions: 'play none none none',
        },
      }
    );
  }
})();

// ═════════════════════════════════════════
// 15. EPILOGUE
// ═════════════════════════════════════════

(function actEpilogue() {
  const lines = $$('.epilogue__line');
  const foot = $('.epilogue__foot');

  if (!lines.length) return;

  const last = lines[lines.length - 1];
  if (last) last.classList.add('epilogue__line--accent');

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#act-epilogue', scroller: '#smooth-content',
      start: 'top 78%', toggleActions: 'play none none none', once: true,
    },
    defaults: { ease: 'power4.out' },
  });

  tl
    .to(lines, { opacity: 1, y: 0, duration: 1.2, stagger: 0.3 })
    .to(foot, { opacity: 1, duration: 1.2 }, '-=0.2')
    .call(() => {
      if (last) last.classList.add('epilogue__line--light-sweep');
    }, null, '+=0.6');

  // Confetti — tiny specks, slow, natural
  const c = $('#confettiCanvas');
  if (!c || reduced()) return;

  const cx = c.getContext('2d');
  let pieces = [], run = false, aid = null;

  function resize() {
    const r = c.getBoundingClientRect();
    const d = window.devicePixelRatio || 1;
    c.width = r.width * d; c.height = r.height * d;
    cx.scale(d, d);
    c._w = r.width; c._h = r.height;
  }

  function create(n) {
    pieces = [];
    const colors = ['#5B3FA0', '#6B4FC0', '#D060B8'];
    for (let i = 0; i < n; i++) {
      pieces.push({
        x: Math.random() * c._w,
        y: Math.random() * c._h - c._h,
        w: 1.5 + Math.random() * 2.5,
        h: 1 + Math.random() * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 0.6,
        vy: 0.4 + Math.random() * 0.6,
        rot: Math.random() * 360,
        rs: (Math.random() - 0.5) * 1.5,
        o: 0.15 + Math.random() * 0.25,
      });
    }
  }

  function draw() {
    if (!run) return;
    cx.clearRect(0, 0, c._w, c._h);
    let done = true;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rs;
      p.vy += 0.015;
      if (p.y < c._h + 30) done = false;
      cx.save();
      cx.translate(p.x, p.y);
      cx.rotate((p.rot * Math.PI) / 180);
      cx.globalAlpha = p.o;
      cx.fillStyle = p.color;
      cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cx.restore();
    }
    if (!done) aid = requestAnimationFrame(draw);
    else run = false;
  }

  function start() {
    if (run) return;
    resize();
    create(touch() ? 20 : 50);
    run = true;
    draw();
  }

  let confettiResizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(confettiResizeTimer);
    confettiResizeTimer = setTimeout(resize, 200);
  });

  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { setTimeout(start, 3500); obs.unobserve(e.target); }
    }
  }, { threshold: 0.3 });

  obs.observe(c);
})();

// ═════════════════════════════════════════
// 16. CURSOR PARALLAX
// ═════════════════════════════════════════

(function cursorParallax() {
  if (reduced() || touch()) return;

  const heroTitle = $('.act__title');
  const maxShift = 15;

  document.addEventListener('mousemove', (e) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;

    if (heroTitle) {
      heroTitle.style.transform = `translate(${nx * maxShift * 0.6}px, ${ny * maxShift * 0.4}px)`;
    }
  });
})();

// ═════════════════════════════════════════
// 17. BACKGROUND PARTICLE NETWORK — upgraded glow + depth + density
// ═════════════════════════════════════════

(function bgParticlesEffect() {
  const canvas = document.getElementById('bgParticles');
  if (!canvas) return { cleanup: () => {} };

  // Reduced motion: keep only a very slow ambient drift, no pointer reactivity
  const isReduced = reduced();

  const ctx = canvas.getContext('2d');
  const VIOLET = '91,63,160';   // --blue / --cyan family
  const MAGENTA = '208,96,184'; // --magenta
  // Desktop LINK_DIST increased from 130 → 160 for a fuller web.
  // Mobile (touch) LINK_DIST stays at 90 — untouched from the performance pass.
  const LINK_DIST = touch() ? 90 : 160;
  const POINTER_RADIUS = 200;

  let W, H, DPR, running = !document.hidden;
  let nodes = [];
  let pointerX = -9999, pointerY = -9999, pointerActive = false;

  // Node count formula: base divisor is 8000, capped at 200 desktop nodes.
  // Mobile (touch) floor/cap unchanged (8 nodes, 0.2× multiplier).
  function nodeCountFor(w, h) {
    let n = Math.round((w * h) / 8000);
    if (touch()) n = Math.round(n * 0.2);
    else if (w < 480) n = Math.round(n * 0.35);
    else if (w < 768) n = Math.round(n * 0.5);
    else if (w < 1100) n = Math.round(n * 0.75);
    return Math.max(touch() ? 8 : 30, Math.min(n, 200));
  }

  // Each node now has a random depth (0.3–1.0) for parallax-like foreground/background layering.
  // Depth affects: radius (deeper = smaller), glow intensity, core opacity.
  function makeNodes(count) {
    const arr = [];
    const speed = isReduced ? 0.05 : 0.16;
    for (let i = 0; i < count; i++) {
      const depth = 0.3 + Math.random() * 0.7;
      arr.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        r: (2 + Math.random() * 2.5) * (0.5 + depth * 0.5),
        c: Math.random() < 0.6 ? VIOLET : MAGENTA,
        depth: depth,
      });
    }
    return arr;
  }

  function resize() {
    const newW = window.innerWidth;
    const newH = window.innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, touch() ? 1 : 2);
    const newCount = nodeCountFor(newW, newH);

    const oldW = W;
    const oldH = H;
    W = newW;
    H = newH;

    if (nodes.length > 0 && nodes.length === newCount) {
      const sx = newW / oldW;
      const sy = newH / oldH;
      for (const n of nodes) {
        n.x *= sx;
        n.y *= sy;
      }
    } else {
      nodes = makeNodes(newCount);
    }
    DPR = dpr;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.__bgParticlesResize = resize;

  function step() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);

    // Drift + gentle velocity perturbation + pointer pull
    for (const n of nodes) {
      // Tiny random perturbation every ~50 frames per node for organic ambient flow
      // (not per-frame Math.random() jitter — persistent velocity with occasional nudges)
      if (!isReduced && Math.random() < 0.02) {
        n.vx += (Math.random() - 0.5) * 0.025;
        n.vy += (Math.random() - 0.5) * 0.025;
        const maxV = 0.3;
        n.vx = Math.min(Math.max(n.vx, -maxV), maxV);
        n.vy = Math.min(Math.max(n.vy, -maxV), maxV);
      }
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
      n.x = Math.min(Math.max(n.x, 0), W);
      n.y = Math.min(Math.max(n.y, 0), H);

      if (!isReduced && pointerActive) {
        const dx = pointerX - n.x, dy = pointerY - n.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < POINTER_RADIUS && dist > 0.01) {
          const pull = (1 - dist / POINTER_RADIUS) * 0.08;
          n.x += dx * pull;
          n.y += dy * pull;
        }
      }
    }

    // ── Connection lines — two-pass luminous web ──
    // Pass 1: glow layer (wide, low-alpha magenta) behind the core
    // Pass 2: core layer (thin, violet, depth-attenuated)
    // Both passes run in a single spatial-grid walk to avoid doubling the checks.
    // Pointer connections also get a glow pass for consistency.
    const grid = new Map();
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const cellX = Math.floor(node.x / LINK_DIST);
      const cellY = Math.floor(node.y / LINK_DIST);
      const key = `${cellX},${cellY}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(i);
      else grid.set(key, [i]);
    }

    const linkDistSq = LINK_DIST * LINK_DIST;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const cellX = Math.floor(a.x / LINK_DIST);
      const cellY = Math.floor(a.y / LINK_DIST);
      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        for (let offsetX = -1; offsetX <= 1; offsetX++) {
          const bucket = grid.get(`${cellX + offsetX},${cellY + offsetY}`);
          if (!bucket) continue;
          for (const j of bucket) {
            if (j <= i) continue;
            const b = nodes[j];
            const dx = a.x - b.x, dy = a.y - b.y;
            const distSq = dx * dx + dy * dy;
            if (distSq >= linkDistSq) continue;

            const alpha = (1 - Math.sqrt(distSq) / LINK_DIST) * 0.5;
            const depthAvg = (a.depth + b.depth) * 0.5;

            // Glow — wider, magenta-tinted, depth-adjusted
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${MAGENTA},${alpha * 0.5 * depthAvg})`;
            ctx.lineWidth = 5;
            ctx.stroke();

            // Core — thinner, violet, higher alpha
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${VIOLET},${alpha * 1.0 * depthAvg})`;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }

      // Pointer acts as a temporary extra node
      if (!isReduced && pointerActive) {
        const dx = a.x - pointerX, dy = a.y - pointerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < POINTER_RADIUS) {
          const pAlpha = (1 - dist / POINTER_RADIUS);

          // Pointer glow
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointerX, pointerY);
          ctx.strokeStyle = `rgba(${MAGENTA},${pAlpha * 0.4})`;
          ctx.lineWidth = 6;
          ctx.stroke();

          // Pointer core
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointerX, pointerY);
          ctx.strokeStyle = `rgba(${MAGENTA},${pAlpha * 1.0})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // ── Nodes — radial-gradient glow (Option B) + core dot ──
    // Why Option B (radial gradient) over Option A (shadowBlur):
    //   - Radial gradients avoid GPU shadow-compositing overhead that grows with
    //     node count; at 140 desktop nodes with ~24px glow radius (~253k px² fill)
    //     this matters more than shadowBlur's fixed overhead.
    //   - Precise control: explicit color stops let depth affect glow spread
    //     without additional blur-radius branching.
    //   - Already consistent with the codebase: canvas drawDrone, horizon glow,
    //     and ambient backgrounds all use radial gradients.
    // On mobile (8 nodes) the technique choice is irrelevant for perf; using the
    // same code path avoids a branch and keeps the code simple.
    for (const n of nodes) {
      const d = n.depth;

      // Pointer proximity boost — nodes near the cursor flare up
      let boost = 1;
      if (!isReduced && pointerActive) {
        const pdx = pointerX - n.x, pdy = pointerY - n.y;
        const pDist = Math.sqrt(pdx * pdx + pdy * pdy);
        if (pDist < POINTER_RADIUS) {
          boost = 1 + (1 - pDist / POINTER_RADIUS) * 1.5;
        }
      }

      const radius = n.r * boost;
      const coreOpacity = Math.min(1, (0.5 + d * 0.5) * boost);
      const glowRadius = (15 + d * 25) * boost;

      // Glow — soft halo using radial gradient
      const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowRadius);
      grad.addColorStop(0, `rgba(${n.c},${0.3 * d * Math.min(boost, 2)})`);
      grad.addColorStop(1, `rgba(${n.c},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(n.x, n.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Core — crisp dot on top
      ctx.fillStyle = `rgba(${n.c},${coreOpacity})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  // Pointer tracking: desktop only — no mousemove listener on touch devices.
  // Same pattern and conditions as before — unchanged.
  const onMove = (e) => { pointerX = e.clientX; pointerY = e.clientY; pointerActive = true; };
  const onLeave = () => { pointerActive = false; };

  if (!isReduced && !touch()) {
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
  }

  // Pause while tab is hidden
  const onVisibility = () => {
    running = !document.hidden;
    if (running) requestAnimationFrame(step);
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Debounced resize — same 200ms pattern as the ScrollTrigger handler at line 1954.
  // Prevents rapid-fire events (e.g. mobile address-bar show/hide) from popping the field.
  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  };
  window.addEventListener('resize', onResize);

  // Cleanup — same pattern, pointer-events/none, aria-hidden intact
  window.__bgParticlesCleanup = () => {
    running = false;
    clearTimeout(resizeTimer);
    if (!isReduced && !touch()) {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    }
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  };
})();

// ═════════════════════════════════════════
// 17.5 CURSOR GLOW
// ═════════════════════════════════════════

(function cursorGlow() {
  const el = document.getElementById('cursorGlow');
  if (!el || reduced() || touch()) return;
  let mx = -150, my = -150;
  let cx = -150, cy = -150;
  function lerp(a, b, t) { return a + (b - a) * t; }
  document.addEventListener('mousemove', (e) => {
    mx = e.clientX - 150;
    my = e.clientY - 150;
    if (!el.classList.contains('is-visible')) el.classList.add('is-visible');
  });
  document.addEventListener('mouseleave', () => { el.classList.remove('is-visible'); });
  function tick() {
    cx = lerp(cx, mx, 0.1);
    cy = lerp(cy, my, 0.1);
    el.style.transform = `translate(${cx}px, ${cy}px)`;
    raf = requestAnimationFrame(tick);
  }
  let raf = requestAnimationFrame(tick);
  window.addEventListener('beforeunload', () => { cancelAnimationFrame(raf); });
})();

// ═════════════════════════════════════════
// 17.6 SCROLL PARALLAX — watermarks
// ═════════════════════════════════════════

(function scrollParallax() {
  if (reduced()) return;
  const targets = $$('.act__watermark, .act__chapter-mark');
  targets.forEach((el) => {
    gsap.to(el, {
      y: () => el.offsetHeight * 0.15,
      ease: 'none',
      scrollTrigger: {
        trigger: el.closest('[data-act]') || el.parentElement,
        scroller: '#smooth-content',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1,
      },
    });
  });
})();

// ═════════════════════════════════════════
// 18. SOUND
// ═════════════════════════════════════════

(function initSound() {
  const btn = $('#soundToggle');
  const audio = $('#ambientAudio');
  if (!btn || !audio) return;
  let on = false;
  btn.addEventListener('click', () => {
    if (on) { audio.pause(); btn.classList.remove('sound--active'); }
    else { audio.volume = 0.06; audio.play().catch(() => {}); btn.classList.add('sound--active'); }
    on = !on;
  });
})();

// ═════════════════════════════════════════
// 18.5 INTERACTION SOUNDS — Web Audio API
// ═════════════════════════════════════════

(function interactionSounds() {
  if (reduced()) return;
  let ctx;
  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function clickSound() {
    try {
      const c = getCtx();
      const o = c.createOscillator();
      const g = c.createGain();
      o.connect(g); g.connect(c.destination);
      o.type = 'sine';
      o.frequency.setValueAtTime(800, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(400, c.currentTime + 0.08);
      g.gain.setValueAtTime(0.04, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.08);
      o.start(c.currentTime); o.stop(c.currentTime + 0.08);
    } catch (_) {}
  }
  function whooshSound() {
    try {
      const c = getCtx();
      const bufSize = c.sampleRate * 0.3;
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const t = i / c.sampleRate;
        d[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - t / 0.3) * 0.06;
      }
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = buf;
      src.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.04, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3);
      src.start(c.currentTime);
    } catch (_) {}
  }

  $$('.team-card').forEach((card) => {
    card.addEventListener('click', clickSound);
  });
  $$('.act').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      scroller: '#smooth-content',
      start: 'top 85%',
      once: true,
      onEnter: () => {
        const btn = document.getElementById('soundToggle');
        if (btn && btn.classList.contains('sound--active')) whooshSound();
      },
    });
  });
})();

// ═════════════════════════════════════════
// 19. BACK TO TOP
// ═════════════════════════════════════════

(function backToTop() {
  const btn = document.getElementById('backToTop');
  if (!btn) return;

  const scrollContainer = document.getElementById('smooth-content');

  // Lenis fires its own scroll event (e.scroll is the scroll position).
  // Native #smooth-content scrollTop is always 0 because Lenis drives
  // the container via transform, so the DOM scroll event won't work.
  if (window.lenis) {
    window.lenis.on('scroll', (e) => {
      if (e.scroll > 400) {
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
    });
  } else {
    // Fallback for no-Lenis environments (e.g. reduced motion where
    // window.lenis isn't exposed) — native DOM scroll event.
    scrollContainer.addEventListener('scroll', () => {
      if (scrollContainer.scrollTop > 400) {
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
    });
  }

  btn.addEventListener('click', () => {
    if (window.lenis) {
      window.lenis.scrollTo(0, { duration: 1.5, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    } else {
      scrollContainer.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    }
  });
})();

// ═════════════════════════════════════════
// 20. GOLD GLOW PULSE ON SCROLL
// ═════════════════════════════════════════

(function goldGlowPulse() {
  const goldEls = $$('.line--accent, .stillness__line--accent, .epilogue__line--accent, .letter__sig-name');
  if (!goldEls.length || reduced()) return;

  goldEls.forEach((el) => {
    const proxy = { v: 0 };
    gsap.to(proxy, {
      v: 1,
      duration: 1.2,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: el.closest('[data-act]') || el,
        scroller: '#smooth-content',
        start: 'top 85%',
        toggleActions: 'play none none none',
      },
      onUpdate: () => {
        const t = proxy.v;
        const g = t * 20;
        el.style.filter = `drop-shadow(0 0 ${g}px rgba(208,96,184,${t * 0.3})) drop-shadow(0 0 ${g * 2}px rgba(208,96,184,${t * 0.1}))`;
      },
    });
  });
})();

// ═════════════════════════════════════════
// 21. LIGHT-LEAK FLICKER — cinematic flash per section entry
// ═════════════════════════════════════════

(function lightLeakFlicker() {
  const flicker = document.getElementById('flicker');
  if (!flicker || reduced()) return;

  $$('.act').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      scroller: '#smooth-content',
      start: 'top 95%',
      once: true,
      onEnter: () => {
        const intensity = 0.015 + Math.random() * 0.025;
        gsap.fromTo(flicker,
          { opacity: 0 },
          {
            opacity: intensity,
            duration: 0.08,
            ease: 'power1.in',
            onComplete: () => {
              gsap.to(flicker, {
                opacity: 0,
                duration: 0.25 + Math.random() * 0.15,
                ease: 'power2.out',
              });
            },
          }
        );
      },
    });
  });
})();

// ═════════════════════════════════════════
// 22. RESIZE & KEYBOARD
// ═════════════════════════════════════════

let rt;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 250); });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.activeElement?.blur();
  if (e.key === 's' || e.key === 'S') $('#soundToggle')?.click();
});

ScrollTrigger.refresh();
window.addEventListener('load', () => {
  ScrollTrigger.refresh();
  setTimeout(() => ScrollTrigger.refresh(), 1000);
});
