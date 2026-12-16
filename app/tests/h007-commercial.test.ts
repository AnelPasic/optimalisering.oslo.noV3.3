import {homepageBlockEditor} from './helpers/pages-cms-json.ts';
import {getHomepageBlock, getGlobalElement, homepageBlockSchema} from '../src/lib/home-builder.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { pageSchema } from '../src/lib/content-schema.ts';

const page = JSON.parse(readFileSync('src/content/pages/home.json', 'utf8'));
const packages = getHomepageBlock(page,'packages').content;
const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
const packageEditor=homepageBlockEditor(cms,'packages');

test('shared CMS offer retains protected identity and bounded customer claims', () => {
  assert.deepEqual(packages.items.map((item: any) => item.key), ['optimalisering', 'vekst', 'partner']);
  const customerClaims = JSON.stringify(packages)
    .replace(/\bingen bindingstid\b/gi, '')
    .replace(/\bikke at[^.!?]*\bkapasiteten er ubegrenset\b/gi, '');
  assert.doesNotMatch(customerClaims, /Sprint|ubegrenset|bindingstid|oppsigelsestid|minimumsperiode|oppstartsgebyr|onboarding|fakturavilkår|\d+\s*(?:timer|h\/mnd)/i);
});

test('D-054 allows owner-edited work areas and shared cost rules through the same schema', () => {
  const edited = getGlobalElement('priser');
  edited.content.areas = ['Område A', 'Område B', 'Område C', 'Område D'];
  for (const key of ['foundationNote', 'adBudgetNote', 'externalCostsNote', 'separateWorkNote', 'capacityNote'] as const) edited.content[key] = `CMS ${key}`;
  const parsed = homepageBlockSchema.parse(edited); assert.equal(parsed._block,'packages');
  if(parsed._block==='packages') assert.deepEqual(parsed.content,edited.content);
});

test('the free check promises three findings and describes a bounded manual review', () => {
  const { form, section } = getHomepageBlock(page, 'assessment').content;
  const assessmentCopy = [form.heading, form.promise, form.sensitiveNotice, ...section.body].join(' ');
  assert.match(assessmentCopy, /(?:3|tre)\s+(?:\S+\s+)?funn/i);
  assert.match(assessmentCopy, /innen\s+(?:48 timer|(?:2|to) virkedager)/i);
  const questions = getHomepageBlock(page, 'faq').content.items;
  const assessmentFaq = questions.find((item: any) => /gratis sjekk/i.test(item.question));
  assert.ok(assessmentFaq);
  assert.match(assessmentFaq.answer, /manuell(?:e)?|manuelt/i);
  assert.match(assessmentFaq.answer, /offentlige nettsiden/i);
  assert.match(assessmentFaq.answer, /uten at vi trenger innlogging/i);
  assert.doesNotMatch(questions.map((item: any) => item.answer).join(' '), /ikke avklart|ikke[^.!?]*fastsatt/i);
});

test('H-007 commercial CMS edits are typed and retain all intended fields', () => {
  assert.equal(pageSchema.safeParse(page).success, true);
  const packageFields = packageEditor.fields;
  for (const key of Object.keys(packages)) assert.ok(packageFields.some((field: any) => field.name === key), `CMS package field ${key}`);
  const itemFields = packageFields.find((field: any) => field.name === 'items').fields;
  for (const item of packages.items) for (const key of Object.keys(item)) assert.ok(itemFields.some((field: any) => field.name === key), `CMS package item ${key}`);
  assert.equal(homepageBlockEditor(cms,'assessment').fields.find((field:any)=>field.name==='form').fields.find((field: any) => field.name === 'promise').type, 'string');
  for (const price of [-1, 4500.5, '4500', null]) {
    const edited = getGlobalElement('priser');
    (edited.content.items[0] as any).price = price;
    assert.equal(homepageBlockSchema.safeParse(edited).success, false, `invalid price ${price}`);
  }
  const edited = getGlobalElement('priser');
  edited.content.items[0].price = 5000;
  assert.equal(homepageBlockSchema.safeParse(edited).success, true, 'D-054 exposes the numeric price field; routing stays protected');
});
