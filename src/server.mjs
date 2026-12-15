import express from 'express';
import { listPulpDirectory, pulpUrl, PULP_ROOT } from './pulp.js';
import { lightwellGet, LIGHTWELL_API, loadOfflineToken } from './lightwell.js';

const PORT = Number(process.env.PORT || 9090);
const app = express();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'lightwell-pulp-demo-api',
    port: PORT,
    pulpRoot: PULP_ROOT,
    lightwellApi: LIGHTWELL_API,
    offlineTokenConfigured: Boolean(loadOfflineToken()),
  });
});

app.get('/', (_req, res) => {
  res.json({
    service: 'lightwell-pulp-demo-api',
    description:
      'REST JSON facade for public-lightwell-demo pulp-content indexes and Lightwell OpenAPI catalog (demo=true).',
    upstream: {
      openapi: 'https://console.redhat.com/api/lightwell/v0.1/openapi.json',
      pulpContent: 'https://console.redhat.com/api/pulp-content/public-lightwell-demo/',
      packagesMaven: 'https://packages.redhat.com/lightwell/public-lightwell-demo/java/remediated/',
    },
    endpoints: {
      health: 'GET /health',
      pulpRoot: 'GET /api/pulp-content/public-lightwell-demo/',
      pulpPath: 'GET /api/pulp-content/public-lightwell-demo/*',
      lightwellProxy: 'GET /api/lightwell/v0.1/:resource',
      demoSummary: 'GET /api/demo/summary',
    },
  });
});

/** JSON directory listing for the public demo pulp tree */
app.get(['/api/pulp-content/public-lightwell-demo', '/api/pulp-content/public-lightwell-demo/'], async (_req, res) => {
  try {
    res.json(await listPulpDirectory(''));
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message, detail: e.detail || e.body || null });
  }
});

app.get('/api/pulp-content/public-lightwell-demo/*', async (req, res) => {
  try {
    const rel = req.params[0] || '';
    // If client asked for a file (no trailing slash semantics), still try as directory first
    const listing = await listPulpDirectory(rel);
    res.json(listing);
  } catch (e) {
    res.status(e.status || 502).json({
      error: e.message,
      detail: e.detail || e.body || null,
      hint: `Upstream HTML index: ${pulpUrl(req.params[0] || '')}`,
    });
  }
});

/**
 * Proxy selected Lightwell OpenAPI collection GETs.
 * Examples:
 *   /api/lightwell/v0.1/repositories
 *   /api/lightwell/v0.1/packages?security_level=remediated
 *   /api/lightwell/v0.1/advisories
 */
const ALLOWED = new Set([
  'repositories',
  'packages',
  'package_versions',
  'advisories',
  'remediations',
  'terms/required',
]);

app.get('/api/lightwell/v0.1/*', async (req, res) => {
  try {
    const resource = String(req.params[0] || '').replace(/^\/+/, '');
    const base = resource.split('/')[0];
    if (!ALLOWED.has(resource) && !ALLOWED.has(base)) {
      return res.status(400).json({
        error: `Resource not allowed: ${resource}`,
        allowed: [...ALLOWED],
      });
    }
    const data = await lightwellGet(`/${resource}`, req.query);
    res.json(data);
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message, detail: e.detail || null });
  }
});

/** One-shot demo overview: pulp roots + Lightwell catalog slices */
app.get('/api/demo/summary', async (_req, res) => {
  try {
    const [pulpRoot, repositories, packagesRemediated, advisories] = await Promise.all([
      listPulpDirectory(''),
      lightwellGet('/repositories', { limit: 20, demo: 'true' }),
      lightwellGet('/packages', { limit: 20, security_level: 'remediated', demo: 'true' }),
      lightwellGet('/advisories', { limit: 20, demo: 'true' }),
    ]);

    let javaRemediated = null;
    try {
      javaRemediated = await listPulpDirectory('java/remediated');
    } catch {
      javaRemediated = null;
    }

    res.json({
      fetchedAt: new Date().toISOString(),
      pulp: {
        root: pulpRoot,
        javaRemediated,
      },
      lightwell: {
        repositories: repositories.data || [],
        repositoriesMeta: repositories.meta || null,
        packagesRemediated: packagesRemediated.data || [],
        packagesRemediatedMeta: packagesRemediated.meta || null,
        advisories: advisories.data || [],
        advisoriesMeta: advisories.meta || null,
      },
    });
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message, detail: e.detail || null });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`lightwell-pulp-demo-api on http://localhost:${PORT}/`);
  console.log(`pulp JSON: http://localhost:${PORT}/api/pulp-content/public-lightwell-demo/`);
});
