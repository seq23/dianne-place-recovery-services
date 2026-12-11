// no-petty-tests: a size or count of our own text warns, never fails (scripts/validators/soft-limit.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { softMax, softMin } from '../validators/soft-limit.mjs';

test('soft limits warn within 10% and past the limit, never throw', (t) => {
  const seen = [];
  t.mock.method(console, 'warn', (m) => seen.push(String(m)));
  assert.equal(softMax(89, 100, 't'), false, 'quiet under 90% of the limit');
  assert.equal(seen.length, 0);
  assert.equal(softMax(90, 100, 't'), true, 'warns inside the last 10%');
  assert.equal(softMax(100, 100, 't'), true);
  assert.doesNotThrow(() => softMax(10_000, 100, 't'), 'past the limit never throws');
  assert.equal(softMin(111, 100, 't'), false, 'quiet above 110% of the floor');
  assert.equal(softMin(110, 100, 't'), true, 'warns inside the first 10%');
  assert.equal(softMin(0, 100, 't'), true, 'below the floor warns');
  assert.equal(softMax(Number.NaN, 100, 't'), true, 'an unmeasured value warns, never passes quietly');
  assert.equal(softMin(undefined, 100, 't'), true);
  assert.ok(seen.every((m) => /^SOFT LIMIT t:/.test(m)), 'every warning is marked SOFT LIMIT');
});

// The real validator, against a copy of the real calendar: a short field only warns; an empty one fails.
const ROOT = new URL('../../', import.meta.url).pathname;
function runOn(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dianne-soft-'));
  for (const f of ['data/content/content_calendar.json', 'data/protected_core/protected_editorial_state.json']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  const cal = path.join(dir, 'data/content/content_calendar.json');
  const data = JSON.parse(fs.readFileSync(cal, 'utf8'));
  mutate(data.items[0]);
  fs.writeFileSync(cal, JSON.stringify(data));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/validators/validate_content.mjs')], { cwd: dir, encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
}

test('validate:content passes the real calendar with no soft-limit warning', () => {
  const r = runOn(() => {});
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stderr, /SOFT LIMIT/);
});

test('a short answer, intro, section or list only warns', () => {
  const r = runOn((item) => {
    item.directAnswer = 'Short answer.';
    item.humanizedIntro = 'Short intro.';
    item.sections[0].body = 'Short body.';
    item.sections = item.sections.slice(0, 1);
    item.keyTakeaways = item.keyTakeaways.slice(0, 1);
    item.practicalNextSteps = item.practicalNextSteps.slice(0, 1);
    item.faq = item.faq.slice(0, 1);
    item.atomBlocks = item.atomBlocks.slice(0, 1);
  });
  assert.equal(r.status, 0, r.stderr);
  for (const label of ['direct answer', 'intro', 'section 1 body', 'sections', 'key takeaways', 'next steps', 'FAQ', 'atoms']) {
    assert.match(r.stderr, new RegExp(`SOFT LIMIT [^\\n]*${label}`), label);
  }
});

for (const [name, mutate] of [
  ['direct answer', (i) => { i.directAnswer = '  '; }],
  ['intro', (i) => { i.humanizedIntro = ''; }],
  ['section body', (i) => { i.sections[0].body = ''; }],
  ['sections', (i) => { i.sections = []; }],
  ['key takeaways', (i) => { i.keyTakeaways = []; }],
  ['next steps', (i) => { i.practicalNextSteps = []; }],
  ['FAQ', (i) => { i.faq = []; }],
  ['atoms', (i) => { i.atomBlocks = []; }],
]) {
  test(`an empty ${name} still fails`, () => {
    assert.notEqual(runOn(mutate).status, 0);
  });
}
