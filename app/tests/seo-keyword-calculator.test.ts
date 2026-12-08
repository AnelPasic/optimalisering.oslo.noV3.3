import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSeoKeywordValue, formatSeoValue, maxSeoAmount } from '../src/lib/seo-keyword-calculator.ts';
import { getGlobalElement } from '../src/lib/home-builder.ts';

test('prototype defaults and intermediate precision', () => {
  const defaults = getGlobalElement('seo-kalkulator').content.defaults;
  assert.deepEqual(defaults, {
    searches: 1000, relevance: 40, share: 10, leadRate: 5, closeRate: 40,
    orderValue: 25000, cost: 4225, margin: 40,
  });
  assert.deepEqual(calculateSeoKeywordValue(defaults), {
    visits: 40, leads: 2, sales: 0.8, revenue: 20000, contributionAfterSeo: 3775,
  });

  const result = calculateSeoKeywordValue({
    ...defaults, searches: 650, relevance: 25, share: 15, leadRate: 7,
  });
  for (const [key, expected] of Object.entries({
    visits: 24.375, leads: 1.70625, sales: 0.6825, revenue: 17062.5, contributionAfterSeo: 2600,
  })) {
    assert.ok(Math.abs(result[key as keyof typeof result] - expected) < 1e-9, key);
  }
  assert.deepEqual([result.visits, result.leads, result.sales].map(value => formatSeoValue(value)), ['24,4', '1,7', '0,7']);
  assert.equal(formatSeoValue(result.revenue, 'kr'), '17\u00a0062,5 kr');
});

test('zero, negative contribution, percentage limits and unsafe amount inputs', () => {
  const defaults = getGlobalElement('seo-kalkulator').content.defaults;
  for (const key of ['relevance', 'share', 'leadRate', 'closeRate', 'margin'] as const) {
    assert.equal(calculateSeoKeywordValue({ ...defaults, [key]: 0 }).contributionAfterSeo, -4225, key);
  }
  assert.equal(calculateSeoKeywordValue({ ...defaults, cost: 0, share: 0 }).contributionAfterSeo, 0);
  assert.equal(calculateSeoKeywordValue({ ...defaults, orderValue: NaN, cost: -50 }).contributionAfterSeo, 0);
  assert.equal(calculateSeoKeywordValue({ ...defaults, cost: Infinity }).contributionAfterSeo, 8000);
  const maxScenario = calculateSeoKeywordValue({
    searches: 10000, relevance: 100, share: 100, leadRate: 30, closeRate: 100,
    orderValue: Number.MAX_VALUE, cost: 0, margin: 100,
  });
  assert.equal(maxScenario.sales, 3000);
  assert.equal(maxScenario.revenue, 3000 * maxSeoAmount);
  assert.ok(Number.isSafeInteger(maxScenario.contributionAfterSeo));
  assert.equal(formatSeoValue(-4225, 'kr'), '−4\u00a0225 kr');
});
