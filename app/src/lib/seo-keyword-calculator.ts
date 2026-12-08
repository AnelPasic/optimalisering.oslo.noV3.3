export const seoRangeFields = {
  searches: { min: 50, max: 10000, step: 50 },
  relevance: { min: 0, max: 100, step: 1 },
  share: { min: 0, max: 100, step: 1 },
  leadRate: { min: 0, max: 30, step: 1 },
  closeRate: { min: 0, max: 100, step: 1 },
  margin: { min: 0, max: 100, step: 1 },
} as const;

export type SeoRangeField = keyof typeof seoRangeFields;
export type SeoAmountField = 'orderValue' | 'cost';
export type SeoScenario = Record<SeoRangeField | SeoAmountField, number>;

// Bound amounts so even maximum modeled monthly revenue stays within the safe number range.
export const maxSeoAmount = Math.floor(Number.MAX_SAFE_INTEGER / (seoRangeFields.searches.max * seoRangeFields.leadRate.max / 100));

export function normalizeSeoAmount(value: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(0, value), maxSeoAmount) : 0;
}

export function calculateSeoKeywordValue(input: SeoScenario) {
  const visits = input.searches * input.relevance / 100 * input.share / 100;
  const leads = visits * input.leadRate / 100;
  const sales = leads * input.closeRate / 100;
  const revenue = sales * normalizeSeoAmount(input.orderValue);
  const contributionAfterSeo = revenue * input.margin / 100 - normalizeSeoAmount(input.cost);
  return { visits, leads, sales, revenue, contributionAfterSeo };
}

const numberFormat = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1 });

export function formatSeoValue(value: number, unit?: '%' | 'kr'): string {
  return numberFormat.format(value) + (unit ? ' ' + unit : '');
}

export function seoContributionColor(value: number) {
  if (value > 0) return 'text-success';
  if (value < 0) return 'text-error';
  return undefined;
}
