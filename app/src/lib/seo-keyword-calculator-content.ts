import { z } from 'astro/zod';
import { maxSeoAmount, seoRangeFields, type SeoRangeField } from './seo-keyword-calculator.ts';

export const seoCalculatorId = 'seo-kalkulator';

export function isSeoCalculatorAnchor(id: string): boolean {
  return id === seoCalculatorId || id.startsWith(`calc-${seoCalculatorId}-`);
}

const text = z.string().trim().min(1);
const amount = z.number().min(0).max(maxSeoAmount);

function range(field: SeoRangeField) {
  const { min, max, step } = seoRangeFields[field];
  return z.number().int().min(min).max(max).refine(value => (value - min) % step === 0);
}

export const seoCalculatorContentSchema = z.object({
  heading: text,
  intro: text,
  disclaimer: text,
  showSeoCost: z.boolean().default(true),
  defaults: z.object({
    searches: range('searches'),
    relevance: range('relevance'),
    share: range('share'),
    leadRate: range('leadRate'),
    closeRate: range('closeRate'),
    orderValue: amount,
    cost: amount,
    margin: range('margin'),
  }).strict(),
  labels: z.object({
    searches: text, relevance: text, share: text, leadRate: text,
    closeRate: text, orderValue: text, cost: text, margin: text,
  }).strict(),
  results: z.object({
    visits: text, leads: text, sales: text, revenue: text, contributionAfterSeo: text,
    contributionBeforeSeo: text.default('Dekningsbidrag før SEO-kostnad'),
  }).strict(),
}).strict();

export type SeoCalculatorContent = z.infer<typeof seoCalculatorContentSchema>;
