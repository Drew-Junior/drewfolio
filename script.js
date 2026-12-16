'use strict';
/**
 * PUBLIC SITE
 * Renders every section from the shared data layer (data.js).
 * Content is edited in the separate CMS page, which this page never links to.
 */

document.addEventListener('DOMContentLoaded', async () => {
    initMenu();
    initScrollUI();
    initModal();
    document.getElementById('footer-year').textContent = new Date().getFullYear();

    const content = await loadContent();
    render(content);
    initContactForm(content);
    initCounters();
    initActiveNav();
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------ Rendering ------------------------------ */

function render(c) {
    renderProfile(c.profile);
    renderSkills(c.skills);
    renderServices(c.services);
    renderProjects(c.projects);
    renderCompanies(c.companies);
    renderInsights(c.insights);
    renderSocial(c.social);
    renderContact(c.contact, c.social);
    fillServiceSelect(c.services);
    initTyping(c.profile.roles);
    initProjectFilters(c.projects);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function renderProfile(p) {
    setText('hero-badge-text', p.badge);
    setText('hero-name', p.name);
    setText('hero-lead', p.heroLead);
    setText('about-bio-1', p.bio1);
    setText('about-bio-2', p.bio2);
    setText('about-quote', p.quote);
    setText('avatar-caption', p.avatarCaption || p.badge);

    const photo = safeImage(p.avatarImg);
    document.getElementById('avatar-frame-inner').innerHTML = photo
        ? `<img src="${photo}" alt="${escapeHtml(p.name)}" width="340" height="425">`
        : `<div class="photo-placeholder" aria-hidden="true">${monogram(p.name.replace(/"[^"]*"/g, ''))}</div>`;

    document.getElementById('metrics-container').innerHTML = p.metrics.map(m => `
        <li class="metric">
            <span class="metric-value"><span class="metric-num" data-val="${Number(m.val) || 0}">0</span>${m.suffix ? `<span class="metric-suffix">${escapeHtml(m.suffix)}</span>` : ''}</span>
            <span class="metric-label">${escapeHtml(m.label)}</span>
        </li>`).join('');
}

function renderSkills(skills) {
    document.getElementById('skills-container').innerHTML = skills.map(s => `
        <li class="skill">
            <i class="${safeIcon(s.icon)}" aria-hidden="true"></i>
            <span>${escapeHtml(s.name)}</span>
        </li>`).join('');
}

function renderServices(services) {
    document.getElementById('services-container-grid').innerHTML = services.map((s, i) => {
        const img = safeImage(s.image);
        return `
        <article class="service-card">
            ${img ? `<div class="service-media"><img src="${img}" alt="" loading="lazy"></div>` : ''}
            <div class="service-body">
                ${safeIcon(s.icon, '') ? `<span class="service-icon"><i class="${safeIcon(s.icon, '')}" aria-hidden="true"></i></span>` : ''}
                <h3>${escapeHtml(s.name)}</h3>
                <p>${escapeHtml(s.desc)}</p>
            </div>
            <div class="service-foot">
                <span class="service-price">${escapeHtml(s.price)}</span>
                <a href="#contact" class="text-link" data-service="${i}">Enquire</a>
            </div>
        </article>`;
    }).join('');

    document.querySelectorAll('[data-service]').forEach(link => {
        link.addEventListener('click', () => {
            const select = document.getElementById('form-project');
            const idx = link.getAttribute('data-service');
            if (select && select.querySelector(`option[value="svc-${idx}"]`)) select.value = `svc-${idx}`;
        });
    });
}

function categoryLabel(id) {
    const found = CATEGORIES.find(c => c.id === id);
    return found ? found.label : 'Project';
}

function renderProjects(projects) {
    document.getElementById('projects-target-grid').innerHTML = projects.map((p, i) => {
        const img = safeImage(p.image);
        const git = p.git ? safeUrl(p.git, '') : '';
        const live = p.url ? safeUrl(p.url, '') : '';
        return `
        <article class="project-card" data-category="${escapeHtml(p.cat)}">
            <div class="project-media">
                ${img
                    ? `<button type="button" class="project-media-btn" data-view-project="${i}" aria-label="View larger image of ${escapeHtml(p.title)}"><img src="${img}" alt="${escapeHtml(p.title)}" loading="lazy"></button>`
                    : `<div class="project-media-empty" aria-hidden="true"><i class="fa-solid fa-layer-group"></i></div>`}
                <span class="project-tag">${escapeHtml(categoryLabel(p.cat))}</span>
            </div>
            <div class="project-body">
                <div class="tech-row">${String(p.tech || '').split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="tech-pill">${escapeHtml(t)}</span>`).join('')}</div>
                <h3 class="project-title">${escapeHtml(p.title)}</h3>
                <p class="project-desc">${escapeHtml(p.desc)}</p>
                <div class="project-foot">
                    <span>Client: ${escapeHtml(p.client)}</span>
                    <span class="project-links">
                        ${git ? `<a href="${git}" target="_blank" rel="noopener noreferrer" aria-label="Source code for ${escapeHtml(p.title)}"><i class="fa-brands fa-github"></i></a>` : ''}
                        ${live ? `<a href="${live}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(p.title)}"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : ''}
                    </span>
                </div>
            </div>
        </article>`;
    }).join('');

    document.querySelectorAll('[data-view-project]').forEach(btn => {
        btn.addEventListener('click', () => {
            const p = projects[Number(btn.getAttribute('data-view-project'))];
            const img = safeImage(p.image);
            if (!img) return;
            openModal(`<h2 id="modal-title" class="modal-title">${escapeHtml(p.title)}</h2><img class="modal-image" src="${img}" alt="${escapeHtml(p.title)}"><p class="modal-caption">${escapeHtml(p.desc)}</p>`);
        });
    });
}

function renderCompanies(companies) {
    document.getElementById('companies-showcase-grid').innerHTML = companies.map(co => {
        const logo = safeImage(co.logo);
        const mark = logo
            ? `<img src="${logo}" alt="${escapeHtml(co.name)} logo">`
            : (co.icon ? `<i class="${safeIcon(co.icon, 'fa-solid fa-building')}" aria-hidden="true"></i>` : `<span class="monogram" aria-hidden="true">${monogram(co.name)}</span>`);
        const href = safeUrl(co.ctaLink, '#contact');
        const external = /^https?:/i.test(href);
        return `
        <article class="company-card">
            <div class="company-head">
                <span class="company-mark">${mark}</span>
                <div><h3>${escapeHtml(co.name)}</h3><span class="role-badge">${escapeHtml(co.role || 'Founder')}</span></div>
            </div>
            <p>${escapeHtml(co.desc)}</p>
            <ul class="highlight-list">
                ${(co.highlights || []).map(h => `<li><i class="fa-solid fa-circle-check" aria-hidden="true"></i>${escapeHtml(h)}</li>`).join('')}
            </ul>
            <a href="${href}" class="text-link"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(co.ctaText || 'Learn more')}</a>
        </article>`;
    }).join('');
}

function renderInsights(items) {
    const grid = document.getElementById('insights-grid');
    grid.innerHTML = items.map((a, i) => {
        const img = safeImage(a.image);
        const mins = readingMinutes(a.body || a.excerpt);
        return `
        <article class="insight-card">
            ${img ? `<div class="insight-media"><img src="${img}" alt="" loading="lazy"></div>` : ''}
            <div class="insight-body">
                <p class="insight-meta"><span class="insight-tag">${escapeHtml(a.tag)}</span>${a.date ? `<span>${escapeHtml(formatDate(a.date))}</span>` : ''}<span>${mins} min read</span></p>
                <h3>${escapeHtml(a.title)}</h3>
                <p>${escapeHtml(a.excerpt)}</p>
                <button type="button" class="text-link as-button" data-read="${i}">Read article</button>
            </div>
        </article>`;
    }).join('');

    grid.querySelectorAll('[data-read]').forEach(btn => {
        btn.addEventListener('click', () => {
            const a = items[Number(btn.getAttribute('data-read'))];
            const img = safeImage(a.image);
            openModal(`
                <p class="insight-meta"><span class="insight-tag">${escapeHtml(a.tag)}</span>${a.date ? `<span>${escapeHtml(formatDate(a.date))}</span>` : ''}<span>${readingMinutes(a.body || a.excerpt)} min read</span></p>
                <h2 id="modal-title" class="modal-title">${escapeHtml(a.title)}</h2>
                ${img ? `<img class="modal-image" src="${img}" alt="">` : ''}
                <div class="article-body">${articleHtml(a.body || a.excerpt)}</div>
                <a href="#contact" class="btn btn-primary btn-small" data-close-modal>Questions? Get in touch</a>`);
        });
    });
}

/* Plain text -> safe HTML. Blank line = new paragraph, "## " = sub-heading. */
function articleHtml(text) {
    return String(text).split(/\n{2,}/).map(block => {
        const lines = block.split('\n');
        return lines.map(line => {
            if (line.startsWith('## ')) return `<h3>${escapeHtml(line.slice(3))}</h3>`;
            return `<p>${escapeHtml(line)}</p>`;
        }).join('');
    }).join('');
}

function renderSocial(social) {
    const html = social.map(s => {
        const meta = PLATFORM_MAP[s.platform];
        if (!meta) return '';
        const url = safeUrl(s.url, '');
        if (!url) return '';
        return `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(meta.label)}"><i class="${meta.icon}" aria-hidden="true"></i></a>`;
    }).join('');
    document.querySelectorAll('[data-social-target]').forEach(t => { t.innerHTML = html; });
}

function renderContact(c, social) {
    const setLink = (id, href, text) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.setAttribute('href', href);
        el.textContent = text;
    };
    setLink('contact-personal-phone', phoneHref(c.personalPhone), c.personalPhone);
    setLink('contact-business-phone', phoneHref(c.businessPhone), c.businessPhone);
    setLink('contact-email', 'mailto:' + String(c.email).trim(), c.email);

    const li = social.find(s => s.platform === 'linkedin');
    const row = document.getElementById('contact-linkedin-row');
    const liUrl = li ? safeUrl(li.url, '') : '';
    if (row) {
        row.hidden = !liUrl;
        if (liUrl) setLink('contact-linkedin', liUrl, liUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''));
    }

    setText('hours-weekday', c.hoursWeekday);
    setText('hours-saturday', c.hoursSaturday);
    setText('hours-sunday', c.hoursSunday);

    const wa = document.getElementById('whatsapp-float-btn');
    if (wa) wa.setAttribute('href', whatsappLink(c, c.whatsappMessage));
}

function whatsappLink(c, message) {
    return `https://wa.me/${digitsOnly(c.whatsapp)}?text=${encodeURIComponent(message || '')}`;
}

/* ------------------------------ Hero typing ------------------------------ */

function initTyping(roles) {
    const target = document.getElementById('typing-text');
    if (!target) return;
    const list = roles.length ? roles : ['Developer'];
    if (reduceMotion) { target.textContent = list[0]; return; }

    let word = 0, chars = 0, deleting = false;
    (function tick() {
        const current = list[word];
        chars += deleting ? -1 : 1;
        target.textContent = current.substring(0, chars);
        let delay = deleting ? 40 : 80;
        if (!deleting && chars === current.length) { delay = 1800; deleting = true; }
        else if (deleting && chars === 0) { deleting = false; word = (word + 1) % list.length; delay = 400; }
        setTimeout(tick, delay);
    })();
}

/* ------------------------------ Counters ------------------------------
   Each number counts up once when it scrolls into view and lands on exactly its value. */

function initCounters() {
    const nums = document.querySelectorAll('.metric-num');
    const finish = el => { el.textContent = (Number(el.dataset.val) || 0).toLocaleString('en-US'); };

    if (reduceMotion || !('IntersectionObserver' in window)) { nums.forEach(finish); return; }

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            obs.unobserve(entry.target);
            countUp(entry.target, finish);
        });
    }, { threshold: 0.5 });
    nums.forEach(n => observer.observe(n));
}

function countUp(el, finish) {
    const target = Number(el.dataset.val) || 0;
    const duration = 1800;
    const start = performance.now();
    (function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        if (t < 1) {
            el.textContent = Math.round(target * eased).toLocaleString('en-US');
            requestAnimationFrame(frame);
        } else {
            finish(el);
        }
    })(start);
}

/* ------------------------------ Portfolio filters ------------------------------ */

function initProjectFilters(projects) {
    const bar = document.getElementById('project-filters');
    const used = CATEGORIES.filter(c => projects.some(p => p.cat === c.id));
    bar.innerHTML = [{ id: 'all', label: 'All work' }, ...used]
        .map((c, i) => `<button type="button" class="filter-btn${i === 0 ? ' active' : ''}" data-filter="${c.id}" aria-pressed="${i === 0}">${escapeHtml(c.label)}</button>`).join('');

    const search = document.getElementById('project-search');
    const empty = document.getElementById('projects-empty');

    function apply() {
        const active = bar.querySelector('.filter-btn.active').dataset.filter;
        const q = search.value.toLowerCase().trim();
        let shown = 0;
        document.querySelectorAll('.project-card').forEach(card => {
            const text = card.textContent.toLowerCase();
            const ok = (active === 'all' || card.dataset.category === active) && (!q || text.includes(q));
            card.hidden = !ok;
            if (ok) shown++;
        });
        empty.hidden = shown !== 0;
    }

    bar.querySelectorAll('.filter-btn').forEach(btn => btn.addEventListener('click', () => {
        bar.querySelectorAll('.filter-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        apply();
    }));
    search.addEventListener('input', apply);
}

/* ------------------------------ Contact form ------------------------------
   There is no server behind this site, so the form opens the visitor's own email app
   with the message filled in. WhatsApp is offered as a second route. */

function fillServiceSelect(services) {
    const select = document.getElementById('form-project');
    select.innerHTML = services.map((s, i) => `<option value="svc-${i}">${escapeHtml(s.name)}</option>`).join('')
        + '<option value="other">Something else</option>';
}

function initContactForm(content) {
    const form = document.getElementById('portfolio-contact-form');
    const status = document.getElementById('form-status');
    const button = form.querySelector('button[type=submit]');
    let lastSent = 0;

    form.addEventListener('submit', async e => {
        e.preventDefault();
        status.className = 'form-status';
        status.textContent = '';

        const name = document.getElementById('form-name').value.trim();
        const email = document.getElementById('form-email').value.trim();
        const message = document.getElementById('form-message').value.trim();
        const phone = document.getElementById('form-phone').value.trim();
        const budget = document.getElementById('form-budget').value;
        const select = document.getElementById('form-project');
        const topic = select.options[select.selectedIndex].text;
        const trap = document.getElementById('form-website').value;

        if (!name || message.length < 5) return fail('Please add your name and a few details about the project.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Please enter a valid email address.');
        if (Date.now() - lastSent < 30000) return fail('Please wait a few seconds before sending another message.');

        button.disabled = true;
        const label = button.textContent;
        button.textContent = 'Sending…';
        try {
            const res = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'contact' },
                body: JSON.stringify({ name, email, phone, topic, budget, message, website: trap })
            });
            if (res.ok) {
                lastSent = Date.now();
                form.reset();
                status.classList.add('ok');
                status.textContent = 'Thank you, your message has been sent. I will reply to ' + email + ' soon.';
                return;
            }
            let data = {};
            try { data = await res.json(); } catch (err) { /* not JSON */ }
            if (res.status === 400 || res.status === 429) return fail(data.error || 'Please check your details and try again.');
            manualOptions();                               // server missing or not set up: offer other routes
        } catch (err) {
            manualOptions();
        } finally {
            button.disabled = false;
            button.textContent = label;
        }

        /* Backup routes that never fail silently: a ready-made email link and a WhatsApp link. */
        function manualOptions() {
            const lines = [`Name: ${name}`, `Email: ${email}`];
            if (phone) lines.push(`Phone: ${phone}`);
            lines.push(`Topic: ${topic}`);
            if (budget) lines.push(`Budget: ${budget}`);
            lines.push('', message);
            const mailto = `mailto:${String(content.contact.email).trim()}?subject=${encodeURIComponent('Website enquiry: ' + topic)}&body=${encodeURIComponent(lines.join('\n'))}`;
            const wa = whatsappLink(content.contact, `Hello, I am ${name}. I am interested in: ${topic}. ${message}`.slice(0, 600));
            status.classList.add('error');
            status.innerHTML = 'Your message could not be sent automatically. Please send it using one of these instead: '
                + `<a href="${mailto}">email</a> or <a href="${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>. Your details are still in the form.`;
        }
    });

    function fail(msg) {
        status.classList.add('error');
        status.textContent = msg;
    }
}

/* ------------------------------ Navigation & page UI ------------------------------ */

function initMenu() {
    const toggle = document.getElementById('menu-toggle');
    const menu = document.getElementById('nav-menu');
    const setOpen = open => {
        menu.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
}

function initScrollUI() {
    const bar = document.getElementById('scroll-progress');
    const top = document.getElementById('back-to-top');
    const update = () => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
        top.classList.toggle('visible', y > 600);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
}

function initActiveNav() {
    if (!('IntersectionObserver' in window)) return;
    const links = [...document.querySelectorAll('.nav-link')];
    const map = new Map(links.map(l => [l.getAttribute('href').slice(1), l]));
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            links.forEach(l => l.classList.remove('active'));
            const link = map.get(entry.target.id);
            if (link) link.classList.add('active');
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) observer.observe(s); });
}

/* ------------------------------ Dialog (articles, image viewer) ------------------------------ */

let lastFocus = null;

function initModal() {
    const modal = document.getElementById('modal');
    modal.addEventListener('click', e => {
        if (e.target === modal || e.target.closest('#modal-close') || e.target.closest('[data-close-modal]')) closeModal();
    });
    document.addEventListener('keydown', e => {
        if (modal.hidden) return;
        if (e.key === 'Escape') closeModal();
        if (e.key === 'Tab') {
            const focusable = modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
            if (!focusable.length) return;
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });
}

function openModal(html) {
    const modal = document.getElementById('modal');
    lastFocus = document.activeElement;
    document.getElementById('modal-body').innerHTML = html;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    modal.querySelector('.modal-panel').scrollTop = 0;
    document.getElementById('modal-close').focus();
}

function closeModal() {
    const modal = document.getElementById('modal');
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    document.getElementById('modal-body').innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
}
