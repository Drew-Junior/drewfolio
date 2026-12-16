'use strict';
/* GET  /api/auth            -> { configured, authenticated }
   POST /api/auth {action}   -> login (with passcode) or logout */
const lib = require('./_lib');

/* Best-effort throttle per visitor address (resets when the function instance restarts). */
const attempts = new Map();
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000;

const clientKey = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
    if (req.method === 'GET') {
        return lib.send(res, 200, { configured: lib.configured(), authenticated: lib.isAuthed(req) });
    }
    if (req.method !== 'POST') return lib.send(res, 405, { error: 'Method not allowed.' });
    if (!lib.trustedRequest(req)) return lib.send(res, 403, { error: 'Request not allowed.' });

    const body = lib.bodyOf(req);

    if (body.action === 'logout') {
        lib.setSessionCookie(res, '', 0);
        return lib.send(res, 200, { ok: true });
    }

    if (body.action !== 'login') return lib.send(res, 400, { error: 'Unknown action.' });
    if (!lib.configured()) {
        return lib.send(res, 503, { error: 'The server is not set up yet. Add CMS_PASSCODE (12+ characters) and CMS_SESSION_SECRET (32+ characters) in Vercel, then redeploy.' });
    }

    const key = clientKey(req);
    const state = attempts.get(key) || { fails: 0, until: 0 };
    if (Date.now() < state.until) {
        return lib.send(res, 429, { error: `Too many attempts. Try again in ${Math.ceil((state.until - Date.now()) / 60000)} minute(s).` });
    }

    if (typeof body.passcode === 'string' && body.passcode.length <= 200 && lib.passcodeMatches(body.passcode)) {
        attempts.delete(key);
        lib.setSessionCookie(res, lib.makeToken(), lib.SESSION_SECONDS);
        return lib.send(res, 200, { ok: true });
    }

    state.fails += 1;
    if (state.fails >= MAX_FAILS) { state.until = Date.now() + LOCK_MS; state.fails = 0; }
    attempts.set(key, state);
    await wait(1000);
    return lib.send(res, 401, { error: 'That passcode is not right.' });
};
