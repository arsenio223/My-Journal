/* ==================================================================
   Core Setup & Helpers
   ================================================================== */
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const segment = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerpQuad = (a, b, t) => a.map((p, i) => ({ x: lerp(p.x, b[i].x, t), y: lerp(p.y, b[i].y, t) }));
const scaleQuad = (q, c, s) => q.map((p) => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s }));
const rectQuad = (cx, cy, w, h) => [
  { x: cx - w / 2, y: cy - h / 2 }, { x: cx + w / 2, y: cy - h / 2 },
  { x: cx + w / 2, y: cy + h / 2 }, { x: cx - w / 2, y: cy + h / 2 },
];

function quadToMatrix3d(w, h, [p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dy1 = p1.y - p2.y, dx2 = p3.x - p2.x, dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-8;
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + k * p3.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + k * p3.y;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, p0.x, p0.y, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(',')})`;
}

/* ==================================================================
   DOM References
   ================================================================== */
const $ = (id) => document.getElementById(id);
const nav = $('nav');
const main = $('main');
const preloader = $('preloader');
const preloaderMark = $('preloaderMark');
const counterEl = $('counter');
const media = $('media');
const over = $('over');
const photoBox = $('photoBox');
const desertImg = $('desertImg');
const portalPlane = $('portalPlane');
const portalRim = $('portalRim');
const hero = $('hero');
const cursor = $('cursor');
const profileWrap = document.querySelector('.profile-wrap');

document.querySelectorAll('[data-words]').forEach((el) => {
  const words = el.dataset.words.split(' ');
  el.innerHTML = words.map((w, i) =>
    `<span>${w}${i < words.length - 1 ? '\u00A0' : ''}</span>` 
  ).join('');
});

/* ==================================================================
   State
   ================================================================== */
const portalState = { scale: 0, face: 0, flash: 0, p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ==================================================================
   Smooth Scrolling & Link Handlers
   ================================================================== */
function scrollToJournal() {
  const journal = document.getElementById('journal');
  if (!journal) return;
  ScrollTrigger.refresh();
  const top = journal.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top - 20, behavior: 'smooth' });
}

document.querySelectorAll('a[href="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const target = a.dataset.scroll;
    if (!target) return;

    if (target === '#top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === '#journal' || target === '#galleryAnchor') {
      scrollToJournal();
      return;
    }
    const el = document.querySelector(target);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

/* ==================================================================
   Custom Cursor
   ================================================================== */
(function setupCursor() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let tx = -100, ty = -100, x = -100, y = -100, lastT = performance.now();
  const move = (e) => { tx = e.clientX; ty = e.clientY; cursor.dataset.visible = 'true'; };
  const out = (e) => { if (!e.relatedTarget) cursor.dataset.visible = 'false'; };
  document.addEventListener('pointermove', move);
  document.addEventListener('mouseout', out);
  function tick(now) {
    const dt = Math.min(64, now - lastT); lastT = now;
    const k = 1 - Math.pow(0.7, dt / 16.67);
    x += (tx - x) * k; y += (ty - y) * k;
    cursor.style.transform = `translate3d(${x - 16}px, ${y - 16}px, 0)`;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

/* ==================================================================
   The Card Portal Animation Loop
   ================================================================== */
const CARD_CORNERS = [[1738, 944], [2359, 994], [2359, 1984], [1738, 2052]];
const IMG_W = 4096, IMG_H = 2640;

function portalFrame() {
  requestAnimationFrame(portalFrame);

  const { scale, face, flash, p } = portalState;
  media.style.transform = `scale(${scale})`;
  over.style.transform = `scale(${scale})`;

  const W = media.offsetWidth;
  const H = media.offsetHeight;
  const bx = photoBox.offsetLeft;
  const by = photoBox.offsetTop;
  const bw = photoBox.offsetWidth;
  const bh = photoBox.offsetHeight;

  const base = CARD_CORNERS.map(([x, y]) => ({
    x: bx + (x / IMG_W) * bw,
    y: by + (y / IMG_H) * bh,
  }));
  const c = {
    x: (base[0].x + base[1].x + base[2].x + base[3].x) / 4,
    y: (base[0].y + base[1].y + base[2].y + base[3].y) / 4,
  };

  const d = 1 + 0.18 * inOut(segment(p, 0, 0.7));
  photoBox.style.transformOrigin = `${c.x - bx}px ${c.y - by}px`;
  photoBox.style.transform = `scale(${d})`;

  const inPhoto = scaleQuad(base, c, d);
  const h = ((inPhoto[3].y - inPhoto[0].y + inPhoto[2].y - inPhoto[1].y) / 2) * 1.06;
  const turned = lerpQuad(inPhoto, rectQuad(c.x, c.y, (h * 652) / 1024, h), inOut(segment(p, 0, 0.45)));

  const coverH = Math.max(H, (W * 1024) / 652) * 1.2;
  const cover = rectQuad(W / 2, H / 2, (coverH * 652) / 1024, coverH);
  const quad = lerpQuad(turned, cover, segment(p, 0.5, 0.82) ** 3);

  const m = quadToMatrix3d(652, 1024, quad);
  portalPlane.style.transform = m;

  portalRim.style.opacity = String(Math.max(flash, segment(p, 0.1, 0.4)));
}
requestAnimationFrame(portalFrame);

/* ==================================================================
   Image Loading with Progress
   ================================================================== */
async function loadImageWithProgress(url, onBytes) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const total = Number(res.headers.get('Content-Length')) || 0;
    const reader = res.body.getReader();
    const chunks = []; let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onBytes?.(received, total);
    }
    const blob = new Blob(chunks);
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.src = objUrl;
    await img.decode();
    return objUrl;
  } catch (err) {
    console.warn('Image failed to load:', url, err);
    return url;
  }
}

/* ==================================================================
   Intro Sequence & Loader
   ================================================================== */
let scrollSetupDone = false;

async function runIntro() {
  history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  document.documentElement.setAttribute('data-locked', 'true');

  // Fallback for users who prefer reduced motion
  if (reduceMotion) {
    preloader.style.display = 'none';
    portalState.scale = 1;
    portalState.face = 1;
    media.style.transform = 'scale(1)';
    over.style.transform = 'scale(1)';
    gsap.set([nav, '[data-intro="badge"]', '[data-intro="buttons"]', '[data-intro="lead"]', '[data-intro="profile"]'], { opacity: 1 });
    gsap.set('[data-intro="title"] .line span span', { opacity: 1 });
    document.documentElement.removeAttribute('data-locked');
    setupScroll();
    return;
  }

  // Simulate byte progress for the loading counter
  let loaded = 0;
  const totalFiles = 2;
  const onBytes = (received, total) => {
    if (total > 0) loaded = Math.max(loaded, Math.min(0.95, received / total));
  };
  const counterVal = { v: 0 };
  const counterTo = gsap.quickTo(counterVal, 'v', {
    duration: 0.4, ease: 'power1.out',
    onUpdate: () => {
      const n = Math.min(99, Math.round(counterVal.v * 100));
      counterEl.textContent = String(n).padStart(2, '0');
    },
  });

  const fontPromise = Promise.all([
    document.fonts.load('300 1em "Geist"'),
    document.fonts.load('400 1em "Geist"'),
    document.fonts.load('500 1em "Geist"'),
  ]).catch(() => {});

  const desertUrl = await loadImageWithProgress(
    'https://assets.uberdesigner.ai/portale/desert.webp',
    (r, t) => { onBytes(r, t); counterTo(0.9 * Math.min(1, r / (t || 1))); }
  );
  loaded++; counterTo(0.9 * (loaded / totalFiles));
  desertImg.src = desertUrl;

  await fontPromise;
  counterTo(1);

  const introTl = gsap.timeline({
    onComplete: () => {
      document.documentElement.removeAttribute('data-locked');
      setupScroll();
    },
  });

  introTl
    .to(counterVal, {
      v: 1, duration: 0.5, ease: 'power1.out',
      onUpdate: () => { counterEl.textContent = String(Math.round(counterVal.v * 100)).padStart(2, '0'); },
    }, 0)
    .to(counterEl.parentElement, { opacity: 0, duration: 0.15, ease: 'power1.in' }, 0.5)
    .to(portalState, { scale: 1, duration: 0.85, ease: 'power2.out' }, 0.6)
    .to(preloaderMark, { opacity: 0, duration: 0.4, ease: 'power1.out' }, 0.7)
    .to(portalState, { keyframes: { face: [0, 0.8, 0.15, 1, 0.55, 1] }, duration: 0.45, ease: 'none' }, 1.05)
    .to(portalState, { keyframes: { flash: [0, 1, 0] }, duration: 0.7, ease: 'power1.out' }, 1.05)
    .fromTo('[data-intro="badge"]',
      { opacity: 0, filter: 'blur(10px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out', clearProps: 'filter' }, 1.1)
    .fromTo(nav,
      { opacity: 0, filter: 'blur(8px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out', clearProps: 'filter' }, 1.15)
    .fromTo('[data-intro="title"] .line span span',
      { opacity: 0, filter: 'blur(12px)', yPercent: 25 },
      { opacity: 1, filter: 'blur(0px)', yPercent: 0, duration: 0.7, ease: 'power2.out',
        stagger: 0.09, clearProps: 'filter,transform' }, 1.25)
    .fromTo('[data-intro="buttons"]',
      { opacity: 0, filter: 'blur(10px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out', clearProps: 'filter' }, 1.55)
    .fromTo('[data-intro="profile"]',
      { opacity: 0, filter: 'blur(10px)', scale: 0.9 },
      { opacity: 1, filter: 'blur(0px)', scale: 1, duration: 1.2, ease: 'back.out(1.2)', clearProps: 'filter' }, 1.65)
    .fromTo('[data-intro="lead"]',
      { opacity: 0, filter: 'blur(10px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out', clearProps: 'filter' }, 1.85)
    .call(() => { preloader.style.display = 'none'; }, null, 1.0);
}

/* ==================================================================
   Scroll-Driven Animations
   ================================================================== */
function setupScroll() {
  if (scrollSetupDone) return;
  scrollSetupDone = true;

  ScrollTrigger.create({
    trigger: main,
    start: 'top top',
    end: () => '+=' + window.innerHeight * 1.5,
    pin: true,
    scrub: 0.6,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const p = self.progress;
      portalState.p = p;

      const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
      gsap.set(hero, { y: -120 * segment(p, 0.2, 0.8) * u, opacity: 1 - segment(p, 0.6, 0.9) });

      if (profileWrap) {
        profileWrap.style.opacity = String(1 - segment(p, 0.05, 0.3));
      }

      nav.dataset.theme = p >= 0.76 ? 'dark' : 'light';
    },
  });

  // Reveal the journal cards as the user scrolls down
  gsap.utils.toArray('.entry-card').forEach((card) => {
    gsap.to(card, {
      scrollTrigger: {
        trigger: card,
        start: "top 85%",
        toggleActions: "play none none reverse"
      },
      opacity: 1,
      y: 0,
      duration: 1.2,
      ease: "power3.out"
    });
  });
}

/* ==================================================================
   Filmstrip Reel Popup Logic
   ================================================================== */
const reelBox = document.getElementById('reel-lightbox');
const reelTrack = document.getElementById('reelTrack');
const reelClose = document.querySelector('.reel-close');

let reelAnimation = null;

document.body.addEventListener('click', (e) => {
  const clickedImg = e.target.closest('.entry-visual img');
  if (clickedImg) {
    const card = clickedImg.closest('.entry-card');
    // Grab every image in this specific journal card (including the hidden ones)
    const images = Array.from(card.querySelectorAll('.entry-visual img'));
    const imageSources = images.map(img => img.getAttribute('src'));
    
    openReel(imageSources);
  }
});

function openReel(sources) {
  if (!sources || sources.length === 0) return;

  // Clear previous slides
  reelTrack.innerHTML = '';
  
  // 1. Create one base set of images
  sources.forEach(src => {
    const slide = document.createElement('div');
    slide.className = 'reel-slide';
    slide.innerHTML = `<img src="${src}" alt="Reel Image" />`;
    reelTrack.appendChild(slide);
  });

  // Fade in the lightbox and lock background scrolling
  reelBox.classList.add('active');
  document.documentElement.setAttribute('data-locked', 'true');

  // 2. Wait for browser to calculate layout before measuring
  setTimeout(() => {
    const firstSlide = reelTrack.querySelector('.reel-slide');
    if (!firstSlide) return;

    const slideWidth = firstSlide.offsetWidth;
    const singleSetWidth = slideWidth * sources.length;
    
    // Use the actual track width (excluding scrollbars) to find how many copies to make
    const screenWidth = reelTrack.clientWidth || window.innerWidth;
    const copiesNeeded = Math.ceil((screenWidth * 2) / singleSetWidth) + 1;
    
    // 3. Duplicate the base set enough times to create a seamless loop
    const baseHTML = reelTrack.innerHTML;
    for (let i = 1; i < copiesNeeded; i++) {
      reelTrack.innerHTML += baseHTML;
    }

    // 4. Force layout update before animating
    void reelTrack.offsetWidth;

    // 5. Start the animation
    startReelAnimation(singleSetWidth);
  }, 50);
}

function startReelAnimation(distance) {
  if (reelAnimation) reelAnimation.cancel();

  // Animate exactly the width of one full set of images
  reelAnimation = reelTrack.animate(
    [
      { transform: 'translateX(0)' },
      { transform: `translateX(-${distance}px)` }
    ],
    {
      duration: distance * 15, 
      iterations: Infinity,
      easing: 'linear'
    }
  );

  // Pause the animation when the user hovers over the reel
  reelTrack.onmouseenter = () => reelAnimation.pause();
  reelTrack.onmouseleave = () => reelAnimation.play();
}

function closeReel() {
  reelBox.classList.remove('active');
  document.documentElement.removeAttribute('data-locked');
  
  if (reelAnimation) {
    reelAnimation.cancel();
    reelAnimation = null;
  }
  
  setTimeout(() => { reelTrack.innerHTML = ''; }, 300);
}

// Close interactions
reelClose.addEventListener('click', closeReel);
reelBox.addEventListener('click', (e) => {
  if (e.target === reelBox || e.target.classList.contains('reel-backdrop')) {
    closeReel();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && reelBox.classList.contains('active')) closeReel();
});

/* ==================================================================
   Image Fallback
   ================================================================== */
function handleImgError(imgEl) {
  const fileName = imgEl.getAttribute('src').split('/').pop();
  const fallbackDiv = document.createElement('div');
  fallbackDiv.className = 'img-fallback';
  fallbackDiv.innerHTML = `<span>${fileName}</span>`;
  fallbackDiv.style.width = '100%';
  fallbackDiv.style.height = '100%';
  fallbackDiv.style.display = 'flex';
  fallbackDiv.style.alignItems = 'center';
  fallbackDiv.style.justifyContent = 'center';
  fallbackDiv.style.background = 'rgba(255,255,255,0.05)';
  fallbackDiv.style.color = 'rgba(255,255,255,0.5)';
  imgEl.parentNode.replaceChild(fallbackDiv, imgEl);
}
window.handleImgError = handleImgError;

/* ==================================================================
   Boot
   ================================================================== */
window.addEventListener('DOMContentLoaded', runIntro);