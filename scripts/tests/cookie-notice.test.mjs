// The cookie banner is a notice, not a choice: the site loads no analytics or marketing script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);

// The site's own TS/TSX, compiled the way Next compiles it, with the "@/" alias resolved.
function load(file) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 }
  });
  const mod = { exports: {} };
  const req = (id) => (id.startsWith('@/') ? load(`${id.slice(2)}.ts`) : require(id));
  new Function('require', 'module', 'exports', outputText)(req, mod, mod.exports);
  return mod.exports;
}

const { shouldShowNotice, markNoticeRead, NOTICE_KEY, OLD_CHOICE_KEY } = load('lib/cookieNotice.ts');

function store(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k)
  };
}

test('a new visitor sees the notice once; closing it is remembered', () => {
  const s = store();
  assert.equal(shouldShowNotice(() => s), true);
  assert.equal(shouldShowNotice(() => s), true, 'looking at it is not closing it');
  markNoticeRead(() => s);
  assert.equal(shouldShowNotice(() => s), false);
});

for (const [name, saved] of [
  ['said yes to everything', '{"functional":true,"marketing":true}'],
  ['said no to everything', '{"functional":false,"marketing":false}'],
  ['has a damaged saved answer', '{"functional":tr'],
  ['has an empty saved answer', '']
]) {
  test(`a visitor of the old banner who ${name} is not asked again and the old answer is deleted`, () => {
    const s = store({ [OLD_CHOICE_KEY]: saved });
    assert.equal(shouldShowNotice(() => s), false);
    assert.equal(s.getItem(OLD_CHOICE_KEY), null, 'no stale consent is left behind');
    assert.equal(shouldShowNotice(() => s), false, 'still closed on the next page');
    assert.deepEqual([...s.map.keys()], [NOTICE_KEY]);
  });
}

test('a failed acknowledgement write still deletes the old answer', () => {
  const s = store({ [OLD_CHOICE_KEY]: '{"marketing":true}' });
  s.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  assert.equal(shouldShowNotice(() => s), true);
  assert.equal(s.getItem(OLD_CHOICE_KEY), null, 'no stale consent is left behind');
});

test('a failed storage read shows the notice', () => {
  const s = store();
  s.getItem = () => {
    throw new Error('SecurityError');
  };
  assert.equal(shouldShowNotice(() => s), true);
});

test('a failed removal is retried the next time the notice is checked', () => {
  const s = store({ [OLD_CHOICE_KEY]: '{"marketing":true}' });
  const removeItem = s.removeItem;
  s.removeItem = () => {
    throw new Error('SecurityError');
  };
  assert.equal(shouldShowNotice(() => s), true);
  s.removeItem = removeItem;
  assert.equal(shouldShowNotice(() => s), false);
  assert.equal(s.getItem(OLD_CHOICE_KEY), null);
});

test('a browser that blocks storage shows the notice and can still close it', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  assert.equal(shouldShowNotice(blocked), true);
  assert.doesNotThrow(() => markNoticeRead(blocked));
});

test('the notice offers no choice that controls nothing', () => {
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { CookieNotice } = load('components/CookieConsent.tsx');
  const html = renderToStaticMarkup(createElement(CookieNotice, { onClose() {} }));
  assert.match(html, /<button type="button">/, 'it can be closed');
  assert.match(html, /href="\/cookie-policy\/"/, 'it links the policy');
  assert.doesNotMatch(html, /<input|<select|role="switch"/, 'nothing to switch on');
});
