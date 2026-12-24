#!/usr/bin/env node
// Search Readiness c6: the shared search-loop engine prints the publisher's name on a
// /questions/ page as plain text. Say who wrote it and link the About page. Runs after
// every engine build (search-loop.yml post_build_command) and is safe to run again.
import fs from 'node:fs';

const DIR = 'public/questions';
const NAME = JSON.parse(fs.readFileSync('data/seo/site_identity.json', 'utf8')).name;
const escaped = NAME.replace(/'/g, '&#39;');
const BYLINE = `Written and published by <a href="/about/">${escaped}</a>`;

let pages = 0;
let changed = 0;
for (const slug of fs.readdirSync(DIR)) {
  const file = `${DIR}/${slug}/index.html`;
  if (!fs.existsSync(file)) continue;
  pages += 1;
  const html = fs.readFileSync(file, 'utf8');
  const next = html.replace(/<p class="page-dates">[\s\S]*?<\/p>/, (line) => {
    if (line.includes('href="/about/"')) return line;
    for (const name of [NAME, escaped, NAME.replace(/'/g, '&#x27;')]) {
      if (line.endsWith(` · ${name}</p>`)) return `${line.slice(0, -`${name}</p>`.length)}${BYLINE}</p>`;
    }
    return line;
  });
  if (!next.includes(BYLINE)) throw new Error(`[question-byline] ${file}: no publisher line to link`);
  if (next !== html) {
    fs.writeFileSync(file, next);
    changed += 1;
  }
}
if (!pages) throw new Error('[question-byline] no question pages read');
console.log(`[question-byline] OK: ${pages} pages, ${changed} changed`);
