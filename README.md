# 🌱 Babes: a tiny, cute voice buddy for iPhone

Babes is a web app (PWA) you add to your iPhone's Home Screen. Tap Babes, or turn on **hands-free**, and talk:

| You say | Babes does |
|---|---|
| “insta open” / “open insta” / “instagram” | Opens Instagram (50+ apps with nicknames: yt, wa, snap, gmaps…) |
| “type… *anything*… stop typing” | Writes what you say into the **dictation pad**, live |
| “make it funny” / “make it formal” / “translate it to Spanish” ✨ | **Magic Rewrite** of the pad (Pro) |
| “send it to mom on WhatsApp” / “post it” / “copy it” | Sends the pad to Messages, WhatsApp, Mail, X, Telegram, or the share sheet |
| “text mom saying I'm on my way!” | Opens Messages to Mom with the text already filled in |
| “whatsapp Sam running late” | Same, on WhatsApp |
| “call mom” / “facetime Sam” | Calls |
| “play lofi on spotify” / “take me home” / “coffee near me” | Music, directions, nearby search |
| “search youtube for cat videos” / “how tall is Everest” | Search (Pro: Babes answers out loud) |
| “set a timer for 5 minutes” / “remind me in 20 minutes to …” | Cute in-app timer with chime + notification |
| “note parking spot B12” / “add eggs to my list” | Notes saved on the phone |
| “turn on the flashlight” / “run morning shortcut” | Runs Apple Shortcuts (see **Babes Bridge**) |
| “when I say *bedtime* then *play rain sounds*” | **Teach Babes your own phrases** |
| “I'm late, tell Sam I'll be 10 minutes” | Pro AI works out what you meant and does it |

Speech-to-text is the **iPhone's own speech recognition** (WebKit's `webkitSpeechRecognition`). Babes never records or stores audio.

---

## Why people would pay $2/month when Siri is free

Siri runs commands. Babes helps you **write**, and it's a character you like having around.

1. **Talk → polished text → any app.** Dictate, say “make it sweet” or “translate to Hindi”, then “send it to mom on WhatsApp”. Siri can't rewrite your words, and it can't hand them to apps it doesn't support.
2. **It understands how you actually talk.** Pro uses Claude to turn messy requests into actions (“ugh I'm late, tell Sam 10 mins”). The free on-device parser already handles word order Siri trips on (“insta open”).
3. **You teach it.** Your own phrases and nicknames, without building Shortcuts by hand.
4. **Personality.** An animated mascot with moods, colors and a voice. It's cute, and cute sells (see Duolingo, Finch, Tamagotchi).
5. **Private by default.** Contacts, notes and taught phrases stay on the phone. Only Pro AI requests leave it, as text.

**Right now Babes is free, AI included** (`FREE_MODE` is on by default). Every device automatically gets a free AI pass. Each pass gets `FREE_DAILY_LIMIT` smart requests a day (default 20). `AI_GLOBAL_DAILY_LIMIT` (default 3000 a day per server instance, about $0.30) caps total AI spend. Pricing screens are hidden.

**When you're ready to charge**, set `FREE_MODE=0` in Vercel and redeploy. The Stripe Pro flow comes back unchanged:
- **Free:** every on-device command, dictation pad, sending, timers, notes, 3 taught phrases.
- **Pro ($2/mo):** AI that understands anything, the reply helper, Magic Rewrite and translate, spoken answers, all colors, unlimited phrases.

### Play with Babes
Babes reacts to touch: rub it to tickle (it giggles), tap twice for a smile and hearts, hold for a hug, rub slowly for pats, and tap hard and it says ow (three bonks and it sulks off for a few seconds). The “Tickle / Smile / Hug / Pat / Bonk” buttons under Babes do the same, for anyone who can't do the gestures. With the voice on, Babes giggles and says “owie!” out loud in a little-girl voice (the best female voice on the phone, pitched way up); with it off, it plays tiny Web Audio chirps.

A “hard” tap is felt with the motion sensor (iOS asks first), with 3D Touch on older iPhones, or as a quick flick across Babes; iPhones can't measure tap force otherwise. Babes learns how hard your ordinary taps jolt the phone (the last 24, stored on the phone) and calls a tap hard when its jolt is about 2× your usual and above a floor. Settings → “How hard is a hard tap?” picks Gentle, Normal or Firm.

### The peeking widget
Babes hides behind the edge of the screen, two paws curled over it, and every few seconds plays a little scene: peekaboo with a wave, a shy peek, a “boo!”, blowing a heart, or nodding off. Tap it to slide it out and talk. Drag it up or down, or across to the other side; the spot is remembered. It tucks itself away again after 12 quiet seconds. Turn this off in Settings → “Peek from the edge” to get the big centered Babes back.

iOS doesn't let any app (web or App Store) float on top of other apps, so the peeking happens inside Babes only. The closest thing outside Babes is the Home Screen icon. A real Home Screen widget would need a native iOS app.

**What AI costs you:** Babes uses **Claude Haiku 5.5** ($0.10 per million input tokens, $0.50 per million output tokens), with thinking off, low effort and short answer caps. A typical Pro request is about 700 tokens in and under 100 out, so roughly **$0.0001** (a hundredth of a cent).
- A normal user (5–10 AI requests a day) costs about **$0.02–$0.03 a month**.
- The heaviest possible user hits the daily cap (`AI_DAILY_LIMIT`, default 100) every day: about **$0.36 a month**.
- In hands-free mode, Babes only sends unrecognized speech to the AI when you say its name, so background chatter costs nothing.
- Each AI call writes one log line (`{"ai":"reply","in":…, "out":…}`) in Vercel → Logs, so you can watch real token use.
- **Your bigger cost is Stripe:** on a $2 charge, US card fees (2.9% + $0.30) are about $0.36. A yearly plan (e.g. $19/year) cuts that to about 10%.
- `CLAUDE_MODEL` switches models (e.g. `claude-sonnet-5-5` for smarter answers at ~20× the cost).

---

## What a web app can and can't do on iOS (be honest with users)

- ✅ Open apps, pre-fill texts/emails/WhatsApp, start calls, navigation, music, searches, and run **any Apple Shortcut**.
- ✅ Listen hands-free **while Babes is open on screen**, and pick up again when you come back to it.
- ❌ It **cannot type inside other apps' keyboards**, tap buttons in them, or read your screen. Only native apps with accessibility or keyboard extensions can (that's how tools like Skydive work). Babes' alternative: dictate in Babes, then one tap or one phrase hands the text to the app with the message already filled in.
- ❌ It **can't listen in the background** or when the phone is locked (iOS stops the page's mic).
  Workaround: the **“Hey Siri, Babes”** Shortcut (setup steps in Settings). Siri listens inside any app, dictates the phrase, and `/api/do?say=…` turns it into the link to open: Shortcuts opens `instagram://` etc. directly, with no “Open in…?” prompt. Phrases that need the phone's own data (contacts, photos, the pad) go back to Babes as `/#say=…`, a fragment that never reaches the server. Nothing is logged.
- ✅ **Photos:** “send a photo to mom on WhatsApp” shows a photo picker, then hands the photo to the iOS share sheet (two taps: iOS only opens the picker and share sheet from a tap). Babes can't pick the chat inside WhatsApp for you.
- ⚠️ iOS sometimes asks “Open in Instagram?” or blocks an app jump that didn't come from a tap. Babes always shows a big **“Open … →”** button as a fallback. Turn off “Open apps right away” in Settings to always confirm with a tap.
- ⚠️ Speech recognition needs iOS 14.5+. On older systems, or when it's unavailable, the text box plus the keyboard's 🎤 still works.

### Babes Bridge (the superpower)
Users make one Apple Shortcut called **Babes Bridge** that takes text input and branches on it (“flashlight on” → *Set Flashlight*, “wifi off”, “do not disturb on”, “note …”, “reminder …”, HomeKit scenes…). Then “turn on the flashlight” works. Step-by-step instructions are in Babes' Settings. **Growth idea:** publish a ready-made iCloud link for Babes Bridge so setup is one tap.

---

## Deploy to Vercel

1. Push this repo to GitHub (done), then **vercel.com/new → Import** this repository. No build settings needed: `vercel.json` serves `public/` and the functions in `api/`.
2. Add Environment Variables (see `.env.example`):
   - `APP_SECRET`: 32+ random characters (`openssl rand -hex 32`). **Required for Pro.**
   - `ANTHROPIC_API_KEY`: from the Claude Console. Powers Pro AI.
   - `STRIPE_SECRET_KEY` + `STRIPE_PRICE_ID`: in Stripe, create a Product “Babes Pro” with a **$2.00/month recurring** price. Turn on the **Customer Portal** (Settings → Billing → Customer portal) so users can cancel.
   - Optional: `TRIAL_DAYS=7`, `PRO_CODES=FOUNDER,BETA2026` (free 30-day Pro codes for testers), `CLAUDE_MODEL`, `AI_DAILY_LIMIT`, `PUBLIC_URL`.
3. Deploy, open the URL in **Safari on iPhone**, then Share → **Add to Home Screen**.

Without Stripe or Anthropic keys, the free app works fully. Pro buttons say “not configured yet”.

### How Pro works (no accounts, no database)
Stripe Checkout → back to `/?session_id=…` → `/api/verify` checks the subscription with Stripe and returns a **signed pass** (HMAC with `APP_SECRET`). The pass expires at the end of the billing period plus 3 days, and the app renews it automatically while the subscription is active. `/api/brain` accepts only valid passes. **When you scale:** add sign-in (so Pro moves between devices), a Stripe webhook, and Vercel KV/Upstash for exact rate limits.

---

## Project layout

```
public/            static PWA (served as-is)
  index.html       consent screen, mascot, dictation pad, settings
  js/commands.js   on-device command parser + URL builders (pure, tested)
  js/app.js        speech in/out, actions, Pro, timers, settings
  css/styles.css   mascot animations + 5 color skins
  sw.js, manifest.webmanifest, icons/
api/
  brain.js         Pro AI (Claude, structured output): understand anything + Magic Rewrite
  checkout.js      Stripe Checkout ($2/mo subscription)
  verify.js        issue/refresh the signed Pro pass, redeem codes
  portal.js        Stripe customer portal (manage/cancel)
test/              node --test suite for the parser
```

```bash
npm install
npm test          # parser tests
npx vercel dev    # local dev with the API (needs a Vercel login)
```

## Ideas for v2
- Ready-made Babes Bridge iCloud Shortcut link plus a 30-second onboarding video
- Daily “Babes check-in” notifications (web push) and a streak to bring users back
- More mascots and seasonal outfits as Pro cosmetics
- Reply helper: paste a message you got, then say “reply saying no but nicely”
- Sign-in and a cross-device Pro pass, plus usage analytics
