import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';
import { randomUUID } from 'node:crypto';
import { sharedContentSchema } from '../src/lib/shared-content.ts';

const fixture = {
  _block: 'content', uid: randomUUID(), id: 'card-fixture', name: 'Fixture', heading: 'What is included',
  cardGap: 'none',
  items: [{ title: 'Integration', href: '/kontakt/' }, { title: 'Plan', price: { amount: '100 kr', period: 'per month' } }],
  logos: [{ name: 'Reference', image: '/images/branding/example.svg', tooltip: 'Project description', tooltipPlacement: 'top', tooltipAlignment: 'end', href: 'https://example.com/' }],
};

test('shared sections keep zero-gap cards, optional pricing and reference links', () => {
  const parsed = sharedContentSchema.parse(fixture);
  assert.equal(parsed.cardGap, 'none');
  assert.equal(parsed.items[0].price, undefined);
  assert.deepEqual(parsed.items[1].price, fixture.items[1].price);
  assert.deepEqual(parsed.logos, fixture.logos);
  const defaults = sharedContentSchema.parse({ ...fixture, cardGap: '', logos: [], items: [{ title: 'Feature', price: {} }] });
  assert.equal(defaults.cardGap, undefined);
  assert.equal(defaults.items[0].price, undefined);
});

test('logo references only accept local logos and safe HTTPS destinations', () => {
  const logo = fixture.logos[0];
  for (const changes of [{ href: 'javascript:alert(1)' }, { href: '//example.com' }, { href: 'https://user@example.com' }, { image: '/images/branding/../bad.svg' }, { image: 'https://example.com/logo.svg' }, { tooltipPlacement: 'middle' }, { tooltipAlignment: 'above' }]) {
    assert.equal(sharedContentSchema.safeParse({ ...fixture, logos: [{ ...logo, ...changes }] }).success, false);
  }
  assert.equal(sharedContentSchema.safeParse({ ...fixture, cardGap: '-1' }).success, false);
});

test('local content editor exposes spacing, pricing and logo references', () => {
  const cms = YAML.parse(readFileSync(new URL('../../.pages.yml', import.meta.url), 'utf8'));
  const fields = cms.components.sectionContent.fields;
  const items = fields.find(field => field.name === 'items');
  const cardFields = items.fields ?? cms.components[items.component].fields;
  assert.equal(fields.find(field => field.name === 'cardGap').component, 'cardGap');
  assert.equal(fields.find(field => field.name === 'logos').component, 'referenceLogos');
  const logoFields = cms.components.referenceLogos.fields;
  const placement = logoFields.find(field => field.name === 'tooltipPlacement');
  const alignment = logoFields.find(field => field.name === 'tooltipAlignment');
  assert.equal(placement.default, 'bottom');
  assert.equal(alignment.default, 'start');
  assert.deepEqual(placement.options.values.map(choice => choice.name), ['bottom', 'top', 'left', 'right']);
  assert.deepEqual(alignment.options.values.map(choice => choice.name), ['start', 'center', 'end']);
  assert.equal(cardFields.find(field => field.name === 'price').component, 'cardPrice');
});
