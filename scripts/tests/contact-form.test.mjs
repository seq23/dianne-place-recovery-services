// The contact form must reach a person, and must never put what was typed in the page address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(file) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 }
  });
  const mod = { exports: {} };
  const req = (id) => (id.startsWith('@/') ? load(`${id.slice(2)}.ts`) : require(id));
  new Function('require', 'module', 'exports', outputText)(req, mod, mod.exports);
  return mod.exports;
}
const { contactMailto } = load('lib/contactMessage.ts');
const { ContactForm } = load('components/ContactForm.tsx');
const { renderToStaticMarkup } = require('react-dom/server');
const { createElement } = require('react');

const read = (href) => {
  const url = new URL(href);
  return { to: url.pathname, subject: url.searchParams.get('subject'), body: url.searchParams.get('body') };
};

test('the message, name and reply address reach the right inbox word for word', () => {
  const m = read(contactMailto('house@example.org', { name: 'Ana & Bo', reply: 'ana@example.com', message: 'Is a room open? 50% sure + ready\nThank you' }));
  assert.equal(m.to, 'house@example.org');
  assert.equal(m.subject, 'Website message from Ana & Bo');
  assert.match(m.body, /Is a room open\? 50% sure \+ ready\nThank you/);
  assert.match(m.body, /Name: Ana & Bo/);
  assert.match(m.body, /Reply to: ana@example\.com/);
});

test('a name cannot add a recipient', () => {
  const href = contactMailto('house@example.org', { name: 'x&bcc=evil@example.com\r\nCc: evil@example.com', reply: '', message: 'hi' });
  assert.deepEqual([...new URL(href).searchParams.keys()], ['subject', 'body']);
});

test('an empty name or reply address leaves no blank label', () => {
  const m = read(contactMailto('house@example.org', { name: ' ', reply: '', message: 'hi' }));
  assert.equal(m.subject, 'Website message');
  assert.equal(m.body, 'hi');
});

test('without JavaScript the form still goes to the email app, never to the page address', () => {
  const html = renderToStaticMarkup(createElement(ContactForm, { email: 'house@example.org', phone: '555', phoneHref: 'tel:555' }));
  assert.match(html, /<form[^>]+action="mailto:house@example\.org"/);
  assert.match(html, /<form[^>]+method="post"/);
});
