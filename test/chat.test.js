import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../public/js/commands.js';
import { chatReply } from '../public/js/chat.js';

test('small talk is answered by Babes, not sent to Google', () => {
  const cases = {
    'how are you': 'howareyou', 'hey babes how are you': 'howareyou', "what's up": 'howareyou',
    'hi': 'greet', 'hello there': 'greet', 'good morning': 'morning', 'good night': 'night',
    "i'm sad": 'sad', 'i am so tired': 'tired', "i'm bored": 'bored', "i'm stressed": 'stressed',
    "i'm good": 'good', 'what is your name': 'name', 'who made you': 'maker', 'how old are you': 'age',
    'are you real': 'real', 'do you love me': 'loveq', 'i miss you': 'miss', 'sorry': 'sorry',
    'bye': 'bye', 'what are you doing': 'doing', 'talk to me': 'talk', 'haha': 'laugh', "you're stupid": 'insult',
  };
  for (const [s, topic] of Object.entries(cases)) assert.deepEqual([s, parse(s).type, parse(s).topic], [s, 'chat', topic]);
  assert.equal(parse("what's your favorite color").what, 'color');
  // Real questions and commands still work
  assert.equal(parse('how tall is everest').type, 'search');
  assert.equal(parse('i love you').type, 'affection');
  assert.equal(parse('open instagram').type, 'open');
  assert.equal(parse('hey babes').type, 'empty');
});

test('chat replies fill in the name and never come back empty', () => {
  assert.match(chatReply('name', { name: 'Babes', rand: () => 0 }), /Babes/);
  assert.match(chatReply('favorite', { what: 'color', rand: () => 0 }), /color/);
  assert.ok(chatReply('no-such-topic').length > 5);
});
