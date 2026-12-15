'use strict';
/**
 * SHARED DATA LAYER
 * Used by the public site (script.js) and the CMS (cms.js).
 *
 * Content order of precedence for the public site:
 *   1. This browser's saved edits (localStorage)  - what the owner sees after editing in the CMS
 *   2. content.json next to index.html            - what every visitor sees once you publish
 *   3. The defaults below
 */

const STORAGE_KEYS = {
    profile: 'site-profile',
    skills: 'site-skills',
    services: 'site-services',
    projects: 'site-projects',
    companies: 'site-companies',
    insights: 'site-insights',
    social: 'site-social',
    contact: 'site-contact'
};

const CATEGORIES = [
    { id: 'web', label: 'Web development' },
    { id: 'presentation', label: 'Presentations' },
    { id: 'it', label: 'IT systems' },
    { id: 'content', label: 'Social & content' }
];
const CATEGORY_ALIASES = { ai: 'it' };

const PLATFORM_MAP = {
    linkedin:  { label: 'LinkedIn',    icon: 'fa-brands fa-linkedin-in' },
    github:    { label: 'GitHub',      icon: 'fa-brands fa-github' },
    x:         { label: 'X (Twitter)', icon: 'fa-brands fa-x-twitter' },
    instagram: { label: 'Instagram',   icon: 'fa-brands fa-instagram' },
    facebook:  { label: 'Facebook',    icon: 'fa-brands fa-facebook-f' },
    youtube:   { label: 'YouTube',     icon: 'fa-brands fa-youtube' },
    tiktok:    { label: 'TikTok',      icon: 'fa-brands fa-tiktok' },
    whatsapp:  { label: 'WhatsApp',    icon: 'fa-brands fa-whatsapp' },
    behance:   { label: 'Behance',     icon: 'fa-brands fa-behance' },
    dribbble:  { label: 'Dribbble',    icon: 'fa-brands fa-dribbble' },
    medium:    { label: 'Medium',      icon: 'fa-brands fa-medium' },
    threads:   { label: 'Threads',     icon: 'fa-brands fa-threads' },
    telegram:  { label: 'Telegram',    icon: 'fa-brands fa-telegram' }
};

/* Icons offered in the CMS icon picker (Font Awesome Free 6.5). */
const ICON_LIBRARY = [
    'fa-solid fa-laptop-code', 'fa-solid fa-code', 'fa-solid fa-desktop', 'fa-solid fa-mobile-screen',
    'fa-solid fa-server', 'fa-solid fa-network-wired', 'fa-solid fa-wifi', 'fa-solid fa-database',
    'fa-solid fa-shield-halved', 'fa-solid fa-lock', 'fa-solid fa-screwdriver-wrench', 'fa-solid fa-gears',
    'fa-solid fa-file-powerpoint', 'fa-solid fa-file-word', 'fa-solid fa-file-excel', 'fa-solid fa-chart-line',
    'fa-solid fa-chart-pie', 'fa-solid fa-person-chalkboard', 'fa-solid fa-chalkboard-user', 'fa-solid fa-graduation-cap',
    'fa-solid fa-headset', 'fa-solid fa-calendar-check', 'fa-solid fa-envelope', 'fa-solid fa-clipboard-list',
    'fa-solid fa-pen-nib', 'fa-solid fa-pen-ruler', 'fa-solid fa-palette', 'fa-solid fa-image',
    'fa-solid fa-camera', 'fa-solid fa-video', 'fa-solid fa-bullhorn', 'fa-solid fa-hashtag',
    'fa-solid fa-share-nodes', 'fa-solid fa-handshake', 'fa-solid fa-lightbulb', 'fa-solid fa-rocket',
    'fa-solid fa-globe', 'fa-solid fa-store', 'fa-solid fa-bag-shopping', 'fa-solid fa-briefcase',
    'fa-solid fa-building', 'fa-solid fa-users', 'fa-solid fa-user-tie', 'fa-solid fa-book-open',
    'fa-solid fa-print', 'fa-solid fa-star', 'fa-solid fa-heart', 'fa-solid fa-leaf',
    'fa-brands fa-html5', 'fa-brands fa-css3-alt', 'fa-brands fa-js', 'fa-brands fa-react',
    'fa-brands fa-node-js', 'fa-brands fa-python', 'fa-brands fa-wordpress', 'fa-brands fa-figma',
    'fa-brands fa-microsoft', 'fa-brands fa-google', 'fa-brands fa-shopify', 'fa-brands fa-git-alt'
];

/* ------------------------------ Defaults ------------------------------ */

const DEFAULT_PROFILE = {
    name: 'Andrew "Drew" Akuayi Junior',
    badge: 'Available for new projects',
    avatarCaption: 'Open to new projects',
    roles: ['IT Professional', 'Front-End Developer', 'Presentation Designer', 'Tech Consultant', 'Virtual Assistant', 'Social Media Manager', 'Tech Content Creator'],
    heroLead: 'I build websites, set up business IT, design presentations and teach people to use technology with confidence. Co-founder of Kandy Services and Ultra Tech Institute.',
    avatarImg: '',
    bio1: 'I help businesses and individuals get their digital basics right: a clear website, reliable IT, and presentations that people remember. As a co-founder, developer and trainer, I care about work that is simple to use and built to last.',
    bio2: 'My experience covers modern web development, IT support and setup, PowerPoint and presentation design, virtual assistance and digital skills training. From a single landing page to a full office set-up, I focus on careful, detailed work and on explaining things in plain language.',
    quote: 'Good technology should feel simple to the people who use it.',
    metrics: [
        { label: 'Projects completed', val: 100, suffix: '' },
        { label: 'Years of experience', val: 5, suffix: '' },
        { label: 'Clients served', val: 50, suffix: '' },
        { label: 'Technologies mastered', val: 30, suffix: '' }
    ]
};

const DEFAULT_SKILLS = [
    { name: 'HTML5', icon: 'fa-brands fa-html5' },
    { name: 'CSS3', icon: 'fa-brands fa-css3-alt' },
    { name: 'JavaScript', icon: 'fa-brands fa-js' },
    { name: 'TypeScript', icon: 'fa-solid fa-code' },
    { name: 'React', icon: 'fa-brands fa-react' },
    { name: 'Next.js', icon: 'fa-brands fa-node-js' },
    { name: 'Node.js', icon: 'fa-brands fa-node' },
    { name: 'Python', icon: 'fa-brands fa-python' },
    { name: 'WordPress', icon: 'fa-brands fa-wordpress' },
    { name: 'PowerPoint & presentation design', icon: 'fa-solid fa-file-powerpoint' },
    { name: 'Microsoft Office', icon: 'fa-brands fa-microsoft' },
    { name: 'Photoshop', icon: 'fa-solid fa-palette' },
    { name: 'Networking & IT support', icon: 'fa-solid fa-network-wired' },
    { name: 'Social media management', icon: 'fa-solid fa-hashtag' }
];

const DEFAULT_SERVICES = [
    { name: 'Website design & development', icon: 'fa-solid fa-laptop-code', desc: 'Modern, fast business websites and landing pages that look sharp on every screen and are easy for your customers to use.', price: 'From $499', image: '' },
    { name: 'PowerPoint & presentation design', icon: 'fa-solid fa-file-powerpoint', desc: 'Clear, persuasive slide decks for pitches, reports, training and events, with branded templates, strong structure and professional visuals.', price: 'Get a quote', image: '' },
    { name: 'IT support & consulting', icon: 'fa-solid fa-screwdriver-wrench', desc: 'Computer and software set-up, network and Wi-Fi configuration, data backups, security basics and everyday troubleshooting for offices and homes.', price: 'From $199', image: '' },
    { name: 'Virtual assistance', icon: 'fa-solid fa-headset', desc: 'Dependable remote support: email and calendar management, document preparation, data entry, research and scheduling.', price: 'Get a quote', image: '' },
    { name: 'Social media management', icon: 'fa-solid fa-hashtag', desc: 'Content planning, branded post design and account management that keeps your business consistent and visible online.', price: 'Get a quote', image: '' },
    { name: 'Digital skills training', icon: 'fa-solid fa-chalkboard-user', desc: 'Practical one-to-one and group sessions for staff, students and professionals, delivered through Ultra Tech Institute.', price: 'Get a quote', image: '' }
];

const DEFAULT_PROJECTS = [
    { title: 'Workflow Automation Toolkit', cat: 'it', tech: 'Python, AWS', desc: 'Streamlined day-to-day operations for agency clients by replacing repetitive manual tasks with reliable scripted workflows.', client: 'Kandy Services', git: 'https://github.com/andrew-akuayi', url: '', image: '' },
    { title: 'UTI Learning Platform', cat: 'web', tech: 'HTML5, CSS3, JavaScript', desc: 'Designed and built the website and learning platform that supports training programmes at Ultra Tech Institute.', client: 'Ultra Tech Institute', git: 'https://github.com/andrew-akuayi', url: '', image: '' }
];

const DEFAULT_COMPANIES = [
    {
        name: 'Kandy Services',
        icon: '',
        logo: '',
        desc: 'A technical support, web development and digital services company, helping organisations set up, maintain and improve the technology they depend on.',
        highlights: ['IT maintenance and set-up', 'Websites and web applications', 'Digital operations support'],
        role: 'Co-Founder',
        ctaText: 'Call the team',
        ctaLink: 'tel:0542826112'
    },
    {
        name: 'Ultra Tech Institute (UTI)',
        icon: '',
        logo: '',
        desc: 'A training institute that equips professionals, students and businesses with practical digital skills, from coding to presentations and virtual assistance.',
        highlights: ['Coding programmes', 'Office and presentation skills training', 'Virtual assistant training'],
        role: 'Co-Founder',
        ctaText: 'Get in touch',
        ctaLink: '#contact'
    }
];

const DEFAULT_INSIGHTS = [
    {
        title: 'Five habits that make a presentation easier to follow',
        tag: 'Presentations',
        date: '2026-11-29',
        excerpt: 'A good deck helps people follow your thinking. These five habits make slides clearer and more memorable.',
        body: 'A good presentation is not a document projected on a wall. It is a way of helping people follow your thinking.\n\n## One message per slide\nIf you cannot state the point of a slide in one sentence, split it in two. Slides with a single idea are remembered; crowded slides are skimmed and forgotten.\n\n## Fewer words, bigger type\nUse short phrases instead of paragraphs, and keep text large enough to read from the back of the room. Put the detail in your speaking notes or a handout.\n\n## Keep the design consistent\nPick two fonts and a small colour palette, then stick to them. Consistency makes a deck look professional and keeps attention on the content.\n\n## Show instead of listing\nA simple chart, photo or diagram usually explains more than a bullet list. Label charts clearly and use real images.\n\n## Rehearse the first minute\nThe opening sets the tone. Practise it until it feels natural and the rest will follow with more confidence.',
        image: ''
    },
    {
        title: 'Six simple IT security habits for small businesses',
        tag: 'IT & security',
        date: '2026-11-29',
        excerpt: 'You do not need a large budget to be safer online. Most problems come from a handful of avoidable mistakes.',
        body: 'You do not need a large budget to be safer online. Most incidents trace back to a handful of avoidable mistakes.\n\n## Use a password manager\nLong, unique passwords for every account beat reused ones. A password manager makes that practical.\n\n## Turn on two-step verification\nEnable it for email, banking and social media first. It stops most stolen-password attacks.\n\n## Keep software updated\nUpdates fix known security holes. Switch on automatic updates for your operating system, browser and key apps.\n\n## Back up what matters\nKeep at least one copy of important files somewhere other than your main computer, and test that you can restore it.\n\n## Be careful with links and attachments\nIf a message is unexpected or urgent, confirm with the sender through another channel before you click.\n\n## Secure your Wi-Fi\nChange the default router password, use WPA2 or WPA3, and keep guest devices on a separate network.',
        image: ''
    },
    {
        title: 'What a business website needs before it launches',
        tag: 'Web',
        date: '2026-11-29',
        excerpt: 'A website does not have to be big, but it does have to be clear. Check these essentials before you go live.',
        body: 'A website does not have to be big, but it does have to be clear. Before launching, check these essentials.\n\n## A clear first screen\nVisitors should know within seconds what you do, who it is for and how to contact you.\n\n## Works well on phones\nMost visitors will arrive on a mobile device. Test every page on a small screen, with real taps and scrolling.\n\n## Fast loading\nCompress images and avoid unnecessary scripts. Slow pages lose visitors before they read a word.\n\n## Easy ways to reach you\nShow a phone number, email address and WhatsApp link where people can find them, and make sure they all work.\n\n## Basic security and care\nUse HTTPS, keep the site software updated and back it up regularly.',
        image: ''
    }
];

const DEFAULT_SOCIAL = [
    { platform: 'linkedin', url: 'https://www.linkedin.com/in/andrew-akuayi/' },
    { platform: 'github', url: 'https://github.com/andrew-akuayi' }
];

const DEFAULT_CONTACT = {
    personalPhone: '0203877415',
    businessPhone: '0542826112',
    email: 'kandyservices5@gmail.com',
    whatsapp: '233542826112',
    whatsappMessage: 'Hello Drew, I would like to discuss a project with you.',
    hoursWeekday: '08:00 AM – 06:00 PM',
    hoursSaturday: '09:00 AM – 04:00 PM',
    hoursSunday: 'Consultations only'
};

const DEFAULTS = {
    profile: DEFAULT_PROFILE,
    skills: DEFAULT_SKILLS,
    services: DEFAULT_SERVICES,
    projects: DEFAULT_PROJECTS,
    companies: DEFAULT_COMPANIES,
    insights: DEFAULT_INSIGHTS,
    social: DEFAULT_SOCIAL,
    contact: DEFAULT_CONTACT
};

/* ------------------------------ Safety helpers ------------------------------ */

function escapeHtml(str) {
    if (str === undefined || str === null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* Only http(s), mailto, tel and same-page anchors are ever allowed as links. */
function safeUrl(url, fallback = '#') {
    const v = String(url || '').trim();
    if (!v) return fallback;
    if (/^#[\w-]*$/.test(v)) return v;
    if (/^(tel|mailto):[^\s"'<>]+$/i.test(v)) return v;
    try {
        const u = new URL(v);
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch (e) { /* not a valid absolute URL */ }
    return fallback;
}

/* Images are only accepted as raster data URLs created by the CMS (no SVG, no remote files). */
function safeImage(src) {
    const v = String(src || '');
    if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(v)) return '';
    if (/["'<>\s]/.test(v)) return '';
    return v;
}

function safeIcon(cls, fallback = 'fa-solid fa-circle') {
    const v = String(cls || '').trim();
    return /^fa-(solid|regular|brands) fa-[a-z0-9-]+$/.test(v) ? v : fallback;
}

function digitsOnly(str) { return String(str || '').replace(/[^\d]/g, ''); }
function phoneHref(str) { return 'tel:' + String(str || '').replace(/[^\d+]/g, ''); }

function monogram(name) {
    const words = String(name || '').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
    return escapeHtml((words[0] || '?').charAt(0).toUpperCase() + (words[1] ? words[1].charAt(0).toUpperCase() : ''));
}

function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function readingMinutes(text) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
}

/* ------------------------------ Storage ------------------------------ */

function readLocal(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
    } catch (e) {
        return null;
    }
}

/* Returns false when the browser refuses the write (usually: storage is full). */
function writeLocal(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.error('Could not save', key, e);
        return false;
    }
}

function normalizeContent(c) {
    const out = {};
    out.profile = Object.assign({}, DEFAULT_PROFILE, (c.profile && typeof c.profile === 'object' && !Array.isArray(c.profile)) ? c.profile : {});
    if (!Array.isArray(out.profile.metrics)) out.profile.metrics = DEFAULT_PROFILE.metrics;
    out.profile.metrics = out.profile.metrics.map(m => ({ label: String(m.label || ''), val: Number(m.val) || 0, suffix: String(m.suffix || '') }));
    if (!Array.isArray(out.profile.roles) || !out.profile.roles.length) out.profile.roles = DEFAULT_PROFILE.roles;

    ['skills', 'services', 'projects', 'companies', 'insights', 'social'].forEach(k => {
        out[k] = Array.isArray(c[k]) ? c[k] : DEFAULTS[k];
    });
    out.projects = out.projects.map(p => Object.assign({}, p, { cat: CATEGORY_ALIASES[p.cat] || p.cat }));
    out.contact = Object.assign({}, DEFAULT_CONTACT, (c.contact && typeof c.contact === 'object' && !Array.isArray(c.contact)) ? c.contact : {});
    return out;
}

/* Public site + CMS loader. */
async function loadContent() {
    const keys = Object.keys(STORAGE_KEYS);
    const local = {};
    let needPublished = false;
    keys.forEach(k => {
        local[k] = readLocal(STORAGE_KEYS[k]);
        if (local[k] === null) needPublished = true;
    });

    let published = null;
    if (needPublished) {
        try {
            const res = await fetch('content.json', { cache: 'no-cache', credentials: 'omit' });
            if (res.ok) published = await res.json();
        } catch (e) { /* no published file yet; defaults will be used */ }
    }

    const merged = {};
    keys.forEach(k => {
        if (local[k] !== null) merged[k] = local[k];
        else if (published && published[k] !== undefined && published[k] !== null) merged[k] = published[k];
        else merged[k] = DEFAULTS[k];
    });
    return normalizeContent(merged);
}

/* ------------------------------ Image optimiser ------------------------------
   Re-encodes every upload through a canvas. This shrinks it so it fits in
   browser storage, and removes hidden metadata (such as GPS location in photos). */
async function fileToOptimizedDataURL(file, opts = {}) {
    const { maxDim = 1200, quality = 0.82 } = opts;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!file || !allowed.includes(file.type)) throw new Error('Choose a PNG, JPG, WebP or GIF image.');
    if (file.size > 10 * 1024 * 1024) throw new Error('That image is larger than 10 MB. Choose a smaller one.');

    // Read as a data URL (not a blob: URL) so the CMS can keep a strict image policy.
    const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('That file could not be read.'));
        reader.readAsDataURL(file);
    });

    {
        const img = await new Promise((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = () => reject(new Error('That file could not be read as an image.'));
            i.src = source;
        });
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);

        let out = canvas.toDataURL('image/webp', quality);
        if (!out.startsWith('data:image/webp')) {
            const flat = document.createElement('canvas');
            flat.width = w;
            flat.height = h;
            const ctx = flat.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            out = flat.toDataURL('image/jpeg', quality);
        }
        return out;
    }
}
