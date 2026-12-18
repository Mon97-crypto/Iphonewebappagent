import { parse, splitRecipient, findContact, urls, sendTarget, restoreCase, APPS } from './commands.js';
import { initBabes, react, startPeekActs, enableFeel, setSensitivity } from './babes.js';
import { photoFlow } from './photo.js';
import { chatReply, CHAT_MOOD } from './chat.js';

// ===========================================================================
// Storage
// ===========================================================================
const KEY = 'pip.v1';
const defaults = {
  consent: false,
  name: 'Babes',
  sounds: true,
  feel: false, // motion sensor allowed, so hard taps can be felt
  tapSense: 'normal', // gentle | normal | firm
  skin: 'peach',
  voice: true,
  wake: false,
  autoOpen: true,
  bridge: false,
  lang: navigator.language && /^(en|es|fr|de|hi|pt|it|ja)/.test(navigator.language) ? navigator.language : 'en-US',
  contacts: [],
  custom: [],
  notes: [],
  pro: null, // { token, exp, free? }
  freeMode: true, // set from the server on boot; false = paid Pro mode
  peek: true,
  peekSide: 'right',
  peekY: 58,
};
const store = {
  s: { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') },
  save() { localStorage.setItem(KEY, JSON.stringify(this.s)); },
  set(patch) { Object.assign(this.s, patch); this.save(); },
};
if (store.s.name === 'Pip') store.set({ name: 'Babes' }); // renamed buddy
const S = () => store.s;
const isPro = () => !!(S().pro && S().pro.exp * 1000 > Date.now());
const FREE_CUSTOM = 3;

// ===========================================================================
// DOM helpers
// ===========================================================================
const $ = (sel) => document.querySelector(sel);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.flat().forEach((k) => n.append(k));
  return n;
};
const pip = $('#pip');
const bubble = $('#bubble');
const transcriptEl = $('#transcript');
const handoffEl = $('#handoff');
const padEl = $('#pad');
const padText = $('#pad-text');

let moodTimer;
function mood(state, ms) {
  clearTimeout(moodTimer);
  pip.dataset.state = state;
  if (ms) moodTimer = setTimeout(() => (pip.dataset.state = listener.active ? 'listening' : 'idle'), ms);
}
function say(text, { speak = true, state = 'happy' } = {}) {
  bubble.textContent = text;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';
  if (speak && S().voice && 'speechSynthesis' in window) talk(text);
  else mood(state, 1400);
  flashBubble();
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2200);
}

// ===========================================================================
// Voice out: a little-girl voice. The best female voice on the phone, pitched
// way up and a touch quick. Pauses the mic so Babes doesn't hear itself.
// ===========================================================================
let voices = [];
const loadVoices = () => (voices = speechSynthesis.getVoices());
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const GIRL = ['Samantha', 'Nicky', 'Ava', 'Allison', 'Susan', 'Zoe', 'Karen', 'Tessa', 'Moira', 'Fiona', 'Veena', 'Serena', 'Martha', 'Catherine', 'Victoria',
  'Monica', 'Mónica', 'Paulina', 'Marisol', 'Amélie', 'Audrey', 'Aurélie', 'Marie', 'Anna', 'Petra', 'Helena', 'Lekha', 'Luciana', 'Joana', 'Alice', 'Federica', 'Kyoko', 'O-ren', 'Google UK English Female', 'Google US English'];
const BOY = /\b(Daniel|Alex|Fred|Aaron|Arthur|Gordon|Rishi|Oliver|Thomas|Jorge|Diego|Juan|Luca|Markus|Yannick|Otoya|Hattori|Reed|Rocko|Grandpa|Eddy|Ralph|Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Junior|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Male)\b/i;
function pickVoice() {
  const lang = S().lang.slice(0, 2);
  const mine = voices.filter((v) => v.lang.replace('_', '-').startsWith(lang) && !BOY.test(v.name));
  const rank = (v) => {
    const i = GIRL.findIndex((g) => v.name.includes(g));
    return (i < 0 ? 100 : i) - (/premium|enhanced|natural/i.test(v.name) ? 50 : 0) - (v.lang === S().lang ? 5 : 0);
  };
  return mine.sort((a, b) => rank(a) - rank(b))[0] || null;
}
// vocal = a giggle or "owie" during a reaction: even higher, and leaves the face alone.
function talk(text, { vocal = false } = {}) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''));
  const v = pickVoice();
  if (v) u.voice = v;
  u.lang = S().lang;
  u.pitch = vocal ? 2 : 1.85 + Math.random() * 0.1;
  u.rate = vocal ? 1.15 : 1.08;
  const resume = listener.active;
  if (resume) listener.pause();
  if (!vocal) u.onstart = () => mood('talking');
  u.onend = u.onerror = () => {
    if (!vocal) mood('happy', 700);
    if (resume) setTimeout(() => listener.resume(), 250);
  };
  if (resume) setTimeout(() => speechSynthesis.speak(u), 200);
  else speechSynthesis.speak(u);
}
// iOS keeps a page silent until it first speaks during a tap. Unlock on the first touch.
function unlockVoice() {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
}
addEventListener('pointerdown', unlockVoice, { once: true, capture: true });

// ===========================================================================
// Ears: the iPhone's built-in speech recognition (webkitSpeechRecognition)
// ===========================================================================
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const listener = {
  rec: null,
  active: false, // user wants to listen (tap session or hands-free)
  handsFree: false,
  paused: false,
  dictating: false,
  padBase: '',
  start({ handsFree = false } = {}) {
    this._spawnedOnce = false;
    if (!SR) {
      say('My ears need Safari on iOS 14.5 or newer. You can type, or use the 🎤 on your keyboard!', { speak: false, state: 'confused' });
      $('#type-input').focus();
      return;
    }
    this.handsFree = handsFree;
    this.active = true;
    this.paused = false;
    this._spawn();
    mood('listening');
  },
  _spawn() {
    // Retire the old recognizer silently: its "end" must not trigger another restart.
    const old = this.rec;
    if (old) { old.onresult = old.onerror = old.onend = null; try { old.abort(); } catch {} }
    const rec = new SR();
    rec.lang = S().lang;
    rec.interimResults = true;
    rec.continuous = this.handsFree || this.dictating;
    rec.maxAlternatives = 1;
    // iPhone Safari rarely marks continuous speech "final", so hands-free acts on a
    // short pause instead, and keeps track of the words it has already handled.
    let finalText = '', lastShown = '', handled = '', pauseTimer = null;
    const respawned = this._spawnedOnce;
    this._spawnedOnce = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      let shown = (finalText + interim).trim();
      lastShown = shown;
      if (this.dictating) {
        padText.value = (this.padBase + ' ' + shown).trim();
        transcriptEl.textContent = '✍️ listening…';
        // Spoken control words inside dictation
        const tail = shown.toLowerCase();
        if (/\b(stop typing|done typing|that's it|end dictation)$/.test(tail)) {
          padText.value = padText.value.replace(/\s*(stop typing|done typing|that's it|end dictation)\.?$/i, '').trim();
          this.stopDictation();
          return;
        }
        if (e.results[e.results.length - 1].isFinal) {
          this.padBase = padText.value;
          finalText = '';
        }
      } else if (this.handsFree) {
        const full = Array.from(e.results, (r) => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim();
        const fresh = (full.toLowerCase().startsWith(handled.toLowerCase()) ? full.slice(handled.length) : full).trim();
        transcriptEl.textContent = fresh ? `“${fresh}”` : '';
        const act = () => {
          clearTimeout(pauseTimer);
          if (!fresh) return;
          handled = full; finalText = ''; lastShown = '';
          heard(fresh);
        };
        clearTimeout(pauseTimer);
        if (e.results[e.results.length - 1].isFinal) act();
        else pauseTimer = setTimeout(act, 1100);
      } else {
        transcriptEl.textContent = shown ? `“${shown}”` : '';
      }
    };
    rec.onerror = (e) => {
      if ((e.error === 'not-allowed' || e.error === 'service-not-allowed') && respawned && this.handsFree) {
        // iOS sometimes won't restart the mic on its own; a tap brings it back.
        this.active = false; this.handsFree = false;
        setHandsFreeUI(false);
        say('I dozed off 😴 Tap me or Hands-free to keep listening.', { speak: false, state: 'sleepy' });
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.active = false;
        mood('confused');
        say("I can't hear you. Allow the microphone in Settings → Safari → Microphone 🙏", { speak: false, state: 'confused' });
        setHandsFreeUI(false);
      }
    };
    rec.onend = () => {
      clearTimeout(pauseTimer);
      if (rec !== this.rec) return; // a retired recognizer
      // Tap mode: iOS may end without a "final" result, so use the last words heard.
      const said = (finalText || lastShown).trim();
      if (!this.handsFree && !this.dictating && said) heard(said);
      if (this.handsFree && !this.dictating && rec.onresult && lastShown && !this.paused) {
        // words still waiting for the pause when the session ended
        const full = lastShown.trim(), fresh = full.toLowerCase().startsWith(handled.toLowerCase()) ? full.slice(handled.length).trim() : full;
        if (fresh) heard(fresh);
      }
      if (this.dictating) this.padBase = padText.value;
      finalText = ''; lastShown = '';
      if (this.active && !this.paused && (this.handsFree || this.dictating) && document.visibilityState === 'visible') {
        setTimeout(() => this.active && !this.paused && this._spawn(), 150);
      } else if (!this.handsFree && !this.dictating) {
        this.active = false;
        if (pip.dataset.state === 'listening') mood('idle');
      }
    };
    this.rec = rec;
    try { rec.start(); } catch {}
  },
  stop() {
    this.active = false;
    this.handsFree = false;
    this.dictating = false;
    try { this.rec?.stop(); } catch {}
    mood('idle');
  },
  pause() { this.paused = true; try { this.rec?.abort(); } catch {} },
  resume() { if (this.active) { this.paused = false; this._spawn(); mood('listening'); } },
  startDictation(initial = '') {
    openPad();
    this.padBase = (padText.value + ' ' + initial).trim();
    padText.value = this.padBase;
    this.dictating = true;
    if (!this.active) this.start({ handsFree: this.handsFree });
    else this._spawn();
    say('Go ahead, I’m typing! Say “stop typing” when you’re done.', { speak: false, state: 'listening' });
    mood('listening');
  },
  stopDictation() {
    this.dictating = false;
    transcriptEl.textContent = '';
    if (this.handsFree) this._spawn();
    else this.stop();
    say(isPro() ? 'Got it! Say “make it funny” or “send it to mom”.' : 'Got it! Say “send it to mom” or “copy it”.', { speak: false });
  },
};

// Hands-free survives app switching: when you come back, Babes listens again.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && listener.active && (listener.handsFree || listener.dictating)) listener._spawn();
});

// ===========================================================================
// Handling what was heard
// ===========================================================================
function heard(text) {
  const raw = text.trim();
  if (!raw) return;
  const wake = S().name.toLowerCase();
  if (listener.handsFree && S().wake) {
    if (!addressed(raw, wake)) return; // ignore chatter without the wake word
  }
  const a = parse(raw, { wakeName: wake, customCommands: S().custom });
  // Hands-free hears everything nearby (TV, other people). Only spend AI credits
  // on phrases Babes doesn't know when they were clearly meant for Babes.
  if (listener.handsFree && !addressed(raw, wake)) {
    const needsAI = a.type === 'unknown' || (a.type === 'search' && a.where === 'google' && isPro() && !/^(google|search|look up)/.test(a.text_ || ''));
    if (needsAI) return;
  }
  transcriptEl.textContent = `“${raw}”`;
  run(a, raw);
}
// "babes" is often heard as "babe" or "babe's": accept those too.
const addressed = (raw, wake) => new RegExp(`\\b${wake.replace(/s$/, '')}(?:'?s)?\\b`, 'iu').test(raw);

const JOKES = [
  "Why did the phone wear glasses? It lost its contacts!",
  "I'd tell you a UDP joke, but you might not get it.",
  "What do you call a sleeping seed? A nap-ple!",
  "Why was the smartphone so calm? It had great inner peace… and full battery.",
  "I asked my charger for advice. It said: stay positive!",
];
const LOVE = ['Aww, you’re my favorite human 💛', 'Hehe, stop it, I’m blushing!', 'Happy to help, always!', 'You’re pretty cute yourself ✨'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

async function run(a, raw = '') {
  handoffEl.hidden = true;
  handoffEl.replaceChildren();
  switch (a.type) {
    case 'empty': // just her name: "hey babes"
      return raw.trim() ? chat('wake') : undefined;
    case 'chat': return chat(a.topic, a.what);
    case 'stop':
      speechSynthesis?.cancel();
      if (listener.dictating) return listener.stopDictation();
      listener.stop(); setHandsFreeUI(false);
      return say('Okay, napping! Tap me when you need me 😴', { state: 'sleepy' });
    case 'help':
      return say('Try: “insta open”, “type…”, “text mom saying hi”, “play lofi”, “set a timer for 5 minutes”, or teach me: “when I say bedtime then…”');

    case 'open': {
      if (!a.app) return think(raw, `I don't know an app called “${a.name}” yet.`);
      const u = urls.open(a.app);
      return launch(u.primary, `Opening ${u.name}!`, `Open ${u.name}`, u.fallback);
    }
    case 'url': return launch(a.url, 'Opening it!', 'Open website');

    case 'dictate':
      return listener.startDictation(a.text);
    case 'copy':
      if (!padText.value.trim()) return say('The pad is empty. Say “type” first!');
      await copy(padText.value);
      return say('Copied! Paste it anywhere 📋');
    case 'clear':
      padText.value = ''; listener.padBase = '';
      return say('All clean ✨');
    case 'share': return sharePad();
    case 'sharePhoto': {
      const c = a.to ? findContact(a.to, S().contacts) : null;
      const who = c?.name || (a.to ? a.to[0].toUpperCase() + a.to.slice(1) : null);
      return photoFlow(handoffEl, { kind: a.kind, via: a.via, who, say });
    }
    case 'readback':
      return say(padText.value.trim() || 'The pad is empty!');
    case 'rewrite':
      return magic(a.style);
    case 'pasteIncoming': {
      openIncoming();
      const got = await pasteIncoming(true);
      if (got) return say('Got it! Now tell me how to reply 💌');
      if (incomingText.value.trim()) return say('Tell me how to reply, like “reply saying no but nicely” 💌');
      return say('Tap 📋 Paste and I’ll read it!');
    }
    case 'reply':
      return reply(a.intent, a.to);
    case 'sendPad': {
      if (!padText.value.trim()) return say('Nothing to send yet. Say “type” and talk!');
      const c = a.to ? findContact(a.to, S().contacts) : null;
      if (a.to && !c && !/whats|x|twitter|telegram/.test(a.via || '')) return say(`Who's ${a.to}? Add them in Settings → People.`, { state: 'confused' });
      const href = sendTarget(a.via, c, padText.value.trim());
      await copy(padText.value);
      return launch(href, `Sending${c ? ' to ' + c.name : ''}!`, `Send${c ? ' to ' + c.name : ''}`);
    }

    case 'message': {
      let to = a.to, body = a.body, contact;
      if (a.needsSplit) { ({ contact, to, body } = splitRecipient(a.to, S().contacts)); body = restoreCase(body, raw); }
      else contact = findContact(to, S().contacts);
      if (!contact) return say(`Who's ${to}? Add them in Settings → People and I'll remember 💛`, { state: 'confused' });
      if (!body && padText.value.trim()) body = padText.value.trim();
      const href = a.via === 'whatsapp' ? urls.whatsapp(contact.phone, body) : urls.sms(contact.phone, body);
      if (body) { openPad(); padText.value = body; }
      return launch(href, body ? `Message for ${contact.name} is ready. Just hit send!` : `Opening a chat with ${contact.name}`, `Send to ${contact.name}`);
    }
    case 'email': {
      const contact = findContact(a.to, S().contacts);
      const to = contact?.email || (/@/.test(a.to) ? a.to.replace(/\s+at\s+/, '@').replace(/\s/g, '') : '');
      const body = a.body || padText.value.trim();
      return launch(urls.email(to, '', body), `Email${contact ? ' to ' + contact.name : ''} is ready!`, 'Open Mail');
    }
    case 'call': {
      const c = findContact(a.to, S().contacts);
      const num = c?.phone || (/\d{3}/.test(a.to) ? a.to : '');
      if (!num) return say(`I don't have a number for ${a.to}. Add them in Settings → People!`, { state: 'confused' });
      return launch(urls.call(num, a.video), `${a.video ? 'FaceTiming' : 'Calling'} ${c?.name || num}!`, `${a.video ? 'FaceTime' : 'Call'} ${c?.name || num}`);
    }
    case 'navigate':
      return launch(urls.navigate(a.place, a.mode), a.place === 'home' ? 'Heading home! 🏡' : `Let's go to ${a.place}! 🗺️`, 'Start directions');
    case 'mapsearch':
      return launch(urls.mapsearch(a.query), `Finding ${a.query} nearby`, 'Show on map');
    case 'play': {
      const u = urls.play(a.query, a.via);
      return launch(u.primary, `Let's play ${a.query}! 🎶`, `Play ${a.query}`, u.fallback);
    }
    case 'search': {
      const u = urls.search(a.where, a.query);
      if (a.where === 'google' && isPro() && !/^(google|search|look up)/.test(a.text_ || '')) return think(raw); // Pro answers questions out loud
      return launch(u.primary, `Searching for ${a.query} 🔎`, 'Show results', u.fallback);
    }
    case 'timer': return startTimer(a.seconds, a.label);
    case 'reminder':
      if (S().bridge) return launch(urls.shortcut('Babes Bridge', `reminder ${a.text}`), 'Reminder saved!', 'Save reminder');
      addNote(`⏰ ${a.text}`);
      return say('Saved in my notes! (Set up Babes Bridge in Settings to use Reminders)');
    case 'note':
      addNote(a.list ? `🛒 ${a.text}` : a.text);
      return say(a.list ? `Added ${a.text} to your list!` : 'Noted! 📝');
    case 'shownotes': {
      const n = S().notes.slice(-3).map((x) => x.text).join(' · ');
      return say(n ? `Latest notes: ${n}` : 'No notes yet!');
    }
    case 'shortcut': {
      if (a.name === 'Babes Bridge' && !S().bridge) {
        return say(`To ${a.friendly}, I need my Babes Bridge shortcut. It takes 1 minute: Settings → Superpowers.`, { state: 'confused' });
      }
      return launch(urls.shortcut(a.name, a.input), a.friendly ? `Okay, ${a.friendly}!` : `Running ${a.name}!`, `Run ${a.name}`);
    }
    case 'teach': {
      if (!isPro() && !S().freeMode && S().custom.length >= FREE_CUSTOM) return upsell(`I can learn ${FREE_CUSTOM} phrases for free. Pro lets me learn unlimited!`);
      const test = parse(a.action, { customCommands: [] });
      if (test.type === 'unknown' && !isPro()) return say(`Hmm, I don't know how to “${a.action}” yet.`, { state: 'confused' });
      const custom = S().custom.filter((c) => c.phrase !== a.phrase).concat({ phrase: a.phrase, action: a.action });
      store.set({ custom });
      renderLists();
      return say(`Learned it! When you say “${a.phrase}”, I'll ${a.action} 🌱`);
    }
    case 'custom':
      return run(parse(a.then, { wakeName: S().name.toLowerCase(), customCommands: [] }), a.then);

    case 'joke': return say(pick(JOKES));
    case 'coin': return say(Math.random() < 0.5 ? 'Heads! 🪙' : 'Tails! 🪙');
    case 'dice': return say(`You rolled a ${1 + Math.floor(Math.random() * a.sides)}! 🎲`);
    case 'time': return say(`It's ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    case 'date': return say(`Today is ${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`);
    case 'affection': return say(pick(LOVE));

    case 'unknown':
    default:
      return think(raw);
  }
}

// ===========================================================================
// Opening other apps. iOS may block a jump that isn't from a tap, so a big
// "tap to open" button always appears too.
// ===========================================================================
function launch(href, message, label, fallback) {
  say(message);
  const btn = el('a', { className: 'btn primary', href, textContent: `${label} →` });
  btn.addEventListener('click', () => leaveSoon(fallback));
  handoffEl.replaceChildren(btn);
  if (fallback) handoffEl.append(el('a', { className: 'btn', href: fallback, target: '_blank', rel: 'noopener', textContent: 'Not installed? Open on the web' }));
  handoffEl.hidden = false;
  if (S().autoOpen) {
    setTimeout(() => {
      leaveSoon(fallback);
      window.location.href = href;
    }, S().voice ? 650 : 200);
  }
}
function leaveSoon() {
  mood('happy', 1200);
}

// ===========================================================================
// Pro AI: understand anything + Magic Rewrite
// ===========================================================================
let brainBusy = false;
async function brain(payload) {
  // One AI request at a time: a double tap or a repeated phrase must not cost twice.
  if (brainBusy) throw new Error('Still thinking about the last one… 🌱');
  brainBusy = true;
  try { return await brainCall(payload); } finally { brainBusy = false; }
}
async function brainCall(payload) {
  const r = await fetch('/api/brain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${S().pro?.token || ''}` },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { store.set({ pro: null }); applyPro(); if (S().freeMode) getFreePass(); throw new Error('pro_required'); }
  if (r.status === 503) throw new Error('I didn’t get that one 🙈 Say “help” to see what I can do.');
  if (!r.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// Small talk: a matching face, then a spoken answer. No AI involved.
function chat(topic, what = '') {
  const look = CHAT_MOOD[topic];
  if (look) react(pip, look, { say: () => {}, sounds: S().sounds, voice: null });
  if (look === 'hug') setTimeout(() => react(pip, 'hug-end', {}), 2200); // a spoken hug lets go by itself
  say(chatReply(topic, { name: S().name, what }), { state: topic === 'insult' ? 'confused' : 'happy' });
}

async function think(raw, freeMsg) {
  if (!isPro()) {
    return upsell(freeMsg ? `${freeMsg} With Pro I understand anything you say!` : "I didn't get that one 🙈 Say “help”, or get Pro and I'll understand anything!");
  }
  mood('thinking');
  bubble.textContent = 'Hmm, let me think…';
  try {
    const out = await brain({
      mode: 'command',
      text: raw,
      contacts: S().contacts.map((c) => c.name),
      pad: padText.value.trim() || undefined,
    });
    if (out.pad_text) { openPad(); padText.value = out.pad_text; listener.padBase = out.pad_text; }
    if (out.command) {
      const a = parse(out.command, { customCommands: [] });
      if (a.type !== 'unknown') { if (out.reply) bubble.textContent = out.reply; return run(a, out.command); }
    }
    say(out.reply || 'Done!');
  } catch (e) {
    if (e.message !== 'pro_required') { toast(e.message); say(chatReply('unknown'), { state: 'confused' }); }
  }
}

async function magic(style) {
  const text = padText.value.trim();
  if (!text) return say('Say “type” and talk first, then I’ll sprinkle magic ✨');
  if (!isPro()) return upsell('Magic Rewrite is a Pro superpower ✨');
  mood('thinking');
  bubble.textContent = `✨ Making it ${style.replace(/,.*/, '')}…`;
  try {
    const out = await brain({ mode: 'rewrite', text, style });
    padText.value = out.text;
    listener.padBase = out.text;
    say('Ta-da! ✨ Say “send it to…” or “copy it”.');
  } catch (e) {
    if (e.message !== 'pro_required') say(e.message, { speak: false, state: 'confused' });
  }
}

// Reply helper: paste a message you got, say how to answer, Babes writes it into the pad.
const incomingEl = $('#incoming');
const incomingText = $('#incoming-text');
function openIncoming() { incomingEl.hidden = false; }
async function pasteIncoming(quiet = false) {
  try {
    const t = (await navigator.clipboard.readText())?.trim();
    if (!t) throw new Error('empty');
    incomingText.value = t;
    return true;
  } catch {
    if (!quiet) { toast('Tap the box and paste'); incomingText.focus(); }
    return false;
  }
}
async function reply(intent = '', to = null) {
  const text = incomingText.value.trim();
  if (!text) { openIncoming(); return say('Paste the message first, then tell me how to reply 💌'); }
  if (!isPro()) return upsell('Reply helper is a Pro superpower 💌');
  mood('thinking');
  bubble.textContent = '💌 Writing your reply…';
  try {
    const out = await brain({ mode: 'reply', text, intent: intent || '' });
    openPad();
    padText.value = out.text;
    listener.padBase = out.text;
    const c = to ? findContact(to, S().contacts) : null;
    if (c) {
      // Offer the send, but never auto-send: the user reads the reply first.
      say(`Here’s your reply to ${c.name} ✨ Tap send when it looks right.`);
      const b = el('a', { className: 'btn primary', href: sendTarget(null, c, out.text), textContent: `Send to ${c.name} →` });
      handoffEl.replaceChildren(b);
      handoffEl.hidden = false;
    } else {
      say('Here’s your reply ✨ Say “send it to …” or “make it funnier”.');
    }
  } catch (e) {
    if (e.message !== 'pro_required') say(e.message, { speak: false, state: 'confused' });
  }
}
$('#incoming-close').onclick = () => { incomingEl.hidden = true; };
$('#incoming-paste').onclick = async () => { if (await pasteIncoming()) say('Got it! Now tell me how to reply 💌'); };
$('#reply-row').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-intent]');
  if (b) reply(b.dataset.intent);
});

function upsell(msg) {
  if (S().freeMode) return say(chatReply('unknown'), { state: 'confused' });
  say(msg, { state: 'confused' });
  const b = el('button', { className: 'btn primary', textContent: '⭐ Try Babes Pro: $2/month' });
  b.onclick = () => openSettings(true);
  handoffEl.replaceChildren(b);
  handoffEl.hidden = false;
}

// ===========================================================================
// Pad helpers
// ===========================================================================
function openPad() { padEl.hidden = false; }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    padText.select(); document.execCommand?.('copy'); return false;
  }
}
async function sharePad() {
  const text = padText.value.trim();
  if (!text) return say('Nothing to share yet!');
  if (navigator.share) {
    try { await navigator.share({ text }); } catch {}
  } else { await copy(text); toast('Copied!'); }
}
$('#pad-close').onclick = () => { padEl.hidden = true; if (listener.dictating) listener.stopDictation(); };
$('#magic-row').addEventListener('click', (e) => { const s = e.target.closest('button')?.dataset.style; if (s) magic(s); });
$('.send-row').addEventListener('click', async (e) => {
  const kind = e.target.closest('button')?.dataset.send;
  if (!kind) return;
  const text = padText.value.trim();
  if (!text) return toast('The pad is empty');
  if (kind === 'copy') { await copy(text); return toast('Copied 📋'); }
  if (kind === 'share') return sharePad();
  await copy(text);
  const href = kind === 'sms' ? urls.sms('', text) : kind === 'whatsapp' ? urls.whatsappShare(text) : kind === 'mail' ? urls.email('', '', text) : urls.tweet(text);
  window.location.href = href;
});

// ===========================================================================
// Timers (run while Babes is open; a chime + notification when done)
// ===========================================================================
let audioCtx;
function chime() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175, 1568, 1175, 1568].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.18 + 0.3);
      o.connect(g).connect(audioCtx.destination);
      o.start(audioCtx.currentTime + i * 0.18); o.stop(audioCtx.currentTime + i * 0.18 + 0.32);
    });
  } catch {}
}
function fmt(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}h ${m}m` : m ? `${m} min${s ? ` ${s}s` : ''}` : `${s} seconds`;
}
function startTimer(seconds, label) {
  const end = Date.now() + seconds * 1000;
  say(`${label === 'Timer' ? 'Timer' : `Reminder “${label}”`} set for ${fmt(seconds)} ⏰ Keep me open and I'll ring!`);
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  const tick = setInterval(() => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    if (left > 0) return;
    clearInterval(tick);
    chime();
    say(label === 'Timer' ? "Ding ding! Time's up! ⏰" : `Hey! Time to ${label} ⏰`);
    if ('Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker?.ready.then((r) => r.showNotification(`${S().name} ⏰`, { body: label === 'Timer' ? "Time's up!" : label, icon: '/icons/icon-192.png' })).catch(() => {});
    }
  }, 500);
}

// ===========================================================================
// Notes / lists
// ===========================================================================
function addNote(text) {
  store.set({ notes: [...S().notes, { text, at: Date.now() }].slice(-200) });
  renderLists();
}

// ===========================================================================
// Settings
// ===========================================================================
const dlg = $('#settings');
function openSettings(scrollToPro = false) {
  $('#set-name').value = S().name;
  $('#set-voice').checked = S().voice;
  $('#set-peek').checked = S().peek;
  $('#set-sounds').checked = S().sounds;
  $('#set-feel').checked = S().feel;
  $('#set-sense').value = S().tapSense;
  $('#set-wake').checked = S().wake;
  $('#set-auto').checked = S().autoOpen;
  $('#set-bridge').checked = S().bridge;
  $('#set-lang').value = S().lang;
  renderLists();
  dlg.showModal();
  if (scrollToPro) $('#pro-card').scrollIntoView({ block: 'start' });
}
$('#btn-settings').onclick = () => openSettings();
$('#set-name').onchange = (e) => {
  const name = e.target.value.trim().replace(/[^\p{L}\p{N} ]/gu, '') || 'Babes';
  store.set({ name }); applyName();
};
$('#set-voice').onchange = (e) => store.set({ voice: e.target.checked });
$('#set-sounds').onchange = (e) => store.set({ sounds: e.target.checked });
$('#set-sense').onchange = (e) => { store.set({ tapSense: e.target.value }); setSensitivity(e.target.value); };
$('#set-feel').onchange = async (e) => { const on = e.target.checked && (await enableFeel()); e.target.checked = on; store.set({ feel: on }); if (e.target.checked !== on || (!on && e.target.checked)) toast('Motion access was not allowed'); };
$('#set-peek').onchange = (e) => { store.set({ peek: e.target.checked }); applyPeek(); };
$('#set-wake').onchange = (e) => store.set({ wake: e.target.checked });
$('#set-auto').onchange = (e) => store.set({ autoOpen: e.target.checked });
$('#set-bridge').onchange = (e) => store.set({ bridge: e.target.checked });
$('#set-lang').onchange = (e) => { store.set({ lang: e.target.value }); if (listener.active) listener._spawn(); };
$('#skins').addEventListener('click', (e) => {
  const b = e.target.closest('[data-skin]');
  if (!b) return;
  if (b.classList.contains('pro') && !isPro() && !S().freeMode) { toast('That color is a Pro perk 🎨'); return; }
  store.set({ skin: b.dataset.skin }); applySkin();
});
$('#c-add').onclick = () => {
  const name = $('#c-name').value.trim();
  const phone = $('#c-phone').value.trim();
  if (!name || (!phone && !$('#c-email').value.trim())) return toast('Add a name and a phone or email');
  const nicknames = $('#c-nick').value.split(',').map((s) => s.trim()).filter(Boolean);
  const contacts = S().contacts.filter((c) => c.name.toLowerCase() !== name.toLowerCase());
  contacts.push({ name, phone, email: $('#c-email').value.trim(), nicknames });
  store.set({ contacts });
  ['#c-name', '#c-phone', '#c-email', '#c-nick'].forEach((s) => ($(s).value = ''));
  renderLists();
  toast(`${name} added 💛`);
};
$('#btn-wipe').onclick = () => {
  if (!confirm('Erase all of Babes’ data on this phone? (This won’t cancel a subscription.)')) return;
  localStorage.removeItem(KEY);
  location.reload();
};

function listItem(title, sub, onDelete) {
  const del = el('button', { type: 'button', textContent: '✕', ariaLabel: 'Delete' });
  del.onclick = onDelete;
  return el('div', { className: 'item' }, el('div', {}, title, sub ? el('small', { textContent: sub }) : ''), del);
}
function renderLists() {
  $('#contact-list').replaceChildren(...S().contacts.map((c, i) =>
    listItem(c.name, [c.phone, c.email, c.nicknames?.length ? `aka ${c.nicknames.join(', ')}` : ''].filter(Boolean).join(' · '), () => {
      store.set({ contacts: S().contacts.filter((_, j) => j !== i) }); renderLists();
    })));
  $('#custom-list').replaceChildren(...(S().custom.length ? S().custom.map((c, i) =>
    listItem(`“${c.phrase}”`, `→ ${c.action}`, () => { store.set({ custom: S().custom.filter((_, j) => j !== i) }); renderLists(); }))
    : [el('p', { className: 'tiny', textContent: 'Nothing taught yet.' })]));
  $('#notes-list').replaceChildren(...(S().notes.length ? S().notes.slice().reverse().slice(0, 30).map((n) =>
    listItem(n.text, new Date(n.at).toLocaleString(), () => { store.set({ notes: S().notes.filter((x) => x.at !== n.at) }); renderLists(); }))
    : [el('p', { className: 'tiny', textContent: 'Say “note …” to save one.' })]));
}

// ===========================================================================
// Pro: Stripe Checkout + signed pass (no accounts, no passwords)
// ===========================================================================
async function api(path, body, auth = false) {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${S().pro?.token}` } : {}) },
    body: JSON.stringify(body || {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
$('#btn-upgrade').onclick = async () => {
  try { const { url } = await api('/api/checkout'); location.href = url; } catch (e) { toast(e.message); }
};
$('#btn-code').onclick = async () => {
  try {
    const p = await api('/api/verify', { code: $('#code-input').value });
    store.set({ pro: p }); applyPro(); toast('Welcome to Pro! ✨'); say('Yay! I just got smarter ✨');
  } catch (e) { toast(e.message); }
};
$('#btn-manage').onclick = async () => {
  try { const { url } = await api('/api/portal', {}, true); location.href = url; } catch (e) { toast(e.message); }
};
function applyPro() {
  const pro = isPro();
  const free = S().freeMode;
  document.body.classList.toggle('is-pro', pro || free);
  $('#free-card').hidden = !free;
  $('#pro-card').hidden = free;
  $('#pro-badge').hidden = !pro || free || !!S().pro?.free;
  $('#pro-actions').hidden = pro;
  $('#pro-active').hidden = !pro;
  if (pro) { handoffEl.hidden = true; handoffEl.replaceChildren(); }
  if (!pro && !free && S().skin !== 'peach') { store.set({ skin: 'peach' }); applySkin(); }
}
async function getFreePass() {
  try {
    const p = await api('/api/verify', { free: true });
    store.set({ pro: p, freeMode: true });
  } catch (e) {
    if (e.message === 'free_off') store.set({ freeMode: false });
  }
  applyPro();
}
async function checkProOnLoad() {
  const params = new URLSearchParams(location.search);
  const sid = params.get('session_id');
  if (sid) {
    history.replaceState({}, '', '/');
    try {
      const p = await api('/api/verify', { session_id: sid });
      store.set({ pro: p }); applyPro();
      say("Yay, you're Pro! I can understand anything now ✨");
    } catch (e) { toast(e.message); }
  } else if (params.get('checkout') === 'cancelled') {
    history.replaceState({}, '', '/');
  }
  if (S().freeMode !== false && (!S().pro || S().pro.free)) {
    if (!isPro()) return getFreePass();
  }
  // Refresh the pass when it's within 5 days of expiring
  const p = S().pro;
  if (p && p.exp * 1000 - Date.now() < 5 * 86400e3) {
    try { store.set({ pro: await api('/api/verify', { token: p.token }) }); } catch (e) { if (e.message === 'free_off') store.set({ freeMode: false }); if (p.exp * 1000 < Date.now()) store.set({ pro: null }); }
    applyPro();
  }
}

// ===========================================================================
// Look & feel
// ===========================================================================
function applySkin() {
  document.body.dataset.skin = S().skin;
  document.querySelectorAll('.skin').forEach((b) => b.setAttribute('aria-current', String(b.dataset.skin === S().skin)));
  const meta = document.querySelector('meta[name=theme-color]');
  meta.content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#fbe1e7';
}
function applyName() {
  document.querySelectorAll('.buddy-name').forEach((n) => (n.textContent = S().name));
  pip.setAttribute('aria-label', `Talk to ${S().name}`);
}
// ===========================================================================
// Peek widget: Babes hides at the screen edge. Tap = slide out and listen.
// Drag up/down to move it, across the screen to switch sides.
// ===========================================================================
let tuckTimer, bubbleTimer;
function applyPeek() {
  const b = document.body;
  b.classList.toggle('peek', S().peek);
  b.classList.toggle('peek-left', S().peek && S().peekSide === 'left');
  b.classList.remove('peek-open');
  b.style.setProperty('--peek-y', `${S().peekY}%`);
}
function scheduleTuck() {
  clearTimeout(tuckTimer);
  tuckTimer = setTimeout(() => {
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    const busy = listener.active || typing || dlg.open || speechSynthesis?.speaking || pip.dataset.state === 'thinking';
    if (busy) return scheduleTuck();
    document.body.classList.remove('peek-open');
  }, 12000);
}
function flashBubble() {
  if (!S().peek) return;
  document.body.classList.add('bubble-on');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => document.body.classList.remove('bubble-on'), 6000);
  if (document.body.classList.contains('peek-open')) scheduleTuck();
}
// Babes' body: gestures (tap, double tap, hard tap, hold, rub, drag) and reactions.
const clampY = (y) => Math.round(Math.min(85, Math.max(15, (y / innerHeight) * 100)));
function play(name) {
  if (S().peek && name !== 'hug-end') { document.body.classList.add('peek-open'); scheduleTuck(); }
  react(pip, name, {
    say: (t) => say(t, { speak: false, state: 'idle' }),
    sounds: S().sounds,
    voice: S().voice && 'speechSynthesis' in window ? (t) => talk(t, { vocal: true }) : null,
    onSulk: (ms) => {
      if (!S().peek) return;
      document.body.classList.remove('peek-open');
      document.body.classList.add('hiding');
      setTimeout(() => document.body.classList.remove('hiding'), ms);
    },
  });
}
initBabes(pip, {
  onTap: () => talkTap(),
  onReact: play,
  canMove: () => S().peek,
  onMove: (x, y) => {
    document.body.style.setProperty('--peek-y', `${clampY(y)}%`);
    document.body.classList.toggle('peek-left', x < innerWidth / 2);
  },
  onMoveEnd: (x, y) => store.set({ peekY: clampY(y), peekSide: x < innerWidth / 2 ? 'left' : 'right' }),
});
pip.addEventListener('pointerdown', () => { if (S().feel) enableFeel(); });
$('#play').addEventListener('click', (e) => { const b = e.target.closest('[data-react]'); if (b) play(b.dataset.react); });
setSensitivity(S().tapSense);
startPeekActs(() => {
  const b = document.body.classList;
  return S().peek && b.contains('peek') && !b.contains('peek-open') && !b.contains('hiding') && !pip.dataset.react && !listener.active;
});
$('.mini-pip').innerHTML = pip.querySelector('svg').innerHTML;
// Keep Babes clear of the pad and the reply card while they're on screen.
const syncCards = () => document.body.classList.toggle('cards-open', !padEl.hidden || !$('#incoming').hidden);
new MutationObserver(syncCards).observe(padEl, { attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(syncCards).observe($('#incoming'), { attributes: true, attributeFilter: ['hidden'] });
for (const sel of ['#type-input', '#pad-text', '#incoming-text']) $(sel)?.addEventListener('focus', () => S().peek && document.body.classList.add('peek-open'));

function setHandsFreeUI(on) { $('#btn-handsfree').setAttribute('aria-pressed', String(on)); }

// ===========================================================================
// Wiring
// ===========================================================================
// Keyboard (Enter/Space) still talks; pointer taps go through the gesture engine.
pip.addEventListener('click', (e) => { if (e.detail === 0) talkTap(); });
function talkTap() {
  if (S().peek) { document.body.classList.add('peek-open'); scheduleTuck(); }
  audioCtx ||= (window.AudioContext || window.webkitAudioContext) && new (window.AudioContext || window.webkitAudioContext)();
  if (listener.dictating) return listener.stopDictation();
  if (listener.active && !listener.handsFree) return listener.stop();
  if (listener.handsFree) { mood('happy', 800); return say(S().wake ? `I'm listening for “hey ${S().name}”!` : "I'm all ears!", { speak: false }); }
  speechSynthesis?.cancel();
  transcriptEl.textContent = '';
  listener.start();
  bubble.textContent = 'I’m listening…';
}
$('#btn-handsfree').onclick = () => {
  if (listener.handsFree) { listener.stop(); setHandsFreeUI(false); return say('Hands-free off. Tap me to talk.', { speak: false }); }
  listener.start({ handsFree: true });
  setHandsFreeUI(listener.active);
  if (listener.active) say(S().wake ? `Hands-free on! Say “hey ${S().name}, …”` : 'Hands-free on! Just talk to me 🎧', { speak: false, state: 'listening' });
};
$('#type-form').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#type-input').value.trim();
  if (!v) return;
  $('#type-input').value = '';
  $('#type-input').blur();
  transcriptEl.textContent = `“${v}”`;
  run(parse(v, { wakeName: S().name.toLowerCase(), customCommands: S().custom }), v);
};
$('#hints').addEventListener('click', (e) => {
  const t = e.target.closest('button')?.textContent;
  if (t) { $('#type-input').value = t; $('#type-input').focus(); }
});

// Consent gate
$('#consent-check').onchange = (e) => ($('#consent-go').disabled = !e.target.checked);
$('#consent-go').onclick = async () => {
  store.set({ consent: true });
  if ($('#consent-feel').checked) store.set({ feel: await enableFeel() });
  try {
    // Ask for the mic once up front so the iOS prompt appears now, in context.
    const stream = await navigator.mediaDevices?.getUserMedia({ audio: true });
    stream?.getTracks().forEach((t) => t.stop());
  } catch {}
  showApp();
  say(`Yay! I'm ${S().name} 💗 Tap me to talk, or rub my tummy…`);
};

function showApp() {
  $('#consent').hidden = true;
  $('#app').hidden = false;
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (ios && !standalone && !localStorage.getItem('pip.installHint')) $('#install-hint').hidden = false;
}
$('#install-close').onclick = () => { $('#install-hint').hidden = true; localStorage.setItem('pip.installHint', '1'); };

// "Hey Siri, Babes" Shortcut and links: /?say=open instagram runs that phrase once.
// Teaching and clearing are skipped so a shared link can't change Babes' settings.
function runFromLink() {
  const q = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.slice(1)); // #say= never leaves the phone
  const params = q.has('say') ? q : h.has('say') ? h : null;
  if (!params || !S().consent) return;
  const said = (params.get('say') || '').slice(0, 300).trim();
  history.replaceState({}, '', location.pathname);
  if (!said) return;
  const a = parse(said, { wakeName: S().name.toLowerCase(), customCommands: S().custom });
  if (a.type === 'teach' || a.type === 'clear') return say('Say that one to me directly 🙂');
  transcriptEl.textContent = `“${said}”`;
  run(a, said);
}

// Boot
applySkin();
applyPeek();
applyName();
applyPro();
if (S().consent) { showApp(); runFromLink(); } else $('#consent').hidden = false;
window.addEventListener('hashchange', runFromLink);
$('#siri-url').textContent = `${location.origin}/api/do?say=`;
$('#siri-copy').onclick = async () => { await copy($('#siri-url').textContent); toast('Link copied 📋'); };
checkProOnLoad();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
window.__pip = { run, parse, store, APPS }; // handy for debugging in Safari Web Inspector
