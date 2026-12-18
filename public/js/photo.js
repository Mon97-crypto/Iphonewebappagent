// "Send a photo on WhatsApp": pick a photo, then hand it to the iOS share sheet.
// A web app can't attach a file inside WhatsApp itself, and iOS only lets a page
// open the photo picker and the share sheet from a tap, so this takes two taps.

const APP_NAMES = {
  whatsapp: 'WhatsApp', instagram: 'Instagram', insta: 'Instagram', telegram: 'Telegram',
  messages: 'Messages', imessage: 'Messages', snapchat: 'Snapchat', messenger: 'Messenger',
  mail: 'Mail', email: 'Mail',
};

export function appName(via) {
  return APP_NAMES[via] || null;
}

/**
 * Shows the pick-and-send buttons in `box`.
 * @param {HTMLElement} box   the handoff area under Babes
 * @param {{kind:'photo'|'video', via:string|null, who:string|null, say:(text:string, opts?:object)=>void}} o
 */
export function photoFlow(box, { kind = 'photo', via = null, who = null, say }) {
  const app = appName(via);
  const where = app ? ` on ${app}` : '';
  const toWho = who ? ` to ${who}` : '';
  const input = Object.assign(document.createElement('input'), {
    type: 'file', accept: kind === 'video' ? 'video/*' : 'image/*', hidden: true,
  });
  const pickBtn = Object.assign(document.createElement('label'), { className: 'btn primary photo-pick' });
  pickBtn.append(`📸 Pick a ${kind}`, input);

  box.replaceChildren(pickBtn);
  box.hidden = false;
  say(`Pick a ${kind} and I'll send it${toWho}${where} 💌`);

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    const preview = document.createElement(kind === 'video' ? 'video' : 'img');
    preview.className = 'photo-thumb';
    preview.src = URL.createObjectURL(file);
    if (kind === 'video') { preview.muted = true; preview.playsInline = true; } else preview.alt = 'The photo you picked';

    const sendBtn = Object.assign(document.createElement('button'), {
      type: 'button', className: 'btn primary', textContent: `Send${where || ' it'} 💌`,
    });
    sendBtn.addEventListener('click', async () => {
      const data = { files: [file] };
      if (!navigator.canShare?.(data)) {
        say(`This phone can't pass ${kind}s to other apps from here 😢 Open ${app || 'the app'} and attach it there.`, { state: 'confused' });
        return;
      }
      try {
        await navigator.share(data);
        say('Sent off! 🕊️', { state: 'happy' });
      } catch (e) {
        if (e?.name !== 'AbortError') say(`Oops, that didn't go through. Try Send again?`, { state: 'confused' });
      }
    });
    const again = Object.assign(document.createElement('label'), { className: 'btn' });
    again.append('Pick another', input);

    box.replaceChildren(preview, sendBtn, again);
    say(app
      ? `Cute! Tap Send, then pick ${app}${who ? ` and ${who}` : ''} 💚`
      : `Cute! Tap Send and pick where it goes${toWho} 💚`, { state: 'happy' });
  });
}
