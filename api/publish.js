'use strict';
/* POST /api/publish {content} -> saves content.json to the GitHub repository.
   Only works with a valid signed-in session. Vercel redeploys automatically after the commit. */
const lib = require('./_lib');

const SHAPE = { profile: 'object', skills: 'array', services: 'array', projects: 'array', companies: 'array', insights: 'array', social: 'array', contact: 'object' };
const MAX_BYTES = 4.2 * 1024 * 1024;           // Vercel rejects request bodies above about 4.5 MB
const IMAGE_OK = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const DANGEROUS = /^\s*(javascript|vbscript|data):/i;

/* Removes any script-style link or non-image data URL anywhere in the content. */
function clean(value) {
    if (typeof value === 'string') return DANGEROUS.test(value) && !IMAGE_OK.test(value) ? '' : value;
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === 'object') {
        const out = {};
        Object.keys(value).forEach(k => { out[k] = clean(value[k]); });
        return out;
    }
    return value;
}

function validate(content) {
    if (!content || typeof content !== 'object' || Array.isArray(content)) return null;
    const out = {};
    for (const key of Object.keys(SHAPE)) {
        const v = content[key];
        const isArray = Array.isArray(v);
        if (v === undefined || v === null) return null;
        if ((SHAPE[key] === 'array') !== isArray) return null;
        if (SHAPE[key] === 'object' && typeof v !== 'object') return null;
        out[key] = clean(v);
    }
    return out;
}

async function github(path, options = {}) {
    return fetch('https://api.github.com' + path, Object.assign({}, options, {
        headers: {
            Authorization: 'Bearer ' + lib.env('GITHUB_TOKEN'),
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'site-cms-publisher',
            'Content-Type': 'application/json'
        }
    }));
}

class PublishError extends Error {}

async function currentSha(repo, file, branch) {
    const res = await github(`/repos/${repo}/contents/${file}${branch ? '?ref=' + encodeURIComponent(branch) : ''}`);
    if (res.status === 404) return undefined;       // file does not exist yet: it will be created
    if (!res.ok) throw new PublishError(await explain(res));
    return (await res.json()).sha;
}

async function explain(res) {
    console.error('GitHub responded', res.status, (await res.text()).slice(0, 300));
    if (res.status === 401) return 'GitHub rejected the token. Check GITHUB_TOKEN in Vercel (it may have expired).';
    if (res.status === 403) return 'GitHub refused the request. Make sure the token has "Contents: Read and write" permission for this repository.';
    if (res.status === 404) return 'GitHub could not find the repository. Check GITHUB_REPO (owner/name) and that the token has access to it.';
    return 'GitHub could not save the file (error ' + res.status + '). Try again in a moment.';
}

module.exports = async (req, res) => {
    if (req.method !== 'POST') return lib.send(res, 405, { error: 'Method not allowed.' });
    if (!lib.trustedRequest(req)) return lib.send(res, 403, { error: 'Request not allowed.' });
    if (!lib.isAuthed(req)) return lib.send(res, 401, { error: 'Your session has ended. Please sign in again.' });

    const missing = ['GITHUB_TOKEN', 'GITHUB_REPO'].filter(n => !lib.env(n));
    if (missing.length) return lib.send(res, 503, { error: 'Publishing is not set up yet. Missing in Vercel: ' + missing.join(', ') + '.' });

    const repo = lib.env('GITHUB_REPO').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return lib.send(res, 503, { error: 'GITHUB_REPO must look like owner/repository-name.' });
    const branch = lib.env('GITHUB_BRANCH').trim();
    const file = 'content.json';

    const content = validate(lib.bodyOf(req).content);
    if (!content) return lib.send(res, 400, { error: 'The content is incomplete or in the wrong format.' });

    const text = JSON.stringify(content, null, 2);
    if (Buffer.byteLength(text) > MAX_BYTES) {
        return lib.send(res, 413, { error: 'The content is too large to publish (over 4 MB). Remove or shrink some images.' });
    }

    try {
        let saved = null;
        for (let attempt = 0; attempt < 2 && !saved; attempt++) {
            const sha = await currentSha(repo, file, branch);
            const put = await github(`/repos/${repo}/contents/${file}`, {
                method: 'PUT',
                body: JSON.stringify(Object.assign(
                    { message: 'Update site content from the CMS', content: Buffer.from(text).toString('base64') },
                    sha ? { sha } : {},
                    branch ? { branch } : {}
                ))
            });
            if (put.ok) saved = await put.json();
            else if (put.status !== 409 && put.status !== 422) throw new PublishError(await explain(put));
        }
        if (!saved) throw new PublishError('The file changed while saving. Please try again.');
        return lib.send(res, 200, { ok: true });
    } catch (e) {
        if (e instanceof PublishError) return lib.send(res, 502, { error: e.message });
        console.error('Publish failed', e);
        return lib.send(res, 500, { error: 'Something went wrong while publishing. Try again.' });
    }
};
