'use strict';
/* Shared helpers for the CMS server functions (files starting with _ are not public endpoints). */
const crypto = require('crypto');

const COOKIE = 'cms_session';
const SESSION_SECONDS = 12 * 60 * 60;

const env = name => String(process.env[name] || '');

/* The server is usable only when a strong passcode and a long random secret are set in Vercel. */
function configured() {
    return env('CMS_PASSCODE').length >= 12 && env('CMS_SESSION_SECRET').length >= 32;
}

function sign(data) {
    return crypto.createHmac('sha256', env('CMS_SESSION_SECRET')).update(data).digest('base64url');
}

function makeToken() {
    const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_SECONDS * 1000 })).toString('base64url');
    return payload + '.' + sign(payload);
}

function verifyToken(token) {
    if (!token || !configured()) return false;
    const [payload, signature] = String(token).split('.');
    if (!payload || !signature) return false;
    const a = Buffer.from(signature);
    const b = Buffer.from(sign(payload));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    try {
        return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now();
    } catch (e) {
        return false;
    }
}

function cookies(req) {
    const out = {};
    String(req.headers.cookie || '').split(';').forEach(part => {
        const i = part.indexOf('=');
        if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    });
    return out;
}

const isAuthed = req => verifyToken(cookies(req)[COOKIE]);

function setSessionCookie(res, token, maxAge) {
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${maxAge}`);
}

/* Requests that change anything must come from this same site and carry our marker header. */
function trustedRequest(req) {
    if (req.headers['x-requested-with'] !== 'cms') return false;
    try {
        return new URL(String(req.headers.origin || '')).host === req.headers.host;
    } catch (e) {
        return false;
    }
}

function send(res, status, body) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify(body));
}

function bodyOf(req) {
    if (req.body && typeof req.body === 'object') return req.body;
    try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; }
}

function passcodeMatches(given) {
    const a = crypto.createHash('sha256').update(String(given)).digest();
    const b = crypto.createHash('sha256').update(env('CMS_PASSCODE')).digest();
    return crypto.timingSafeEqual(a, b);
}

module.exports = { env, configured, makeToken, isAuthed, setSessionCookie, trustedRequest, send, bodyOf, passcodeMatches, SESSION_SECONDS };
