// Sjonnies brein: houdt de Claude-sleutel geheim en geeft het gesprek door aan Claude.
import { PROMPT } from './prompt.js';
const SITE = 'https://arjenaea-art.github.io';
const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-headers': 'content-type,x-toegang', 'access-control-allow-methods': 'POST,OPTIONS', 'access-control-max-age': '86400', vary: 'origin' };
const fail = (status, message) => Response.json({ error: { message } }, { status, headers: cors });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/praat') return new Response('Sjonnies brein draait.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const { success } = await env.LIMIET.limit({ key: req.headers.get('cf-connecting-ip') || 'x' });
    if (!success) return fail(429, 'druk');
    if (req.headers.get('origin') !== SITE || !env.TOEGANG || env.TOEGANG.length < 8 || req.headers.get('x-toegang') !== env.TOEGANG) return fail(403, 'toegang');

    let messages;
    try {
      const raw = await req.text(); if (raw.length > 200000) return fail(413, 'te lang');
      messages = JSON.parse(raw).messages;
      if (!Array.isArray(messages) || !messages.length || messages.length > 60) throw 0;
      messages = messages.map(m => { if (!['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') throw 0; return { role: m.role, content: m.content.slice(0, 8000) }; });
    } catch { return fail(400, 'ongeldig'); }

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY.trim(), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 2000, stream: true, output_config: { effort: 'low' }, system: PROMPT, messages })
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' } });
  }
};
