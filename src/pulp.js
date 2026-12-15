/**
 * Parse nginx-style HTML directory indexes from
 * https://console.redhat.com/api/pulp-content/public-lightwell-demo/
 * into JSON listings.
 */

const PULP_ROOT =
  process.env.PULP_CONTENT_ROOT ||
  'https://console.redhat.com/api/pulp-content/public-lightwell-demo';

const HREF_RE = /href=["']([^"']+)["']/gi;
const ROW_RE =
  /<a href=["']([^"']+)["'][^>]*>.*?<\/a>\s*(\d{2}-\w{3}-\d{4}\s+\d{2}:\d{2})?\s*(\d+)?/gi;

function normalizePath(p = '') {
  return String(p)
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/\.\./g, '');
}

function joinUrl(base, rel) {
  const b = base.endsWith('/') ? base : `${base}/`;
  return new URL(rel, b).toString();
}

export function pulpUrl(relPath = '') {
  const clean = normalizePath(relPath);
  return clean ? `${PULP_ROOT}/${clean}/` : `${PULP_ROOT}/`;
}

export function pulpFileUrl(relPath) {
  const clean = normalizePath(relPath);
  return `${PULP_ROOT}/${clean}`;
}

/**
 * @returns {Promise<{path: string, url: string, entries: Array<object>, source: string}>}
 */
export async function listPulpDirectory(relPath = '') {
  const url = pulpUrl(relPath);
  const resp = await fetch(url, {
    headers: { Accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
    redirect: 'follow',
  });
  const text = await resp.text();
  if (!resp.ok) {
    const err = new Error(`Pulp content HTTP ${resp.status} for ${url}`);
    err.status = resp.status;
    err.body = text.slice(0, 500);
    throw err;
  }

  const ctype = resp.headers.get('content-type') || '';
  if (ctype.includes('application/json')) {
    try {
      return {
        path: normalizePath(relPath) || '/',
        url,
        entries: [],
        raw: JSON.parse(text),
        source: url,
      };
    } catch {
      /* fall through to HTML parse */
    }
  }

  const entries = [];
  const seen = new Set();

  // Prefer row parse (name + date + size when present)
  let m;
  const rowRe = new RegExp(ROW_RE.source, 'gi');
  while ((m = rowRe.exec(text)) !== null) {
    let href = m[1];
    if (!href || href === '../' || href === './' || href.startsWith('?')) continue;
    href = href.replace(/^\.\//, '');
    if (href.startsWith('/') || href.startsWith('http')) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    const isDir = href.endsWith('/');
    const name = href.replace(/\/$/, '');
    entries.push({
      name,
      type: isDir ? 'directory' : 'file',
      href,
      modified: m[2] || null,
      size: m[3] ? Number(m[3]) : null,
      url: joinUrl(url, href),
    });
  }

  if (entries.length === 0) {
    const hrefRe = new RegExp(HREF_RE.source, 'gi');
    while ((m = hrefRe.exec(text)) !== null) {
      let href = m[1];
      if (!href || href === '../' || href === './' || href.startsWith('?')) continue;
      href = href.replace(/^\.\//, '');
      if (href.startsWith('/') || href.startsWith('http')) continue;
      if (seen.has(href)) continue;
      seen.add(href);
      const isDir = href.endsWith('/');
      entries.push({
        name: href.replace(/\/$/, ''),
        type: isDir ? 'directory' : 'file',
        href,
        modified: null,
        size: null,
        url: joinUrl(url, href),
      });
    }
  }

  entries.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    path: normalizePath(relPath) || '/',
    url,
    count: entries.length,
    entries,
    source: url,
  };
}

export { PULP_ROOT };
