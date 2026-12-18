// GET /api/do?say=open instagram -> text/plain URL to open.
// Called by the "Babes" Siri Shortcut (Dictate Text -> Get Contents of URL -> Open URLs),
// so "Hey Siri, Babes … open instagram" works from inside any app. Shortcuts opens
// app links directly, without Safari's "Open in …?" prompt.
// Anything that needs the phone's own data (contacts, the pad, photos) goes back to
// Babes itself in a #fragment, which stays on the phone. Nothing here is logged or stored.
import { parse, urls } from '../public/js/commands.js';
import { origin } from './_lib/token.js';

const MAX = 300;

export function linkFor(said, home) {
  const babes = `${home}/#say=${encodeURIComponent(said)}`;
  if (!said) return `${home}/`;
  const a = parse(said);
  switch (a.type) {
    case 'open': return a.app ? urls.open(a.app).primary : babes;
    case 'search': return urls.search(a.where, a.query).primary;
    case 'play': return urls.play(a.query, a.via).primary;
    case 'navigate': return urls.navigate(a.place, a.mode);
    case 'mapsearch': return urls.mapsearch(a.query);
    case 'url': return /^https?:\/\//.test(a.url) ? a.url : babes;
    default: return babes;
  }
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  if (req.method !== 'GET') { res.statusCode = 405; return res.end('GET only'); }
  const said = String(req.query?.say ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, MAX).trim();
  res.statusCode = 200;
  res.end(linkFor(said, origin(req)));
}
