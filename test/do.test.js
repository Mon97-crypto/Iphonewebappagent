import test from 'node:test';
import assert from 'node:assert/strict';
import { linkFor } from '../api/do.js';

const HOME = 'https://babes.example';

test('Siri Shortcut endpoint: app links open directly', () => {
  assert.equal(linkFor('babes open instagram', HOME), 'instagram://app');
  assert.equal(linkFor('insta open', HOME), 'instagram://app');
  assert.equal(linkFor('search youtube for cats', HOME), 'youtube://results?search_query=cats');
});

test('Siri Shortcut endpoint: phone-only tasks go back to Babes in a #fragment', () => {
  assert.equal(linkFor('send a photo on whatsapp', HOME), `${HOME}/#say=send%20a%20photo%20on%20whatsapp`);
  assert.equal(linkFor('text mom saying hi', HOME), `${HOME}/#say=text%20mom%20saying%20hi`);
  assert.equal(linkFor('open zzzapp', HOME), `${HOME}/#say=open%20zzzapp`);
  assert.equal(linkFor('', HOME), `${HOME}/`);
});
