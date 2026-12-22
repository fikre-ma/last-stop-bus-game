'use strict';
// Last Stop: a pseudo-3D bus driving game on a plain 2D canvas.
//
// HOW TO READ THIS FILE
//   1. Settings      numbers and lists you can safely change
//   2. Sprites       small pictures drawn once, then stamped many times
//   3. Game state    S holds everything that changes while you play
//   4. step()        moves the world forward a tiny bit (the rules)
//   5. render()      paints one picture of the world
//   6. frame()       the game loop at the bottom: step, render, repeat
//
// EASY THINGS TO TRY: change MAX (top speed), STOPS (stop names), CARS (car
// colours) or '#c8321f' in drawBus (bus colour). Save, then refresh the page.

// ---------- World constants (400 units is about 1 metre) ----------
const SEG = 200, ROAD = 2000, DRAW = 260;      // segment length, half road width, segments drawn
const CAM_H = 1600, BUS_D = 2600;              // camera height, distance from camera to bus
const MAX = 9000, ACCEL = 1900, BRAKE = 5200;  // 9000 units/s is 80 km/h
const LANES = [-0.66, 0, 0.66], CAPACITY = 20, ZONE = 40, EDGE = 0.8;

const STOPS = [
  ['Market Street', 'city'], ['City Hall', 'city'], ['Elm Park', 'park'], ['Lakeside', 'park'],
  ['Central Station', 'city'], ['Museum Row', 'city'], ['Botanic Garden', 'park'], ['Old Mill', 'park'],
  ['Harbour Road', 'city'], ['University', 'city'], ['Stadium', 'city'], ['Hilltop Woods', 'park']];
const NAMES = ['Maya', 'Leo', 'Abel', 'Sofia', 'Kofi', 'Hana', 'Omar', 'Lucia', 'Sam', 'Ines', 'Yusuf', 'Priya',
  'Noah', 'Selam', 'Mei', 'Diego', 'Ruth', 'Ivan', 'Zara', 'Ben'];
const SHIRTS = ['#e4572e', '#2e86ab', '#f2b134', '#5b8e4a', '#8d5a97', '#e8e4da', '#d1495b'];
const SKINS = ['#5a3825', '#8d5a3b', '#c58c61', '#ecc19c'];
const CARS = ['#d9d9de', '#2b4c7e', '#a63d40', '#40434e', '#4f8a6b', '#e0a030'];

const $ = id => document.getElementById(id);
const cv = $('view'), g = cv.getContext('2d');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => (1 - Math.cos(Math.PI * t)) / 2;

let W, H, K, HORIZON;
function resize() {
  const d = Math.min(devicePixelRatio || 1, 1.5);
  W = innerWidth || 1280; H = innerHeight || 720;
  cv.width = W * d; cv.height = H * d;
  g.setTransform(d, 0, 0, d, 0, 0);
  K = Math.min(H * 0.9, W * 0.8);
  // On an upright phone, lift the scene so the touch buttons do not cover the bus.
  const lift = H > W && matchMedia('(pointer:coarse)').matches ? 100 : 0;
  HORIZON = H * 0.95 - lift - CAM_H / BUS_D * K;
}
addEventListener('resize', resize);
resize();

// ---------- Pre-drawn sprites ----------
function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function box(c, x, y, w, h, r, fill) {
  c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
const buildings = ['#b5654a', '#8a94a6', '#d0b28a', '#6d7f8f', '#a9776b', '#c9c3b6'].map((col, k) =>
  sprite(200, 260 + (k * 67) % 200, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0002'; c.fillRect(w * 0.86, 0, w * 0.14, h);
    c.fillStyle = '#fff4'; c.fillRect(0, 0, w, 7);
    for (let y = 22; y < h - 62; y += 34) for (let x = 14; x < w - 30; x += 31) {
      c.fillStyle = Math.random() < 0.3 ? '#ffe39a' : '#33465c';
      c.fillRect(x, y, 18, 22);
    }
    c.fillStyle = '#26313f'; c.fillRect(12, h - 42, w - 24, 42);
    c.fillStyle = SHIRTS[k]; c.fillRect(6, h - 54, w - 12, 15);
  }));
const trees = ['#4d7f45', '#5f9450', '#3e6e4c'].map(col => sprite(120, 170, (c, w, h) => {
  c.fillStyle = '#6b4a34'; c.fillRect(54, 100, 12, 70);
  c.fillStyle = col;
  for (const [x, y, r] of [[60, 48, 44], [32, 76, 30], [88, 76, 30], [60, 84, 34]]) {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.fillStyle = '#ffffff22'; c.beginPath(); c.arc(48, 38, 24, 0, 7); c.fill();
}));
const lampL = sprite(80, 240, c => {
  c.fillStyle = '#4a5160'; c.fillRect(8, 10, 7, 230); c.fillRect(8, 10, 60, 6);
  c.fillStyle = '#fff1b8'; c.fillRect(44, 15, 26, 7);
});
const lampR = sprite(80, 240, c => { c.translate(80, 0); c.scale(-1, 1); c.drawImage(lampL, 0, 0); });
const shelter = sprite(260, 170, (c, w, h) => {
  c.fillStyle = '#bfe0ea99'; c.fillRect(14, 22, w - 28, 124);
  c.fillStyle = '#2d3440'; c.fillRect(10, 20, 8, 150); c.fillRect(w - 18, 20, 8, 150);
  box(c, 0, 6, w, 18, 5, '#c8321f');
  c.fillStyle = '#7a5b42'; c.fillRect(40, 112, w - 80, 9);
});
const stopSign = sprite(80, 220, c => {
  c.fillStyle = '#4a5160'; c.fillRect(36, 40, 8, 180);
  box(c, 2, 2, 76, 76, 10, '#ffb52e');
  box(c, 20, 18, 40, 38, 5, '#16181d');
  c.fillStyle = '#ffb52e'; c.fillRect(25, 24, 30, 14);
  c.fillStyle = '#16181d'; c.fillRect(24, 56, 8, 8); c.fillRect(48, 56, 8, 8);
});
const carImgs = CARS.map(col => sprite(200, 150, c => {
  c.fillStyle = '#0005'; c.beginPath(); c.ellipse(100, 140, 98, 10, 0, 0, 7); c.fill();
  box(c, 18, 112, 34, 34, 6, '#17191f'); box(c, 148, 112, 34, 34, 6, '#17191f');
  c.fillStyle = col; c.beginPath(); c.moveTo(42, 60); c.lineTo(58, 10); c.lineTo(142, 10); c.lineTo(158, 60); c.fill();
  c.fillStyle = '#22303f'; c.beginPath(); c.moveTo(54, 56); c.lineTo(66, 18); c.lineTo(134, 18); c.lineTo(146, 56); c.fill();
  box(c, 10, 54, 180, 74, 14, col);
  c.fillStyle = '#0002'; c.fillRect(12, 100, 176, 22);
  box(c, 18, 68, 36, 17, 5, '#e2261c'); box(c, 146, 68, 36, 17, 5, '#e2261c');
  box(c, 76, 90, 48, 19, 3, '#f4f1e4');
}));
const personCache = {};
function personImg(p) {
  const key = p.shirt + p.skin;
  return personCache[key] = personCache[key] || sprite(60, 150, c => {
    c.fillStyle = '#2b3040'; c.fillRect(17, 88, 11, 56); c.fillRect(32, 88, 11, 56);
    box(c, 12, 38, 36, 56, 10, p.shirt);
    box(c, 4, 42, 10, 44, 5, p.shirt); box(c, 46, 42, 10, 44, 5, p.shirt);
    c.fillStyle = p.skin; c.beginPath(); c.arc(30, 20, 15, 0, 7); c.fill();
    c.fillStyle = '#231a17'; c.beginPath(); c.arc(30, 16, 15, Math.PI, 0); c.fill();
  });
}
const skyline = sprite(1200, 160, (c, w, h) => {
  c.fillStyle = '#5d6f8c';
  for (let x = 0; x < w; x += 40) { const b = 30 + Math.abs(Math.sin(x * 12.9)) * 105; c.fillRect(x, h - b, 38, b); }
});

// ---------- Time of day: [sky top, sky bottom, grass, light multiply colour] ----------
const DAY = [
  [[88, 160, 214], [253, 226, 186], [126, 160, 92], [255, 248, 236]],
  [[58, 142, 214], [196, 228, 240], [122, 168, 88], [255, 255, 255]],
  [[92, 74, 134], [255, 158, 96], [122, 136, 80], [255, 214, 186]],
  [[14, 20, 48], [52, 62, 108], [84, 112, 88], [100, 112, 172]]];
function dayMix(t) {
  const i = Math.floor(t) % 4, f = ease(t % 1), a = DAY[i], b = DAY[(i + 1) % 4];
  return a.map((c, k) => c.map((v, j) => Math.round(v + (b[k][j] - v) * f)));
}
const nightAmount = t => { const m = t % 4; return clamp(1 - Math.abs(m - 3), 0, 1); };
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// ---------- Game state ----------
// S.z = how far along the road, S.x = left/right (-1 left kerb, 1 right kerb), S.v = speed.
// S.cash = money, S.cond = bus health, S.time = seconds left, S.riders = people on board.
const keys = { left: false, right: false, up: false, down: false };
let S, mode = 'menu';   // menu, play, pause, over
let best = 0;
try { best = +localStorage.getItem('laststop-best') || 0; } catch (e) { /* storage may be blocked */ }

function newGame() {
  S = { z: 0, x: 0.66, v: 0, steer: 0, cash: 0, cond: 100, time: 40, riders: [], done: 0, served: 0, stopNo: 0,
    segs: [], endY: 0, stops: [], nextStop: 330, cars: [], doors: null, safe: 0, shake: 0, day: 0, sky: 0,
    spawn: 0, legFrom: 0, t: 0, scrape: 0 };
  planStop();
  extend(DRAW + 20);
  for (let i = 0; i < 6; i++) addCar(rnd(60, 240));
}
const busZ = () => S.z + BUS_D;
const target = () => S.stops.find(s => !s.done);

function newRider(stopId) {
  return { name: pick(NAMES), shirt: pick(SHIRTS), skin: pick(SKINS), dest: stopId + 1 + Math.floor(rnd(0, 3)) };
}
function planStop() {
  const id = S.stopNo++, [name, theme] = STOPS[id % STOPS.length];
  const start = S.nextStop + 30, waiting = [];
  const n = Math.floor(rnd(2, 5 + Math.min(3, id / 3)));
  for (let i = 0; i < n; i++) waiting.push(newRider(id));
  S.stops.push({ id, name, theme, start, end: start + ZONE, waiting, done: false });
}

// ---------- Endless road ----------
function extend(to) {
  while (S.segs.length < to) {
    const room = S.nextStop - S.segs.length;
    if (room <= 0) {                               // the straight stretch holding a bus bay
      const s = S.stops[S.stops.length - 1];
      section(100, 0, 0, s.theme);
      S.nextStop = S.segs.length + Math.floor(rnd(420, 560) + Math.min(260, s.id * 25));
      planStop();
    } else {
      const theme = S.stops[S.stops.length - 1].theme;
      const len = room < 130 ? room : Math.min(room, Math.floor(rnd(90, 190)));
      const curvy = len > 60 && Math.random() < 0.7;
      section(len, curvy ? rnd(0.7, 2.3) * pick([-1, 1]) : 0, len > 80 ? rnd(-1, 1) * len * 18 : 0, theme);
    }
  }
}
function section(len, curve, rise, theme) {
  const y0 = S.endY, y1 = clamp(y0 + rise, -4000, 4000);
  for (let i = 0; i < len; i++) {
    const n = S.segs.length, t = i / len;
    const seg = { y: y0 + (y1 - y0) * ease(t), curve: curve * Math.sin(Math.PI * t), props: [] };
    const stop = S.stops.find(s => n >= s.start - 6 && n <= s.end + 6);
    if (theme === 'city') {
      if (n % 13 === 0) for (const side of [-1, 1]) {
        const img = pick(buildings), w = rnd(2300, 3000);
        seg.props.push({ img, x: side * rnd(2.45, 2.8), w });
      }
    } else if (n % 5 === 0) for (const side of [-1, 1])
      if (Math.random() < 0.75) seg.props.push({ img: pick(trees), x: side * rnd(1.9, 5.5), w: rnd(1100, 1900) });
    if (n % 32 === 0 && !stop) seg.props.push({ img: lampL, x: -1.22, w: 800, lamp: 1 }, { img: lampR, x: 1.22, w: 800, lamp: -1 });
    if (stop && n === stop.start) seg.props.push({ img: stopSign, x: 1.16, w: 420 });
    if (stop && n === stop.start + 24) seg.props.push({ img: shelter, x: 1.62, w: 1500 });
    S.segs.push(seg);
  }
  S.endY = y1;
}
function roadY(z) {
  const i = Math.floor(z / SEG), a = S.segs[i], b = S.segs[i + 1];
  return a && b ? a.y + (b.y - a.y) * (z / SEG - i) : 0;
}

// ---------- Traffic ----------
function addCar(ahead, behind) {
  const lane = behind ? pick([0, 1]) : Math.floor(Math.random() * 3);
  const z = busZ() + ahead * SEG;
  if (S.cars.some(c => c.lane === lane && Math.abs(c.z - z) < 4500)) return;
  const speed = MAX * (behind ? rnd(0.5, 0.65) : rnd(0.28, 0.52));
  S.cars.push({ z, lane, x: LANES[lane], cruise: speed, v: speed, img: pick(carImgs) });
}
function moveTraffic(dt) {
  const bz = busZ();
  for (const c of S.cars) {
    let want = c.cruise;
    for (const o of S.cars)
      if (o !== c && o.lane === c.lane && o.z > c.z && o.z - c.z < 3000) want = Math.min(want, o.v * 0.95);
    if (bz > c.z && bz - c.z < 4200 && Math.abs(S.x - c.x) < 0.55) want = Math.min(want, bz - c.z < 2600 ? 0 : S.v);
    c.v += clamp(want - c.v, -7000 * dt, 1800 * dt);
    c.z += c.v * dt;
  }
  S.cars = S.cars.filter(c => c.z > bz - 9000 && c.z < bz + (DRAW - 5) * SEG);
  S.spawn -= dt;
  if (S.spawn <= 0 && S.cars.length < Math.min(15, 7 + S.done * 0.6)) {
    S.spawn = 0.5;
    if (S.v < MAX * 0.3) addCar(-40, true); else addCar(rnd(200, 245));
  }
}

// ---------- One step of the simulation ----------
// dt is the time since the last step in seconds (about 0.016). Multiplying by dt
// makes the bus move at the same speed on slow and fast computers.
function step(dt) {
  S.t += dt;
  S.safe -= dt; S.scrape -= dt;
  S.shake = Math.max(0, S.shake - dt * 2.5);
  S.day += clamp(S.done / 3 - S.day, 0, dt * 0.08);
  moveTraffic(dt);
  if (S.doors) return board(dt);

  const pct = S.v / MAX, seg = S.segs[Math.floor(busZ() / SEG)];
  if (keys.down) S.v -= BRAKE * dt;
  else if (keys.up) S.v += ACCEL * (1.15 - pct * 0.75) * dt;
  else S.v -= 900 * dt;
  S.v = clamp(S.v, 0, MAX);
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  S.steer += (dir - S.steer) * Math.min(1, dt * 9);
  S.x += S.steer * 1.25 * Math.sqrt(pct) * dt - seg.curve * pct * pct * 0.16 * dt;
  S.sky += seg.curve * pct * dt * 30;
  if (Math.abs(S.x) > EDGE) {                      // rubbing along the kerb
    S.x = clamp(S.x, -EDGE, EDGE);
    if (S.v > MAX * 0.45) {
      S.v -= 3600 * dt; S.shake = Math.max(S.shake, 0.25);
      if (S.scrape <= 0) { S.scrape = 0.3; noise(0.12, 0.12, 900); }
    }
  }
  S.z += S.v * dt;
  hitCars();
  extend(Math.floor(S.z / SEG) + DRAW + 20);
  const old = Math.floor(S.z / SEG) - 60;
  for (let i = old; i > old - 90 && i >= 0 && S.segs[i]; i--) S.segs[i] = undefined;

  checkStop();
  S.time -= dt;
  if (S.time <= 0) { S.time = 0; gameOver('Out of time', 'Your riders gave up and walked.'); }
}
// Crash check: is a car close in front AND overlapping us sideways?
function hitCars() {
  const bz = busZ();
  for (const c of S.cars) {
    const dz = c.z - bz;
    if (dz < -1500 || dz > 1100 || Math.abs(c.x - S.x) > 0.43 || S.v <= c.v) continue;
    const hard = (S.v - c.v) / MAX;
    S.v = Math.max(0, c.v * 0.6);
    c.v = Math.min(MAX * 0.8, c.v + MAX * 0.25);
    if (dz > -300) c.z = bz + 1150;
    if (S.safe > 0) continue;
    S.safe = 1; S.shake = 1;
    S.cond -= Math.round(4 + hard * 24);
    noise(0.35, 0.4, 500);
    toast('Crash! Your riders felt that', true);
    if (S.cond <= 0) { S.cond = 0; return gameOver('Bus broke down', 'Too many crashes. The tow truck is on its way.'); }
  }
}
// Did we miss the stop, or park inside the bay?
function checkStop() {
  const s = target(), at = busZ() / SEG;
  if (at > s.end + 8) {
    s.done = true; S.legFrom = at;
    S.cash = Math.max(0, S.cash - 5);
    toast(`Missed ${s.name}. $5 fine`, true);
    tone(170, 0.35, 'sawtooth', 0.08);
  } else if (S.v < 260 && at >= s.start - 2 && at <= s.end + 2) {
    if (S.x < 0.42) { if (S.t % 1 < 0.05) toast('Move right, into the yellow bay'); return; }
    S.v = 0; S.steer = 0;
    const off = Math.abs(at - (s.start + ZONE / 2)), perfect = off < 7;
    S.doors = { s, wait: 0.5, perfect, off: S.riders.filter(r => r.dest <= s.id), on: 0, left: 0, tip: 0 };
    noise(0.4, 0.07, 3000);
    if (perfect) toast('Perfect stop! +$5');
  }
}
// Doors are open: one rider at a time gets off, then new riders get on.
function board(dt) {
  const d = S.doors;
  if ((d.wait -= dt) > 0) return;
  d.wait = 0.32;
  if (d.off.length) {
    const r = d.off.pop();
    S.riders.splice(S.riders.indexOf(r), 1);
    const tip = S.cond > 70 ? 2 : 1;
    S.cash += tip; S.served++; d.left++;
    tone(520, 0.1);
  } else if (d.s.waiting.length && S.riders.length < CAPACITY) {
    const r = d.s.waiting.shift();
    S.riders.push(r); S.cash += 3; d.on++;
    toast(`${r.name} is riding to ${STOPS[r.dest % STOPS.length][0]}`);
    tone(780, 0.12);
  } else {
    d.s.done = true; S.done++; S.doors = null;
    if (d.perfect) { S.cash += 5; S.cond = Math.min(100, S.cond + 8); }
    const at = busZ() / SEG, next = target();
    S.legFrom = at;
    const add = Math.round((next.start - at) * SEG / MAX * 1.2 + Math.max(3, 8 - S.done * 0.35));
    S.time = Math.min(99, S.time + add);
    toast(`${d.on} on, ${d.left} off. +${add} seconds`);
    tone(660, 0.12); setTimeout(() => tone(880, 0.2), 120);
  }
}

// ---------- Drawing ----------
function quad(x1, y1, w1, x2, y2, w2, col) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(x1 - w1, y1); g.lineTo(x2 - w2, y2); g.lineTo(x2 + w2, y2); g.lineTo(x1 + w1, y1); g.fill();
}
function drawSky(pal, night) {
  const grd = g.createLinearGradient(0, 0, 0, HORIZON + 40);
  grd.addColorStop(0, rgb(pal[0])); grd.addColorStop(1, rgb(pal[1]));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  if (night > 0) {
    g.fillStyle = `rgba(255,255,255,${night * 0.8})`;
    for (let i = 0; i < 60; i++) g.fillRect((i * 397) % W, (i * 151) % (HORIZON * 0.8), 2, 2);
  }
  g.fillStyle = night > 0.5 ? '#f1efdf' : '#fff3c4';
  g.beginPath(); g.arc(W * 0.76, HORIZON * 0.55, H * 0.045, 0, 7); g.fill();
  const w = 1200, off = ((-S.sky % w) - w) % w;
  g.globalAlpha = 0.45;
  for (let x = off; x < W; x += w) g.drawImage(skyline, x, HORIZON - 120);
  g.globalAlpha = 1;
}
function render() {
  const pal = dayMix(S.day), night = nightAmount(S.day);
  g.save();
  if (S.shake > 0) g.translate(rnd(-9, 9) * S.shake, rnd(-7, 7) * S.shake);
  drawSky(pal, night);

  // THE 3D TRICK: k = K / z. Double the distance z and everything is drawn half as big.
  // Project every visible segment edge, bending the road by its accumulated curve.
  const base = Math.floor(S.z / SEG), bz = busZ(), busSeg = Math.floor(bz / SEG);
  const camY = roadY(bz) + CAM_H, camX = S.x * ROAD * 0.72;
  const P = [];
  let cx = 0, dx = 0;
  for (let n = 0; n <= DRAW; n++) {
    const i = base + n, seg = S.segs[i], z = i * SEG - S.z;
    if (i > busSeg) { cx += dx; dx += seg.curve; }
    const k = K / Math.max(z, 900);
    P.push({ z, k, x: W / 2 + (cx - camX) * k, y: Math.round(HORIZON + (camY - seg.y) * k), cx, near: z < 900 });
  }
  const buckets = {};
  for (const c of S.cars) (buckets[Math.floor(c.z / SEG)] ||= []).push(c);
  const stops = S.stops.filter(s => s.end > base && s.start < base + DRAW);
  const glows = [];

  // Painter's order: far to near, so hills hide what is behind them.
  for (let n = DRAW - 1; n >= 0; n--) {
    const a = P[n], b = P[n + 1], i = base + n;
    if (a.near) continue;
    const fade = Math.min(1, (DRAW - n) / 45);
    if (b.y < a.y) {
      const band = Math.floor(i / 4) % 2, h = a.y - b.y + 1;
      const r1 = ROAD * a.k, r2 = ROAD * b.k, y1 = a.y + 1, y2 = b.y;
      g.fillStyle = rgb(band ? pal[2] : pal[2].map(v => v - 7)); g.fillRect(-20, y2, W + 40, h);
      quad(a.x, y1, r1 * 1.95, b.x, y2, r2 * 1.95, band ? '#b9b4a8' : '#b0ab9f');
      quad(a.x, y1, r1 * 1.05, b.x, y2, r2 * 1.05, band ? '#e9e5da' : '#8b8d93');
      quad(a.x, y1, r1, b.x, y2, r2, band ? '#575b66' : '#545863');
      const bay = stops.find(s => i >= s.start && i < s.end);
      if (bay) {
        const mid = Math.abs(i - bay.start - ZONE / 2) < 7;
        const col = bay.done ? '#7c7a6c' : mid ? '#ffc94d' : '#d99a1f';
        quad(a.x + 0.67 * r1, y1, r1 * 0.31, b.x + 0.67 * r2, y2, r2 * 0.31, col);
      }
      if (i % 12 < 5) for (const l of [-0.333, 0.333])
        quad(a.x + l * r1, y1, r1 * 0.014, b.x + l * r2, y2, r2 * 0.014, '#eeeade');
      const fog = Math.pow(n / DRAW, 2.2) * 0.9;
      if (fog > 0.03) { g.fillStyle = rgb(pal[1], fog); g.fillRect(-20, y2, W + 40, h); }
    }
    const put = (img, x, w, z = 0) => {
      const f = z / SEG, k = K / (a.z + z), sw = w * k, sh = sw * img.height / img.width;
      const sx = a.x + (b.x - a.x) * f + x * ROAD * k, sy = a.y + (b.y - a.y) * f;
      if (sx + sw < 0 || sx - sw > W) return null;
      g.globalAlpha = fade; g.drawImage(img, sx - sw / 2, sy - sh, sw, sh); g.globalAlpha = 1;
      return [sx, sy, sw, sh];
    };
    for (const p of S.segs[i].props) {
      const r = put(p.img, p.x, p.w);
      if (r && p.lamp && night > 0.1) glows.push([r[0] + p.lamp * r[2] * 0.22, r[1] - r[3] * 0.92, r[2] * 0.6, '255,226,150']);
    }
    for (const s of stops) s.waiting.forEach((p, j) => {
      if (i === s.start + 12 + j * 3) put(personImg(p), 1.2 + (j % 2) * 0.12, 330);
    });
    for (const c of buckets[i] || []) {
      const r = put(c.img, c.x, 820, c.z - i * SEG);
      if (r && night > 0.1) for (const q of [-0.32, 0.32]) glows.push([r[0] + q * r[2], r[1] - r[3] * 0.5, r[2] * 0.22, '255,50,40']);
    }
    if (i === busSeg) {
      if (night > 0.1) drawBeam(camX, night);
      drawBus(camX, glows, night);
    }
  }

  g.globalCompositeOperation = 'multiply';
  g.fillStyle = rgb(pal[3]); g.fillRect(-20, -20, W + 40, H + 40);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of glows) {
    if (r < 1.5) continue;
    const l = g.createRadialGradient(x, y, 0, x, y, r);
    l.addColorStop(0, `rgba(${c},.75)`); l.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
  g.restore();
}
// Headlight beam. It is painted before the bus, so the bus sits on top of it.
function drawBeam(camX, night) {
  const bx = W / 2 + (S.x * ROAD - camX) / BUS_D * K, y0 = HORIZON + CAM_H / BUS_D * K - H * 0.07, y1 = HORIZON + H * 0.04;
  const l = g.createLinearGradient(0, y0, 0, y1);
  l.addColorStop(0, `rgba(255,232,170,${0.55 * night})`); l.addColorStop(1, 'rgba(255,232,170,0)');
  g.globalCompositeOperation = 'lighter';
  quad(bx, y0, K * 0.2, W / 2 + (bx - W / 2) * 0.3, y1, K * 0.26, l);
  g.globalCompositeOperation = 'source-over';
}
function drawBus(camX, glows, night) {
  const k = K / BUS_D, w = 1060 * k, u = w / 200;
  const x = W / 2 + (S.x * ROAD - camX) * k, y = HORIZON + CAM_H * k;
  const bounce = Math.sin(S.t * 24) * (S.v / MAX) * 1.1 * u;
  g.save();
  g.translate(x, y);
  g.fillStyle = '#0006'; g.beginPath(); g.ellipse(0, -2 * u, 106 * u, 11 * u, 0, 0, 7); g.fill();
  box(g, -90 * u, -34 * u, 34 * u, 34 * u, 5 * u, '#15171c'); box(g, 56 * u, -34 * u, 34 * u, 34 * u, 5 * u, '#15171c');
  g.translate(0, bounce); g.rotate(S.steer * 0.022 * Math.min(1, S.v / 2500)); g.scale(u, u);
  box(g, -100, -222, 200, 204, 16, '#c8321f');
  box(g, -100, -222, 200, 30, 16, '#fff1d6');
  g.fillStyle = '#fff1d6'; g.fillRect(-100, -92, 200, 9);
  box(g, -66, -214, 132, 27, 4, '#16181d');                            // route display
  g.fillStyle = '#ffb52e'; g.font = 'bold 17px Bahnschrift, "Arial Narrow", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('12  ' + target().name, 0, -200, 122);
  box(g, -84, -180, 168, 78, 8, night > 0.4 ? '#8a7a4c' : '#2c3d4e');  // rear window with riders inside
  g.save(); g.beginPath(); g.roundRect(-84, -180, 168, 78, 8); g.clip();
  S.riders.slice(0, 14).forEach((r, i) => {
    const row = i < 7 ? 0 : 1, px = -69 + (i % 7) * 23 + row * 6, py = -128 - row * 20;
    g.fillStyle = r.shirt; g.fillRect(px - 9, py + 8, 18, 40);
    g.fillStyle = r.skin; g.beginPath(); g.arc(px, py, 9, 0, 7); g.fill();
    g.fillStyle = '#231a17'; g.beginPath(); g.arc(px, py - 2, 9, Math.PI, 0); g.fill();
  });
  g.fillStyle = '#ffffff1c'; g.beginPath(); g.moveTo(-40, -102); g.lineTo(0, -180); g.lineTo(34, -180); g.lineTo(-6, -102); g.fill();
  g.restore();
  g.fillStyle = '#8f2114'; for (let i = 0; i < 4; i++) g.fillRect(-46, -77 + i * 8, 92, 4);
  box(g, -24, -42, 48, 14, 2, '#f4f1e4');
  g.fillStyle = '#1d2230'; g.font = 'bold 11px Arial'; g.fillText('BUS 012', 0, -34.5);
  box(g, -103, -26, 206, 11, 5, '#2b2f38');
  const brake = keys.down || S.doors, s = target(), near = s.start - busZ() / SEG < 60;
  const blink = (near || S.doors) && S.t % 0.8 < 0.4;
  for (const q of [-1, 1]) {
    box(g, q * 82 - 11, -78, 22, 20, 4, brake ? '#ff4a36' : '#7e1610');
    box(g, q * 82 - 11, -54, 22, 13, 4, q > 0 && blink ? '#ffc233' : '#94651c');
  }
  g.restore();
  if (brake || night > 0.1) for (const q of [-1, 1]) glows.push([x + q * 82 * u, y - 68 * u, (brake ? 34 : 18) * u, '255,50,30']);
}

// ---------- HUD and menus ----------
let toastT;
function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.className = bad ? 'on bad' : 'on';
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = bad ? 'bad' : ''; }, 1900);
}
function hud() {
  const s = target(), at = busZ() / SEG, d = Math.max(0, s.start - at);
  $('stopname').textContent = s.name;
  $('route').textContent = S.doors ? 'Doors open' : 'Next stop';
  $('dist').textContent = d > 0 ? Math.round(d / 2) + ' m' : S.doors ? '' : 'Stop here';
  $('prog').style.width = clamp((at - S.legFrom) / (s.start - S.legFrom), 0, 1) * 100 + '%';
  $('cash').textContent = '$' + S.cash;
  $('riders').textContent = S.riders.length + '/' + CAPACITY;
  $('clock').textContent = Math.ceil(S.time);
  $('clock').parentNode.className = S.time < 10 ? 'low' : '';
  $('cond').textContent = S.cond + '%';
  $('cond').parentNode.className = S.cond < 35 ? 'low' : '';
  $('speed').firstChild.textContent = Math.round(S.v / MAX * 80);
}
function showMenu(title, blurb, button, showKeys) {
  $('title').textContent = title; $('blurb').textContent = blurb; $('go').textContent = button;
  $('keys').hidden = !showKeys; $('menu').hidden = false;
  $('best').textContent = best ? `Best shift: $${best}` : '';
  $('go').focus();
}
function gameOver(title, why) {
  mode = 'over';
  const record = S.cash > best;
  if (record) { best = S.cash; try { localStorage.setItem('laststop-best', best); } catch (e) { /* ignore */ } }
  showMenu(title, `${why} You earned $${S.cash}, made ${S.done} stops and got ${S.served} riders where they were going.${record ? ' That is a new best!' : ''}`, 'Drive again', false);
}
function pause() {
  if (mode !== 'play') return;
  mode = 'pause'; for (const k in keys) keys[k] = false;
  showMenu('Paused', 'The bus is waiting for you.', 'Keep driving', true);
}
function go() {
  startAudio();
  if (mode !== 'pause') { newGame(); toast('Pull into the yellow bay at ' + target().name); }
  mode = 'play'; $('menu').hidden = true; $('hud').hidden = false; $('go').blur();
}
$('go').onclick = go;

const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'down' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) { muted = !muted; if (mode === 'play') toast(muted ? 'Sound off' : 'Sound on'); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return mode === 'pause' ? go() : pause();
  if (mode === 'play' && MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
if (matchMedia('(pointer:coarse)').matches) { $('touch').hidden = false; document.body.classList.add('touching'); }
for (const b of document.querySelectorAll('#touch button')) {
  const set = on => e => { e.preventDefault(); keys[b.dataset.k] = on; b.classList.toggle('on', on); };
  b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false);
  b.oncontextmenu = e => e.preventDefault();
}

// ---------- Sound (made in code, no audio files) ----------
let ac, engine, engineGain, muted = false;
function startAudio() {
  if (ac) return ac.resume();
  try {
    ac = new AudioContext();
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    engine = ac.createOscillator(); engine.type = 'sawtooth';
    engineGain = ac.createGain(); engineGain.gain.value = 0;
    engine.connect(f).connect(engineGain).connect(ac.destination); engine.start();
  } catch (e) { ac = null; }
}
function tone(freq, len, type = 'sine', vol = 0.12) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.value = freq;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(v).connect(ac.destination); o.start(); o.stop(t + len);
}
function noise(len, vol, cut) {
  if (!ac || muted) return;
  const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = cut; v.gain.value = vol;
  s.connect(f).connect(v).connect(ac.destination); s.start();
}
function engineSound() {
  if (!ac) return;
  const gear = (S.v / MAX * 3) % 1;
  engine.frequency.setTargetAtTime(38 + gear * 34 + S.v / MAX * 26, ac.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(mode === 'play' && !muted ? (keys.up ? 0.13 : 0.07) : 0, ac.currentTime, 0.08);
}

// ---------- Main loop ----------
// The browser calls frame() before each screen refresh, usually 60 times a second.
let last = 0;
function frame(now) {
  let dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  while (dt > 0 && mode === 'play') { step(Math.min(dt, 1 / 60)); dt -= 1 / 60; }
  render(); engineSound();
  if (mode !== 'menu') hud();
  requestAnimationFrame(frame);
}
newGame();
$('best').textContent = best ? `Best shift: $${best}` : '';
requestAnimationFrame(frame);
