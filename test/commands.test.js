import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, splitRecipient, urls, parseDuration, sendTarget } from '../public/js/commands.js';

const contacts = [
  { name: 'Mom', phone: '+1 (555) 010-2030', nicknames: ['mommy', 'mother'] },
  { name: 'Sam Lee', phone: '5550001111', email: 'sam@example.com' },
];

test('opens apps in every word order', () => {
  for (const s of ['Insta open', 'open insta', 'Hey Babes, could you please open Instagram for me?', 'instagram', 'launch the insta app', 'insta now'])
    assert.deepEqual([s, parse(s).type, parse(s).app], [s, 'open', 'instagram']);
  assert.equal(parse('open youtube').app, 'youtube');
  assert.equal(parse('open spotify').app, 'spotify');
  assert.equal(parse('open settings').app, 'settings');
  assert.equal(parse('open notaninstalledthing').app, null);
});

test('opens websites', () => {
  assert.deepEqual(parse('open google dot com').url, 'https://google.com');
});

test('texting with and without "saying"', () => {
  const a = parse("text mom saying I'm running late");
  assert.equal(a.type, 'message'); assert.equal(a.to, 'mom'); assert.equal(a.body, "I'm running late");
  const b = parse("text mom i'm running late");
  assert.equal(b.needsSplit, true);
  const s = splitRecipient(b.to, contacts);
  assert.equal(s.contact.name, 'Mom'); assert.equal(s.body, "i'm running late");
  const c = splitRecipient('sam lee see you soon', contacts);
  assert.equal(c.contact.name, 'Sam Lee'); assert.equal(c.body, 'see you soon');
});

test('whatsapp', () => {
  const a = parse('whatsapp sam saying on my way');
  assert.equal(a.via, 'whatsapp'); assert.equal(a.to, 'sam'); assert.equal(a.body, 'on my way');
  assert.equal(urls.whatsapp('+1 555 000 1111', 'hi there'), 'https://wa.me/15550001111?text=hi%20there');
});

test('dictation, rewrite and send pad', () => {
  assert.deepEqual([parse('type hello world').type, parse('type hello world').text], ['dictate', 'hello world']);
  assert.equal(parse('start typing').type, 'dictate');
  assert.equal(parse('make it funnier').style, 'funnier');
  assert.equal(parse('translate it to spanish').style, 'translated to spanish');
  const s = parse('send it to mom on whatsapp');
  assert.equal(s.type, 'sendPad'); assert.equal(s.to, 'mom'); assert.equal(s.via, 'whatsapp');
  assert.equal(parse('send it').type, 'sendPad');
  assert.equal(parse('copy that').type, 'copy');
  assert.match(sendTarget('whatsapp', null, 'yo'), /^whatsapp:\/\/send\?text=yo$/);
  assert.match(sendTarget(null, contacts[0], 'hey'), /^sms:\+15550102030&body=hey$/);
});

test('calls, navigation, music, search', () => {
  assert.deepEqual([parse('call mom').type, parse('call mom').to], ['call', 'mom']);
  assert.equal(parse('facetime sam').video, true);
  assert.equal(parse('take me to the airport').place, 'the airport');
  assert.equal(parse('coffee near me').type, 'mapsearch');
  assert.deepEqual([parse('play drake on spotify').query, parse('play drake on spotify').via], ['drake', 'spotify']);
  const y = parse('search youtube for cat videos');
  assert.deepEqual([y.where, y.query], ['youtube', 'cat videos']);
  assert.equal(parse('how tall is mount everest').where, 'google');
  assert.match(urls.search('youtube', 'cats').primary, /^youtube:\/\/results\?search_query=cats$/);
});

test('timers, reminders, notes', () => {
  assert.equal(parseDuration('5 minutes'), 300);
  assert.equal(parseDuration('an hour and 30 minutes'), 5400);
  assert.equal(parseDuration('half an hour'), 1800);
  assert.equal(parse('set a timer for ten minutes').seconds, 600);
  assert.equal(parse('5 minute timer').seconds, 300);
  const r = parse('remind me in 20 minutes to take the pizza out');
  assert.deepEqual([r.type, r.seconds, r.label], ['timer', 1200, 'take the pizza out']);
  assert.equal(parse('note parking spot b12').text, 'parking spot b12');
  assert.equal(parse('add eggs to my shopping list').text, 'eggs');
});

test('shortcuts bridge and toggles', () => {
  assert.deepEqual([parse('run morning shortcut').type, parse('run morning shortcut').name], ['shortcut', 'morning']);
  const f = parse('turn on the flashlight');
  assert.deepEqual([f.type, f.input], ['shortcut', 'flashlight on']);
  assert.equal(parse('turn wifi off').input, 'wifi off');
  assert.equal(urls.shortcut('Babes Bridge', 'flashlight on'), 'shortcuts://run-shortcut?name=Babes%20Bridge&input=text&text=flashlight%20on');
});

test('teaching custom phrases', () => {
  const t = parse('when I say bedtime then turn on do not disturb');
  assert.deepEqual([t.type, t.phrase, t.action], ['teach', 'bedtime', 'turn on do not disturb']);
  const c = parse('bedtime', { customCommands: [{ phrase: 'bedtime', action: 'turn on do not disturb' }] });
  assert.deepEqual([c.type, c.then], ['custom', 'turn on do not disturb']);
});

test('custom wake name and unknown fallthrough', () => {
  assert.equal(parse('hey mochi open tiktok', { wakeName: 'mochi' }).app, 'tiktok');
  // "babes" is often transcribed as "babe" or "babe's"
  for (const w of ['hey babes open tiktok', 'hey babe open tiktok', "hey babe's, open tiktok", 'Babes, open tiktok'])
    assert.equal(parse(w, { wakeName: 'babes' }).app, 'tiktok', w);
  assert.equal(parse('plan a birthday party for my sister next saturday').type, 'unknown');
  assert.equal(parse('stop').type, 'stop');
  assert.equal(parse('tell me a joke').type, 'joke');
  assert.equal(parse('tell dad i love him').type, 'message');
});

test('message bodies keep their casing and punctuation', () => {
  assert.equal(parse("Text Mom saying I'm on my way!").body, "I'm on my way!");
  assert.equal(parse('Type Hello there, Sam. See you at 5?').text, 'Hello there, Sam. See you at 5?');
  assert.equal(parse('stop typing').type, 'stop');
});

test('reply helper', () => {
  const cases = {
    'reply saying no but nicely': 'no but nicely',
    'Hey Babes, reply saying no but nicely please': 'no but nicely',
    'reply not tonight sorry': 'not tonight sorry',
    'reply to it saying sounds good': 'sounds good',
    'reply to her that i will be late': 'i will be late',
    'respond saying yes': 'yes',
    'answer saying maybe tomorrow': 'maybe tomorrow',
    'write a reply saying thanks so much': 'thanks so much',
    'write back saying count me in': 'count me in',
    'text back ok': 'ok',
    'reply with a thumbs up': 'a thumbs up',
    'reply and say i am busy': 'i am busy',
    'help me reply': '',
    'reply': '',
    'reply to this message': '',
  };
  for (const [s, intent] of Object.entries(cases)) assert.deepEqual([s, parse(s).type, parse(s).intent], [s, 'reply', intent]);
  assert.equal(parse('reply to sam saying hi').to, 'sam');
  assert.equal(parse('Reply saying Sure, see you at 5!').intent, 'Sure, see you at 5!');
  for (const s of ['paste', 'paste it', 'paste that', 'paste the message', 'I got a message', "here's the message"])
    assert.deepEqual([s, parse(s).type], [s, 'pasteIncoming']);
  // Not replies
  assert.equal(parse('text mom saying hi').type, 'message');
  assert.equal(parse('send it to mom').type, 'sendPad');
  assert.equal(parse('write hello there').type, 'dictate');
  assert.equal(parse('how do i reply to an email').type, 'search');
  assert.notEqual(parse('answer the phone').type, 'reply');
});

test('trailing thanks/please kept when it is part of the message', () => {
  assert.equal(parse('reply no thanks').intent, 'no thanks');
  assert.equal(parse('text mom saying thank you').body, 'thank you');
  assert.equal(parse('open insta please').app, 'instagram');
  assert.equal(parse('open youtube thanks').app, 'youtube');
});

test('photo sharing: "send a photo on whatsapp" and friends', () => {
  const cases = {
    'send a photo on whatsapp': ['photo', 'whatsapp', null],
    'Babes attach a photo and send it on WhatsApp': ['photo', 'whatsapp', null],
    'attach a pic and send it to mom on whatsapp': ['photo', 'whatsapp', 'mom'],
    'send mom a photo on whatsapp': ['photo', 'whatsapp', 'mom'],
    'send my last selfie to sam': ['photo', null, 'sam'],
    'share a video on instagram': ['video', 'instagram', null],
    'send a picture': ['photo', null, null],
    'send a photo to whatsapp': ['photo', 'whatsapp', null],
  };
  for (const [s, [kind, via, to]] of Object.entries(cases)) {
    const a = parse(s);
    assert.deepEqual([s, a.type, a.kind, a.via, a.to], [s, 'sharePhoto', kind, via, to]);
  }
  // Not photos
  assert.equal(parse('send it to mom').type, 'sendPad');
  assert.equal(parse('text mom saying send a photo').type, 'message');
  assert.equal(parse('babes open instagram').app, 'instagram');
  assert.equal(parse('open photos').app, 'photos');
});
