#!/usr/bin/env node
// Health-site guards over the BUILT site (out/), run at the end of `npm run build`.
//
// Legal calls (risk-gap pass, 12 Dec 2026; counsel panel, personal counsel last):
// - R-CLI-06: no session recorder or ad/analytics pixel on any page with a <form>. A recovery
//   intake form under a tracker is the FTC GoodRx/BetterHelp and 42 CFR Part 2 pattern.
// - R-CLI-04: no success rates, "N% of our clients", guaranteed recovery or sobriety, or "cure".
// - R-CLI-01: no travel, housing, rent or gift-card offers to get someone to come in (EKRA /
//   state patient-brokering rules).
// Claims and inducements are safety stops on fixed patterns, with an allowance for negated
// disclaimers ("does not guarantee recovery", "there is no cure").
//
// Every failure prints a named stop, the file and the reason, and exits 1. Zero pages read is
// a failure (Rule 0), never a pass. A form page whose first-party script cannot be read is
// refused as unverifiable.
//
// Usage: node scripts/validators/health-site-guards.mjs [--dir out]
//        node scripts/validators/health-site-guards.mjs --self-test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TAG = '[health-site-guards]';

// What a page with a form must never load (in its HTML or in a first-party script it loads).
export const TRACKERS = [
  { name: 'Microsoft Clarity session recorder', re: /clarity\.ms|window\.clarity\b|\bclarity\s*\(\s*["']/i },
  { name: 'Meta pixel', re: /connect\.facebook\.net|\bfbq\s*\(/i },
  { name: 'Google tag / Tag Manager', re: /googletagmanager\.com|google-analytics\.com|\bgtag\s*\(/i },
  { name: 'TikTok pixel', re: /analytics\.tiktok\.com|\bttq\s*\.\s*(load|page|track)\b/i },
  { name: 'Hotjar recorder', re: /hotjar\.com|\bhj\s*\(\s*["']|_hjSettings/i }
];

export const CLAIMS = /success rates?|\d+%\s+of\s+(our\s+)?(clients|patients|residents)|guarantee(d)?\s+(sobriety|recovery)|\bcure(s|d)?\b/gi;
// (?<![-\w]) keeps "substance-free housing" (a description) apart from "free housing" (an offer).
export const INDUCEMENTS = /(?<![-\w])free\s+(travel|flights?|transport|housing|rent)|we\s+(pay|cover)\s+(for\s+)?your\s+(travel|flight|rent)|gift\s+cards?/gi;

const NEGATION = /\b(no|not|never|cannot|can't|can’t|don't|don’t|doesn't|doesn’t|won't|won’t|without|nor|neither|isn't|isn’t|aren't|aren’t|nobody|none)\b/i;

// A match is a disclaimer when a negation sits in the same clause just before it (up to 8
// words back, stopping at ; : or a sentence end) or right after it (up to 3 words).
export function isNegated(text, index, length) {
  const before = text.slice(Math.max(0, index - 200), index);
  const clause = before.split(/[.!?;:]\s/).pop() ?? '';
  const back = clause.trim().split(/\s+/).slice(-8).join(' ');
  if (NEGATION.test(back)) return true;
  const after = text.slice(index + length, index + length + 60).split(/[.!?;:]/)[0];
  const ahead = after.trim().split(/\s+/).slice(0, 3).join(' ');
  return NEGATION.test(ahead);
}

function decode(s) {
  return s
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');
}

// What a visitor (or a search snippet) reads: body text plus title and meta descriptions.
export function readableText(html) {
  const metas = [...html.matchAll(/<meta\b[^>]*\bcontent\s*=\s*"([^"]*)"[^>]*>/gi)]
    .filter((m) => /name="(description|twitter:description)"|property="og:(description|title)"/i.test(m[0]))
    .map((m) => m[1]);
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|section|article|summary|details|td|tr|br)>/gi, '. ')
    .replace(/<br\s*\/?>/gi, '. ')
    .replace(/<[^>]+>/g, ' ');
  return decode([body, ...metas].join(' . ')).replace(/\s+/g, ' ');
}

function snippet(text, index, length) {
  return text.slice(Math.max(0, index - 50), index + length + 40).trim();
}

function findCopy(text, re, code, rel, failures) {
  re.lastIndex = 0;
  for (const m of text.matchAll(re)) {
    if (isNegated(text, m.index, m[0].length)) continue;
    failures.push({ code, file: rel, reason: `"${m[0]}" in: "${snippet(text, m.index, m[0].length)}"` });
  }
}

function listHtml(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listHtml(full, acc);
    else if (entry.name.endsWith('.html')) acc.push(full);
  }
  return acc;
}

export function scanDir(dir) {
  const failures = [];
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    failures.push({ code: 'OUT_DIR_MISSING', file: dir, reason: 'no built site to check (run next build first)' });
    return { pages: 0, formPages: 0, failures };
  }
  const files = listHtml(dir);
  const scriptCache = new Map();
  let formPages = 0;
  for (const file of files) {
    const rel = path.relative(dir, file);
    const html = fs.readFileSync(file, 'utf8');
    if (/<form[\s>]/i.test(html)) {
      formPages += 1;
      const sources = [{ where: 'page HTML', body: html }];
      for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
        const src = m[1];
        if (/^(https?:)?\/\//i.test(src)) {
          sources.push({ where: `external script ${src}`, body: src });
          continue;
        }
        const local = path.join(src.startsWith('/') ? dir : path.dirname(file), src.split(/[?#]/)[0]);
        if (!scriptCache.has(local)) {
          scriptCache.set(local, fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : null);
        }
        const body = scriptCache.get(local);
        if (body === null) {
          failures.push({ code: 'SCRIPT_UNREADABLE', file: rel, reason: `form page loads ${src}, which is not in the build, so it cannot be checked for trackers` });
          continue;
        }
        sources.push({ where: `first-party script ${src}`, body });
      }
      for (const t of TRACKERS) {
        const hit = sources.find((s) => t.re.test(s.body));
        if (hit) failures.push({ code: 'TRACKER_ON_FORM_PAGE', file: rel, reason: `page has a <form> and loads ${t.name} (${hit.where})` });
      }
    }
    const text = readableText(html);
    findCopy(text, CLAIMS, 'OUTCOME_CLAIM', rel, failures);
    findCopy(text, INDUCEMENTS, 'INDUCEMENT', rel, failures);
  }
  if (files.length === 0) {
    failures.push({ code: 'NO_PAGES_READ', file: dir, reason: '0 HTML pages found; a guard that read nothing cannot pass' });
  }
  return { pages: files.length, formPages, failures };
}

function report({ pages, formPages, failures }) {
  for (const f of failures) console.error(`${TAG} NAMED STOP [${f.code}] ${f.file}: ${f.reason}`);
  const verdict = failures.length ? `FAIL (${failures.length} finding(s))` : 'OK';
  console.log(`${TAG} ${verdict}: ${pages} page(s) checked, ${formPages} with a form`);
  return failures.length ? 1 : 0;
}

function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'health-guards-'));
  const page = (body, form = false) => `<!DOCTYPE html><html><head><title>t</title></head><body>${form ? '<form action="/x"><input name="n"></form>' : ''}${body}</body></html>`;
  const cases = [
    { name: 'form page with a Meta pixel', files: { 'index.html': page('<script>fbq("init","1")</script>', true) }, expect: ['TRACKER_ON_FORM_PAGE'] },
    { name: 'form page loading a first-party Clarity loader (the old /contact pattern)', files: { 'contact/index.html': page('<script src="/clarity-consent.js" async></script>', true), 'clarity-consent.js': "s.src='https://www.clarity.ms/tag/'+id;" }, expect: ['TRACKER_ON_FORM_PAGE'] },
    { name: 'form page with Google Tag Manager', files: { 'index.html': page('<script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>', true) }, expect: ['TRACKER_ON_FORM_PAGE'] },
    { name: 'form page with Hotjar', files: { 'index.html': page('<script>window._hjSettings={hjid:1}</script>', true) }, expect: ['TRACKER_ON_FORM_PAGE'] },
    { name: 'form page with the TikTok pixel', files: { 'index.html': page('<script src="https://analytics.tiktok.com/i18n/pixel/events.js"></script>', true) }, expect: ['TRACKER_ON_FORM_PAGE'] },
    { name: 'form page whose first-party script is missing', files: { 'index.html': page('<script src="/gone.js"></script>', true) }, expect: ['SCRIPT_UNREADABLE'] },
    { name: 'success-rate claim', files: { 'index.html': page('<p>Our success rate is 92%.</p>') }, expect: ['OUTCOME_CLAIM'] },
    { name: 'percent-of-clients claim', files: { 'index.html': page('<p>85% of our residents stay sober.</p>') }, expect: ['OUTCOME_CLAIM'] },
    { name: 'guaranteed sobriety claim', files: { 'index.html': page('<p>We guarantee sobriety in 90 days.</p>') }, expect: ['OUTCOME_CLAIM'] },
    { name: 'cure claim', files: { 'index.html': page('<p>Our program cures addiction.</p>') }, expect: ['OUTCOME_CLAIM'] },
    { name: 'negation far back across a colon does not excuse a claim', files: { 'index.html': page("<p>We don't exaggerate: our success rate is 92%.</p>") }, expect: ['OUTCOME_CLAIM'] },
    { name: 'claim in the meta description', files: { 'index.html': '<html><head><meta name="description" content="A 95% success rate."></head><body><p>Hi.</p></body></html>' }, expect: ['OUTCOME_CLAIM'] },
    { name: 'free travel inducement', files: { 'index.html': page('<p>Free travel to our home for anyone who calls today.</p>') }, expect: ['INDUCEMENT'] },
    { name: 'we-pay-your-rent inducement', files: { 'index.html': page('<p>We pay your rent for the first month.</p>') }, expect: ['INDUCEMENT'] },
    { name: 'gift card inducement', files: { 'index.html': page('<p>Get a $50 gift card when you move in.</p>') }, expect: ['INDUCEMENT'] },
    { name: 'free housing offer', files: { 'index.html': page('<p>Free housing for your first 30 days.</p>') }, expect: ['INDUCEMENT'] },
    { name: 'empty build', files: {}, expect: ['NO_PAGES_READ'] },
    { name: 'live disclaimer text passes', files: { 'index.html': page("<p>Recovery is personal and lifelong. Individual experiences vary based on many factors, including clinical needs, support systems, personal commitment, safety, housing stability, and access to appropriate care. Dianne&#x27;s Place does not guarantee recovery outcomes.</p><p>Recovery outcomes vary. No website or recovery provider can promise a specific result.</p>") }, expect: [] },
    { name: '"no cure" and "no program can guarantee recovery" disclaimers pass', files: { 'index.html': page('<p>There is no cure for addiction, but recovery is possible.</p><p>No program, including ours, can guarantee recovery.</p><p>We do not publish success rates.</p><p>We never offer gift cards or free travel.</p>') }, expect: [] },
    { name: 'clean form page with first-party scripts passes', files: { 'contact/index.html': page('<script src="/_next/app.js"></script>', true), '_next/app.js': 'console.log("ok")' }, expect: [] },
    { name: 'tracker on a page with no form is out of this guard', files: { 'about/index.html': page('<script>gtag("config","G-1")</script>') }, expect: [] },
    { name: '"substance-free housing" is a description, not an offer', files: { 'index.html': page('<p>Sober living homes provide substance-free housing for adults in early recovery.</p>') }, expect: [] },
    { name: 'crisis line "free, confidential" passes', files: { 'index.html': page('<p>Call or text 988 for free, confidential, 24/7 support.</p>') }, expect: [] }
  ];
  let bad = 0;
  cases.forEach((c, i) => {
    const dir = path.join(tmp, String(i));
    fs.mkdirSync(dir, { recursive: true });
    for (const [rel, body] of Object.entries(c.files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), body);
    }
    const got = [...new Set(scanDir(dir).failures.map((f) => f.code))].sort();
    const ok = JSON.stringify(got) === JSON.stringify([...c.expect].sort());
    if (!ok) bad += 1;
    console.log(`${TAG} self-test ${ok ? 'ok  ' : 'FAIL'} ${c.name}: expected [${c.expect.join(',')}] got [${got.join(',')}]`);
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${TAG} self-test ${bad ? `FAIL: ${bad} of ${cases.length} case(s) wrong` : `OK: ${cases.length} case(s)`}`);
  return bad ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) process.exit(selfTest());
  const i = args.indexOf('--dir');
  const dir = path.resolve(i >= 0 ? args[i + 1] : 'out');
  process.exit(report(scanDir(dir)));
}
