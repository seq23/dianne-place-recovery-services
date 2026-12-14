// Search Console truth keeps a query after it leaves the 28-day window (e4), and the
// weekly outcome report turns red on a real drop or a stopped collection (i9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gscTruth } from '../search_intelligence/gsc_truth.mjs';
import { outcome } from '../search_intelligence/weekly_outcome_report.mjs';

const run = (prev, end, impressions, rows) => gscTruth(prev, {
  property: 'sc-domain:detoxdenver.org', start: '2026-10-01', end, collectedAt: `${end}T12:00:00Z`,
  totals: { clicks: 0, impressions, position: 10 }, queryPageRows: rows
});
const row = (query, impressions) => ({ query, page: 'https://detoxdenver.org/', clicks: 0, impressions, position: 5 });

test('a query that leaves the window stays in the history', () => {
  const w1 = run(null, '2026-11-04', 12, [row('sober living rules', 8), row('recovery housing', 4)]);
  const w2 = run(w1, '2026-11-11', 6, [row('recovery housing', 6)]);
  const gone = w2.query_history.find((q) => q.query === 'sober living rules');
  assert.ok(gone, 'dropped query is kept');
  assert.equal(gone.in_window, false);
  assert.equal(gone.max_impressions_28d, 8);
  assert.equal(gone.last_seen, '2026-11-04');
  assert.equal(w2.weekly.length, 2);
});

test('the weekly report is red on a 25% drop, green on the first week, red when collection stops', () => {
  const now = new Date('2026-11-12T13:00:00Z');
  const live = { status: 'LIVE' };
  const w1 = run(null, '2026-11-04', 40, [row('a', 40)]);
  const first = outcome({ truth: { ...w1, collected_at: '2026-11-12T12:00:00Z' }, status: live, now });
  assert.equal(first.red, false);
  const drop = run(w1, '2026-11-11', 20, [row('a', 20)]);
  assert.equal(outcome({ truth: drop, status: live, now }).red, true);
  const flat = run(w1, '2026-11-11', 39, [row('a', 39)]);
  assert.equal(outcome({ truth: flat, status: live, now }).red, false);
  const stale = outcome({ truth: flat, status: live, now: new Date('2026-11-20T00:00:00Z') });
  assert.equal(stale.red, true);
  assert.equal(outcome({ truth: flat, status: { status: 'NAMED_STOP', reason: 'no secret' }, now }).red, true);
});

test('scheduled search publisher starts from the release already on main', t => {
  const root = mkdtempSync(join(tmpdir(), 'search-publisher-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const origin = join(root, 'origin');
  const runner = join(root, 'runner');
  const report = 'sitemap-build.json';
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  git(root, 'init', '-b', 'main', origin);
  const release = value => {
    writeFileSync(join(origin, report), JSON.stringify({ release: value }));
    git(origin, 'add', '--', report);
    git(origin, '-c', 'user.name=Regression Test', '-c', 'user.email=test@example.com', 'commit', '-m', value);
  };
  release('queued');
  git(root, 'clone', origin, runner);
  const queued = git(runner, 'rev-parse', 'HEAD');
  release('released');
  const latest = git(origin, 'rev-parse', 'HEAD');
  const script = fileURLToPath(new URL('../../.github/scripts/sync-search-publisher.sh', import.meta.url));
  const sync = (cwd, publish) => spawnSync('bash', [script], {
    cwd, env: { ...process.env, PUBLISH: publish }, encoding: 'utf8',
  });

  for (const publish of [undefined, 'false']) {
    const proof = sync(runner, publish);
    assert.equal(proof.status, 0, proof.stderr);
    assert.match(proof.stdout, /SEARCH_PROOF_BRANCH/);
    assert.equal(git(runner, 'rev-parse', 'HEAD'), queued);
  }

  const publish = sync(runner, 'true');
  assert.equal(publish.status, 0, publish.stderr);
  assert.equal(git(runner, 'rev-parse', 'HEAD'), latest);
  assert.notEqual(latest, queued);
  assert.match(publish.stdout, /OUTPUT 1/);
  const empty = sync(root, 'true');
  assert.ok(empty.status > 0, 'an empty checkout must fail');
  assert.doesNotMatch(empty.stdout, /OUTPUT 1/);
});

test('search-loop.config.json declares verified reference sources (v1.24.0) so drafts do not guess dead links', () => {
  const cfgPath = fileURLToPath(new URL('../../search-loop.config.json', import.meta.url));
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  assert.ok(Array.isArray(cfg.sources), 'sources array must be declared');
  assert.ok(cfg.sources.length >= 2 && cfg.sources.length <= 30, `sources must list 2-30 reference pages, got ${cfg.sources.length}`);
  const urls = new Set();
  for (const s of cfg.sources) {
    assert.equal(typeof s?.url, 'string');
    assert.match(s.url, /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/, `invalid source url: ${s.url}`);
    assert.equal(typeof s?.name, 'string');
    assert.ok(s.name.trim().length > 0, `empty name for ${s.url}`);
    assert.ok(!urls.has(s.url), `duplicate source url: ${s.url}`);
    urls.add(s.url);
  }
});
