import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { publishedItems, isPublished } from '../../lib/publication.mjs';
import { pageQuality } from '../../lib/pageQuality.mjs';
import { liveQuestionPages } from '../../lib/searchLoopPages.mjs';
const calendar = JSON.parse(fs.readFileSync('data/content/content_calendar.json', 'utf8'));
const routes = JSON.parse(fs.readFileSync('data/routing/route_registry.json', 'utf8')).routes;

test('reviewed inventory controls rendering, sitemap, feeds and direct one-hop redirects', async () => {
  const guides = pageQuality.guides;
  assert.ok(guides.length > 0, 'zero kept guides must fail');
  assert.ok(Object.keys(pageQuality.redirects).length > 0, 'zero consolidation work must fail');
  const kept = new Set(guides.map((g) => g.route));
  assert.equal(kept.size, guides.length);
  const live = publishedItems(calendar.items, '2099-01-01');
  assert.deepEqual(new Set(live.map((i) => i.routeTarget)), kept);
  assert.equal(isPublished({ ...calendar.items[0], id: 'new-unreviewed-intent' }, '2099-01-01'), false);
  assert.equal(isPublished(calendar.items.find((i) => i.id === guides[0].id), '2000-01-01'), false);
  for (const item of live) {
    const guide = guides.find((g) => g.id === item.id);
    assert.equal(item.directAnswer, guide.definition);
    assert.equal(item.answerSurface.answer, guide.definition);
  }
  const source = fs.readFileSync('functions/_middleware.js', 'utf8').replace("import quality from '../data/seo/page_quality.json';", `const quality = ${JSON.stringify(pageQuality)};`);
  const { onRequest } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  for (const [from, to] of Object.entries(pageQuality.redirects)) {
    assert.ok(from.startsWith('/blog/') || (from.startsWith('/questions/') && from !== '/questions/'));
    assert.ok(!routes.some((r) => r.path === from), `operational route cannot redirect: ${from}`);
    assert.ok(kept.has(to), `redirect must end at a kept guide: ${to}`);
    assert.ok(!pageQuality.redirects[to], 'redirect chains are forbidden');
    for (const host of ['detoxdenver.org', 'www.detoxdenver.org']) {
      for (const path of [from, from.replace(/\/$/, '')]) {
        const response = await onRequest({ request: new Request(`https://${host}${path}?source=test`), next: () => assert.fail('retired route fell through') });
        assert.equal(response.status, 301);
        assert.equal(response.headers.get('location'), `https://detoxdenver.org${to}?source=test`);
      }
    }
  }
  const pass = await onRequest({ request: new Request(`https://detoxdenver.org${guides[0].route}`), next: () => 'kept' });
  assert.equal(pass, 'kept');
  const sitemap = [...fs.readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const questions = liveQuestionPages().map((q) => q.route);
  for (const route of questions) assert.ok(!pageQuality.redirects[route], `${route} is live and redirected`);
  const expected = [...routes.filter((r) => !r.path.startsWith('/admin')).map((r) => r.path), ...kept, ...questions];
  assert.deepEqual(new Set(sitemap), new Set(expected));
  assert.equal(sitemap.length, expected.length);
  const feeds = JSON.parse(fs.readFileSync('public/answers.json', 'utf8')).answers;
  for (const answer of feeds) assert.ok(!pageQuality.redirects[answer.route], `retired route leaked into answers: ${answer.route}`);
  const admin = JSON.parse(fs.readFileSync('data/admin/content_manifest.json', 'utf8')).items;
  assert.equal(admin.length, calendar.items.length, 'admin must retain the complete internal archive');
  for (const item of admin) assert.ok(!pageQuality.redirects[item.previewPath], `admin preview points at retired route: ${item.id}`);
  const llms = fs.readFileSync('public/llms.txt', 'utf8');
  for (const from of Object.keys(pageQuality.redirects)) assert.ok(!llms.includes(from));
  for (const route of kept) {
    assert.ok(fs.existsSync(`out${route}index.html`), `kept page missing from build: ${route}`);
    assert.ok(llms.includes(route), `kept guide missing from llms.txt: ${route}`);
  }
  for (const from of Object.keys(pageQuality.redirects)) assert.ok(!fs.existsSync(`out${from}index.html`), `retired body still built: ${from}`);
  // A section that carries a list in the data is built as a list, so the things
  // a reader has to ask about never fold back into one run of prose.
  const listed = pageQuality.guides.flatMap((guide) => guide.sections.filter((section) => section.list).map((section) => ({ guide, section })));
  assert.ok(listed.length >= 1, 'the women-in-recovery questions are a list');
  for (const { guide, section } of listed) {
    const html = fs.readFileSync(`out${guide.route}index.html`, 'utf8');
    for (const entry of section.list) assert.ok(html.includes(`<li>${entry}</li>`), `${guide.route} lost the list item: ${entry}`);
  }
});

// Search Readiness b10/f6 (7 Nov 2026): every built page's title names the site by
// its full name (the audit counts only the full name or the host) and stays within
// 65 characters. Reads the build output, so it covers app pages, blog guides and
// the search-loop question pages alike; zero pages read fails.
test('every built page title carries the full site name within 65 characters', () => {
  const name = JSON.parse(fs.readFileSync('data/seo/site_identity.json', 'utf8')).name;
  const decode = (t) => t.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
  const pages = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${e.name}`; if (e.isDirectory()) { if (!['admin', '_next', '404'].includes(e.name)) walk(p); } else if (e.name === 'index.html') pages.push(p); } };
  walk('out');
  assert.ok(pages.length >= 20, `only ${pages.length} built pages found under out/`);
  const bad = [];
  for (const p of pages) {
    const t = decode(fs.readFileSync(p, 'utf8').match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    if (!t.includes(name) || t.length > 65) bad.push(`${p}: "${t}" (${t.length})`);
  }
  assert.deepEqual(bad, []);
  const home = decode(fs.readFileSync('out/index.html', 'utf8').match(/<title[^>]*>([\s\S]*?)<\/title>/i)[1]);
  assert.ok(home.includes(name), 'homepage title must contain the site name (f6)');
});

// Search Readiness q1/b3 (17 Nov 2026): /about/ had six H2s and none a question. Every route that
// mounts <PageFaq> must get at least one question from data/aeo/answer_surface_registry.json, so
// the shared "What do people often ask?" H2 renders there.
test('every page that mounts PageFaq has at least one registry question', () => {
  const registry = JSON.parse(fs.readFileSync('data/aeo/answer_surface_registry.json', 'utf8'));
  const mounted = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (e.name === 'page.tsx') for (const m of fs.readFileSync(p, 'utf8').matchAll(/<PageFaq path="([^"]+)"/g)) mounted.push(m[1]);
    }
  };
  walk('app');
  assert.ok(mounted.length > 0, 'zero PageFaq mounts must fail');
  const empty = mounted.filter((route) => !registry.answerBlocks.some((b) => b.targetRoutes.includes(route) && /\?$/.test(b.question)));
  assert.deepEqual(empty, [], `routes with no FAQ question: ${empty.join(', ')}`);
});

// Search Readiness q1/b5/c6 (24 Dec 2026): sampled pages had one or two FAQ entries and no
// byline linked to About. Guides, the content pages and question pages keep both.
test('guides and content pages carry at least three questions and a byline linked to About', () => {
  for (const guide of pageQuality.guides) assert.ok(guide.faq.length >= 3, `${guide.route} has ${guide.faq.length} FAQ entries`);
  const registry = JSON.parse(fs.readFileSync('data/aeo/answer_surface_registry.json', 'utf8'));
  const content = ['/', '/about/', '/answers/', '/blog/', '/contact/', '/diannes-legacy/', '/future-services/', '/recovery-housing/', '/referrals/', '/resources/'];
  for (const route of content) {
    const n = registry.answerBlocks.filter((b) => b.targetRoutes.includes(route)).length;
    assert.ok(n >= 3, `${route} has ${n} FAQ entries`);
  }
  const pages = fs.readdirSync('public/questions').filter((d) => fs.existsSync(`public/questions/${d}/index.html`));
  assert.ok(pages.length > 0, 'zero question pages must fail');
  const built = [...pages.map((p) => `public/questions/${p}/index.html`), 'out/future-services/index.html', `out${pageQuality.guides[0].route}index.html`];
  for (const file of built) assert.match(fs.readFileSync(file, 'utf8'), /Written and published by (<!-- -->)?<a href="\/about\/">/, `${file} has no byline`);
});

// 22 Nov 2026 review of #20: the /questions/ template's classes had no rules, so the article ran
// edge to edge, the header's right-aligned nav rule pushed the breadcrumb right, and the closing
// contact link was a bare .button with no fill.
test('question pages are laid out by the site stylesheet: gutter and measure, breadcrumb left, contact link filled', () => {
  const css = fs.readFileSync('app/globals.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const dir = 'public/questions';
  const pages = fs.readdirSync(dir).filter((d) => fs.existsSync(`${dir}/${d}/index.html`));
  assert.ok(pages.length > 0, 'zero question pages must fail');
  for (const p of pages) {
    const html = fs.readFileSync(`${dir}/${p}/index.html`, 'utf8');
    const article = /<article[\s\S]*<\/article>/.exec(html)?.[0] ?? '';
    assert.ok(article, `${p} has no article`);
    const cls = /<article class="([^"\s]+)/.exec(article)?.[1];
    assert.equal(cls, 'search-loop-page', `${p}: the article is not the search-loop-page container`);
    assert.ok(/<nav[^>]*class="breadcrumb"/.test(article) && /class="site-action"><a class="button"/.test(article), `${p}: breadcrumb or contact link missing`);
  }
  const container = rules.find((r) => /^\.search-loop-page$/.test(r.sel));
  assert.ok(container && /padding[^;]*5vw/.test(container.body) && /max-width/.test(container.body), 'the article needs the site gutter (5vw) and a measure');
  assert.ok(rules.some((r) => /breadcrumb/.test(r.sel) && /justify-content:\s*flex-start/.test(r.body)), 'the breadcrumb must sit left, not inherit the header nav');
  assert.ok(rules.some((r) => /\.site-action[\s\S]*\.button/.test(r.sel) && /background:/.test(r.body)), 'the closing contact link must be a filled button');
});
