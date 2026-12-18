// Babes' body: touch gestures, reactions, little sounds and the edge-peek routines.
// No DOM outside the elements passed in; app.js wires it to listening and the bubble.
//
// Gesture rules (one pointer on Babes):
//   tap                -> talk (after a 280 ms wait, so a double tap can win)
//   double tap         -> smile
//   tap hard           -> slap: 3D-Touch force, a motion-sensor spike, or a quick flick
//   hold 550 ms        -> hug (until you let go)
//   rub back and forth -> tickle (fast) or pat (slow)
//   drag 45 px+        -> move (peek mode only)

export const LINES = {
  tickle: ['hehehe! stoppp 🤭', 'hahaha that tickles!', 'eee! not there! hehe', 'heehee… okay one more'],
  slap: ['ow! 😣', 'hey! that hurt…', 'ouchie 🥺', 'why would you bonk me…'],
  smile: ['hehe ♡', 'you’re my favorite 🥰', '*happy wiggle*', 'aww, hi!'],
  hug: ['mmm, cozy 🤍', 'hug accepted 🫶', 'don’t let go yet…'],
  pet: ['purrr…', 'more pats please', 'mmm, that’s nice'],
  sulk: ['hmph. I’m hiding 😤', 'not talking to you… for 5 seconds'],
  makeup: ['…friends again? 🥺', 'okay I forgive you 💗'],
};
// What Babes says out loud (little-girl voice) when the voice is on.
export const VOCAL = {
  tickle: ['hehehehe!', 'hihihi! stop it!', 'ahahaha!'],
  slap: ['owie!', 'ow ow ow!', 'ouchie!'],
  smile: ['hehe!', 'yay!', 'aww!'],
  hug: ['mmmm, cozy!', 'huggies!'],
  pet: ['mmm!', 'more pats!'],
  sulk: ['hmph!', 'meanie!'],
  makeup: ['friends again?'],
};
const DUR = { tickle: 1400, slap: 2200, smile: 1600, hug: 1800, pet: 1600, sulk: 5000 };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------------------
// Sounds: tiny Web Audio chirps, no files. Only ever played after a touch.
// ---------------------------------------------------------------------------
let ctx;
function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx ||= new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(a, { f, to, at = 0, dur = 0.12, type = 'sine', vol = 0.12 }) {
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(a, { at = 0, dur = 0.05, vol = 0.25 }) {
  const t = a.currentTime + at, b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(), g = a.createGain(), hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 900; g.gain.value = vol; s.buffer = b;
  s.connect(hp).connect(g).connect(a.destination); s.start(t);
}
function purr(a, at = 0, dur = 0.9) {
  const t = a.currentTime + at, o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), g = a.createGain();
  o.type = 'triangle'; o.frequency.value = 120; lfo.frequency.value = 24; lg.gain.value = 0.05; g.gain.value = 0.0001;
  lfo.connect(lg).connect(g.gain); o.connect(g).connect(a.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
}
function noiseOnly() { const a = audio(); if (a) noise(a, { dur: 0.06, vol: 0.3 }); }
export function sound(name) {
  const a = audio();
  if (!a) return;
  const r = () => Math.random() * 120;
  if (name === 'tickle') [0, 1, 2, 3, 4, 5].forEach((i) => tone(a, { f: 820 + r() + (i % 2) * 260, to: 1150 + r(), at: i * 0.1, dur: 0.08, vol: 0.09 }));
  if (name === 'slap') { noise(a, { dur: 0.06, vol: 0.35 }); tone(a, { f: 680, to: 230, at: 0.07, dur: 0.32, type: 'triangle', vol: 0.14 }); }
  if (name === 'smile') { tone(a, { f: 880, at: 0, dur: 0.14 }); tone(a, { f: 1318, at: 0.12, dur: 0.22 }); }
  if (name === 'hug') { tone(a, { f: 330, to: 470, dur: 0.4, vol: 0.08 }); purr(a, 0.3, 1.1); }
  if (name === 'pet') purr(a, 0, 0.9);
  if (name === 'pop') tone(a, { f: 520, to: 980, dur: 0.1, vol: 0.08 });
  if (name === 'sulk') tone(a, { f: 420, to: 300, dur: 0.35, type: 'triangle', vol: 0.08 });
}

// ---------------------------------------------------------------------------
// Feeling hard taps. iPhones can't measure touch force (except 3D Touch
// models), so we feel the jolt a tap gives the phone with the motion sensor.
// Babes learns how hard *your* ordinary taps are and calls a tap "hard" when
// its jolt is clearly bigger than your usual. iOS asks the person first.
// ---------------------------------------------------------------------------
const SENS = { gentle: { floor: 1.1, k: 1.7 }, normal: { floor: 1.6, k: 2.2 }, firm: { floor: 2.4, k: 3 } };
const CAL_KEY = 'babes.tapcal';
let feeling = false, motion = [], lowpass = null, sensitivity = 'normal';
let cal = (() => { try { return JSON.parse(localStorage.getItem(CAL_KEY)) || []; } catch { return []; } })();
export function setSensitivity(v) { if (SENS[v]) sensitivity = v; }
function onMotion(e) {
  let mag;
  const a = e.acceleration;
  if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z);
  else {
    // No gravity-free reading: subtract a slow average of the raw reading.
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    lowpass = lowpass ? lowpass.map((v, i) => v * 0.9 + [g.x, g.y, g.z][i] * 0.1) : [g.x, g.y, g.z];
    mag = Math.hypot(g.x - lowpass[0], g.y - lowpass[1], g.z - lowpass[2]);
  }
  const now = performance.now();
  motion.push({ t: now, m: mag });
  if (motion.length > 120) motion = motion.filter((q) => now - q.t < 1500);
}
// Biggest jolt just around the moment the finger landed.
const peakAround = (t0) => motion.reduce((m, q) => (q.t > t0 - 60 && q.t < t0 + 220 ? Math.max(m, q.m) : m), 0);
function threshold() {
  const { floor, k } = SENS[sensitivity];
  if (cal.length < 4) return floor + 0.4;
  const sorted = [...cal].sort((x, y) => x - y), median = sorted[sorted.length >> 1];
  return Math.max(floor, median * k);
}
function learn(peak) {
  if (!feeling || !peak) return;
  cal = cal.concat(Math.min(peak, 3)).slice(-24); // a stray bonk can't drag the baseline far
  try { localStorage.setItem(CAL_KEY, JSON.stringify(cal)); } catch {}
}
export const tapInfo = () => ({ feeling, threshold: +threshold().toFixed(2), samples: cal.length, sensitivity });
export async function enableFeel() {
  if (feeling) return true;
  const DM = window.DeviceMotionEvent;
  if (!DM) return false;
  try {
    if (typeof DM.requestPermission === 'function' && (await DM.requestPermission()) !== 'granted') return false;
  } catch { return false; }
  window.addEventListener('devicemotion', onMotion);
  return (feeling = true);
}

// ---------------------------------------------------------------------------
// Gesture recognizer
// ---------------------------------------------------------------------------
export function initBabes(pip, { onTap, onReact, canMove, onMove, onMoveEnd }) {
  let p = null, tapTimer = null, lastTap = null, rubCool = 0;

  const fire = (name) => { clearTimeout(tapTimer); tapTimer = null; lastTap = null; onReact(name); };

  pip.addEventListener('touchstart', (e) => { if (p) p.force = Math.max(p.force, e.touches[0]?.force || 0); }, { passive: true });
  pip.addEventListener('touchforcechange', (e) => { if (p) p.force = Math.max(p.force, e.touches[0]?.force || 0); }, { passive: true });

  pip.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    pip.setPointerCapture?.(e.pointerId);
    const now = performance.now();
    p = { x0: e.clientX, y0: e.clientY, t0: now, pts: [{ x: e.clientX, y: e.clientY, t: now }], force: 0, mode: 'press' };
    p.holdTimer = setTimeout(() => { if (p && p.mode === 'press') { p.mode = 'hug'; fire('hug'); } }, 550);
  });

  pip.addEventListener('pointermove', (e) => {
    if (!p) return;
    const now = performance.now(), x = e.clientX, y = e.clientY;
    const net = Math.hypot(x - p.x0, y - p.y0);
    if (p.mode === 'move') return onMove(x, y);
    if (net > 10 && p.mode === 'press') { clearTimeout(p.holdTimer); p.mode = 'rub'; }
    if (p.mode !== 'rub') return;
    p.pts.push({ x, y, t: now });
    p.pts = p.pts.filter((q) => now - q.t < 900);
    // A slow, deliberate drag away from the start moves Babes (peek mode).
    if (net > 45 && now - p.t0 > 180 && canMove() && reversals(p.pts) < 2) { p.mode = 'move'; pip.classList.add('dragging'); return onMove(x, y); }
    const path = pathLen(p.pts), span = (now - p.pts[0].t) || 1, speed = path / span;
    if (now < rubCool) return;
    if (reversals(p.pts) >= 3 && speed > 0.45) { rubCool = now + 900; p.rubbed = true; fire('tickle'); }
    else if (path > 110 && speed <= 0.45) { rubCool = now + 1300; p.rubbed = true; fire('pet'); }
  });

  const end = (e) => {
    if (!p) return;
    clearTimeout(p.holdTimer);
    const now = performance.now(), dt = now - p.t0, net = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
    const q = p; p = null;
    if (q.mode === 'move') { pip.classList.remove('dragging'); return onMoveEnd(e.clientX, e.clientY); }
    if (q.mode === 'hug') return onReact('hug-end');
    if (q.rubbed || e.type === 'pointercancel') return;
    if (q.mode === 'rub' && dt < 180 && net > 35) return fire('slap'); // quick flick = smack
    if (q.mode === 'rub') return;
    // A plain tap: double tap, hard tap, or (after a beat) talk.
    if (lastTap && now - lastTap < 300) return fire('smile');
    const hard = () => (q.force > 0.6 && q.force < 1) || (feeling && peakAround(q.t0) > threshold());
    if (hard()) return fire('slap');
    lastTap = now;
    clearTimeout(tapTimer);
    // Wait a beat: a second tap makes a double tap, and late motion readings still arrive.
    tapTimer = setTimeout(() => {
      tapTimer = null; lastTap = null;
      if (hard()) return onReact('slap');
      learn(peakAround(q.t0));
      onTap();
    }, 280);
  };
  pip.addEventListener('pointerup', end);
  pip.addEventListener('pointercancel', end);
}
function reversals(pts) {
  let n = 0, dir = 0, from = pts[0];
  for (const q of pts) {
    const dx = q.x - from.x;
    if (Math.abs(dx) < 8) continue;
    const d = Math.sign(dx);
    if (dir && d !== dir) n++;
    dir = d; from = q;
  }
  return n;
}
const pathLen = (pts) => pts.reduce((s, q, i) => (i ? s + Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : 0), 0);

// ---------------------------------------------------------------------------
// Reactions: set data-react on Babes for as long as the reaction plays.
// Three bonks in 12 s and Babes sulks off for a bit.
// ---------------------------------------------------------------------------
let reactTimer, slaps = [];
export function react(pip, name, { say, sounds, voice, onSulk }) {
  if (name === 'hug-end') { if (pip.dataset.react === 'hug') pip.dataset.react = ''; return; }
  if (name === 'slap') {
    const now = Date.now();
    slaps = slaps.filter((t) => now - t < 12000).concat(now);
    if (slaps.length >= 3) { slaps = []; name = 'sulk'; }
  }
  clearTimeout(reactTimer);
  pip.dataset.react = '';
  void pip.offsetWidth; // restart the CSS animation when the same reaction repeats
  pip.dataset.react = name;
  pip.dataset.state = 'idle';
  if (voice) { voice(pick(VOCAL[name]), name); if (sounds && name === 'slap') noiseOnly(); }
  else if (sounds) sound(name);
  say(pick(LINES[name]));
  if (name === 'sulk') onSulk?.(DUR.sulk);
  if (name !== 'hug') reactTimer = setTimeout(() => {
    pip.dataset.react = '';
    if (name === 'sulk') { say(pick(LINES.makeup)); voice?.(pick(VOCAL.makeup), 'makeup'); pip.dataset.react = 'shy'; reactTimer = setTimeout(() => (pip.dataset.react = ''), 1600); }
  }, DUR[name]);
}

// ---------------------------------------------------------------------------
// Peek routines: while tucked at the edge, Babes does a little act now and then.
// ---------------------------------------------------------------------------
const ACTS = [['peekaboo', 3000, 3], ['shy', 2400, 3], ['boo', 2600, 2], ['heart', 3000, 2], ['sleepy', 4200, 1]];
export function startPeekActs(canAct) {
  const body = document.body;
  let last = '';
  const next = (ms) => setTimeout(play, ms);
  function play() {
    if (!canAct() || document.hidden) return next(2500);
    const pool = ACTS.filter(([n]) => n !== last).flatMap((a) => Array(a[2]).fill(a));
    const [name, dur] = pick(pool);
    last = name;
    body.classList.add(`act-${name}`);
    setTimeout(() => { body.classList.remove(`act-${name}`); next(4500 + Math.random() * 4500); }, dur);
  }
  next(1800);
}
