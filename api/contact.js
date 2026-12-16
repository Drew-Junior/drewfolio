'use strict';
/* POST /api/contact -> emails the enquiry to the site owner through Resend (resend.com).
   Settings in Vercel: RESEND_API_KEY and CONTACT_TO_EMAIL (required), CONTACT_FROM (optional).
   The recipient always comes from the server setting, never from the visitor's request. */
const lib = require('./_lib');

const hits = new Map();                         // best-effort throttle per visitor address
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;

const clean = (v, max) => String(v || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

function sameSite(req) {
    if (req.headers['x-requested-with'] !== 'contact') return false;
    try { return new URL(String(req.headers.origin || '')).host === req.headers.host; } catch (e) { return false; }
}

module.exports = async (req, res) => {
    if (req.method !== 'POST') return lib.send(res, 405, { error: 'Method not allowed.' });
    if (!sameSite(req)) return lib.send(res, 403, { error: 'Request not allowed.' });

    const apiKey = lib.env('RESEND_API_KEY');
    const to = lib.env('CONTACT_TO_EMAIL').trim();
    if (!apiKey || !to) return lib.send(res, 503, { error: 'Email sending is not set up.', fallback: true });

    const b = lib.bodyOf(req);
    if (b.website) return lib.send(res, 200, { ok: true });          // hidden field filled in: a bot, pretend success

    const name = clean(b.name, 100);
    const email = clean(b.email, 120);
    const phone = clean(b.phone, 30);
    const topic = clean(b.topic, 100);
    const budget = clean(b.budget, 40);
    const message = String(b.message || '').replace(/\r/g, '').trim().slice(0, 2000);

    if (!name || message.length < 5) return lib.send(res, 400, { error: 'Please add your name and a few details about the project.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return lib.send(res, 400, { error: 'Please enter a valid email address.' });

    const key = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const recent = (hits.get(key) || []).filter(t => Date.now() - t < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) return lib.send(res, 429, { error: 'You have sent several messages already. Please try again in a few minutes.' });

    const text = [`Name: ${name}`, `Email: ${email}`, phone && `Phone: ${phone}`, `Topic: ${topic || 'Not given'}`, budget && `Budget: ${budget}`, '', message]
        .filter(line => line !== '' ? Boolean(line) : true).join('\n');

    try {
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from: lib.env('CONTACT_FROM').trim() || 'Website enquiries <onboarding@resend.dev>',
                to: [to],
                reply_to: email,
                subject: `Website enquiry: ${topic || name}`.slice(0, 150),
                text
            })
        });
        if (!r.ok) {
            console.error('Resend responded', r.status, (await r.text()).slice(0, 300));
            return lib.send(res, 502, { error: 'The message could not be sent right now.', fallback: true });
        }
        recent.push(Date.now());
        hits.set(key, recent);
        return lib.send(res, 200, { ok: true });
    } catch (e) {
        console.error('Contact send failed', e);
        return lib.send(res, 502, { error: 'The message could not be sent right now.', fallback: true });
    }
};
