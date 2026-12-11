import { assert, readJson } from './lib.mjs';
import { softMin } from './soft-limit.mjs';

const filled = (text) => typeof text === 'string' && text.trim() !== '';
const nonEmptyList = (list) => Array.isArray(list) && list.length > 0;

const calendar = readJson('data/content/content_calendar.json');
assert(calendar.calendarStart === '2026-07-07', 'Calendar start must be 2026-07-07');
assert(calendar.calendarEnd === '2026-12-31', 'Calendar end must be 2026-12-31');
assert(Array.isArray(calendar.items), 'Content calendar items must be an array');
const baseline = readJson('data/protected_core/protected_editorial_state.json');
assert(baseline.records.length > 0 && calendar.items.length >= baseline.records.length, 'Calendar must retain the complete non-empty internal editorial archive');

const ids = new Set();
for (const item of calendar.items) {
  assert(item.id && !ids.has(item.id), `Duplicate or missing content id: ${item.id}`);
  ids.add(item.id);
  if (item.scheduledAt >= '2026-07-07' && item.scheduledAt <= '2026-12-31') {
    assert(item.status === 'approved', `Backlog item ${item.id} must be approved through 2026-12-31`);
  } else {
    assert(['approved', 'ready_for_approval', 'published', 'revoked'].includes(item.status), `Future item ${item.id} has invalid status`);
  }
  assert(item.publishMode === 'auto_if_validated', `Backlog item ${item.id} must use auto_if_validated`);
  assert(item.validation?.eligible === true, `Approved backlog item must be eligible: ${item.id}`);
  assert(Array.isArray(item.requiredDisclaimers) && item.requiredDisclaimers.length >= 3, `Missing disclaimers: ${item.id}`);
  assert(filled(item.directAnswer), `Missing direct answer: ${item.id}`);
  softMin(item.directAnswer.length, 120, `${item.id} direct answer chars`);
  assert(item.answerSurface?.question && item.answerSurface?.answer, `Missing answer surface: ${item.id}`);
  assert(item.routeTarget?.startsWith('/blog/'), `Missing blog route target: ${item.id}`);
  assert(item.slug && item.routeTarget.includes(item.slug), `Blog route must include slug: ${item.id}`);
  assert(item.queryFamilyId, `Missing query family: ${item.id}`);
  assert(item.citationStrategyPillar, `Missing citation strategy pillar: ${item.id}`);
  assert(item.priorityScore >= 50, `Missing useful priority score: ${item.id}`);
  assert(filled(item.humanizedIntro), `Missing humanized intro: ${item.id}`);
  softMin(item.humanizedIntro.length, 240, `${item.id} intro chars`);
  assert(nonEmptyList(item.sections), `Missing real content sections: ${item.id}`);
  softMin(item.sections.length, 3, `${item.id} sections`);
  item.sections.forEach((section, i) => {
    assert(section.heading && filled(section.body), `Content section ${i + 1} is empty: ${item.id}`);
    softMin(section.body.length, 180, `${item.id} section ${i + 1} body chars`);
  });
  assert(nonEmptyList(item.keyTakeaways), `Missing key takeaways: ${item.id}`);
  softMin(item.keyTakeaways.length, 3, `${item.id} key takeaways`);
  assert(nonEmptyList(item.practicalNextSteps), `Missing practical next steps: ${item.id}`);
  softMin(item.practicalNextSteps.length, 4, `${item.id} next steps`);
  assert(nonEmptyList(item.faq), `Missing FAQ surface: ${item.id}`);
  softMin(item.faq.length, 3, `${item.id} FAQ`);
  assert(nonEmptyList(item.atomBlocks), `Missing recovery support atoms: ${item.id}`);
  softMin(item.atomBlocks.length, 3, `${item.id} atoms`);
  assert(item.disclaimerBlock?.toLowerCase().includes('not a substitute'), `Missing content disclaimer: ${item.id}`);
}

console.log(`[validate:content] OK: ${calendar.items.length} items`);
