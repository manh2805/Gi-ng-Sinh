const motion = matchMedia('(prefers-reduced-motion: reduce)');

export function sparkle(parent, x, y, color) {
  if (motion.matches) return;

  const burst = document.createElement('span');
  burst.className = 'burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;
  burst.style.setProperty('--spark-color', color);

  const rotation = Math.random() * Math.PI;
  for (let index = 0; index < 8; index += 1) {
    const piece = document.createElement('span');
    const angle = rotation + index * Math.PI / 4;
    const distance = 21 + Math.random() * 31;
    piece.textContent = index % 3 === 0 ? '✦' : '·';
    piece.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    burst.append(piece);
  }
  parent.append(burst);
  setTimeout(() => burst.remove(), 750);
}

function setupPointer() {
  const layer = document.getElementById('pointer-effects');
  const star = document.getElementById('cursor-star');
  let frame;
  let position;
  let lastTrail;

  function paint(now) {
    frame = undefined;
    const { x, y } = position;
    star.style.transform = `translate3d(${x + 9}px, ${y + 9}px, 0)`;
    star.hidden = false;
    if (lastTrail && (now - lastTrail.time < 44 || Math.hypot(x - lastTrail.x, y - lastTrail.y) < 11)) return;
    lastTrail = { x, y, time: now };

    const fleck = document.createElement('i');
    fleck.className = 'cursor-fleck';
    fleck.style.left = `${x + 7}px`;
    fleck.style.top = `${y + 7}px`;
    fleck.style.setProperty('--drift', `${(Math.random() - .5) * 21}px`);
    fleck.textContent = Math.random() < .35 ? '✦' : '·';
    layer.append(fleck);
    setTimeout(() => fleck.remove(), 590);
  }

  function hide() {
    cancelAnimationFrame(frame);
    frame = undefined;
    lastTrail = undefined;
    star.hidden = true;
  }

  document.addEventListener('pointermove', (event) => {
    if (motion.matches || event.pointerType !== 'mouse' || event.target.closest('dialog')) return;
    position = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(paint);
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    if (motion.matches || event.button !== 0 || event.target.closest('.token')) return;
    const paper = event.target.closest('.letter-paper');
    if (paper) {
      const { left, top } = paper.getBoundingClientRect();
      sparkle(paper, event.clientX - left, event.clientY - top, '#a65638');
    } else if (!event.target.closest('dialog')) {
      const color = event.target.closest('.hero, .game') ? '#ffdc8d' : '#eecda2';
      sparkle(layer, event.clientX, event.clientY, color);
    }
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('blur', hide);
  motion.addEventListener('change', hide);
}

// Positions of the star and fairy lights in the original 1536 × 1024 photograph.
const treeLights = [
  [1069, 62, 29], [1068, 154, 7], [1100, 203, 8], [1038, 233, 8], [1128, 282, 6],
  [1009, 311, 9], [1057, 352, 6], [1160, 360, 7], [1004, 407, 9], [1100, 434, 8],
  [971, 458, 7], [1162, 486, 11], [1215, 526, 8], [1102, 532, 8], [928, 551, 9],
  [978, 584, 7], [1184, 618, 10], [843, 652, 8], [1019, 659, 11], [1234, 674, 8],
  [872, 710, 10], [962, 731, 8], [1072, 756, 11], [1168, 758, 8], [1282, 782, 10],
  [896, 819, 7], [965, 842, 10], [1131, 847, 8], [1224, 872, 8], [1040, 894, 7],
];

function makeGlow() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const glow = sprite.getContext('2d');
  const halo = glow.createRadialGradient(32, 32, 0, 32, 32, 32);
  halo.addColorStop(0, '#fff9db');
  halo.addColorStop(.12, '#ffe6a9dc');
  halo.addColorStop(.34, '#ffc55e78');
  halo.addColorStop(1, '#ffbd5700');
  glow.fillStyle = halo;
  glow.fillRect(0, 0, 64, 64);
  return sprite;
}

function setupSnow() {
  const hero = document.querySelector('.hero');
  const image = hero.querySelector('img');
  const canvas = document.getElementById('snow');
  const context = canvas.getContext('2d');
  const toggle = document.getElementById('snow-toggle');
  if (!context) {
    toggle.hidden = true;
    return;
  }

  const glow = makeGlow();
  let enabled = true;
  try { enabled = localStorage.getItem('christmas-snow') !== 'off'; } catch { /* Storage is optional. */ }
  let inView = true;
  let width = 0;
  let height = 0;
  let flakes = [];
  let lights = [];
  let frame;
  let time = 0;
  let previous = 0;

  function sizeScene() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    flakes = Array.from({ length: width < 650 ? 44 : 78 }, () => ({
      x: Math.random() * width, y: Math.random() * height, depth: Math.random(), phase: Math.random() * 6.28,
    }));

    if (!image.naturalWidth) return;
    const rect = image.getBoundingClientRect();
    const scene = canvas.getBoundingClientRect();
    const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    const [alignX, alignY] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const left = rect.left - scene.left + (rect.width - imageWidth) * alignX / 100;
    const top = rect.top - scene.top + (rect.height - imageHeight) * alignY / 100;
    const cropped = image.currentSrc.endsWith('-mobile.webp');

    lights = treeLights.map(([x, y, radius], index) => ({
      x: left + (cropped ? (x - 600) / 760 : x / 1536) * imageWidth,
      y: top + y / 1024 * imageHeight,
      radius: radius * imageHeight / 630,
      phase: index * 2.17,
    }));
  }

  function drawLights() {
    lights.forEach(({ x, y, radius, phase }, index) => {
      const pulse = .5 + .5 * Math.sin(time * (1.8 + index % 4 * .4) + phase);
      const flare = radius * (.85 + .75 * pulse);
      context.globalAlpha = (index === 0 ? .45 : .16) + .58 * pulse ** 3;
      context.drawImage(glow, x - flare, y - flare, flare * 2, flare * 2);
      if (index !== 0 && pulse < .93) return;

      context.beginPath();
      context.moveTo(x - flare * .54, y);
      context.lineTo(x + flare * .54, y);
      context.moveTo(x, y - flare * .8);
      context.lineTo(x, y + flare * .8);
      context.strokeStyle = '#ffebbb';
      context.lineWidth = index === 0 ? 1.4 : .8;
      context.stroke();
    });
    context.globalAlpha = 1;
  }

  function drawShootingStar() {
    const flight = (time + 5) % 10 / 1.12;
    if (flight >= 1) return;
    const x = width * (.94 - .35 * flight);
    const y = height * (.06 + .17 * flight);
    const trail = Math.min(100, width * .18);
    const tail = context.createLinearGradient(x + trail, y - trail * .55, x, y);
    tail.addColorStop(0, '#ffd98f00');
    tail.addColorStop(1, '#fff0bd');
    context.globalAlpha = Math.sin(flight * Math.PI) * .75;
    context.beginPath();
    context.moveTo(x + trail, y - trail * .55);
    context.lineTo(x, y);
    context.strokeStyle = tail;
    context.lineWidth = 1.6;
    context.stroke();
    context.drawImage(glow, x - 8, y - 8, 16, 16);
    context.globalAlpha = 1;
  }

  function draw(now) {
    const delta = previous ? Math.min((now - previous) / 1000, .04) : 0;
    previous = now;
    time += delta;
    context.clearRect(0, 0, width, height);
    drawLights();
    drawShootingStar();

    for (const flake of flakes) {
      const { depth, phase } = flake;
      const radius = .55 + depth * 2.4;
      flake.y = (flake.y + delta * (10 + 45 * depth)) % (height + 8);
      flake.x = (flake.x + Math.sin(time * .8 + phase) * delta * (9 + depth * 16) + width) % width;
      context.globalAlpha = .18 + depth * .56;
      if (depth > .75) {
        const size = radius * 5.5;
        context.drawImage(glow, flake.x - size / 2, flake.y - size / 2 - 4, size, size);
      } else {
        context.beginPath();
        context.fillStyle = '#fff1d7';
        context.arc(flake.x, flake.y - 4, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }

  function update() {
    const playing = enabled && !motion.matches;
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.disabled = motion.matches;
    if (playing && inView && !document.hidden) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = undefined;
      previous = 0;
      context.clearRect(0, 0, width, height);
    }
  }

  sizeScene();
  update();
  image.addEventListener('load', sizeScene);
  new ResizeObserver(sizeScene).observe(canvas);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }).observe(hero);
  document.addEventListener('visibilitychange', update);
  motion.addEventListener('change', update);
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem('christmas-snow', enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
    update();
  });
}

setupPointer();
setupSnow();
