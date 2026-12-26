import { letter } from './thu.js';

const $ = (id) => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const roomPattern = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const page = new URL(location.href);
const savedRoom = readPreference('christmas-room');
const receivedRoom = page.searchParams.get('cung-nhau');
const room = [receivedRoom, savedRoom].find((value) => value && roomPattern.test(value)) || uuid();
writePreference('christmas-room', room);
page.searchParams.set('cung-nhau', room);
history.replaceState(null, '', page);

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Private browsing can restrict storage. */ }
}

let requests = Promise.resolve();
function api(action = '', payload) {
  const request = requests.then(async () => {
    const options = payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {};
    const response = await fetch(`/api/rooms/${room}${action}`, { ...options, cache: 'no-store' });
    if (!response.ok) throw new Error(`Storage returned ${response.status}`);
    return response.json();
  });
  requests = request.catch(() => {});
  return request;
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
let hasState = false;
let loading = false;

function showState({ best, wishes }) {
  hasState = true;
  $('best').textContent = best;
  const entries = wishes.map(({ name, message, createdAt }) => {
    const item = document.createElement('li');
    const author = document.createElement('strong');
    const wish = document.createElement('p');
    const time = document.createElement('time');
    author.textContent = name;
    wish.textContent = message;
    time.dateTime = createdAt;
    time.textContent = dateFormat.format(new Date(createdAt));
    item.append(author, wish, time);
    return item;
  });
  $('wish-list').replaceChildren(...entries);
  $('wish-empty').hidden = entries.length > 0;
  if (!entries.length) $('wish-empty').querySelector('p').textContent = 'Điều ước đầu tiên sẽ xuất hiện ở đây.';
}

async function refresh() {
  if (loading) return;
  loading = true;
  try {
    showState(await api());
  } catch {
    if (!hasState) $('wish-empty').querySelector('p').textContent = 'Chưa tải được sổ điều ước. Trang sẽ tự thử lại.';
  } finally {
    loading = false;
  }
}

refresh();
function refreshWhenVisible() {
  if (!document.hidden) refresh();
}
window.setInterval(refreshWhenVisible, 30000);
document.addEventListener('visibilitychange', refreshWhenVisible);

const wishForm = $('wish-form');
const wishMessage = $('wish-message');
let pendingWish;
wishMessage.addEventListener('input', () => { $('char-count').textContent = `${wishMessage.value.length}/280`; });

wishForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(wishForm);
  const name = data.get('name').trim();
  const message = data.get('message').trim();
  const submit = $('submit-wish');
  const status = $('wish-status');
  if (!name || !message) {
    status.textContent = 'Viết tên và một lời nhắn trước khi gửi nhé.';
    return;
  }
  if (submit.disabled) return;
  if (pendingWish?.name !== name || pendingWish?.message !== message) pendingWish = { id: uuid(), name, message };
  submit.disabled = true;
  status.textContent = 'Đang cất lời nhắn…';
  try {
    showState(await api('/wish', pendingWish));
    if (wishMessage.value.trim() === message) {
      wishMessage.value = '';
      $('char-count').textContent = '0/280';
    }
    pendingWish = undefined;
    status.textContent = 'Đã lưu lời nhắn của bạn.';
  } catch {
    status.textContent = 'Chưa lưu được. Nhấn gửi lần nữa để thử lại nhé.';
  } finally {
    submit.disabled = false;
  }
});

$('letter-title').textContent = letter.title;
for (const text of letter.paragraphs) {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  $('letter-body').append(paragraph);
}
$('letter-signature').textContent = letter.signature;
$('open-letter').addEventListener('click', () => $('letter').showModal());

for (const button of document.querySelectorAll('[data-share]')) {
  button.addEventListener('click', async () => {
    const link = new URL(location.href);
    link.hash = '';
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url: link.href });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    $('share-link').value = link.href;
    $('share-status').textContent = '';
    $('share-dialog').showModal();
  });
}

$('copy-link').addEventListener('click', async () => {
  const input = $('share-link');
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(input.value);
    else {
      input.focus();
      input.select();
      if (!document.execCommand('copy')) throw new Error('Copy unavailable');
    }
    $('share-status').textContent = 'Đã sao chép liên kết.';
  } catch {
    input.focus();
    input.select();
    $('share-status').textContent = 'Chọn Sao chép trên thiết bị để gửi liên kết.';
  }
});

const arena = $('arena');
const targets = $('targets');
const start = $('start-game');
const retry = $('retry-score');
const duration = 25000;
const tokens = new Map();
const unsavedRounds = new Map();
let round;
let gameClock;
let saving = false;

arena.tabIndex = -1;
arena.addEventListener('keydown', (event) => {
  if (event.target !== arena || event.code !== 'Space' || !round) return;
  event.preventDefault();
  if (!event.repeat) tokens.keys().next().value?.click();
});

start.addEventListener('click', () => {
  if (round) return;
  const startedAt = performance.now();
  round = { id: uuid(), startedAt, nextAt: startedAt, lastSecond: 25, score: 0, spawned: 0 };
  $('score').textContent = '0';
  $('timer').textContent = '25';
  $('game-overlay').hidden = true;
  arena.focus({ preventScroll: true });
  tick();
  gameClock = setInterval(tick, 80);
});

function spawn(now) {
  const token = document.createElement('button');
  const star = ++round.spawned % 5 === 0;
  const points = star ? 3 : 1;
  let x;
  let y;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    x = 6 + Math.random() * (arena.clientWidth - 70);
    y = 6 + Math.random() * (arena.clientHeight - 70);
    if (![...tokens.values()].some((current) => Math.hypot(x - current.x, y - current.y) < 61)) break;
  }
  token.type = 'button';
  token.className = star ? 'token star' : 'token';
  token.setAttribute('aria-label', star ? 'Sao vàng, 3 điểm' : 'Trái tim, 1 điểm');
  token.textContent = star ? '✦' : '♥';
  token.style.left = `${x}px`;
  token.style.top = `${y}px`;
  token.addEventListener('click', () => {
    if (!round || performance.now() - round.startedAt >= duration || !tokens.has(token)) return;
    round.score += points;
    $('score').textContent = round.score;
    removeToken(token);
    sparkle(arena, x + 28, y + 28, star ? '#ffdb8a' : '#ff9ea4');
  });
  tokens.set(token, { x, y, expires: now + 1750 });
  targets.append(token);
}

function removeToken(token) {
  if (document.activeElement === token) arena.focus({ preventScroll: true });
  tokens.delete(token);
  token.remove();
}

function tick() {
  const now = performance.now();
  const remaining = Math.max(0, Math.ceil((round.startedAt + duration - now) / 1000));
  if (remaining !== round.lastSecond) {
    $('timer').textContent = remaining;
    round.lastSecond = remaining;
  }
  if (!remaining) {
    finish();
    return;
  }
  for (const [token, { expires }] of tokens) if (expires <= now) removeToken(token);
  if (now >= round.nextAt) {
    spawn(now);
    round.nextAt = now + 575;
  }
}

function finish() {
  clearInterval(gameClock);
  for (const token of tokens.keys()) removeToken(token);
  const { id, score } = round;
  round = undefined;
  $('round-title').textContent = score > 0 ? `Em bắt được ${score} điểm!` : 'Hết giờ rồi!';
  $('round-detail').textContent = 'Thử thêm một lượt cùng nhau nhé.';
  start.firstChild.textContent = 'Chơi lại ';
  $('game-overlay').hidden = false;
  if (document.activeElement === arena) start.focus({ preventScroll: true });
  unsavedRounds.set(id, score);
  saveScores();
}

async function saveScores() {
  if (saving || !unsavedRounds.size) return;
  saving = true;
  retry.hidden = true;
  $('game-status').textContent = 'Đang lưu điểm…';
  try {
    for (const [id, score] of unsavedRounds) {
      showState(await api('/round', { id, score }));
      unsavedRounds.delete(id);
    }
    $('game-status').textContent = 'Đã lưu điểm vào kỷ lục của hai đứa.';
  } catch {
    $('game-status').textContent = 'Chưa lưu được điểm. Thử lưu lại nhé.';
    retry.hidden = false;
  } finally {
    saving = false;
  }
}

retry.addEventListener('click', saveScores);

function sparkle(parent, x, y, color) {
  if (motion.matches) return;
  const burst = document.createElement('span');
  burst.className = 'burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;
  burst.style.setProperty('--spark-color', color);
  for (let index = 0; index < 7; index += 1) {
    const piece = document.createElement('span');
    const angle = index * Math.PI * 2 / 7;
    const distance = 18 + Math.random() * 26;
    piece.textContent = index % 2 === 0 ? '✦' : '·';
    piece.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    burst.append(piece);
  }
  parent.append(burst);
  setTimeout(() => burst.remove(), 700);
}

const hero = document.querySelector('.hero');
hero.addEventListener('pointerdown', (event) => {
  if (event.target.closest('a, button')) return;
  const rect = hero.getBoundingClientRect();
  sparkle(hero, event.clientX - rect.left, event.clientY - rect.top, '#f8d499');
});

const canvas = $('snow');
const context = canvas.getContext('2d');
const snowToggle = $('snow-toggle');
let snowOn = readPreference('christmas-snow') !== 'off';
let heroVisible = true;
let width;
let height;
let frame;
let flakes = [];
let lastTime = 0;

function sizeSnow() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 1.75);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  flakes = Array.from({ length: width < 650 ? 28 : 52 }, () => ({
    x: Math.random() * width, y: Math.random() * height, radius: .7 + Math.random() * 2,
    speed: 12 + Math.random() * 28, phase: Math.random() * 6.28, opacity: .26 + Math.random() * .46,
  }));
}

function drawSnow(now) {
  const delta = lastTime ? Math.min((now - lastTime) / 1000, .04) : 0;
  lastTime = now;
  context.clearRect(0, 0, width, height);
  for (const flake of flakes) {
    flake.y = (flake.y + delta * flake.speed) % (height + 6);
    flake.x = (flake.x + Math.sin(now / 1600 + flake.phase) * delta * 17 + width) % width;
    context.beginPath();
    context.fillStyle = `rgba(255, 236, 201, ${flake.opacity})`;
    context.arc(flake.x, flake.y - 3, flake.radius, 0, Math.PI * 2);
    context.fill();
  }
  frame = requestAnimationFrame(drawSnow);
}

function updateSnow() {
  const enabled = snowOn && !motion.matches;
  snowToggle.setAttribute('aria-pressed', String(enabled));
  snowToggle.disabled = motion.matches;
  if (enabled && heroVisible && !document.hidden) {
    if (!frame) frame = requestAnimationFrame(drawSnow);
  } else {
    cancelAnimationFrame(frame);
    frame = undefined;
    lastTime = 0;
    context.clearRect(0, 0, width, height);
  }
}

if (context) {
  sizeSnow();
  updateSnow();
  new ResizeObserver(sizeSnow).observe(canvas);
  new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; updateSnow(); }).observe(hero);
  document.addEventListener('visibilitychange', updateSnow);
  motion.addEventListener('change', updateSnow);
  snowToggle.addEventListener('click', () => {
    snowOn = !snowOn;
    writePreference('christmas-snow', snowOn ? 'on' : 'off');
    updateSnow();
  });
} else {
  snowToggle.hidden = true;
}
