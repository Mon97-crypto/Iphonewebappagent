// Babes' brain-on-device: turns a spoken phrase into an action.
// Pure functions only (no DOM), so it runs in the browser and in `node --test`.
import { chatTopic } from './chat.js';

// ---------------------------------------------------------------------------
// App catalog. `scheme` opens the installed app; `web` is the fallback.
// Aliases are what people actually say ("insta", "yt", "gram"...).
// ---------------------------------------------------------------------------
export const APPS = [
  { id: 'instagram', name: 'Instagram', aliases: ['insta', 'ig', 'gram', 'instagram'], scheme: 'instagram://app', web: 'https://instagram.com' },
  { id: 'whatsapp', name: 'WhatsApp', aliases: ['whatsapp', 'whats app', 'wa', 'whatsapp messenger'], scheme: 'whatsapp://', web: 'https://web.whatsapp.com' },
  { id: 'youtube', name: 'YouTube', aliases: ['youtube', 'yt', 'you tube'], scheme: 'youtube://', web: 'https://youtube.com' },
  { id: 'tiktok', name: 'TikTok', aliases: ['tiktok', 'tik tok', 'tick tock'], scheme: 'snssdk1233://', web: 'https://tiktok.com' },
  { id: 'snapchat', name: 'Snapchat', aliases: ['snapchat', 'snap'], scheme: 'snapchat://', web: 'https://snapchat.com' },
  { id: 'x', name: 'X', aliases: ['twitter', 'x', 'tweeter'], scheme: 'twitter://', web: 'https://x.com' },
  { id: 'facebook', name: 'Facebook', aliases: ['facebook', 'fb'], scheme: 'fb://', web: 'https://facebook.com' },
  { id: 'messenger', name: 'Messenger', aliases: ['messenger', 'fb messenger'], scheme: 'fb-messenger://', web: 'https://messenger.com' },
  { id: 'telegram', name: 'Telegram', aliases: ['telegram'], scheme: 'tg://', web: 'https://web.telegram.org' },
  { id: 'spotify', name: 'Spotify', aliases: ['spotify'], scheme: 'spotify://', web: 'https://open.spotify.com' },
  { id: 'netflix', name: 'Netflix', aliases: ['netflix'], scheme: 'nflx://', web: 'https://netflix.com' },
  { id: 'reddit', name: 'Reddit', aliases: ['reddit'], scheme: 'reddit://', web: 'https://reddit.com' },
  { id: 'linkedin', name: 'LinkedIn', aliases: ['linkedin', 'linked in'], scheme: 'linkedin://', web: 'https://linkedin.com' },
  { id: 'pinterest', name: 'Pinterest', aliases: ['pinterest'], scheme: 'pinterest://', web: 'https://pinterest.com' },
  { id: 'discord', name: 'Discord', aliases: ['discord'], scheme: 'discord://', web: 'https://discord.com/app' },
  { id: 'slack', name: 'Slack', aliases: ['slack'], scheme: 'slack://', web: 'https://app.slack.com' },
  { id: 'zoom', name: 'Zoom', aliases: ['zoom'], scheme: 'zoomus://', web: 'https://zoom.us' },
  { id: 'teams', name: 'Teams', aliases: ['teams', 'microsoft teams'], scheme: 'msteams://', web: 'https://teams.microsoft.com' },
  { id: 'gmail', name: 'Gmail', aliases: ['gmail', 'google mail'], scheme: 'googlegmail://', web: 'https://mail.google.com' },
  { id: 'gmaps', name: 'Google Maps', aliases: ['google maps', 'gmaps'], scheme: 'comgooglemaps://', web: 'https://maps.google.com' },
  { id: 'chrome', name: 'Chrome', aliases: ['chrome', 'google chrome'], scheme: 'googlechrome://', web: 'https://google.com' },
  { id: 'uber', name: 'Uber', aliases: ['uber'], scheme: 'uber://', web: 'https://m.uber.com' },
  { id: 'lyft', name: 'Lyft', aliases: ['lyft'], scheme: 'lyft://', web: 'https://lyft.com' },
  { id: 'amazon', name: 'Amazon', aliases: ['amazon'], scheme: 'com.amazon.mobile.shopping://', web: 'https://amazon.com' },
  { id: 'paypal', name: 'PayPal', aliases: ['paypal', 'pay pal'], scheme: 'paypal://', web: 'https://paypal.com' },
  { id: 'venmo', name: 'Venmo', aliases: ['venmo'], scheme: 'venmo://', web: 'https://venmo.com' },
  { id: 'duolingo', name: 'Duolingo', aliases: ['duolingo'], scheme: 'duolingo://', web: 'https://duolingo.com' },
  { id: 'threads', name: 'Threads', aliases: ['threads'], scheme: 'barcelona://', web: 'https://threads.net' },
  { id: 'chatgpt', name: 'ChatGPT', aliases: ['chatgpt', 'chat gpt'], scheme: 'chatgpt://', web: 'https://chatgpt.com' },
  { id: 'claude', name: 'Claude', aliases: ['claude'], scheme: 'claude://', web: 'https://claude.ai' },
  // Apple apps
  { id: 'maps', name: 'Maps', aliases: ['maps', 'apple maps', 'map'], scheme: 'maps://', web: 'https://maps.apple.com' },
  { id: 'music', name: 'Music', aliases: ['music', 'apple music'], scheme: 'music://', web: 'https://music.apple.com' },
  { id: 'messages', name: 'Messages', aliases: ['messages', 'imessage', 'texts', 'sms'], scheme: 'sms:', web: null },
  { id: 'phone', name: 'Phone', aliases: ['phone', 'dialer'], scheme: 'tel:', web: null },
  { id: 'facetime', name: 'FaceTime', aliases: ['facetime', 'face time'], scheme: 'facetime://', web: null },
  { id: 'mail', name: 'Mail', aliases: ['mail', 'email', 'apple mail'], scheme: 'message://', web: null },
  { id: 'calendar', name: 'Calendar', aliases: ['calendar', 'cal'], scheme: 'calshow://', web: null },
  { id: 'photos', name: 'Photos', aliases: ['photos', 'gallery', 'pictures'], scheme: 'photos-redirect://', web: null },
  { id: 'notes', name: 'Notes', aliases: ['notes', 'apple notes'], scheme: 'mobilenotes://', web: null },
  { id: 'reminders', name: 'Reminders', aliases: ['reminders'], scheme: 'x-apple-reminderkit://', web: null },
  { id: 'shortcuts', name: 'Shortcuts', aliases: ['shortcuts'], scheme: 'shortcuts://', web: null },
  { id: 'appstore', name: 'App Store', aliases: ['app store', 'appstore'], scheme: 'itms-apps://', web: 'https://apps.apple.com' },
  { id: 'podcasts', name: 'Podcasts', aliases: ['podcasts', 'podcast'], scheme: 'podcasts://', web: null },
  { id: 'wallet', name: 'Wallet', aliases: ['wallet', 'apple wallet'], scheme: 'shoebox://', web: null },
  { id: 'settings', name: 'Settings', aliases: ['settings', 'preferences'], scheme: 'App-prefs:', web: null },
  { id: 'files', name: 'Files', aliases: ['files'], scheme: 'shareddocuments://', web: null },
  { id: 'safari', name: 'Safari', aliases: ['safari', 'browser'], scheme: 'x-web-search://', web: 'https://google.com' },
];

const ALIAS_INDEX = (() => {
  const m = new Map();
  for (const app of APPS) for (const a of app.aliases) m.set(a, app);
  return m;
})();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const enc = encodeURIComponent;

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.!?,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Strip polite filler so "hey babes could you please open insta for me" -> "open insta".
export function stripFiller(text, wakeName = 'babes') {
  let t = normalize(text);
  // "babes" is often heard as "babe" or "babe's": accept those too.
  const name = String(wakeName).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/s$/, '');
  const wake = new RegExp(`^(hey|hi|okay|ok|yo)?\\s*${name}(?:'?s)?\\b[ ,]*`, 'iu');
  t = t.replace(wake, '');
  t = t.replace(/^(can you|could you|would you|will you|please|pls|i want to|i wanna|i'd like to|let's|lets)\s+/g, '');
  t = t.replace(/^(please)\s+/g, '');
  // Trailing "please" is always filler; "thanks" is kept when it's part of words being sent ("reply no thanks").
  const carriesMessage = /\b(saying|say|says|that|reply|respond|answer|back|type|write|dictate|note|remember)\b/.test(t);
  t = t.replace(/\s+(please|pls|for me)$/g, '');
  if (!carriesMessage) t = t.replace(/\s+(thanks|thank you)$/g, '');
  t = t.replace(/\s+(please|pls|for me)$/g, '');
  return t.trim();
}

export function findApp(phrase) {
  const p = normalize(phrase).replace(/^(the|my)\s+/, '').replace(/\s+app$/, '');
  if (ALIAS_INDEX.has(p)) return ALIAS_INDEX.get(p);
  // Loose match: "insta please" / "open up instagram now"
  for (const [alias, app] of ALIAS_INDEX) {
    if (alias.length > 2 && new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(p)) return app;
  }
  return null;
}

export function findContact(name, contacts = []) {
  const n = normalize(name).replace(/^(my)\s+/, '');
  if (!n) return null;
  return (
    contacts.find((c) => normalize(c.name) === n) ||
    contacts.find((c) => (c.nicknames || []).some((k) => normalize(k) === n)) ||
    contacts.find((c) => normalize(c.name).split(' ')[0] === n) ||
    null
  );
}

const digits = (s) => String(s || '').replace(/[^\d+]/g, '');

const WORD_NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, sixty: 60, half: 0.5 };

export function parseDuration(text) {
  const t = normalize(text);
  let total = 0;
  const re = /(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty five|forty|sixty|half)\s*(?:an?\s+)?(hours?|hrs?|minutes?|mins?|seconds?|secs?)/g;
  let m;
  while ((m = re.exec(t))) {
    const n = isNaN(Number(m[1])) ? WORD_NUMBERS[m[1]] : Number(m[1]);
    const unit = m[2][0];
    total += n * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1);
  }
  if (/half an hour/.test(t)) total += total ? 0 : 1800;
  return total > 0 ? Math.round(total) : null;
}

// ---------------------------------------------------------------------------
// Intent rules. Order matters: most specific first.
// Each returns an action object or null.
// ---------------------------------------------------------------------------
const RULES = [
  // Custom shortcuts the user taught Babes ("when I say X do Y") are handled in parse().

  // Hands-free control
  (t) => (/^(stop|cancel|never ?mind|nevermind|shush|quiet|stop listening|go to sleep|sleep|stop typing|done typing|that's it)$/.test(t) ? { type: 'stop' } : null),
  (t) => (/^(help|what can you do|commands)$/.test(t) ? { type: 'help' } : null),

  // Reply helper: user pastes a message they got, then "reply saying no but nicely".
  // Sits before dictation/send/text/search so "write back ...", "text back ok", "answer saying ..." land here.
  (t) => (/^(?:paste(?: (?:it|that|this|(?:the |my )?(?:message|text)))?|i got (?:a |this )?(?:message|text)|here(?:'s| is) (?:a |the )?(?:message|text))$/.test(t) ? { type: 'pasteIncoming' } : null),
  (t) => {
    const m = t.match(/^(?:help me )?((?:write|send|draft|give me|make)(?: me)? (?:a |an )?(?:reply|response|answer)|reply(?: back)?|respond|answer|write back|text back|message back)(?:\s+(.*))?$/);
    if (!m) return null;
    const rest = (m[2] || '').trim();
    const SAY = '(?:saying|that says|that|with|to say|and say|say)';
    const WHO = '(?:it|this|that|them|him|her|this message|that message|the message|this text|that text)';
    let s = rest.match(new RegExp(`^(?:back )?to (.+?) ${SAY} (.+)$`)) || rest.match(new RegExp(`^()${SAY} (.+)$`));
    if (s) return { type: 'reply', intent: s[2], to: s[1] && !new RegExp(`^${WHO}$`).test(s[1]) ? s[1] : null };
    if (!rest || new RegExp(`^(?:back )?to ${WHO}$`).test(rest)) return { type: 'reply', intent: '', to: null };
    s = rest.match(/^(?:back )?to (\S+)$/);
    if (s) return { type: 'reply', intent: '', to: s[1] };
    if (m[1] === 'answer') return null; // "answer the phone" is not a reply request
    return { type: 'reply', intent: rest, to: null };
  },

  // Dictation: "type ...", "write ...", "take this down ...", "dictate"
  (t) => {
    const m = t.match(/^(?:type|write|dictate|take (?:this )?down|jot down|start typing|start writing)(?:\s+(?:this|that|out))?\s*:?\s*(.*)$/);
    return m ? { type: 'dictate', text: m[1] || '' } : null;
  },

  // Magic rewrite of what's in the pad: "make it funnier", "make it formal", "translate it to spanish", "fix it"
  (t) => {
    let m = t.match(/^(?:make (?:it|this|that)|rewrite (?:it|this|that)(?: to be| as)?)\s+(.+)$/);
    if (m) return { type: 'rewrite', style: m[1] };
    m = t.match(/^(?:translate (?:it|this|that)?\s*(?:in)?to|say (?:it|this|that) in)\s+(.+)$/);
    if (m) return { type: 'rewrite', style: `translated to ${m[1]}` };
    if (/^(fix|polish|clean up|tidy) (it|this|that|it up|this up)$/.test(t)) return { type: 'rewrite', style: 'polished, with grammar and punctuation fixed' };
    return null;
  },

  // Photos: "send a photo on whatsapp", "attach a pic and send it to mom on whatsapp", "share my last selfie"
  (t) => {
    const PIC = '(?:a |an |the |my |some |one )?(?:(?:last|latest|recent|new) )?(photo|picture|pic|selfie|image|screenshot|video)s?\\b(.*)';
    // "send mom a photo on whatsapp" -> same as "send a photo to mom on whatsapp"
    const who = t.match(new RegExp(`^(?:send|text) (?!(?:me|it|this|that|a|an|the|my|some|one|last|latest|recent|new) )([a-z]+) ${PIC}$`));
    if (who) t = `send a ${who[2]}${who[3]} to ${who[1]}`;
    const m = t.match(new RegExp(`^(?:send|share|attach|post|pick|choose|select)(?: me)? ${PIC}$`));
    if (!m) return null;
    const rest = m[2].replace(/^\s*(?:and|then|&)\s+(?:send|share|post)(?: (?:it|that|them|this))?/, ' ');
    const APPS_RE = '(whatsapp|whats app|instagram|insta|telegram|messages|imessage|snapchat|messenger|mail|email)';
    const via = rest.match(new RegExp(`\\b(?:on|via|through|in|using|with|to) ${APPS_RE}\\b`));
    const to = rest.replace(new RegExp(`\\b(?:on|via|through|in|using|with|to) ${APPS_RE}\\b`, 'g'), ' ').match(/\bto ([a-z][\w' ]*?)\s*$/);
    return { type: 'sharePhoto', kind: m[1] === 'video' ? 'video' : 'photo', via: via ? via[1].replace(' ', '') : null, to: to ? to[1].trim() : null };
  },

  // Send / share what's in the pad: "send it to mom", "send that on whatsapp to sam", "copy it", "post it"
  (t) => {
    if (/^(copy|copy it|copy that|copy this)$/.test(t)) return { type: 'copy' };
    if (/^(clear|clear it|start over|erase( it)?|delete( it)?)$/.test(t)) return { type: 'clear' };
    if (/^(share|share it|share this|share that)$/.test(t)) return { type: 'share' };
    if (/^(read it|read it back|read that|what did i say)$/.test(t)) return { type: 'readback' };
    const m = t.match(/^(?:send|text|message) (?:it|this|that)(?: (?:on|via|through|in|with) (\w[\w ]*?))?(?: to (.+?))?(?: (?:on|via|through|in) (\w[\w ]*))?$/);
    if (m) return { type: 'sendPad', via: (m[1] || m[3] || '').trim() || null, to: (m[2] || '').trim() || null };
    const p = t.match(/^(?:post|tweet) (?:it|this|that)(?: (?:on|to) (\w+))?$/);
    if (p) return { type: 'sendPad', via: p[1] || 'x', to: null };
    return null;
  },

  // Calls: "call mom", "facetime sam", "call 555 1234"
  (t) => {
    const m = t.match(/^(?:call|ring|phone|dial)\s+(.+?)(?:\s+on speaker)?$/);
    if (m) return { type: 'call', to: m[1], video: false };
    const f = t.match(/^(?:facetime|video call)\s+(.+)$/);
    if (f) return { type: 'call', to: f[1], video: true };
    return null;
  },

  // WhatsApp a person: "whatsapp mom i'm on my way", "send a whatsapp to sam saying hi"
  (t) => {
    let m = t.match(/^(?:whatsapp|send (?:a )?whatsapp(?: message)? to|message (.+?) on whatsapp)\s*(.*)$/);
    if (!m) return null;
    if (m[1]) return { type: 'message', via: 'whatsapp', to: m[1], body: m[2].replace(/^(saying|that)\s+/, '') };
    const rest = m[2];
    const s = rest.match(/^(.+?)\s+(?:saying|that|say)\s+(.+)$/);
    if (s) return { type: 'message', via: 'whatsapp', to: s[1], body: s[2] };
    return { type: 'message', via: 'whatsapp', to: rest, body: '', needsSplit: true };
  },

  // Texting: "text mom i'm running late", "send a message to sam saying hi", "tell dad i love him"
  (t) => {
    let m = t.match(/^(?:send (?:a )?(?:text|message|imessage|sms) to|text|message|imessage|tell)\s+(.+)$/);
    if (!m) return null;
    if (/^tell (me|us)\b/.test(t)) return null; // "tell me a joke" is for Babes, not a text
    const rest = m[1];
    const s = rest.match(/^(.+?)\s+(?:saying|that says|that|say)\s+(.+)$/);
    if (s) return { type: 'message', via: 'sms', to: s[1], body: s[2] };
    return { type: 'message', via: 'sms', to: rest, body: '', needsSplit: true };
  },

  // Email: "email boss subject running late", "email sam saying ..."
  (t) => {
    const m = t.match(/^(?:email|e-mail|send (?:an )?email to|mail)\s+(.+)$/);
    if (!m) return null;
    const rest = m[1];
    const s = rest.match(/^(.+?)\s+(?:saying|that|about|subject)\s+(.+)$/);
    if (s) return { type: 'email', to: s[1], body: s[2] };
    return { type: 'email', to: rest, body: '' };
  },

  // Directions: "take me home", "navigate to starbucks", "directions to the airport"
  (t) => {
    const m = t.match(/^(?:navigate to|directions to|take me to|drive to|get me to|how do i get to|route to|walk to)\s+(.+)$/);
    if (m) return { type: 'navigate', place: m[1], mode: /^walk/.test(t) ? 'w' : 'd' };
    if (/^take me home|^go home|^navigate home|^directions home/.test(t)) return { type: 'navigate', place: 'home', mode: 'd' };
    const w = t.match(/^(?:where is|find|show me)\s+(.+?)\s+(?:on (?:the )?map|nearby|near me)$/);
    if (w) return { type: 'mapsearch', query: w[1] };
    const n = t.match(/^(.+?)\s+near me$/);
    if (n) return { type: 'mapsearch', query: n[1] };
    return null;
  },

  // Music: "play drake on spotify", "play lofi", "play the weeknd on apple music"
  (t) => {
    const m = t.match(/^play\s+(.+?)(?:\s+on\s+(spotify|apple music|music|youtube|youtube music|yt))?$/);
    if (!m) return null;
    return { type: 'play', query: m[1], via: m[2] || null };
  },

  // Search: "search youtube for cats", "google how tall is everest", "look up pizza recipes"
  (t) => {
    let m = t.match(/^(?:search|look up|find)\s+(youtube|google|amazon|reddit|tiktok|instagram|insta|spotify|maps|x|twitter|pinterest|the web|web)\s+(?:for\s+)?(.+)$/);
    if (m) return { type: 'search', where: m[1], query: m[2] };
    m = t.match(/^(?:search|look up|find)\s+(.+?)\s+on\s+(youtube|google|amazon|reddit|tiktok|instagram|insta|spotify|maps|x|twitter|pinterest)$/);
    if (m) return { type: 'search', where: m[2], query: m[1] };
    m = t.match(/^(?:google|search for|search|look up)\s+(.+)$/);
    if (m) return { type: 'search', where: 'google', query: m[1] };
    return null;
  },

  // Timers & alarms (in-app, while Babes is open): "set a timer for 5 minutes", "remind me in 10 minutes to ..."
  (t) => {
    let m = t.match(/^(?:set (?:a |an )?)?(?:timer|countdown)(?: for)?\s+(.+)$/) || t.match(/^(.+?)\s+timer$/);
    if (m) {
      const s = parseDuration(m[1]);
      if (s) return { type: 'timer', seconds: s, label: 'Timer' };
    }
    m = t.match(/^remind me (?:in\s+(.+?)\s+to\s+(.+)|to\s+(.+?)\s+in\s+(.+))$/);
    if (m) {
      const s = parseDuration(m[1] || m[4]);
      if (s) return { type: 'timer', seconds: s, label: m[2] || m[3] };
    }
    m = t.match(/^remind me to\s+(.+)$/);
    if (m) return { type: 'reminder', text: m[1] };
    return null;
  },

  // Notes: "note buy milk", "remember that my parking spot is b12", "add eggs to my list"
  (t) => {
    let m = t.match(/^(?:note|take a note|make a note|note down|remember that|remember)\s*:?\s*(.+)$/);
    if (m) return { type: 'note', text: m[1] };
    m = t.match(/^add\s+(.+?)\s+to\s+(?:my\s+)?(?:shopping |grocery |to do |todo )?list$/);
    if (m) return { type: 'note', text: m[1], list: true };
    if (/^(show|read|what are) (my )?notes$/.test(t)) return { type: 'shownotes' };
    return null;
  },

  // Apple Shortcuts bridge — unlocks flashlight, Wi-Fi, focus modes, smart home...
  (t) => {
    const m = t.match(/^(?:run|start|do|trigger)\s+(?:the\s+)?(?:shortcut\s+)?(.+?)(?:\s+shortcut)?$/);
    if (m && /shortcut/.test(t)) return { type: 'shortcut', name: m[1] };
    const toggles = t.match(/^(?:turn|switch) (on|off) (?:the )?(.+)$/) || t.match(/^(?:turn|switch) (?:the )?(.+?) (on|off)$/);
    if (toggles) {
      const [state, thing] = toggles[1] === 'on' || toggles[1] === 'off' ? [toggles[1], toggles[2]] : [toggles[2], toggles[1]];
      return { type: 'shortcut', name: 'Babes Bridge', input: `${thing} ${state}`, friendly: `turn ${state} ${thing}` };
    }
    return null;
  },

  // Fun / cute stuff that Siri won't do the same way
  (t) => (/^(tell me a joke|joke|make me laugh|say something funny)$/.test(t) ? { type: 'joke' } : null),
  (t) => (/^(flip a coin|coin flip|heads or tails)$/.test(t) ? { type: 'coin' } : null),
  (t) => {
    const m = t.match(/^(?:roll (?:a )?(?:dice|die)|roll a d(\d+))$/);
    return m ? { type: 'dice', sides: Number(m[1]) || 6 } : null;
  },
  (t) => (/^(what time is it|what's the time|time)$/.test(t) ? { type: 'time' } : null),
  (t) => (/^(what's the date|what is the date|what day is it|today's date)$/.test(t) ? { type: 'date' } : null),
  (t) => (/^(i love you|you're cute|you are cute|good (girl|boy|bot)|thank you|thanks)$/.test(t) ? { type: 'affection' } : null),

  // Small talk ("how are you", "i'm sad", "good night") — answered on the phone, see chat.js.
  (t) => { const c = chatTopic(t); return c ? { type: 'chat', ...c } : null; },

  // Plain questions go to the web ("how tall is everest") — checked after time/date/jokes.
  (t) => (/^(what|what's|who|who's|whos|when|where|why|how|which|is|are|does|do|can)\b\s+\S+/.test(t) && !/^(what can you do)$/.test(t)
    ? { type: 'search', where: 'google', query: t } : null),

  // Open apps: "insta open", "open insta", "launch spotify", "insta"
  (t) => {
    let m = t.match(/^(?:open|launch|start|go to|show me|show|pull up|fire up|bring up)\s+(?:up\s+)?(.+)$/);
    if (m) {
      const app = findApp(m[1]);
      if (app) return { type: 'open', app: app.id };
      if (/^[\w-]+\.(com|org|net|io|ai|app|co|dev|me)(\/.*)?$/.test(m[1].replace(/\s+dot\s+/g, '.').replace(/\s/g, '')))
        return { type: 'url', url: 'https://' + m[1].replace(/\s+dot\s+/g, '.').replace(/\s/g, '') };
      return { type: 'open', app: null, name: m[1] };
    }
    m = t.match(/^(.+?)\s+(?:open|opens|launch|now|go)$/);
    if (m) {
      const app = findApp(m[1]);
      if (app) return { type: 'open', app: app.id };
    }
    const app = ALIAS_INDEX.get(t.replace(/\s+app$/, ''));
    if (app) return { type: 'open', app: app.id };
    return null;
  },
];


// "i'm on my way" + raw "Text Mom saying I'm on my way!" -> "I'm on my way!"
export function restoreCase(fragment, raw) {
  const src = String(raw || '').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  const i = src.toLowerCase().lastIndexOf(fragment);
  if (i < 0) return fragment;
  let end = i + fragment.length;
  if (/^[.!?,;:]+$/.test(src.slice(end))) end = src.length; // keep trailing punctuation
  return src.slice(i, end);
}

// ---------------------------------------------------------------------------
// parse(): the main entry. Returns { type, ... } or { type: 'unknown' }.
// ---------------------------------------------------------------------------
export function parse(raw, { wakeName = 'babes', customCommands = [] } = {}) {
  const t = stripFiller(raw, wakeName);
  if (!t) return { type: 'empty' };

  // User-taught phrases win ("bedtime" -> "turn on do not disturb")
  const custom = customCommands.find((c) => normalize(c.phrase) === t);
  if (custom) return { type: 'custom', phrase: custom.phrase, then: custom.action };

  // Teaching: "when i say bedtime turn on do not disturb" / "teach bedtime as open spotify"
  const teach = t.match(/^(?:when i say|if i say|teach(?: you)?)\s+(.+?)\s+(?:then |you |as |do |means )+(.+)$/);
  if (teach) return { type: 'teach', phrase: teach[1].replace(/^["']|["']$/g, ''), action: teach[2] };

  for (const rule of RULES) {
    const r = rule(t);
    if (r) {
      // Matching runs on lowercase text; give message bodies back their real casing and punctuation.
      for (const k of ['body', 'text', 'label', 'intent']) if (r[k]) r[k] = restoreCase(r[k], raw);
      return { ...r, text_: t };
    }
  }
  return { type: 'unknown', text: t };
}

// ---------------------------------------------------------------------------
// Split "mom i'm running late" into recipient + body using known contacts.
// ---------------------------------------------------------------------------
export function splitRecipient(rest, contacts = []) {
  const words = normalize(rest).split(' ');
  for (let i = Math.min(3, words.length); i >= 1; i--) {
    const who = words.slice(0, i).join(' ');
    const c = findContact(who, contacts);
    if (c) return { contact: c, to: who, body: words.slice(i).join(' ') };
  }
  // Raw phone number at the start
  const num = rest.match(/^\s*([+\d][\d\s-]{5,})\s*(.*)$/);
  if (num) return { contact: { name: num[1].trim(), phone: digits(num[1]) }, to: num[1].trim(), body: num[2] };
  // Unknown person: first word is the name
  return { contact: null, to: words[0], body: words.slice(1).join(' ') };
}

// ---------------------------------------------------------------------------
// URL builders — what actually leaves the web app.
// ---------------------------------------------------------------------------
export const urls = {
  open(appId) {
    const app = APPS.find((a) => a.id === appId);
    return app ? { primary: app.scheme, fallback: app.web, name: app.name } : null;
  },
  sms(phone, body) {
    // iOS uses `&body=` after the recipient
    return `sms:${digits(phone)}${body ? `&body=${enc(body)}` : ''}`;
  },
  whatsapp(phone, body) {
    const p = digits(phone).replace(/^\+/, '');
    return `https://wa.me/${p}${body ? `?text=${enc(body)}` : ''}`;
  },
  whatsappShare(body) {
    return `whatsapp://send?text=${enc(body || '')}`;
  },
  telegramShare(body) {
    return `tg://msg?text=${enc(body || '')}`;
  },
  tweet(body) {
    return `https://x.com/intent/post?text=${enc(body || '')}`;
  },
  email(to, subject, body) {
    const q = [];
    if (subject) q.push(`subject=${enc(subject)}`);
    if (body) q.push(`body=${enc(body)}`);
    return `mailto:${to || ''}${q.length ? '?' + q.join('&') : ''}`;
  },
  call(phone, video = false) {
    return video ? `facetime://${digits(phone) || phone}` : `tel:${digits(phone)}`;
  },
  navigate(place, mode = 'd') {
    return `maps://?daddr=${enc(place)}&dirflg=${mode}`;
  },
  mapsearch(q) {
    return `maps://?q=${enc(q)}`;
  },
  search(where, q) {
    const Q = enc(q);
    switch (where) {
      case 'youtube': case 'yt': return { primary: `youtube://results?search_query=${Q}`, fallback: `https://www.youtube.com/results?search_query=${Q}` };
      case 'amazon': return { primary: `https://www.amazon.com/s?k=${Q}` };
      case 'reddit': return { primary: `https://www.reddit.com/search/?q=${Q}` };
      case 'tiktok': return { primary: `https://www.tiktok.com/search?q=${Q}` };
      case 'instagram': case 'insta': return { primary: `https://www.instagram.com/explore/search/keyword/?q=${Q}` };
      case 'spotify': return { primary: `spotify:search:${Q}`, fallback: `https://open.spotify.com/search/${Q}` };
      case 'maps': return { primary: `maps://?q=${Q}` };
      case 'x': case 'twitter': return { primary: `https://x.com/search?q=${Q}` };
      case 'pinterest': return { primary: `https://www.pinterest.com/search/pins/?q=${Q}` };
      default: return { primary: `https://www.google.com/search?q=${Q}` };
    }
  },
  play(query, via) {
    const Q = enc(query);
    if (via === 'youtube' || via === 'yt' || via === 'youtube music')
      return { primary: `youtube://results?search_query=${Q}`, fallback: `https://www.youtube.com/results?search_query=${Q}` };
    if (via === 'apple music' || via === 'music')
      return { primary: `music://music.apple.com/search?term=${Q}`, fallback: `https://music.apple.com/search?term=${Q}` };
    return { primary: `spotify:search:${Q}`, fallback: `https://open.spotify.com/search/${Q}` };
  },
  shortcut(name, input) {
    return `shortcuts://run-shortcut?name=${enc(name)}${input ? `&input=text&text=${enc(input)}` : ''}`;
  },
};

// Where to send the dictation pad ("send it on whatsapp to mom")
export function sendTarget(via, contact, body) {
  const v = normalize(via || '');
  if (/whats/.test(v) || v === 'wa') return contact?.phone ? urls.whatsapp(contact.phone, body) : urls.whatsappShare(body);
  if (/telegram/.test(v)) return urls.telegramShare(body);
  if (/^(x|twitter|tweet)$/.test(v)) return urls.tweet(body);
  if (/mail/.test(v)) return urls.email(contact?.email || '', '', body);
  if (/notes?/.test(v)) return urls.shortcut('Babes Bridge', `note ${body}`);
  return urls.sms(contact?.phone || '', body);
}
