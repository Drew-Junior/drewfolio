'use strict';
/**
 * SITE MANAGER (CMS)
 * A separate page: the public site never links to it.
 * Reads and writes the same storage keys as the public site (see data.js).
 */

/* Refuse to run inside someone else's page (clickjacking). */
if (window.top !== window.self) {
    document.documentElement.innerHTML = '';
    throw new Error('Blocked: page is framed.');
}

const $ = id => document.getElementById(id);
const ICON_RE = /^fa-(solid|regular|brands) fa-[a-z0-9-]+$/;

const PANEL_META = {
    profile:   ['Profile & hero', 'Your name, photo, roles and the introduction at the top of the home page.'],
    about:     ['About & numbers', 'Your biography and the numbers that count up on the home page.'],
    skills:    ['Skills', 'The tools and abilities shown in the skills section.'],
    services:  ['Services', 'What you offer, with an icon, optional image and pricing note.'],
    projects:  ['Portfolio', 'Your work, each with an image visitors can click to enlarge.'],
    companies: ['Businesses', 'The businesses you run, each with its own logo or icon.'],
    insights:  ['Insights', 'Short articles that show your expertise and help visitors trust you.'],
    social:    ['Social links', 'Profile links shown as brand icons across the site.'],
    contact:   ['Contact info', 'Phone numbers, email, WhatsApp and working hours.'],
    security:  ['Security & backup', 'Publish your changes, back up your content and manage your passcode.']
};

let content = null;          // working copy of everything on the site
const pendingImages = { avatar: '', service: '', project: '', logo: '', insight: '' };
const IMAGE_OPTIONS = {
    avatar:  { maxDim: 900,  quality: 0.85 },
    service: { maxDim: 1000, quality: 0.82 },
    project: { maxDim: 1400, quality: 0.82 },
    logo:    { maxDim: 400,  quality: 0.9 },
    insight: { maxDim: 1200, quality: 0.82 }
};
const PREVIEW_PLACEHOLDER = {
    avatar: 'fa-user', service: 'fa-image', project: 'fa-image', logo: 'fa-building', insight: 'fa-image'
};

/* ==========================================================================
   ACCESS CONTROL
   Passcode is stored only as a salted PBKDF2 hash. Five failures lock the page
   for a growing time, and an idle session ends after 20 minutes.
   ========================================================================== */
const AUTH = (typeof CMS_AUTH !== 'undefined') ? CMS_AUTH : null;   // set in cms-config.js by the owner
const LOCK_KEY = 'site-cms-lock';
const SESSION_KEY = 'site-cms-session';
const NOTICE_KEY = 'site-cms-notice';
const IDLE_MS = 20 * 60 * 1000;
const PBKDF2_ROUNDS = 250000;

const toB64 = bytes => btoa(String.fromCharCode(...bytes));
const fromB64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));

async function hashPasscode(pass, saltB64, rounds) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromB64(saltB64), iterations: rounds, hash: 'SHA-256' }, key, 256);
    return toB64(new Uint8Array(bits));
}

function safeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

async function createAuthRecord(pass) {
    const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, rounds: PBKDF2_ROUNDS, hash: await hashPasscode(pass, salt, PBKDF2_ROUNDS) };
}

function passcodeProblem(pass) {
    if (pass.length < 12) return 'Use at least 12 characters.';
    if (/^(.)\1+$/.test(pass)) return 'That passcode is too repetitive.';
    if (/^(0123456789|1234567890|password|qwertyuiop|abcdefghij)/i.test(pass)) return 'That passcode is too easy to guess.';
    return '';
}

const sessionActive = () => Number(sessionStorage.getItem(SESSION_KEY) || 0) > Date.now();
const startSession = () => sessionStorage.setItem(SESSION_KEY, String(Date.now() + IDLE_MS));

/* Server mode: the site runs on Vercel with the /api functions, and sign-in and publishing are checked there.
   Local mode: no server found (for example a plain static host), so the older browser-only passcode is used. */
let serverMode = false;

async function apiPost(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cms' },
        body: JSON.stringify(body)
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON reply */ }
    return { ok: res.ok, status: res.status, data };
}

async function apiStatus() {
    try {
        const res = await fetch('/api/auth', { credentials: 'same-origin', cache: 'no-store' });
        if (!res.ok) return null;
        const data = await res.json();
        return data && typeof data.authenticated === 'boolean' ? data : null;
    } catch (e) {
        return null;
    }
}

async function lockNow(message) {
    sessionStorage.removeItem(SESSION_KEY);
    if (message) sessionStorage.setItem(NOTICE_KEY, message);
    if (serverMode) { try { await apiPost('/api/auth', { action: 'logout' }); } catch (e) { /* reload anyway */ } }
    location.reload();
}

function startIdleWatch() {
    let lastActive = Date.now();
    const bump = () => { lastActive = Date.now(); startSession(); };
    ['click', 'keydown', 'input', 'change'].forEach(ev => document.addEventListener(ev, bump, true));
    setInterval(() => {
        if (Date.now() - lastActive > IDLE_MS) lockNow('You were signed out after 20 minutes without activity.');
    }, 30000);
}

async function bootGate() {
    const err = $('gate-error');
    const setup = $('gate-setup');
    const login = $('gate-login');

    const notice = sessionStorage.getItem(NOTICE_KEY);
    if (notice) { sessionStorage.removeItem(NOTICE_KEY); err.textContent = notice; }

    const status = await apiStatus();
    if (status) {
        serverMode = true;
        if (!status.configured) {
            $('gate-title').textContent = 'Server not set up yet';
            $('gate-desc').textContent = 'Add CMS_PASSCODE and CMS_SESSION_SECRET in your Vercel project settings, then redeploy. Only the site owner can do this.';
            return;
        }
        if (status.authenticated) { enterApp(); return; }

        $('gate-desc').textContent = 'Enter your passcode to edit the site.';
        login.hidden = false;
        $('login-pass').focus();
        login.addEventListener('submit', async e => {
            e.preventDefault();
            err.textContent = '';
            const button = login.querySelector('button');
            button.disabled = true;
            try {
                const result = await apiPost('/api/auth', { action: 'login', passcode: $('login-pass').value });
                if (result.ok) { enterApp(); return; }
                $('login-pass').value = '';
                err.textContent = result.data.error || 'Could not sign in. Try again.';
            } catch (e2) {
                err.textContent = 'Could not reach the server. Check your connection and try again.';
            } finally {
                button.disabled = false;
            }
        });
        return;
    }

    if (!window.crypto || !crypto.subtle) {
        $('gate-desc').textContent = 'This page needs a secure connection (https) or localhost to protect your passcode. Open it from your hosted address or a local server.';
        return;
    }

    const auth = AUTH;

    if (auth && sessionActive()) { enterApp(); return; }

    if (!auth) {
        // No passcode is configured yet: nobody can sign in. This form only produces a code
        // for the owner to paste into cms-config.js; it does not grant access.
        $('gate-title').textContent = 'Passcode not set up yet';
        $('gate-desc').textContent = 'Access is disabled until the site owner adds a passcode code to cms-config.js. Owners: choose a passcode below to generate that code.';
        setup.hidden = false;
        $('setup-pass').focus();
    } else {
        $('gate-desc').textContent = 'Enter your passcode to edit the site.';
        login.hidden = false;
        $('login-pass').focus();
    }

    setup.addEventListener('submit', async e => {
        e.preventDefault();
        err.textContent = '';
        const pass = $('setup-pass').value;
        const problem = passcodeProblem(pass);
        if (problem) { err.textContent = problem; return; }
        if (pass !== $('setup-confirm').value) { err.textContent = 'The two passcodes do not match.'; return; }
        const record = await createAuthRecord(pass);
        $('setup-code').value = '{\n  salt: "' + record.salt + '",\n  rounds: ' + record.rounds + ',\n  hash: "' + record.hash + '"\n}';
        setup.hidden = true;
        $('gate-output').hidden = false;
        $('setup-code').focus();
        $('setup-code').select();
    });

    login.addEventListener('submit', async e => {
        e.preventDefault();
        err.textContent = '';
        const state = readLocal(LOCK_KEY) || { fails: 0, until: 0 };
        if (Date.now() < state.until) {
            err.textContent = `Too many attempts. Try again in ${Math.ceil((state.until - Date.now()) / 60000)} minute(s).`;
            return;
        }
        const record = AUTH;
        const attempt = await hashPasscode($('login-pass').value, record.salt, record.rounds);
        if (safeEqual(attempt, record.hash)) {
            writeLocal(LOCK_KEY, { fails: 0, until: 0 });
            startSession();
            enterApp();
            return;
        }
        state.fails += 1;
        if (state.fails >= 5) state.until = Date.now() + Math.min(60, 5 * (state.fails - 4)) * 60000;
        writeLocal(LOCK_KEY, state);
        $('login-pass').value = '';
        await new Promise(r => setTimeout(r, 700));
        err.textContent = state.until > Date.now() ? 'Too many attempts. The page is locked for a few minutes.' : 'That passcode is not right.';
    });
}

let appStarted = false;
async function enterApp() {
    if (appStarted) return;
    appStarted = true;

    content = await loadContent();
    Object.keys(STORAGE_KEYS).forEach(k => {                    // save a first copy so edits start from what visitors see
        if (readLocal(STORAGE_KEYS[k]) === null) writeLocal(STORAGE_KEYS[k], content[k]);
    });

    $('gate').hidden = true;
    $('cms-app').hidden = false;
    startIdleWatch();
    initApp();
}

/* ==========================================================================
   APP SETUP
   ========================================================================== */
function initApp() {
    initNav();
    initConfirm();
    initImageUploaders();
    initIconPickers();

    initProfile();
    initAbout();
    initSkills();
    initServices();
    initProjects();
    initCompanies();
    initInsights();
    initSocial();
    initContact();
    initSecurity();
}

function initNav() {
    const items = document.querySelectorAll('.cms-nav-item');
    items.forEach(item => item.addEventListener('click', () => {
        const key = item.dataset.panel;
        items.forEach(n => n.classList.toggle('active', n === item));
        document.querySelectorAll('.cms-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${key}`));
        $('panel-title').textContent = PANEL_META[key][0];
        $('panel-desc').textContent = PANEL_META[key][1];
        if (key === 'security') { updateMeter(); checkPublished(); }
    }));
    $('panel-title').textContent = PANEL_META.profile[0];
    $('panel-desc').textContent = PANEL_META.profile[1];
    $('btn-lock').addEventListener('click', () => lockNow());
}

let toastTimer = null;
function toast(message, isError = false) {
    const el = $('toast');
    el.textContent = message;
    el.classList.toggle('error', isError);
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 3200);
}

/* Saves one section, reporting a full browser store instead of failing silently. */
function persist(key, value) {
    const ok = writeLocal(STORAGE_KEYS[key], value);
    if (ok) content[key] = value;
    else toast('Could not save: browser storage is full. Remove or shrink some images and try again.', true);
    return ok;
}

let confirmAction = null;
let confirmReturnFocus = null;
function initConfirm() {
    const modal = $('confirm-modal');
    const close = () => { modal.hidden = true; confirmAction = null; if (confirmReturnFocus) confirmReturnFocus.focus(); };
    $('confirm-yes').addEventListener('click', () => { const fn = confirmAction; close(); if (fn) fn(); });
    $('confirm-no').addEventListener('click', close);
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    document.addEventListener('keydown', e => { if (!modal.hidden && e.key === 'Escape') close(); });
}
function openConfirm(text, action) {
    confirmReturnFocus = document.activeElement;
    confirmAction = action;
    $('confirm-text').textContent = text;
    $('confirm-modal').hidden = false;
    $('confirm-no').focus();
}

/* ==========================================================================
   IMAGE UPLOADERS
   ========================================================================== */
function setImage(key, dataUrl) {
    pendingImages[key] = dataUrl || '';
    const box = $(`preview-${key}`);
    const safe = safeImage(dataUrl);
    box.innerHTML = safe ? `<img src="${safe}" alt="Preview">` : `<i class="fa-solid ${PREVIEW_PLACEHOLDER[key]}" aria-hidden="true"></i>`;
    const input = document.querySelector(`[data-image-input="${key}"]`);
    if (input) input.value = '';
}

function initImageUploaders() {
    Object.keys(pendingImages).forEach(k => setImage(k, ''));

    document.querySelectorAll('[data-image-input]').forEach(input => {
        input.addEventListener('change', async () => {
            const key = input.dataset.imageInput;
            const file = input.files[0];
            if (!file) return;
            try {
                setImage(key, await fileToOptimizedDataURL(file, IMAGE_OPTIONS[key]));
                toast('Image ready. Save the form to apply it.');
            } catch (e) {
                input.value = '';
                toast(e.message, true);
            }
        });
    });
    document.querySelectorAll('[data-image-clear]').forEach(btn => btn.addEventListener('click', () => setImage(btn.dataset.imageClear, '')));
}

/* ==========================================================================
   ICON PICKERS
   ========================================================================== */
function initIconPickers() {
    document.querySelectorAll('[data-icon-picker]').forEach(box => {
        const input = $(box.dataset.iconPicker);
        const allowNone = box.dataset.allowNone === 'true';
        const buttons = [];

        if (allowNone) {
            const none = document.createElement('button');
            none.type = 'button';
            none.className = 'icon-option none';
            none.textContent = 'No icon';
            none.addEventListener('click', () => { input.value = ''; sync(); });
            box.appendChild(none);
        }
        ICON_LIBRARY.forEach(cls => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'icon-option';
            b.dataset.icon = cls;
            b.title = cls.replace(/^fa-(solid|brands) fa-/, '').replace(/-/g, ' ');
            b.setAttribute('aria-label', b.title);
            b.innerHTML = `<i class="${cls}" aria-hidden="true"></i>`;
            b.addEventListener('click', () => { input.value = cls; sync(); });
            box.appendChild(b);
            buttons.push(b);
        });

        function sync() { buttons.forEach(b => b.classList.toggle('selected', b.dataset.icon === input.value.trim())); }
        input.addEventListener('input', sync);
        input._syncPicker = sync;
    });
}
const syncPicker = id => { const el = $(id); if (el && el._syncPicker) el._syncPicker(); };

/* ==========================================================================
   GENERIC LIST MANAGER (skills, services, projects, businesses, articles)
   ========================================================================== */
function initCollection(cfg) {
    const form = $(cfg.form);
    const list = $(cfg.list);
    const editField = $(cfg.edit);
    const heading = $(cfg.heading);
    const cancel = $(cfg.cancel);

    function resetForm() {
        form.reset();
        editField.value = '';
        heading.textContent = cfg.addTitle;
        cancel.hidden = true;
        if (cfg.afterReset) cfg.afterReset();
    }

    function renderList() {
        const items = content[cfg.key];
        list.innerHTML = items.length ? items.map((item, i) => {
            const v = cfg.describe(item);
            return `
            <div class="item-card">
                ${v.thumb}
                <div class="item-body"><strong>${escapeHtml(v.title)}</strong><span>${escapeHtml(v.sub)}</span></div>
                <div class="item-actions">
                    <button type="button" class="icon-btn" data-act="up" data-i="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                    <button type="button" class="icon-btn" data-act="down" data-i="${i}" aria-label="Move down"${i === items.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                    <button type="button" class="icon-btn" data-act="edit" data-i="${i}" aria-label="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="icon-btn delete" data-act="delete" data-i="${i}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>`;
        }).join('') : `<div class="empty-state">${cfg.empty}</div>`;
    }

    list.addEventListener('click', e => {
        const btn = e.target.closest('[data-act]');
        if (!btn || btn.disabled) return;
        const i = Number(btn.dataset.i);
        const items = [...content[cfg.key]];

        if (btn.dataset.act === 'up' || btn.dataset.act === 'down') {
            const j = btn.dataset.act === 'up' ? i - 1 : i + 1;
            [items[i], items[j]] = [items[j], items[i]];
            if (persist(cfg.key, items)) renderList();
        } else if (btn.dataset.act === 'edit') {
            cfg.fill(items[i]);
            editField.value = String(i);
            heading.textContent = cfg.editTitle;
            cancel.hidden = false;
            form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (btn.dataset.act === 'delete') {
            openConfirm(`Delete "${cfg.describe(items[i]).title}"?`, () => {
                const current = [...content[cfg.key]];
                current.splice(i, 1);
                if (persist(cfg.key, current)) { resetForm(); renderList(); toast('Deleted.'); }
            });
        }
    });

    form.addEventListener('submit', e => {
        e.preventDefault();
        const entry = cfg.read();
        if (!entry) return;
        const items = [...content[cfg.key]];
        const editing = editField.value !== '';
        if (editing) items[Number(editField.value)] = entry; else items.push(entry);
        if (persist(cfg.key, items)) {
            resetForm();
            renderList();
            toast(editing ? 'Changes saved.' : 'Added.');
        }
    });
    cancel.addEventListener('click', resetForm);

    renderList();
    resetForm();
}

const iconThumb = cls => `<div class="item-thumb"><i class="${safeIcon(cls)}"></i></div>`;
const imageThumb = (src, fallbackIcon, contain = false) => {
    const img = safeImage(src);
    return img ? `<div class="item-thumb${contain ? ' contain' : ''}"><img src="${img}" alt=""></div>` : `<div class="item-thumb"><i class="${fallbackIcon}"></i></div>`;
};

function requireIcon(id, optional = false) {
    const v = $(id).value.trim();
    if (!v && optional) return '';
    if (!ICON_RE.test(v)) {
        toast('Choose an icon from the list, or type a valid Font Awesome class such as "fa-solid fa-code".', true);
        $(id).focus();
        return null;
    }
    return v;
}

function requireLink(id, optional) {
    const v = $(id).value.trim();
    if (!v && optional) return '';
    const safe = safeUrl(v, '');
    if (!safe) {
        toast('That link is not allowed. Use https://, tel:, mailto: or #section links only.', true);
        $(id).focus();
        return null;
    }
    return safe;
}

/* ==========================================================================
   PROFILE & ABOUT
   ========================================================================== */
function initProfile() {
    const p = content.profile;
    $('pf-name').value = p.name;
    $('pf-badge').value = p.badge;
    $('pf-caption').value = p.avatarCaption || '';
    $('pf-roles').value = p.roles.join(', ');
    $('pf-lead').value = p.heroLead;
    setImage('avatar', p.avatarImg);

    $('form-profile').addEventListener('submit', e => {
        e.preventDefault();
        const roles = $('pf-roles').value.split(',').map(r => r.trim()).filter(Boolean);
        if (!roles.length) { toast('Add at least one role.', true); return; }
        const updated = Object.assign({}, content.profile, {
            name: $('pf-name').value.trim(),
            badge: $('pf-badge').value.trim(),
            avatarCaption: $('pf-caption').value.trim(),
            roles,
            heroLead: $('pf-lead').value.trim(),
            avatarImg: pendingImages.avatar
        });
        if (persist('profile', updated)) toast('Profile saved.');
    });
}

function initAbout() {
    const p = content.profile;
    $('ab-bio1').value = p.bio1;
    $('ab-bio2').value = p.bio2;
    $('ab-quote').value = p.quote;

    $('form-about').addEventListener('submit', e => {
        e.preventDefault();
        const updated = Object.assign({}, content.profile, {
            bio1: $('ab-bio1').value.trim(),
            bio2: $('ab-bio2').value.trim(),
            quote: $('ab-quote').value.trim()
        });
        if (persist('profile', updated)) toast('Biography saved.');
    });

    renderMetricRows(content.profile.metrics);
    $('btn-add-metric').addEventListener('click', () => {
        const rows = readMetricRows();
        rows.push({ label: 'New number', val: 0, suffix: '' });
        renderMetricRows(rows);
    });
    $('btn-save-metrics').addEventListener('click', () => {
        const rows = readMetricRows();
        if (persist('profile', Object.assign({}, content.profile, { metrics: rows }))) toast('Numbers saved.');
    });
}

function renderMetricRows(rows) {
    const box = $('metrics-editor-list');
    box.innerHTML = rows.map(m => `
        <div class="metric-row">
            <input type="text" class="m-label" value="${escapeHtml(m.label)}" maxlength="40" aria-label="Label" placeholder="Label">
            <input type="number" class="m-val" value="${Number(m.val) || 0}" min="0" max="999999" aria-label="Number" placeholder="Number">
            <input type="text" class="m-suffix" value="${escapeHtml(m.suffix || '')}" maxlength="3" aria-label="Suffix" placeholder="Suffix">
            <button type="button" class="m-remove" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button>
        </div>`).join('');
    box.querySelectorAll('.m-remove').forEach(btn => btn.addEventListener('click', () => {
        btn.closest('.metric-row').remove();
        renderMetricRows(readMetricRows());
    }));
}

function readMetricRows() {
    return [...document.querySelectorAll('#metrics-editor-list .metric-row')].map(row => ({
        label: row.querySelector('.m-label').value.trim(),
        val: Math.max(0, Math.floor(Number(row.querySelector('.m-val').value) || 0)),
        suffix: row.querySelector('.m-suffix').value.trim()
    })).filter(m => m.label);
}

/* ==========================================================================
   LISTS
   ========================================================================== */
function initSkills() {
    initCollection({
        key: 'skills', form: 'form-skill', list: 'list-skills', edit: 'sk-edit', heading: 'skill-heading', cancel: 'sk-cancel',
        addTitle: 'Add a skill', editTitle: 'Edit skill', empty: 'No skills yet. Add your first one above.',
        describe: s => ({ thumb: iconThumb(s.icon), title: s.name, sub: '' }),
        fill: s => { $('sk-name').value = s.name; $('sk-icon').value = s.icon; syncPicker('sk-icon'); },
        read: () => {
            const icon = requireIcon('sk-icon');
            return icon ? { name: $('sk-name').value.trim(), icon } : null;
        },
        afterReset: () => syncPicker('sk-icon')
    });
}

function initServices() {
    initCollection({
        key: 'services', form: 'form-service', list: 'list-services', edit: 'sv-edit', heading: 'service-heading', cancel: 'sv-cancel',
        addTitle: 'Add a service', editTitle: 'Edit service', empty: 'No services yet. Add your first one above.',
        describe: s => ({ thumb: imageThumb(s.image, safeIcon(s.icon, 'fa-solid fa-briefcase')), title: s.name, sub: s.price }),
        fill: s => {
            $('sv-name').value = s.name; $('sv-price').value = s.price; $('sv-icon').value = s.icon;
            $('sv-desc').value = s.desc; setImage('service', s.image); syncPicker('sv-icon');
        },
        read: () => {
            const icon = requireIcon('sv-icon', true);
            if (icon === null) return null;
            if (!icon && !pendingImages.service) {
                toast('Add an icon or an image so the service has a visual.', true);
                return null;
            }
            return { name: $('sv-name').value.trim(), icon, price: $('sv-price').value.trim(), desc: $('sv-desc').value.trim(), image: pendingImages.service };
        },
        afterReset: () => { setImage('service', ''); syncPicker('sv-icon'); }
    });
}

function initProjects() {
    $('pj-cat').innerHTML = CATEGORIES.map(c => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('');
    initCollection({
        key: 'projects', form: 'form-project', list: 'list-projects', edit: 'pj-edit', heading: 'project-heading', cancel: 'pj-cancel',
        addTitle: 'Add a project', editTitle: 'Edit project', empty: 'No projects yet. Add your first one above.',
        describe: p => ({ thumb: imageThumb(p.image, 'fa-solid fa-layer-group'), title: p.title, sub: `${p.client} · ${(CATEGORIES.find(c => c.id === p.cat) || {}).label || ''}` }),
        fill: p => {
            $('pj-title').value = p.title; $('pj-cat').value = p.cat; $('pj-tech').value = p.tech; $('pj-client').value = p.client;
            $('pj-git').value = p.git || ''; $('pj-url').value = p.url || ''; $('pj-desc').value = p.desc; setImage('project', p.image);
        },
        read: () => {
            const git = requireLink('pj-git', true);
            if (git === null) return null;
            const url = requireLink('pj-url', true);
            if (url === null) return null;
            return {
                title: $('pj-title').value.trim(), cat: $('pj-cat').value, tech: $('pj-tech').value.trim(), client: $('pj-client').value.trim(),
                git, url, desc: $('pj-desc').value.trim(), image: pendingImages.project
            };
        },
        afterReset: () => setImage('project', '')
    });
}

function initCompanies() {
    initCollection({
        key: 'companies', form: 'form-company', list: 'list-companies', edit: 'co-edit', heading: 'company-heading', cancel: 'co-cancel',
        addTitle: 'Add a business', editTitle: 'Edit business', empty: 'No businesses yet. Add your first one above.',
        describe: c => ({
            thumb: safeImage(c.logo) ? imageThumb(c.logo, '', true) : (c.icon ? iconThumb(c.icon) : `<div class="item-thumb"><span class="monogram">${monogram(c.name)}</span></div>`),
            title: c.name, sub: c.role || ''
        }),
        fill: c => {
            $('co-name').value = c.name; $('co-role').value = c.role || ''; $('co-cta-text').value = c.ctaText || '';
            $('co-cta-link').value = c.ctaLink || ''; $('co-icon').value = c.icon || ''; $('co-desc').value = c.desc;
            $('co-highlights').value = (c.highlights || []).join('\n'); setImage('logo', c.logo); syncPicker('co-icon');
        },
        read: () => {
            const icon = requireIcon('co-icon', true);
            if (icon === null) return null;
            const link = requireLink('co-cta-link', false);
            if (link === null) return null;
            return {
                name: $('co-name').value.trim(), icon, logo: pendingImages.logo, role: $('co-role').value.trim(),
                ctaText: $('co-cta-text').value.trim(), ctaLink: link, desc: $('co-desc').value.trim(),
                highlights: $('co-highlights').value.split('\n').map(h => h.trim()).filter(Boolean)
            };
        },
        afterReset: () => { setImage('logo', ''); syncPicker('co-icon'); }
    });
}

function initInsights() {
    const today = () => new Date().toISOString().slice(0, 10);
    initCollection({
        key: 'insights', form: 'form-insight', list: 'list-insights', edit: 'in-edit', heading: 'insight-heading', cancel: 'in-cancel',
        addTitle: 'Write an article', editTitle: 'Edit article', empty: 'No articles yet. Write your first one above.',
        describe: a => ({ thumb: imageThumb(a.image, 'fa-solid fa-newspaper'), title: a.title, sub: `${a.tag} · ${formatDate(a.date)}` }),
        fill: a => {
            $('in-title').value = a.title; $('in-tag').value = a.tag; $('in-date').value = a.date || today();
            $('in-excerpt').value = a.excerpt; $('in-body').value = a.body || ''; setImage('insight', a.image);
        },
        read: () => ({
            title: $('in-title').value.trim(), tag: $('in-tag').value.trim(), date: $('in-date').value,
            excerpt: $('in-excerpt').value.trim(), body: $('in-body').value.trim(), image: pendingImages.insight
        }),
        afterReset: () => { setImage('insight', ''); $('in-date').value = today(); }
    });
}

/* ==========================================================================
   SOCIAL & CONTACT
   ========================================================================== */
function initSocial() {
    const select = $('so-platform');
    select.innerHTML = Object.keys(PLATFORM_MAP).map(k => `<option value="${k}">${escapeHtml(PLATFORM_MAP[k].label)}</option>`).join('');

    const render = () => {
        const items = content.social;
        $('list-social').innerHTML = items.length ? items.map((s, i) => {
            const meta = PLATFORM_MAP[s.platform] || { label: s.platform, icon: 'fa-solid fa-link' };
            return `<div class="item-card"><div class="item-thumb"><i class="${meta.icon}"></i></div>
                <div class="item-body"><strong>${escapeHtml(meta.label)}</strong><span>${escapeHtml(s.url)}</span></div>
                <div class="item-actions"><button type="button" class="icon-btn delete" data-del="${i}" aria-label="Remove"><i class="fa-solid fa-trash"></i></button></div></div>`;
        }).join('') : '<div class="empty-state">No social links yet.</div>';
    };

    $('list-social').addEventListener('click', e => {
        const btn = e.target.closest('[data-del]');
        if (!btn) return;
        const i = Number(btn.dataset.del);
        openConfirm('Remove this social link?', () => {
            const items = [...content.social];
            items.splice(i, 1);
            if (persist('social', items)) { render(); toast('Removed.'); }
        });
    });

    $('form-social').addEventListener('submit', e => {
        e.preventDefault();
        const url = requireLink('so-url', false);
        if (!url || !/^https?:/i.test(url)) { if (url) toast('Social links must start with https://', true); return; }
        const items = [...content.social];
        const at = items.findIndex(s => s.platform === select.value);
        if (at > -1) items[at] = { platform: select.value, url }; else items.push({ platform: select.value, url });
        if (persist('social', items)) { e.target.reset(); render(); toast('Link saved.'); }
    });
    render();
}

function initContact() {
    const c = content.contact;
    $('ct-personal').value = c.personalPhone;
    $('ct-business').value = c.businessPhone;
    $('ct-email').value = c.email;
    $('ct-whatsapp').value = c.whatsapp;
    $('ct-wa-message').value = c.whatsappMessage;
    $('ct-hours-weekday').value = c.hoursWeekday;
    $('ct-hours-saturday').value = c.hoursSaturday;
    $('ct-hours-sunday').value = c.hoursSunday;

    $('form-contact').addEventListener('submit', e => {
        e.preventDefault();
        const whatsapp = digitsOnly($('ct-whatsapp').value);
        if (whatsapp.length < 8) { toast('Enter the WhatsApp number with its country code, for example 233542826112.', true); return; }
        const updated = {
            personalPhone: $('ct-personal').value.trim(), businessPhone: $('ct-business').value.trim(),
            email: $('ct-email').value.trim(), whatsapp, whatsappMessage: $('ct-wa-message').value.trim(),
            hoursWeekday: $('ct-hours-weekday').value.trim(), hoursSaturday: $('ct-hours-saturday').value.trim(), hoursSunday: $('ct-hours-sunday').value.trim()
        };
        if (persist('contact', updated)) toast('Contact info saved.');
    });
}

/* ==========================================================================
   SECURITY, BACKUP & RESET
   ========================================================================== */
function updateMeter() {
    let bytes = 0;
    Object.values(STORAGE_KEYS).forEach(k => { bytes += (localStorage.getItem(k) || '').length * 2; });
    const pct = Math.min(100, Math.round((bytes / (5 * 1024 * 1024)) * 100));
    $('meter-fill').style.width = pct + '%';
    $('meter-fill').classList.toggle('high', pct >= 80);
    $('meter-text').textContent = `${(bytes / 1048576).toFixed(1)} MB used of roughly 5 MB of browser storage.${pct >= 80 ? ' Storage is nearly full: use smaller images.' : ''}`;
}

/* Compares what visitors get from the published content.json with the edits in this browser. */
async function checkPublished() {
    const el = $('publish-status');
    el.className = 'publish-status';
    el.textContent = 'Checking…';
    try {
        const res = await fetch('content.json?' + Date.now(), { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) throw new Error('missing');
        const published = normalizeContent(await res.json());
        if (JSON.stringify(published) === JSON.stringify(normalizeContent(content))) {
            el.classList.add('ok');
            el.textContent = 'Visitors are seeing your latest edits.';
        } else {
            el.classList.add('warn');
            el.textContent = 'Visitors are seeing an older version. Download content.json and upload it to GitHub to publish your edits.';
        }
    } catch (e) {
        el.classList.add('warn');
        el.textContent = 'No content.json was found on your site, so visitors only see the starter content. Download content.json and upload it to the main folder of your GitHub repository.';
    }
}

async function publishNow() {
    const button = $('btn-publish');
    const status = $('publish-result');
    status.className = 'publish-status';
    const payload = { content };
    if (new Blob([JSON.stringify(payload)]).size > 4.2 * 1024 * 1024) {
        status.classList.add('warn');
        status.textContent = 'The content is over 4 MB, which is too large to publish. Remove or shrink some images and try again.';
        return;
    }
    button.disabled = true;
    status.textContent = 'Publishing…';
    try {
        const result = await apiPost('/api/publish', payload);
        if (result.ok) {
            status.classList.add('ok');
            status.textContent = 'Published. Your live site will show these changes in about a minute.';
            toast('Published to your live site.');
        } else if (result.status === 401) {
            lockNow('Your session ended. Please sign in again.');
        } else {
            status.classList.add('warn');
            status.textContent = result.data.error || 'Publishing failed. Try again.';
        }
    } catch (e) {
        status.classList.add('warn');
        status.textContent = 'Could not reach the server. Check your connection and try again.';
    } finally {
        button.disabled = false;
    }
}

function initSecurity() {
    document.querySelectorAll('.server-only').forEach(el => { el.hidden = !serverMode; });
    document.querySelectorAll('.local-only').forEach(el => { el.hidden = serverMode; });
    $('btn-publish').addEventListener('click', publishNow);
    $('btn-check-publish').addEventListener('click', checkPublished);
    $('btn-export').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'content.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('content.json downloaded. Upload it next to index.html to publish.');
    });

    $('import-file').addEventListener('change', async e => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) { toast('That file is too large to be a content backup.', true); return; }
        try {
            const data = JSON.parse(await file.text());
            if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
            const arrays = ['skills', 'services', 'projects', 'companies', 'insights', 'social'];
            const found = Object.keys(STORAGE_KEYS).filter(k => data[k] !== undefined);
            if (!found.length) throw new Error();
            for (const k of found) {
                const isArray = Array.isArray(data[k]);
                if (arrays.includes(k) !== isArray) throw new Error();
            }
            openConfirm('Replace the current content with this file?', () => {
                const next = normalizeContent(Object.assign({}, content, data));
                const ok = Object.keys(STORAGE_KEYS).every(k => writeLocal(STORAGE_KEYS[k], next[k]));
                if (ok) { toast('Content restored. Reloading…'); setTimeout(() => location.reload(), 700); }
                else toast('Could not restore: browser storage is full.', true);
            });
        } catch (err) {
            toast('That file is not a valid content backup.', true);
        }
    });

    $('btn-reset-all').addEventListener('click', () => {
        openConfirm('This removes every edit made in this browser and cannot be undone. Continue?', () => {
            Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
            toast('Content reset. Reloading…');
            setTimeout(() => location.reload(), 700);
        });
    });
}

document.addEventListener('DOMContentLoaded', bootGate);
